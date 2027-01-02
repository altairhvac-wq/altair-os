"use client";

import type { RealtimeChannel, SupabaseClient } from "@supabase/supabase-js";
import { useSyncExternalStore } from "react";
import type { LabAction } from "@/shared/lib/hvac-lab/analytics";
import { type Player, readPlayer } from "@/shared/lib/hvac-lab/player";
import { CREW_MAX, type Mate, type RoomCall, type RoomEvent, type SavedRoom, everyoneOf, hostOf, isRoomKey, joinAt, newMateId, readEvent, readSavedRoom, roomChannel } from "@/shared/lib/hvac-lab/room";
import { countAction } from "./labActions";

/**
 * The room a crew plays a call in, as this browser sees it (the rules are in shared/lib/hvac-lab/room.ts).
 *
 * It rides on the site's own Supabase project as passing messages between the browsers that hold the key: a Realtime
 * broadcast channel with presence. Nothing is written to the database, no one signs in, and the connection is opened
 * only when someone makes or joins a room and closed when they leave. The library loads only then, too.
 *
 * 2027-01-02, after the owner's invite failed on a live stream. What was found on the live site, and what this file
 * does about each:
 *   - A connection that dropped for a moment left the room marked "failed" for good, and the crew's unit stopped
 *     crossing. Now a room that was open is "reconnecting" until it is back, on its own, and says so.
 *   - A mistyped or old key quietly opened a new empty room, so host and guest each waited alone. Now a key nobody is
 *     using says so ("empty"), and the guest is let in the moment someone is there.
 *   - Who hosts went by each device's own clock, so a guest whose clock ran behind took the host's seat and never got
 *     the call. Now a player joins after whoever is already there (room.ts joinAt).
 *   - A reload dropped the player out of the room with nothing said. Now the tab keeps its seat (its key, its player,
 *     the call) and comes back to it.
 *   - A fifth player was told to check their connection. Now they are told the room is full, and let in when a seat opens.
 */

/**
 * idle: not in a room. joining: connecting for the first time. open: in the room. reconnecting: was in the room, the
 * connection dropped, coming back on its own. empty: the key is good but nobody is in that room. full: four are
 * already in. failed: could not connect at all (it keeps trying).
 */
export type RoomStatus = "idle" | "joining" | "open" | "reconnecting" | "empty" | "full" | "failed";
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
const backHandlers = new Set<() => void>();
let client: SupabaseClient | null = null;
let channel: RealtimeChannel | null = null;
let noteId = 0;
/** This player made the room (so being alone in it is expected). */
let made = false;
/** This player has been in the room (so a drop is a reconnect, not a first try). */
let seated = false;
/** This player's seat has been sent since the line last came up. */
let tracked = false;
/** Came back to a seat this tab already held: its place in the line is kept. */
let keepSeat = false;
let met = false;
let downSince = 0;
let decideTimer = 0;
let failTimer = 0;
let watchTimer = 0;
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
const SAVE_KEY = "altair_lab_room";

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
/** In a room with a seat: open, or on the way back to it. The call carries on through a dropped connection. */
export const inRoom = (s: RoomState): boolean => s.me !== null && (s.status === "open" || s.status === "reconnecting");
/** Hears every checked message from a crew mate (never this player's own). */
export function onRoom(fn: (e: RoomEvent, from: Mate) => void): () => void {
  handlers.add(fn);
  return () => void handlers.delete(fn);
}
/** Told each time the room comes back after a dropped connection: say where your unit is, so the crew lines up again. */
export function onRoomBack(fn: () => void): () => void {
  backHandlers.add(fn);
  return () => void backHandlers.delete(fn);
}
export function roomNote(from: string, text: string) {
  noteId += 1;
  set({ notes: [...state.notes, { id: noteId, from, text }].slice(-4) });
}

/**
 * What happened, for the browser's console and the Lab's own counts. Never the key and never a call sign: a key is an
 * invitation, and anyone reading a console or a count must not be able to walk into a room with it.
 */
