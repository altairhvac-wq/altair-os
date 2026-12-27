"use client";

import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import { type Player, readPlayer } from "@/shared/lib/hvac-lab/player";
import { type Mate, type RoomCall, type RoomEvent, crewOf, hostOf, newMateId, readEvent, roomChannel } from "@/shared/lib/hvac-lab/room";

/**
 * The room a crew plays a call in, as this browser sees it (the rules are in shared/lib/hvac-lab/room.ts).
 *
 * It rides on the site's own Supabase project as passing messages between the browsers that hold the key: a Realtime
 * broadcast channel with presence. Nothing is written to the database, no one signs in, and the connection is opened
 * only when someone makes or joins a room and closed when they leave. The library loads only then, too.
 */

export type RoomStatus = "idle" | "joining" | "open" | "failed";
/** Something the crew should see for a moment: who said or did what. */
export type RoomNote = { readonly id: number; readonly from: string; readonly text: string };
export type RoomState = {
  readonly key: string | null;
  readonly status: RoomStatus;
  readonly me: Mate | null;
  /** Everyone in the room, this player included, in the order they joined. The first hosts. */
  readonly crew: readonly Mate[];
  /** The call the host started last. */
  readonly call: RoomCall | null;
  readonly notes: readonly RoomNote[];
};
const IDLE: RoomState = { key: null, status: "idle", me: null, crew: [], call: null, notes: [] };

let state: RoomState = IDLE;
const listeners = new Set<() => void>();
const handlers = new Set<(e: RoomEvent, from: Mate) => void>();
let client: SupabaseClient | null = null;
let channel: RealtimeChannel | null = null;
let noteId = 0;
/**
 * A "this is the call" from someone this browser has not seen in the room yet. The host's list of who is here can be a
 * moment ahead of a new player's: the host sees them, starts the call, and the message lands before the new player's
 * browser knows who the host is. It used to be dropped, and that player waited in the room for a call that never
 * opened (found on the live site, 2026-12-27). It is kept, one at most, and taken when its sender turns out to host.
 */
let waiting: { readonly from: string; readonly call: RoomCall } | null = null;
/** Messages taken from each mate in the last few seconds: a browser gone wrong can't flood the others. */
const heard = new Map<string, number[]>();
const LIMIT = { messages: 40, seconds: 5 };

const set = (next: Partial<RoomState>) => {
  state = { ...state, ...next };
  for (const l of listeners) l();
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => void listeners.delete(l);
};
export const useRoom = (): RoomState => useSyncExternalStore(subscribe, () => state, () => IDLE);
export const roomNow = (): RoomState => state;
export const isHost = (s: RoomState): boolean => Boolean(s.me) && hostOf(s.crew)?.id === s.me?.id;
/** Hears every checked message from a crew mate (never this player's own). */
export function onRoom(fn: (e: RoomEvent, from: Mate) => void): () => void {
  handlers.add(fn);
  return () => void handlers.delete(fn);
}
export function roomNote(from: string, text: string) {
  noteId += 1;
  set({ notes: [...state.notes, { id: noteId, from, text }].slice(-4) });
}

const mateOf = (p: Player, id: string, at: number): Mate => ({ id, name: p.name, badge: p.badge, color: p.color, at });

function send(e: RoomEvent) {
  if (!channel || !state.me) return;
  void channel.send({ type: "broadcast", event: "lab", payload: { from: state.me.id, e } });
}
export const sendRoom = send;

/** The host's "this is the call". It opens for the host through the same state the rest of the crew gets. */
export function startRoomCall(call: Omit<RoomCall, "n">) {
  if (!isHost(state)) return;
  const next: RoomCall = { ...call, n: (state.call?.n ?? 0) + 1 };
  set({ call: next });
  send({ t: "call", ...next });
}

