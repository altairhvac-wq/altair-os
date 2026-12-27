"use client";

import { Check, Lock, type LucideIcon, Play, Power, Wrench, Zap, ZapOff, Gauge } from "lucide-react";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import type { AnyKit, Point } from "@/shared/lib/hvac-lab/kit";
import {
  type Away, type Hang, type LockEvent, type LockState, type LockStep, type Zone, BUS_SAFE, LOCK_START, lockDone, lockMissed, lockSteps, lockTurn, nextPair, nextStep, pairPoints, pairVolts,
} from "@/shared/lib/hvac-lab/lockout";
import { SWITCH_PICTURES } from "@/shared/lib/hvac-lab/switchPictures";
import styles from "./lab.module.css";
import type { Screen } from "./useBench";

/**
 * "Make it safe" (2026-12-24): lockout, tagout and proving your meter, done on the unit itself between the answer and
 * the repair. The panel takes the switch tray's place; the picture, the leads and the meter are the bench's own, and
 * every reading comes from the running unit. The rules are in shared/lib/hvac-lab/lockout.ts.
 */

/** What the panel has put the meter on: the proving unit, or two places on the unit. */
export type Held = { readonly on: "proving" } | { readonly on: "pair"; readonly red: Point; readonly black: Point; readonly a: string; readonly b?: string; readonly mode: string; readonly title: string };

/** 240 volts on a proving unit, as a meter shows it. */
const PROVING = 240.2;

/** The bench's screen with the panel's leads on it. */
export function heldScreen(kit: AnyKit, screen: Screen, parts: unknown, held: Held | null): Screen {
  if (!held) return screen;
  if (held.on === "proving") return { ...screen, mode: "volts", red: null, black: null, value: PROVING, unit: "V AC", note: "On the proving unit", danger: false };
  return { ...screen, mode: held.mode, red: held.red, black: held.black, value: pairVolts(kit, screen.s, parts, held, held.mode), unit: held.mode === "volts" ? "V AC" : "V DC", note: held.title, danger: false };
}

/** Guided: in the order it is done. On your own: mixed up, so the order is yours to know. */
const IN_ORDER = ["meter", "switch", "lock", "try", "bleed", "test"] as const;
const MIXED = ["lock", "test", "meter", "try", "switch", "bleed"] as const;
type Tile = (typeof IN_ORDER)[number];
const ICON: Readonly<Record<Tile, LucideIcon>> = { meter: Gauge, switch: Power, lock: Lock, try: Play, bleed: Zap, test: ZapOff };

const GUIDE: Readonly<Record<LockStep, string>> = {
  meter: "First, prove your meter on something you know is live.",
  switch: "Now turn it off.",
  lock: "Hang your lock and tag.",
  try: "Now try to start it.",
  bleed: "Get rid of the stored charge.",
  test: "Next",
  again: "Prove your meter once more.",
};