function diag(event: string, detail: Readonly<Record<string, string | number | boolean>> = {}, action?: LabAction) {
  try {
    console.info("[lab-room]", event, { ...detail, status: state.status, crew: state.crew.length });
    if (action) countAction(action, false);
  } catch {
    // A count that can't be sent never gets in the way of the room.
  }
}

const mateOf = (p: Player, id: string, at: number): Mate => ({ id, name: p.name, badge: p.badge, color: p.color, at });

// ------------------------------------------------------------------ the seat this tab keeps
function save() {
  if (!state.key || !state.me) return;
  try {
    const kept: SavedRoom = { key: state.key, id: state.me.id, at: state.me.at, made, call: state.call, savedAt: Date.now() };
    window.sessionStorage.setItem(SAVE_KEY, JSON.stringify(kept));
  } catch {
    // No storage: a reload starts over, as before.
  }
}
function forget() {
  try {
    window.sessionStorage.removeItem(SAVE_KEY);
  } catch {
    // Nothing kept.
  }
}
/** The room this tab was in before a reload, if it still counts. */
export function savedRoom(): SavedRoom | null {
  try {
    return readSavedRoom(JSON.parse(window.sessionStorage.getItem(SAVE_KEY) ?? "null"), Date.now());
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------ messages
function send(e: RoomEvent) {
  // (Only on an open line: a message sent into a dropped one goes nowhere, and the unit is sent again when it is back.)
  if (!channel || !state.me || state.status !== "open") return;
  void channel.send({ type: "broadcast", event: "lab", payload: { from: state.me.id, e } });
}
export const sendRoom = send;

/** The host's "this is the call". It opens for the host through the same state the rest of the crew gets. */
export function startRoomCall(call: Omit<RoomCall, "n">) {
  if (!isHost(state)) return;
  const next: RoomCall = { ...call, n: (state.call?.n ?? 0) + 1 };
  set({ call: next });
  save();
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
  const fromHost = hostOf(state.crew)?.id === from.id;
  if (e.t === "call") {
    // Only the host picks the call, and a call's number only goes up.
    if (!fromHost || (state.call && e.n <= state.call.n)) return;
    set({ call: { unit: e.unit, call: e.call, hints: e.hints, n: e.n } });
    save();
    return;
  }
  // The host is on a later call than this browser knows of (its "this is the call" was sent while this line was
  // down): the unit's own messages say which call it is, so this player is brought onto it.
  // (Only for a player who was already on a call: one who has just walked in is sent the call itself.)
  if ((e.t === "beat" || e.t === "unit") && fromHost && state.call && e.n > state.call.n) {
    set({ call: { unit: e.unit, call: e.call, hints: state.call.hints, n: e.n } });
    save();
    diag("caught-up-call");
    return;
  }
  for (const h of handlers) h(e, from);
}

// ------------------------------------------------------------------ who is here
const presentList = (): readonly Mate[] => (channel ? everyoneOf(Object.values(channel.presenceState() as Record<string, unknown[]>).flat()) : []);

/** Takes this player's seat, once it is known who is already here (or that nobody is). */
function decide() {
  const ch = channel;
  const me = state.me;
  if (!ch || !me || tracked) return;
  window.clearTimeout(decideTimer);
  const others = presentList().filter((m) => m.id !== me.id);
  if (!seated && !made && others.length === 0) {
    // A key nobody is using: mistyped, or everyone who was in the room has left. Wait here; the moment someone is in
    // it, this player is let in.
    if (state.status !== "empty") {
      set({ status: "empty", crew: [] });
      diag("empty", {}, "room-empty");
    }
    return;
  }
  if (!seated && others.length >= CREW_MAX) {
    if (state.status !== "full") {
      set({ status: "full", crew: others.slice(0, CREW_MAX) });
      diag("full", {}, "room-full");
    }
    return;
  }
  // After everyone already here, whatever this device's clock says (a seat this tab already held keeps its place).
  const seat = seated || keepSeat ? me : { ...me, at: joinAt(me.at, others) };
  tracked = true;
  if (seat !== me) set({ me: seat });
  void ch.track(seat);
}

function present() {
  const me = state.me;
  if (!channel || !me) return;
  const everyone = presentList();
  if (!tracked) {
    decide();
    if (!tracked && (state.status === "empty" || state.status === "full")) set({ crew: everyone.filter((m) => m.id !== me.id).slice(0, CREW_MAX) });
    return;
  }
  // (This player's own seat hasn't come round yet: the last known crew stays on the screen.)
  if (!everyone.some((m) => m.id === me.id)) return;
  const crew = everyone.slice(0, CREW_MAX);
  if (!crew.some((m) => m.id === me.id)) {
    // Two took the last seat at the same moment, and this player was the later.
    tracked = false;
    void channel.untrack();
    set({ status: "full", crew });
    diag("full", {}, "room-full");
    return;
  }
  const before = state.crew;
  const wasOpen = state.status === "open";
  const hostBefore = hostOf(before)?.id;
  window.clearTimeout(failTimer);
  set({ crew, status: "open" });
  save();
  if (!seated) {
    seated = true;
    diag("open", { host: isHost(state) });
  } else if (!wasOpen) {
    diag("back", { seconds: Math.round((Date.now() - downSince) / 1000) }, "room-back");
    for (const h of backHandlers) h();
    if (crew.length > 1) roomNote("", "Back with your crew.");
  }
  if (!met && crew.length > 1) {
    met = true;
    diag("met", {}, "room-met");
  }
  // A call that got here before its sender did: now that the host is known, it opens.
  if (waiting && crew.some((m) => m.id === waiting?.from)) {
    const early = waiting;
    waiting = null;
    if (hostOf(crew)?.id === early.from && (!state.call || early.call.n > state.call.n)) {
      set({ call: early.call });
      save();
    }
  }
  const fresh = crew.filter((m) => !before.some((b) => b.id === m.id));
  // Someone new while a call is on, or this line just came back: the host says which call again, so it opens for them.
  if (state.call && isHost(state) && (fresh.length > 0 || !wasOpen)) send({ t: "call", ...state.call });
  if (before.length === 0 || !wasOpen) return;
  const name = (m: Mate) => m.name || "A tech";
  // (Only someone who came in after this player "joined"; the ones already there were simply there.)
  for (const m of fresh) if (m.id !== me.id && m.at > me.at) roomNote(m.id, `${name(m)} joined.`);
  for (const b of before) if (!crew.some((m) => m.id === b.id) && b.id !== me.id) roomNote(b.id, `${name(b)} left.`);
  const host = hostOf(crew);
  if (host && hostBefore && host.id !== hostBefore) roomNote(host.id, host.id === me.id ? "You pick the calls now." : `${name(host)} picks the calls now.`);
}

/** The line went down. A room this player was in comes back on its own; it is never "failed". */
function dropped(why: string) {
  tracked = false;
  window.clearTimeout(decideTimer);
  if (seated) {
    if (state.status !== "reconnecting") {
      downSince = Date.now();
      set({ status: "reconnecting" });
      diag("dropped", { why });
    }
  } else if (state.status === "empty" || state.status === "full") set({ status: "joining" });
}

function connect(key: string) {
  if (!client || !state.me) return;
  const me = state.me;
  const ch = client.channel(roomChannel(key), { config: { broadcast: { self: false }, presence: { key: me.id } } });
  channel = ch;
  tracked = false;
  ch.on("broadcast", { event: "lab" }, (m) => {
    if (channel === ch) take(m.payload);
  });
  ch.on("presence", { event: "sync" }, () => {
    if (channel === ch) present();
  });
  ch.subscribe((status) => {
    if (channel !== ch) return;
    if (status === "SUBSCRIBED") {
      // (Again each time a dropped connection comes back: the crew has to see this player once more.)
      tracked = false;
      // Who is already here arrives right behind this; if it doesn't, a short wait settles it.
      window.clearTimeout(decideTimer);
      decideTimer = window.setTimeout(() => {
        if (channel === ch) decide();
      }, 1500);
    } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") dropped(status);
  });
}

/** The line is watched while a room is up: one that has closed for good is opened again. */
function watch() {
  window.clearInterval(watchTimer);
  watchTimer = window.setInterval(() => {
    const ch = channel;
    const key = state.key;
    if (!ch || !key || !client) return;
    // (The seat this tab keeps says when it was last here: a reload within a few minutes of that comes back to it.)
    if (inRoom(state)) save();
    const line = String((ch as unknown as { state?: unknown }).state ?? "");
    const stuck = state.status === "reconnecting" && Date.now() - downSince > 20000 && line !== "joined" && line !== "joining";
    if (line !== "closed" && !stuck) return;
    diag("rebuild", { line });
    downSince = Date.now();
    channel = null;
    void client.removeChannel(ch).catch(() => undefined).then(() => {
      if (state.key === key && !channel) connect(key);
    });
  }, 5000);
}

async function closeLine() {
  const ch = channel;
  channel = null;
  waiting = null;
  heard.clear();
  window.clearTimeout(decideTimer);
  window.clearTimeout(failTimer);
  window.clearInterval(watchTimer);
  if (ch && client) {
    try {
      await ch.untrack();
      await client.removeChannel(ch);
    } catch {
      // Already gone.
    }
  }
}

/**
 * Makes a room with this key, or joins the one that has it. The player's card is what the crew sees of them.
 * `call`: the call the maker is already on (an invite from inside a call), so it is the room's first.
 */
export async function openRoom(key: string, how: "make" | "join" = "join", call: RoomCall | null = null): Promise<void> {
  if (!isRoomKey(key)) return;
  if (state.key === key && state.status !== "failed") return;
  // The same tab was in this room (a reload, a phone that put the page away): the same player, back in the same seat.
  const kept = savedRoom();
  const back = kept && kept.key === key ? kept : null;
  await closeLine();
  const me = mateOf(readPlayer(), back?.id ?? newMateId(), back?.at ?? Date.now());
  made = how === "make" || back?.made === true;
  keepSeat = back !== null;
  seated = false;
  met = false;
  set({ ...IDLE, key, status: "joining", me, call: back?.call ?? call });
  diag("opening", { how: back ? "resume" : how }, back ? "room-resumed" : undefined);
  try {
    if (!client) {
      const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      if (!url || !anon) throw new Error("no live service here");
      const { createClient } = await import("@supabase/supabase-js");
      // No session, nothing kept: this client only carries the room's passing messages. Its keep-alive runs apart from
      // the page, so a tab in the background (behind a stream's capture, say) is not dropped for going quiet.
      client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false }, realtime: { worker: true } });
    }
    if (state.key !== key) return; // left while the library loaded
    connect(key);
    watch();
    // In the room within a few seconds, or it says it couldn't connect (and keeps trying).
    failTimer = window.setTimeout(() => {
      if (state.key !== key || state.status !== "joining") return;
      set({ status: "failed" });
      diag("failed", {}, "room-failed");
    }, 12000);
  } catch {
    if (state.key === key) {
      set({ status: "failed" });
      diag("failed", { why: "setup" }, "room-failed");
    }
  }
}

/**
 * Nobody is in the room this player was invited to. They can open it themselves (a class told to meet at a key, where
 * the first to arrive has to be let in), and whoever comes next finds them in it.
 */
export function claimRoom() {
  if (state.status !== "empty") return;
  made = true;
  diag("claimed");
  decide();
}

/** Tries again from scratch: for a room that could not be reached. */
export async function retryRoom(): Promise<void> {
  const key = state.key;
  if (!key) return;
  const how = made ? "make" : "join";
  set({ status: "failed" });
  await openRoom(key, how, state.call);
}

export async function leaveRoom(): Promise<void> {
  forget();
  const was = state.key;
  if (was) {
    diag("left");
    set(IDLE);
  }
  await closeLine();
}

/** The player changed their call sign, badge or color while in a room: the crew sees it. */
export function showMe(p: Player) {
  if (!state.me || !channel) return;
  const me = mateOf(p, state.me.id, state.me.at);
  if (me.name === state.me.name && me.badge === state.me.badge && me.color === state.me.color) return;
  set({ me });
  if (state.status === "open" && tracked) void channel.track(me);
}