function take(raw: unknown) {
  const x = raw as { from?: unknown; e?: unknown } | null;
  if (!x || typeof x.from !== "string" || x.from === state.me?.id) return;
  const from = state.crew.find((m) => m.id === x.from);
  if (!from) {
    // Not one of the crew as far as this browser has seen (or the room is full). A call is kept until it has.
    const early = state.key ? readEvent(x.e) : null;
    if (early?.t === "call") waiting = { from: x.from, call: { unit: early.unit, call: early.call, hints: early.hints, n: early.n } };
    return;
  }
  const now = Date.now();
  const recent = (heard.get(from.id) ?? []).filter((t) => now - t < LIMIT.seconds * 1000);
  if (recent.length >= LIMIT.messages) return;
  heard.set(from.id, [...recent, now]);
  const e = readEvent(x.e);
  if (!e) return;
  if (e.t === "call") {
    // Only the host picks the call, and a call's number only goes up.
    if (hostOf(state.crew)?.id !== from.id || (state.call && e.n <= state.call.n)) return;
    set({ call: { unit: e.unit, call: e.call, hints: e.hints, n: e.n } });
    return;
  }
  for (const h of handlers) h(e, from);
}

function present() {
  if (!channel) return;
  const all = Object.values(channel.presenceState() as Record<string, unknown[]>).flat();
  const before = state.crew;
  const crew = crewOf(all);
  // The room is open once this player is seen in it: until then nobody knows who hosts.
  const inRoom = crew.some((m) => m.id === state.me?.id);
  set({ crew, ...(state.status === "joining" && inRoom ? { status: "open" as const } : {}) });
  // A call that got here before its sender did: now that the host is known, it opens.
  if (waiting && crew.some((m) => m.id === waiting?.from)) {
    const early = waiting;
    waiting = null;
    if (hostOf(crew)?.id === early.from && (!state.call || early.call.n > state.call.n)) set({ call: early.call });
  }
  if (before.length === 0) return;
  const name = (m: Mate) => m.name || "A tech";
  // (Only someone who came in after this player "joined"; the ones already there were simply there.)
  for (const m of crew) if (!before.some((b) => b.id === m.id) && m.id !== state.me?.id && m.at > (state.me?.at ?? 0)) roomNote(m.id, `${name(m)} joined.`);
  for (const b of before) if (!crew.some((m) => m.id === b.id) && b.id !== state.me?.id) roomNote(b.id, `${name(b)} left.`);
  // Someone new while a call is on: the host says which call again, so it opens for them too.
  if (state.call && isHost(state) && crew.some((m) => !before.some((b) => b.id === m.id))) send({ t: "call", ...state.call });
}

/** Makes or joins the room with this key. The player's card is what the crew sees of them. */
export async function openRoom(key: string): Promise<void> {
  if (state.key === key && (state.status === "joining" || state.status === "open")) return;
  await leaveRoom();
  const me = mateOf(readPlayer(), newMateId(), Date.now());
  set({ ...IDLE, key, status: "joining", me });
  try {
    if (!client) {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !anon) throw new Error("no live service here");
      const { createClient } = await import("@supabase/supabase-js");
      // No session, nothing kept: this client only carries the room's passing messages.
      client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } });
    }
    if (state.key !== key) return; // left while the library loaded
    const ch = client.channel(roomChannel(key), { config: { broadcast: { self: false }, presence: { key: me.id } } });
    channel = ch;
    ch.on("broadcast", { event: "lab" }, (m) => take(m.payload));
    ch.on("presence", { event: "sync" }, present);
    ch.subscribe((status) => {
      if (channel !== ch) return;
      if (status === "SUBSCRIBED") {
        // (Again after a dropped connection comes back: the crew has to see this player once more.)
        void ch.track(state.me ?? me);
        // Seen in the room within a few seconds, or it didn't work.
        window.setTimeout(() => {
          if (channel === ch && state.status === "joining") set({ status: "failed" });
        }, 9000);
      } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") set({ status: "failed" });
    });
  } catch {
    if (state.key === key) set({ status: "failed" });
  }
}

export async function leaveRoom(): Promise<void> {
  const ch = channel;
  channel = null;
  waiting = null;
  heard.clear();
  if (state.key) set(IDLE);
  if (ch && client) {
    try {
      await ch.untrack();
      await client.removeChannel(ch);
    } catch {
      // Already gone.
    }
  }
}

/** The player changed their call sign, badge or color while in a room: the crew sees it. */
export function showMe(p: Player) {
  if (!state.me || !channel) return;
  const me = mateOf(p, state.me.id, state.me.at);
  if (me.name === state.me.name && me.badge === state.me.badge && me.color === state.me.color) return;
  set({ me });
  if (state.status === "open") void channel.track(me);
}