export function LockPanel({ kit, zone, screen, parts, guided, held, onHeld, onSwitch, onSpeed, onView, onAway, onLocked, onSound, onRepair, flipRef, mateLock = null }: {
  readonly kit: AnyKit; readonly zone: Zone; readonly screen: Screen; readonly parts: unknown; readonly guided: boolean;
  readonly held: Held | null; readonly onHeld: (h: Held | null) => void;
  readonly onSwitch: (id: string, on: boolean) => void; readonly onSpeed: (speed: number) => void; readonly onView: (view: string) => void;
  /** Walk over to a disconnect that isn't at the unit. */
  readonly onAway: () => void;
  readonly onLocked: () => void; readonly onSound: (cue: "touch" | "beep" | "correct") => void;
  /** Hands go in: the state of the lockout when they did. */
  readonly onRepair: (s: LockState) => void;
  /** The switch in the picture itself, for units that have one. */
  readonly flipRef: RefObject<(() => void) | null>;
  /** On a crew's shared unit, a mate's lock is on this disconnect too: what to say when this player tries to turn it on. */
  readonly mateLock?: string | null;
}) {
  const toggles = kit.toggles as readonly { readonly id: string; readonly on: (c: unknown) => boolean }[];
  const isOff = zone.off.every((id) => !toggles.find((t) => t.id === id)?.on(screen.controls));
  const [s, setS] = useState<LockState>(() => ({ ...LOCK_START, off: isOff }));
  const [said, setSaid] = useState<{ readonly text: string; readonly ok: boolean; readonly n: number }>({ text: "", ok: true, n: 0 });
  const [sure, setSure] = useState(false);
  // Kept beside the state so two quick taps never work from the same old copy.
  const now = useRef(s);

  const turn = useCallback(
    (e: LockEvent) => {
      const t = lockTurn(zone, now.current, e);
      now.current = t.state;
      setS(t.state);
      setSaid((x) => ({ text: t.say, ok: t.ok || (e.do === "bleed" && (e.volts ?? 0) > BUS_SAFE && t.state.locked), n: x.n + 1 }));
      setSure(false);
      onSound(nextStep(zone, t.state) === null && t.ok ? "correct" : e.do === "test" || e.do === "meter" ? "beep" : "touch");
      return t;
    },
    [onSound, zone],
  );

  const put = (pair: { readonly a: string; readonly b?: string }, mode: string, title: string) => {
    const at = pairPoints(kit, zone, pair);
    if (!at) return;
    onHeld({ on: "pair", ...at, a: pair.a, b: pair.b, mode, title });
    onView(at.red.view);
  };

  const press = (tile: Tile) => {
    switch (tile) {
      case "meter":
        onHeld({ on: "proving" });
        return void turn({ do: "meter" });
      case "switch": {
        // One lock for each person: with a mate's lock on it, it stays off whatever this player does.
        if (now.current.off && mateLock) {
          setSaid((x) => ({ text: mateLock, ok: false, n: x.n + 1 }));
          setSure(false);
          return onSound("touch");
        }
        const t = turn({ do: "switch", off: !now.current.off });
        if (zone.lock) onView(zone.lock.view);
        else onAway();
        if (t.ok) for (const id of zone.off) onSwitch(id, !t.state.off);
        return onHeld(null);
      }
      case "lock":
        if (zone.lock) onView(zone.lock.view);
        else onAway();
        onHeld(null);
        if (turn({ do: "lock" }).ok) onLocked();
        return;
      case "try":
        return void turn({ do: "try" });
      case "bleed": {
        const b = zone.bleed;
        if (b?.kind !== "bus") return void turn({ do: "bleed" });
        const v = pairVolts(kit, screen.s, parts, b, b.mode);
        if (!turn({ do: "bleed", volts: v }).ok && now.current.locked && !now.current.bled) {
          put(b, b.mode, "The board\u2019s DC bus");
          onSpeed(24);
        }
        return;
      }
      case "test": {
        const i = nextPair(zone, now.current);
        const pair = zone.pairs[i];
        put(pair, "volts", pair.words);
        return void turn({ do: "test", pair: i, volts: pairVolts(kit, screen.s, parts, pair) });
      }
    }
  };
  useEffect(() => {
    flipRef.current = () => press("switch");
    return () => { flipRef.current = null; };
  });

  // On a crew's shared unit a mate can throw this switch too. The steps follow the switch as it really stands: turned
  // back on, everything after it has to be done again. (With this player's lock on, nobody can turn it on.)
  useEffect(() => {
    if (isOff === now.current.off || now.current.locked) return;
    const id = window.setTimeout(() => {
      if (isOff === now.current.off || now.current.locked) return;
      const t = lockTurn(zone, now.current, { do: "switch", off: isOff });
      now.current = t.state;
      setS(t.state);
      setSaid((x) => ({ text: isOff ? "A crew mate turned it off." : "A crew mate turned it back on. Start again from the switch.", ok: isOff, n: x.n + 1 }));
      setSure(false);
    }, 400);
    return () => window.clearTimeout(id);
  }, [isOff, zone]);

  // The board's bus really runs down on the meter: the step is done when it gets there.
  const bus = zone.bleed?.kind === "bus" ? zone.bleed : null;
  const draining = Boolean(bus && held?.on === "pair" && held.mode === bus.mode && held.a === bus.a && s.off && s.locked && !s.bled);
  const busVolts = bus && draining ? pairVolts(kit, screen.s, parts, bus, bus.mode) : null;
  const drained = busVolts !== null && busVolts <= BUS_SAFE;
  useEffect(() => {
    if (!drained || busVolts === null) return;
    const id = window.setTimeout(() => {
      if (turn({ do: "bleed", volts: busVolts }).ok) onSpeed(4);
    }, 0);
    return () => window.clearTimeout(id);
  }, [busVolts, drained, onSpeed, turn]);

  // Leads put on by hand count the same: the pair is recognized either way round.
  const a = screen.red?.spot.kind === "terminal" ? screen.red.spot.node : null;
  const b = screen.black?.spot.kind === "terminal" ? screen.black.spot.node : null;
  const byHand = !held && screen.mode === "volts" && a && b ? zone.pairs.findIndex((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a)) : -1;
  // The unit moves on several times a second: the reading is taken from the newest moment, a beat after the leads land.
  const latest = useRef({ s: screen.s, parts });
  useEffect(() => { latest.current = { s: screen.s, parts }; });
  useEffect(() => {
    if (byHand < 0) return;
    const id = window.setTimeout(() => {
      if (now.current.dead[byHand] !== undefined) return;
      turn({ do: "test", pair: byHand, volts: pairVolts(kit, latest.current.s, latest.current.parts, zone.pairs[byHand]) });
    }, 250);
    return () => window.clearTimeout(id);
  }, [byHand, isOff, kit, turn, zone.pairs]);

  const next = nextStep(zone, s);
  const glow: Tile | null = !guided || next === null ? null : next === "again" ? "meter" : next;
  const deadCount = Object.keys(s.dead).length;
  const tiles: Readonly<Record<Tile, { readonly name: string; readonly state: string; readonly done: boolean }>> = {
    meter: { name: s.before && !s.after && deadCount === zone.pairs.length ? "Prove again" : "Prove meter", state: s.after ? "Proven twice" : s.before ? "Proven once" : "Proving unit", done: s.after },
    switch: { name: zone.short, state: s.off ? "Off" : "On", done: s.off },
    lock: { name: "Lock + tag", state: s.locked ? "On" : "Not on", done: s.locked },
    try: { name: "Try to start", state: s.tried ? "Won\u2019t start" : "Call for it", done: s.tried },
    bleed: {
      name: zone.bleed?.kind === "capacitor" ? "Discharge" : zone.bleed?.kind === "drive" ? "Wait" : "Drain",
      state: s.bled ? "Done" : busVolts !== null ? `${Math.round(busVolts)} V DC` : zone.bleed?.kind === "capacitor" ? "Capacitor" : zone.bleed?.kind === "drive" ? "Drive\u2019s label" : "DC bus", done: s.bled,
    },
    test: { name: "Test it dead", state: `${deadCount} of ${zone.pairs.length}`, done: deadCount === zone.pairs.length },
  };
  const go = () => {
    if (next === null || sure) return onRepair(now.current);
    setSure(true);
    setSaid((x) => ({ text: `Not safe yet: you still have to ${lockMissed(zone, now.current)[0]}. Tap again to go in anyway.`, ok: false, n: x.n + 1 }));
  };
  return (
    <section className={styles.lockPanel} aria-label="Make it safe">
      <div className={styles.lockHead}>
        <b>Make it safe</b>
        <span className={styles.lockBar} role="progressbar" aria-label="Lockout steps" aria-valuemin={0} aria-valuemax={lockSteps(zone)} aria-valuenow={lockDone(zone, s)}>
          <i style={{ width: `${(lockDone(zone, s) / lockSteps(zone)) * 100}%` }} />
        </span>
      </div>
      <p key={said.n} className={`${styles.lockSaid} ${said.ok ? "" : styles.lockNo}`} aria-live="polite">
        {said.text || (guided ? "" : "Make it safe before your hands go in. You pick the order.")} {guided && next && said.ok && !draining ? <strong>{next === "test" ? `Next: ${zone.pairs[nextPair(zone, s)].words}.` : GUIDE[next]}</strong> : null}
      </p>
      <div className={styles.lockTiles}>
        {(guided ? IN_ORDER : MIXED).filter((t) => t !== "bleed" || zone.bleed).map((t) => {
          const Icon = tiles[t].done ? Check : ICON[t];
          return (
            <button key={t} type="button" data-lock={t} className={`${tiles[t].done ? styles.lockOk : ""} ${glow === t ? styles.lockNext : ""}`} onClick={() => press(t)}>
              <Icon aria-hidden="true" size={17} />
              <span><b>{tiles[t].name}</b><small>{tiles[t].state}</small></span>
            </button>
          );
        })}
        <button type="button" className={`${next === null ? styles.lockGo : ""} ${zone.bleed ? styles.lockWide : ""}`} onClick={go} data-lock="repair">
          <Wrench aria-hidden="true" size={17} />
          <span><b>{next !== null && sure ? "Go in anyway" : "Make the repair"}</b></span>
        </button>
      </div>
    </section>
  );
}

