"use client";

import { MessageCircle, Users } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { type LogEntry, type SharedEntry, type SharedUnit, type UnitChange, shareEntry, sharedSlack } from "@/shared/lib/hvac-lab/engine/bench";
import { inSentence } from "@/shared/lib/hvac-lab/kit";
import { COLORS, playerName } from "@/shared/lib/hvac-lab/player";
import { READINGS_MAX, SAYINGS, pack, unpackEntry, unpackUnit } from "@/shared/lib/hvac-lab/room";
import { countAction } from "./labActions";
import { PlayerBadge } from "./PlayerBadge";
import { onRoom, roomNote, roomNow, sendRoom, useRoom } from "./roomClient";
import type { useBench } from "./useBench";

/**
 * The crew inside a call (2026-12-26): they work on one unit. Each player has their own meter and leads; the unit
 * underneath is the same one, so a switch one player flips, a wire they lift or a pause they press happens on every
 * screen, with a line saying who did it. Every reading a player takes is sent to the others and lands in their
 * notebook as evidence, tagged with their name, and the crew can say one of a few fixed lines to each other.
 *
 * A player who has made the repair is on their own repaired unit from then on; the rest of the crew keeps working.
 */

const SEND_EVERY = 1500;
/** A change to the unit goes out after this long, so a run of quick changes is one message. */
const UNIT_SEND_AFTER = 250;
const BEAT_EVERY = 2500;
type BenchUnit = Pick<ReturnType<typeof useBench>["actions"], "share" | "unit" | "clock" | "adoptUnit" | "setLock" | "crewIs">;
/** A unit's switches, for their names. */
type Switches = readonly { readonly id: string; readonly short: string }[];
/** "the disconnect", "the HP breaker and the disconnect": the switches a lock is on, in a sentence. */
const switchWords = (switches: Switches, ids: readonly string[]) =>
  ids.map((id) => switches.find((t) => t.id === id)?.short).filter((x): x is string => Boolean(x)).map((short) => `the ${inSentence(short)}`).join(" and ") || "the power";

/** What a mate did to the unit, in a line. A switch is called out the way its own label reads ("Disconnect pulled"). */
function changeWords(noun: string, who: string, c: UnitChange, switches: Switches): string | null {
  switch (c.kind) {
    case "lock":
      return c.on ? `${who} hung a lock on ${switchWords(switches, c.ids)}.` : `${who} took their lock off ${switchWords(switches, c.ids)}.`;
    case "toggle":
      // A button that springs back (reset, start a defrost) is announced when it is pressed, not when it lets go.
      return !c.on && (c.id === "reset" || c.id === "manualDefrost") ? null : `${who}: ${c.label}.`;
    case "lift":
      return c.on ? `${who} lifted the wires off a part.` : `${who} put the wires back on.`;
    case "setting":
      return `${who} changed a setting.`;
    case "hold":
      return c.on ? `${who} paused the ${noun}.` : `${who} started the ${noun} again.`;
    case "speed":
      return `${who} set the speed to ${c.speed}\u00d7.`;
  }
}

const sig = (e: LogEntry) => `${String(e.value)}|${e.span?.to ?? ""}|${e.when}`;

