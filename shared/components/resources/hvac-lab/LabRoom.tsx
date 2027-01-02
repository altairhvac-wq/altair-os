"use client";

import { DoorOpen, Play, Radio, Users } from "lucide-react";
import { useEffect, useState } from "react";
import type { AnyKit } from "@/shared/lib/hvac-lab/kit";
import { playerName } from "@/shared/lib/hvac-lab/player";
import { CREW_MAX, KEY_LENGTH, cleanRoomKey, isRoomKey, newRoomKey } from "@/shared/lib/hvac-lab/room";
import { ShareRow } from "./LabShare";
import { PlayerBadge, usePlayer } from "./PlayerBadge";
import { countAction, labLink } from "./labActions";
import { type RoomStatus, claimRoom, inRoom, isHost, leaveRoom, openRoom, retryRoom, showMe, useRoom } from "./roomClient";

/**
 * The room (2026-12-26): make one and hand out its key, or type a key to join. The host picks the unit, and the call
 * if they want a certain one (2026-12-27: a teacher or a lead wants the capacitor call, not a draw), and starts it; it
 * opens for everyone in the room. The list shows what the customer says, never the answer.
 */

const ring = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#f2d58a] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b0d0b]";
/** What the room says about itself, in the player's words: never a silent wait (2027-01-02). */
function roomWords(status: RoomStatus, crew: number): string {
  switch (status) {
    case "joining":
      return "Connecting to the room\u2026";
    case "failed":
      return "Unable to connect. Still trying. Check your internet connection.";
    case "reconnecting":
      return "Connection lost. Reconnecting\u2026";
    case "empty":
      return "Nobody is in this room right now. Check the key with whoever invited you. If it is right, wait here: you are let in the moment someone arrives.";
    case "full":
      return `This room is full (${CREW_MAX} of ${CREW_MAX}). You are let in when someone leaves.`;
    default:
      return crew < 2 ? "Nobody else is here yet. Give someone the key or the link." : `${crew} of ${CREW_MAX} in the room.`;
  }
}
type UnitName = { readonly id: string; readonly name: string; readonly image: string; readonly ready: boolean };