const pct = (v: number) => `${v * 100}%`;

/** The switch as it stands: its off position laid over the picture while it is off. */
export function SwitchNow({ kit, view, controls }: { readonly kit: AnyKit; readonly view: string; readonly controls: unknown }) {
  const toggles = kit.toggles as readonly { readonly id: string; readonly on: (c: unknown) => boolean }[];
  return (SWITCH_PICTURES[kit.id] ?? []).filter((p) => p.view === view && Boolean(p.on) === Boolean(toggles.find((t) => t.id === p.toggle)?.on(controls))).map((p) => (
    // eslint-disable-next-line @next/next/no-img-element -- a cut-out laid on the zoomed picture
    <img key={p.src} src={p.src} alt="" draggable={false} className={styles.switchNow} style={{ left: pct(p.x), top: pct(p.y), width: pct(p.w), height: pct(p.h) }} />
  ));
}

/** The lock and tag, hanging by the shackle. The picture's own frame: 0.1 m wide, the hole 11.54% down. */
export function LockAndTag({ at, faint, whose = "Your lock", beside = false }: { readonly at: Hang; /** Seen through while the leads are on the same picture. */ readonly faint: boolean; /** Whose it is, on a crew's shared unit: "Sam’s lock". */ readonly whose?: string; /** A second lock on the same switch hangs beside the first. */ readonly beside?: boolean }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- a cut-out laid on the zoomed picture
    <img src={`/marketing/hvac-lab/off/${at.clip ? "lock-clip" : "lock"}.webp`} alt={`${whose} and danger tag on the switch`} draggable={false} className={`${styles.lockTag} ${faint ? styles.lockFaint : ""}`} style={{ left: pct(at.x + (beside ? at.w * 0.55 : 0)), top: pct(at.y), width: pct(at.w) }} />
  );
}

