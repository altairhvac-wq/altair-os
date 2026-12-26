"use client";

import { MessageCircle, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type LogEntry, type SharedEntry, shareEntry } from "@/shared/lib/hvac-lab/engine/bench";
import { COLORS, playerName } from "@/shared/lib/hvac-lab/player";
import { READINGS_MAX, SAYINGS, pack, unpackEntry } from "@/shared/lib/hvac-lab/room";
import { PlayerBadge } from "./LabPlayerCard";
import { onRoom, roomNote, roomNow, sendRoom, useRoom } from "./roomClient";

/**
 * The crew inside a call (2026-12-26): every reading a player takes is sent to the others and lands in their notebook
 * as evidence, a mate's readings are tagged with their name, and the crew can say one of a few fixed lines to each
 * other. The bench itself is each player's own; only the readings and these few words cross.
 */

const SEND_EVERY = 1500;
const sig = (e: LogEntry) => `${String(e.value)}|${e.span?.to ?? ""}|${e.when}`;

export function useCrew({ on, unit, call, tools, log, adopt }: { readonly on: boolean; readonly unit: string; readonly call: number; readonly tools: readonly string[]; readonly log: readonly LogEntry[]; readonly adopt: (entries: readonly SharedEntry[], from: string) => boolean }) {
  const room = useRoom();
  const live = on && room.status === "open" && room.me !== null;
  const logNow = useRef(log);
  useEffect(() => {
    logNow.current = log;
  }, [log]);

  // What the crew sends in: readings for this call go into the notebook; words and answers show for a moment.
  useEffect(() => {
    if (!live) return;
    return onRoom((e, from) => {
      const who = playerName(from);
      if (e.t === "readings") {
        if (e.unit !== unit || e.call !== call) return;
        const entries = e.list.map((s) => unpackEntry(s, tools)).filter((x): x is SharedEntry => x !== null);
        if (entries.length) adopt(entries, from.id);
      } else if (e.t === "said") roomNote(from.id, `${who}: ${SAYINGS[e.i]}`);
      else if (e.t === "picked") roomNote(from.id, e.right ? (e.proven ? `${who} found it, and the readings prove it.` : `${who} named the part. It isn\u2019t proven yet.`) : `${who} replaced a part. That wasn\u2019t it.`);
    });
  }, [adopt, call, live, tools, unit]);

  // What this player sends out: their own readings, new or changed, a few at a time.
  useEffect(() => {
    if (!live) return;
    const sent = new Map<number, string>();
    const id = window.setInterval(() => {
      if (roomNow().crew.length < 2) return;
      const fresh = logNow.current.filter((e) => !e.from && sent.get(e.id) !== sig(e)).slice(0, READINGS_MAX);
      if (fresh.length === 0) return;
      for (const e of fresh) sent.set(e.id, sig(e));
      sendRoom({ t: "readings", unit, call, list: [...fresh].reverse().map((e) => pack(shareEntry(e))) });
    }, SEND_EVERY);
    return () => window.clearInterval(id);
  }, [call, live, unit]);

  const mates = live ? room.crew.filter((m) => m.id !== room.me?.id) : [];
  return {
    live,
    mates,
    /** Whose reading this is, for the tag beside it. */
    tagOf: (from: string | undefined) => {
      const m = from ? room.crew.find((x) => x.id === from) : undefined;
      return from ? { name: m ? playerName(m) : "A mate", color: COLORS[m?.color ?? "brass"] } : null;
    },
    /** Tells the crew this player sent an answer. Never which part: only right or wrong, proven or not. */
    announce: (right: boolean, proven: boolean) => {
      if (live) sendRoom({ t: "picked", right, proven });
    },
  };
}

/** The crew's corner of the readings panel: who is on the call, and the few things they can say. */
export function CrewPanel() {
  const room = useRoom();
  const [open, setOpen] = useState(false);
  if (room.status !== "open" || !room.me) return null;
  const mates = room.crew.filter((m) => m.id !== room.me?.id);
  const say = (i: number) => {
    sendRoom({ t: "said", i });
    roomNote(room.me?.id ?? "", `You: ${SAYINGS[i]}`);
    setOpen(false);
  };
  return (
    <section aria-label="Your crew" className="mb-3 rounded-xl border border-[rgba(194,160,90,0.45)] bg-[rgba(194,160,90,0.08)] p-3 text-[#e8e0cf]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-1.5 text-[13.5px] font-semibold text-[#fff9ea]">
          <Users aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" /> Crew {"\u00b7"} room {room.key}
        </h2>
        <button type="button" aria-expanded={open} onClick={() => setOpen((x) => !x)} disabled={mates.length === 0} className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[rgba(230,227,220,0.22)] px-2.5 text-[13px] font-semibold text-[#fff9ea] hover:border-[#c2a05a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac] disabled:opacity-50">
          <MessageCircle aria-hidden="true" className="h-4 w-4 text-[#c2a05a]" /> Say
        </button>
      </div>
      <ul className="mt-2 flex flex-wrap gap-1.5">
        {mates.length === 0 ? <li className="text-[13px] text-[#a89c88]">Nobody else is here yet. Share the key {room.key}.</li> : null}
        {mates.map((m) => (
          <li key={m.id} className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(230,227,220,0.16)] py-0.5 pl-0.5 pr-2.5 text-[13px] font-semibold text-[#fff9ea]">
            <PlayerBadge player={m} size={24} /> {playerName(m)}
          </li>
        ))}
      </ul>
      {open ? (
        <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {SAYINGS.map((line, i) => (
            <li key={line}>
              <button type="button" onClick={() => say(i)} className="min-h-10 w-full rounded-lg border border-[rgba(230,227,220,0.16)] bg-[rgba(8,9,7,0.5)] px-2.5 text-left text-[13.5px] text-[#fff9ea] hover:border-[#c2a05a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e8d9ac]">
                {line}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {room.notes.length ? (
        <ol className="mt-2 grid gap-0.5 text-[13px] leading-snug text-[#c9bfae]">
          {room.notes.map((n) => (
            <li key={n.id}>{n.text}</li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}

/** The newest thing the crew said or did, shown over the bench for a few seconds wherever the player is looking. */
export function CrewToast() {
  const room = useRoom();
  const newest = room.notes[room.notes.length - 1];
  const [seen, setSeen] = useState(0);
  useEffect(() => {
    if (!newest) return;
    const id = window.setTimeout(() => setSeen(newest.id), 5200);
    return () => window.clearTimeout(id);
  }, [newest]);
  if (room.status !== "open" || !newest || newest.id <= seen || newest.from === room.me?.id) return null;
  const m = room.crew.find((x) => x.id === newest.from);
  return (
    <p role="status" className="pointer-events-none fixed left-1/2 top-[4.5rem] z-[70] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border border-[rgba(194,160,90,0.6)] bg-[rgba(12,14,10,0.94)] py-1.5 pl-1.5 pr-4 text-[14px] font-semibold text-[#fff9ea] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.9)]">
      {m ? <PlayerBadge player={m} size={26} /> : null}
      <span className="min-w-0 truncate">{newest.text}</span>
    </p>
  );
}