export function LabRoom({ units, kits, hints, onHints, onStart, onCard }: {
  readonly units: readonly UnitName[];
  readonly kits: Readonly<Record<string, AnyKit>>;
  readonly hints: boolean;
  readonly onHints: (on: boolean) => void;
  /** The host starts a call on this unit: the one they picked, or (0) one drawn the way calls come in. */
  readonly onStart: (unit: string, call: number) => void;
  /** Opens the player's own card (to pick a call sign). */
  readonly onCard: () => void;
}) {
  const room = useRoom();
  const player = usePlayer();
  const [typed, setTyped] = useState("");
  const ready = units.filter((u) => u.ready);
  const [unit, setUnit] = useState(() => (ready.some((u) => u.id === player.last) ? player.last : (ready[0]?.id ?? "furnace")));
  // The call the host picked for this unit; 0 is "any call".
  const [call, setCall] = useState(0);
  // Who hosts is only known once this browser has heard who else is here, and a player who just joined can see
  // themselves a moment before they see the host. The host's panel waits that moment out, so a guest is never shown
  // "Pick the unit and start" for a blink (seen on the live site, 2026-12-27).
  const [steadyIn, setSteadyIn] = useState<string | null>(null);
  const opened = room.status === "open" ? room.key : null;
  useEffect(() => {
    if (!opened) return;
    const id = window.setTimeout(() => setSteadyIn(opened), 1200);
    return () => window.clearTimeout(id);
  }, [opened]);
  const steady = opened !== null && steadyIn === opened;
  // The crew sees a call sign or badge changed while in the room.
  useEffect(() => {
    showMe(player);
  }, [player]);

  const make = () => {
    countAction("room-made");
    void openRoom(newRoomKey(), "make");
  };
  const join = () => {
    if (!isRoomKey(typed)) return;
    countAction("room-joined");
    void openRoom(typed, "join");
  };
  const panel = "rounded-2xl border border-[rgba(230,227,220,0.14)] p-4 sm:p-5";
  const gold = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#e2c27e] to-[#b8954a] px-5 text-[15.5px] font-semibold text-[#14120e] hover:brightness-110 disabled:opacity-50 ${ring}`;

  if (!room.key) {
    return (
      <div className="mx-auto grid w-full max-w-3xl gap-4 px-3 pb-12 pt-4 sm:px-6 sm:pt-8">
        <div className="text-center">
          <h2 className="text-[1.5rem] font-semibold text-[#f7f3ea] sm:text-[1.75rem]">Work a call together</h2>
          <p className="mx-auto mt-1.5 max-w-xl text-[15px] leading-snug text-[#c9bfae]">Everyone gets the same unit with the same problem, each on their own screen. Every reading anyone takes lands in everyone{"\u2019"}s notebook, so you can split it up the way two techs would.</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <section className={panel}>
            <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#f7f3ea]">
              <Radio aria-hidden="true" className="h-5 w-5 text-[#d4af58]" /> Make a room
            </h3>
            <p className="mb-3 mt-1 text-[14px] leading-snug text-[#c9bfae]">You get a key to hand out, and you pick the calls.</p>
            <button type="button" onClick={make} data-cta="lab-room-make" className={`${gold} w-full`}>
              Make a room
            </button>
          </section>
          <section className={panel}>
            <h3 className="flex items-center gap-2 text-[16px] font-semibold text-[#f7f3ea]">
              <DoorOpen aria-hidden="true" className="h-5 w-5 text-[#d4af58]" /> Join with a key
            </h3>
            <label htmlFor="lab-room-key" className="mb-1.5 mt-1 block text-[14px] leading-snug text-[#c9bfae]">
              Type the {KEY_LENGTH} letters someone gave you.
            </label>
            <form onSubmit={(e) => { e.preventDefault(); join(); }} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
              <input id="lab-room-key" value={typed} onChange={(e) => setTyped(cleanRoomKey(e.target.value))} inputMode="text" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={KEY_LENGTH + 3} placeholder="K7X9Q" className={`min-h-12 w-full rounded-xl border border-[rgba(230,227,220,0.22)] bg-[rgba(8,9,7,0.6)] px-3 text-center text-[20px] font-semibold tracking-[0.3em] text-[#f7f3ea] placeholder:text-[#5f584c] ${ring}`} />
              <button type="submit" disabled={!isRoomKey(typed)} data-cta="lab-room-join" className={gold}>
                Join
              </button>
            </form>
          </section>
        </div>
        <CallSign onCard={onCard} />
      </div>
    );
  }

  const host = isHost(room);
  const hostMate = room.crew[0];
  const kit = kits[unit];
  return (
    <div className="mx-auto grid w-full max-w-5xl items-start gap-4 px-3 pb-12 pt-4 sm:px-6 sm:pt-6 lg:grid-cols-2">
      <section className={`${panel} text-center`}>
        <p className="text-[12.5px] font-semibold uppercase tracking-[0.18em] text-[#a89c88]">Room key</p>
        <p className="mt-1 select-all text-[2.9rem] font-semibold leading-none tracking-[0.2em] text-[#f7f3ea]" aria-label={`Room key ${[...room.key].join(" ")}`}>
          {room.key}
        </p>
        <p className="mb-3 mt-2 text-[14px] leading-snug text-[#c9bfae]" role="status" data-room-status={room.status}>
          {roomWords(room.status, room.crew.length)}
        </p>
        {room.status === "failed" ? (
          <button type="button" onClick={() => void retryRoom()} data-cta="lab-room-retry" className={`${gold} mb-3`}>
            Try again
          </button>
        ) : null}
        {room.status === "empty" ? (
          <button type="button" onClick={claimRoom} data-cta="lab-room-claim" className={`${gold} mb-3`}>
            Open this room myself
          </button>
        ) : null}
        {inRoom(room) ? (
          <div className="text-left">
            <ShareRow action="room-made" url={labLink({ join: room.key })} subject="Work a call with me in the Altair HVAC Lab" text={`Work a service call with me in the Altair HVAC Lab. Room key ${room.key}.`} />
          </div>
        ) : null}
        <button type="button" onClick={() => void leaveRoom()} data-cta="lab-room-leave" className={`mt-1 inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-[14px] font-semibold text-[#f2d58a] hover:text-[#f7f3ea] ${ring}`}>
          <DoorOpen aria-hidden="true" className="h-[18px] w-[18px]" /> Leave the room
        </button>
      </section>

      <div className="grid gap-4">
        <section className={panel} aria-labelledby="lab-room-crew">
          <h3 id="lab-room-crew" className="flex items-center gap-2 text-[16px] font-semibold text-[#f7f3ea]">
            <Users aria-hidden="true" className="h-5 w-5 text-[#d4af58]" /> The crew
          </h3>
          <ul className="mt-2.5 grid gap-2">
            {room.crew.map((m, i) => (
              <li key={m.id} className="flex items-center gap-3">
                <PlayerBadge player={m} size={38} />
                <span className="min-w-0 flex-1 truncate text-[15.5px] font-semibold text-[#f7f3ea]">
                  {playerName(m)}
                  {m.id === room.me?.id ? <span className="font-medium text-[#a89c88]"> (you)</span> : null}
                </span>
                {i === 0 ? <span className="rounded-full bg-[#d4af58]/20 px-2.5 py-0.5 text-[12px] font-bold text-[#e2c27e]">Picks the call</span> : null}
              </li>
            ))}
            {room.crew.length === 0 ? <li className="text-[14px] text-[#a89c88]">{room.status === "empty" ? "Nobody yet." : "\u2026"}</li> : null}
          </ul>
        </section>

        {room.status !== "open" || !steady ? null : host ? (
          <section className={panel} aria-labelledby="lab-room-start">
            <h3 id="lab-room-start" className="text-[16px] font-semibold text-[#f7f3ea]">
              Pick the unit and start
            </h3>
            <ul role="radiogroup" aria-label="Unit" className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
              {ready.map((u) => (
                <li key={u.id}>
                  <button type="button" role="radio" aria-checked={unit === u.id} onClick={() => { setUnit(u.id); setCall(0); }} className={`min-h-11 w-full rounded-lg border px-2 text-[13.5px] font-semibold leading-tight ${ring} ${unit === u.id ? "border-[#d4af58] bg-[#d4af58]/15 text-[#f7f3ea]" : "border-[rgba(230,227,220,0.16)] text-[#c9bfae] hover:border-[rgba(230,227,220,0.4)]"}`}>
                    {u.name}
                  </button>
                </li>
              ))}
            </ul>
            {kit ? (
              <label className="mt-3 block text-[13.5px] font-semibold text-[#c9bfae]">
                Which call
                <select value={call} onChange={(e) => setCall(Number(e.target.value))} data-cta="lab-room-call" className={`mt-1 block min-h-11 w-full rounded-lg border border-[rgba(230,227,220,0.22)] bg-[#14120e] px-2.5 text-[14.5px] font-medium text-[#f7f3ea] ${ring}`}>
                  <option value={0}>Any call, the way they come in</option>
                  {(kit.faults as readonly { readonly id: string }[])
                    .map((f) => ({ n: kit.callNumber(f.id), said: String(kit.complaint(f as never)) }))
                    .sort((a, b) => a.n - b.n)
                    .map((c) => (
                      <option key={c.n} value={c.n}>
                        Call {c.n}: {c.said.length > 64 ? `${c.said.slice(0, 62).trimEnd()}\u2026` : c.said}
                      </option>
                    ))}
                </select>
              </label>
            ) : null}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <button type="button" role="switch" aria-checked={hints} onClick={() => onHints(!hints)} className={`inline-flex min-h-10 items-center gap-2 rounded-lg px-1 text-[13.5px] text-[#c9bfae] ${ring}`}>
                Hints for the crew
                <span className={`relative h-5 w-9 rounded-full transition-colors ${hints ? "bg-[#d4af58]" : "bg-[rgba(230,227,220,0.22)]"}`}>
                  <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-[#14120e] transition-[left] ${hints ? "left-[18px]" : "left-0.5"}`} />
                </span>
                <span className="w-6 text-left font-semibold text-[#f7f3ea]">{hints ? "On" : "Off"}</span>
              </button>
              <button type="button" onClick={() => onStart(unit, call)} disabled={!kit} data-cta="lab-room-start" className={gold}>
                <Play aria-hidden="true" className="h-5 w-5 fill-current" /> {room.call ? "Start another call" : "Start the call"}
              </button>
            </div>
            <p className="mt-2 text-[13px] leading-snug text-[#a89c88]">{room.crew.length < 2 ? "You can start now; anyone who joins drops into the same call." : "It opens for everyone in the room."}</p>
          </section>
        ) : (
          <section className={panel}>
            <h3 className="text-[16px] font-semibold text-[#f7f3ea]">{hostMate ? `${playerName(hostMate)} picks the call` : "Waiting for the host"}</h3>
            <p className="mt-1 text-[14px] leading-snug text-[#c9bfae]">It opens here the moment they start it. Nothing for you to do but be ready.</p>
          </section>
        )}
        <CallSign onCard={onCard} />
      </div>
    </div>
  );
}

/** A nudge to pick a call sign, for a player the crew would only see as "Tech". */
function CallSign({ onCard }: { readonly onCard: () => void }) {
  const player = usePlayer();
  if (player.name) return null;
  return (
    <p className="text-center text-[14px] text-[#c9bfae]">
      The crew will see you as {"\u201c"}Tech{"\u201d"}.{" "}
      <button type="button" onClick={onCard} className={`font-semibold text-[#e2c27e] underline-offset-4 hover:underline ${ring}`}>
        Pick a call sign
      </button>
    </p>
  );
}