/** The disconnect away from the unit, over the unit's own picture: you walked to it. */
export function AwayView({ away, off, locked, onBack }: { readonly away: Away; readonly off: boolean; readonly locked: boolean; readonly onBack: () => void }) {
  const { look } = away;
  const wide = `(${look.k} * min(100cqw, ${100 * away.aspect}cqh))`;
  return (
    <div className={styles.away} role="group" aria-label={away.name} data-away>
      <div className={styles.awayPicture} style={{ aspectRatio: away.aspect, width: `calc${wide}`, left: `calc(50cqw - ${look.x} * ${wide})`, top: `calc(50cqh - ${look.y / away.aspect} * ${wide})` }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- drawn at its own zoom, already sized */}
        <img src={`${away.picture}-3520.webp`} alt={`${away.alt}, ${off ? "off" : "on"}`} draggable={false} className={styles.awayWhole} />
        {off ? (
          // eslint-disable-next-line @next/next/no-img-element -- a cut-out laid on the picture
          <img src={away.off.src} alt="" draggable={false} className={styles.switchNow} style={{ left: pct(away.off.x), top: pct(away.off.y), width: pct(away.off.w), height: pct(away.off.h) }} />
        ) : null}
        {locked ? <LockAndTag at={{ ...away.lock, view: "" }} faint={false} /> : null}
      </div>
      <b className={styles.awayName}>{away.name}</b>
      <button type="button" className={styles.awayBack} onClick={onBack}>{away.back}</button>
    </div>
  );
}

/** The picture close up: on the lock's place, or on the two leads. */
export function lockClose(zone: Zone, held: Held | null, view: string): { readonly x: number; readonly y: number; readonly k: number; readonly key: string } | null {
  if (held?.on === "pair" && held.red.view === view) {
    const { red, black } = held;
    const far = Math.max(Math.abs(red.x - black.x), Math.abs(red.y - black.y), 0.05);
    return { x: (red.x + black.x) / 2, y: (red.y + black.y) / 2 + 0.04, k: Math.min(2.2, Math.max(1, 0.5 / far)), key: `pair/${red.id}/${black.id}` };
  }
  const l = zone.lock;
  return l && l.view === view ? { ...(l.look ?? { x: l.x, y: l.y + l.w * 1.05, k: Math.min(8, Math.max(1.35, 0.3 / l.w)) }), key: `lock/${view}` } : null;
}

/** Everything the lockout is about to show, fetched while the answer is being read. */
export function fetchLockPictures(kit: AnyKit, zone: Zone) {
  const picture = (view: string) => `${(kit.views.find((v: { id: string }) => v.id === view) as { picture?: string } | undefined)?.picture ?? `${kit.pictures}/${view}`}.webp`;
  const views = new Set([zone.lock?.view, ...zone.pairs.map((p) => pairPoints(kit, zone, p)?.red.view)]);
  const away = zone.away ? [`${zone.away.picture}-3520.webp`, zone.away.off.src, "/marketing/hvac-lab/off/lock-clip.webp"] : [];
  const lock = zone.lock ? [`/marketing/hvac-lab/off/${zone.lock.clip ? "lock-clip" : "lock"}.webp`] : [];
  for (const src of [...lock, ...away, ...(SWITCH_PICTURES[kit.id] ?? []).map((p) => p.src), ...[...views].flatMap((v) => (v ? [picture(v)] : []))]) new window.Image().src = src;
}