export function useCrew({ on, unit, call, tools, log, adopt, bench, noun, switches }: { readonly on: boolean; readonly unit: string; readonly call: number; readonly tools: readonly string[]; readonly log: readonly LogEntry[]; readonly adopt: (entries: readonly SharedEntry[], from: string) => boolean; readonly bench: BenchUnit; /** "furnace", "air handler". */ readonly noun: string; readonly switches: Switches }) {
  const room = useRoom();
  const live = on && room.status === "open" && room.me !== null;
  /** Which of the host's calls this is: the same call started again is a new unit. */
  const n = room.call?.n ?? 0;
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

  // Leaving the call takes this player's lock off the crew's unit. (Declared before the effect below, so on the way
  // out it runs first and that effect still has the line to send it on.)
  useEffect(() => () => bench.setLock([]), [bench]);

  // One unit for the whole crew (engine/bench.ts): this player's changes go out, a mate's come in, and a browser that
  // fell behind (a sheet was open, the tab was hidden, it joined late) is brought up by whoever is ahead.
  useEffect(() => {
    const me = roomNow().me?.id;
    if (!live || !me || n < 1) return;
    const here = { unit, call, n };
    let timer = 0;
    let sentAt = 0;
    // This player's own newest change, until it is sent (it is kept even if they make the repair in the meantime).
    let mine: SharedUnit | null = null;
    const sendUnit = () => {
      timer = 0;
      const u = mine ?? bench.unit();
      mine = null;
      if (!u || roomNow().crew.length < 2) return;
      sentAt = Date.now();
      sendRoom({ t: "unit", ...here, u: pack(u) });
    };
    const soon = (ms: number) => {
      if (!timer) timer = window.setTimeout(sendUnit, ms);
    };
    bench.share(
      me,
      (u) => {
        mine = u;
        soon(UNIT_SEND_AFTER);
      },
      // A lock stopped this player turning a switch on: they are told whose it is (their own needs no telling).
      (ids, by) => {
        const holder = roomNow().crew.find((m) => m.id !== me && by.includes(m.id));
        if (!holder) return;
        const name = playerName(holder);
        roomNote(holder.id, `${name}\u2019s lock is on ${switchWords(switches, ids)}. It stays off until ${name} takes it off.`);
        countAction("lock-held");
      },
    );
    const beat = () => {
      const c = bench.clock();
      // (Not from a hidden tab: its unit stands still, and every beat would have the crew send it the unit again.)
      if (c.fixed || c.paused || document.hidden || roomNow().crew.length < 2) return;
      sendRoom({ t: "beat", ...here, rev: c.rev, by: c.by, time: c.time });
    };
    const seen = () => {
      if (!document.hidden) beat();
    };
    document.addEventListener("visibilitychange", seen);
    const off = onRoom((e, from) => {
      if ((e.t !== "unit" && e.t !== "beat") || e.unit !== unit || e.call !== call || e.n !== n) return;
      const c = bench.clock();
      if (c.fixed) return;
      if (e.t === "beat") {
        // They are behind this player (an older unit, or the same one earlier in its run): send them this one, after a
        // short random wait so a whole crew doesn't answer at once.
        const behind = c.rev > e.rev || (c.rev === e.rev && c.by > e.by) || (c.rev === e.rev && c.by === e.by && !c.paused && !c.hold && c.time > e.time + sharedSlack(c.speed));
        if (behind && Date.now() - sentAt > 1200) soon(60 + Math.random() * 340);
        return;
      }
      const u = unpackUnit(e.u);
      const got = u ? bench.adoptUnit(u) : null;
      if (!u || !got) return;
      // Joining a call already under way brings the whole unit at once: there is nothing to call out.
      if (!got.newer || (c.rev === 0 && u.rev > 2)) return;
      const author = roomNow().crew.find((m) => m.id === u.by) ?? from;
      // (The last few: a lock, when there is one, is the last and so the one shown over the bench.)
      for (const change of got.changes.slice(-3)) {
        // (A lock is said of the player whose lock it is: one that came off because they left is not called out.)
        const who = change.kind === "lock" ? roomNow().crew.find((m) => m.id === change.who) : author;
        const text = who && who.id !== me ? changeWords(noun, playerName(who), change, switches) : null;
        if (who && text) roomNote(who.id, text);
      }
    });
    const first = window.setTimeout(beat, 400);
    const every = window.setInterval(beat, BEAT_EVERY);
    // Back from a sheet (the customer's call, the answer) or another tab: say where this unit is at once, so the crew
    // brings it up.
    let wasPaused = bench.clock().paused;
    const watch = window.setInterval(() => {
      const paused = bench.clock().paused;
      if (wasPaused && !paused) beat();
      wasPaused = paused;
    }, 300);
    return () => {
      // (Leaving the call took this player's lock off just before this, below: it is sent before the line goes quiet.)
      if (mine) {
        window.clearTimeout(timer);
        sendUnit();
      }
      off();
      document.removeEventListener("visibilitychange", seen);
      bench.share(null);
      window.clearTimeout(timer);
      window.clearTimeout(first);
      window.clearInterval(every);
      window.clearInterval(watch);
    };
  }, [bench, call, live, n, noun, switches, unit]);

  // A lock whose owner has left the room comes off: nobody is there to take it off.
  const present = room.crew.map((m) => m.id).join();
  useEffect(() => {
    if (live && present) bench.crewIs(present.split(","));
  }, [bench, live, present]);

  const mates = live ? room.crew.filter((m) => m.id !== room.me?.id) : [];
  return {
    live,
    mates,
    /** Whose reading this is, for the tag beside it. */
    tagOf: (from: string | undefined) => {
      const m = from ? room.crew.find((x) => x.id === from) : undefined;
      return from ? { name: m ? playerName(m) : "A mate", color: COLORS[m?.color ?? "brass"] } : null;
    },
    /** Who has a lock on a switch, for the tray: "Your lock", "Sam\u2019s lock", "2 locks". Null: none. */
    lockWords: (holders: readonly string[] | undefined): string | null => {
      if (!holders || holders.length === 0) return null;
      if (holders.length > 1) return `${holders.length} locks`;
      const m = room.crew.find((x) => x.id === holders[0]);
      return holders[0] === "me" ? "Your lock" : `${m ? playerName(m) : "A mate"}\u2019s lock`;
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
      <p className="mt-1 text-[12.5px] leading-snug text-[#a89c88]">One unit, your own meter. What anyone switches, the whole crew sees.</p>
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
    <p role="status" className="pointer-events-none fixed left-1/2 top-[4.5rem] z-[70] flex w-max max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-[1.35rem] border border-[rgba(194,160,90,0.6)] bg-[rgba(12,14,10,0.94)] py-1.5 pl-1.5 pr-4 text-[14px] font-semibold text-[#fff9ea] shadow-[0_12px_30px_-10px_rgba(0,0,0,0.9)]">
      {m ? <span className="shrink-0"><PlayerBadge player={m} size={26} /></span> : null}
      {/* (Two lines at most: whose lock is on a switch has to be read whole on a phone.) */}
      <span className="line-clamp-2 min-w-0 leading-snug">{newest.text}</span>
    </p>
  );
}
