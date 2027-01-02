/**
 * Playing a call together (owner 2026-12-26: "some multi player ways with an invite key and they can both drop into the
 * trouble shooting together"). One player makes a room and gets a five-letter key; anyone with the key joins. The host
 * starts a call and it opens for the whole crew: one unit with one fault, each player on their own screen with their
 * own meter. What anyone switches, everyone's unit does, and a lock one player hangs holds that switch off for all of
 * them (engine/bench.ts, "one unit, shared by a crew"). Every reading
 * anyone takes goes into everyone's notebook and counts as proof for all of them, so a crew can split the work the way
 * two techs would (one on line voltage, one on the low voltage side).
 *
 * How it travels: a passing message between the browsers in the room. Nothing is stored anywhere, there is no account,
 * and a call sign or a key is never written to analytics.
 *
 * Everything that arrives comes from someone else's browser, so every message is checked here before it is used: its
 * shape, its sizes, and that it names things that exist. What is said between players is picked from a fixed list;
 * nobody can type words onto another player's screen (the Lab is used in classrooms).
 *
 * Pure module.
 */
import type { SharedEntry, SharedUnit } from "@/shared/lib/hvac-lab/engine/bench";
import { BADGES, type BadgeId, COLORS, type ColorId, cleanName, nameAllowed } from "@/shared/lib/hvac-lab/player";

// ------------------------------------------------------------------ the key
/** No I, L, O, 0 or 1: a key is read out loud across a shop and typed on a phone. */
export const KEY_LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const KEY_LENGTH = 5;
export function newRoomKey(random: () => number = Math.random): string {
  let key = "";
  for (let i = 0; i < KEY_LENGTH; i += 1) key += KEY_LETTERS[Math.floor(random() * KEY_LETTERS.length) % KEY_LETTERS.length];
  return key;
}
/** What was typed or came in a link, as a key: upper case, only the key's own letters, at most five. */
export const cleanRoomKey = (raw: string): string => [...raw.toUpperCase()].filter((c) => KEY_LETTERS.includes(c)).join("").slice(0, KEY_LENGTH);
export const isRoomKey = (key: string): boolean => key.length === KEY_LENGTH && cleanRoomKey(key) === key;
export const roomChannel = (key: string): string => `altair-lab-room-${key}`;

// ------------------------------------------------------------------ the crew
export const CREW_MAX = 4;
export type Mate = { readonly id: string; readonly name: string; readonly badge: BadgeId; readonly color: ColorId; /** When they joined (their own clock): the earliest is the host. */ readonly at: number };
export const newMateId = (random: () => number = Math.random): string => Array.from({ length: 10 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[Math.floor(random() * 36) % 36]).join("");

export function readMate(raw: unknown): Mate | null {
  if (!raw || typeof raw !== "object") return null;
  const x = raw as Partial<Record<keyof Mate, unknown>>;
  if (typeof x.id !== "string" || !/^[a-z0-9]{10}$/.test(x.id)) return null;
  if (typeof x.at !== "number" || !Number.isFinite(x.at) || x.at < 0) return null;
  const name = typeof x.name === "string" ? cleanName(x.name).trim() : "";
  return {
    id: x.id,
    name: nameAllowed(name) ? name : "",
    badge: (BADGES as readonly unknown[]).includes(x.badge) ? (x.badge as BadgeId) : "wrench",
    color: typeof x.color === "string" && x.color in COLORS ? (x.color as ColorId) : "brass",
    at: x.at,
  };
}
/** Everyone who is in the room's line, one line each, in the order they joined (more than a crew when it is full). */
export function everyoneOf(present: readonly unknown[]): readonly Mate[] {
  const seen = new Map<string, Mate>();
  for (const raw of present) {
    const m = readMate(raw);
    if (m && (!seen.has(m.id) || m.at < (seen.get(m.id) as Mate).at)) seen.set(m.id, m);
  }
  return [...seen.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}
/** The crew: the first four to join. */
export const crewOf = (present: readonly unknown[]): readonly Mate[] => everyoneOf(present).slice(0, CREW_MAX);
export const hostOf = (crew: readonly Mate[]): Mate | null => crew[0] ?? null;
/**
 * When a player who is joining counts as having joined: after everyone already there, whatever their own clock says.
 * Two devices' clocks are never the same; a phone a minute behind used to be taken for the first in the room, so it
 * was handed the host's seat and never got the call the real host had started (found on the live site, 2027-01-02).
 */
export const joinAt = (now: number, others: readonly Mate[]): number => others.reduce((at, m) => Math.max(at, m.at + 1), now);

// ------------------------------------------------------------------ a room kept across a reload
/**
 * What a browser tab keeps of the room it is in, so a reload (or a phone that threw the page away) comes back as the
 * same player, in the same seat, on the same call. Kept for the tab only, and never for long.
 */
export type SavedRoom = { readonly key: string; readonly id: string; readonly at: number; /** This player made the room. */ readonly made: boolean; readonly call: RoomCall | null; readonly savedAt: number };
/** How long after the tab was last in the room a reload still comes back to it. Longer ago than this, it was left. */
export const SAVED_ROOM_MS = 10 * 60 * 1000;
export function readSavedRoom(raw: unknown, now: number): SavedRoom | null {
  if (!raw || typeof raw !== "object") return null;
  const x = raw as Partial<Record<keyof SavedRoom, unknown>>;
  if (typeof x.key !== "string" || !isRoomKey(x.key)) return null;
  if (typeof x.id !== "string" || !/^[a-z0-9]{10}$/.test(x.id)) return null;
  if (typeof x.at !== "number" || !Number.isFinite(x.at) || x.at < 0) return null;
  if (typeof x.savedAt !== "number" || !Number.isFinite(x.savedAt) || now - x.savedAt > SAVED_ROOM_MS || x.savedAt - now > 60000) return null;
  const e = x.call ? readEvent({ t: "call", ...(x.call as object) }) : null;
  const call = e && e.t === "call" ? { unit: e.unit, call: e.call, hints: e.hints, n: e.n } : null;
  return { key: x.key, id: x.id, at: x.at, made: x.made === true, call, savedAt: x.savedAt };
}

// ------------------------------------------------------------------ what can be said
/** Picked from a list, never typed: what one tech says to another across a unit. */
export const SAYINGS = [
  "I\u2019ll take line voltage.",
  "I\u2019ll take the low voltage side.",
  "Look at my last reading.",
  "Kill the power first.",
  "Run it again and watch.",
  "I think I\u2019ve got it.",
  "Good catch.",
  "Hold on, wait for me.",
] as const;

// ------------------------------------------------------------------ the messages
/** The host's "this is the call": the unit and the call's number there (never the fault's name). */
export type RoomCall = { readonly unit: string; readonly call: number; readonly hints: boolean; /** Counts up with each call the host starts. */ readonly n: number };
export type RoomEvent =
  | ({ readonly t: "call" } & RoomCall)
  | { readonly t: "readings"; readonly unit: string; readonly call: number; readonly list: readonly string[] }
  /** The crew's unit as the sender has it, packed: sent when they change it, or to bring up a mate who is behind. */
  | { readonly t: "unit"; readonly unit: string; readonly call: number; readonly n: number; readonly u: string }
  /** "This is where my unit is": its change count, who made the newest change, and its own clock. */
  | { readonly t: "beat"; readonly unit: string; readonly call: number; readonly n: number; readonly rev: number; readonly by: string; readonly time: number }
  | { readonly t: "said"; readonly i: number }
  | { readonly t: "picked"; readonly right: boolean; readonly proven: boolean };

export const READINGS_MAX = 6;
/** One reading's evidence, packed: a real one is a few thousand characters. */
export const ENTRY_MAX = 24000;
/** A unit's whole state, packed: a real one is one or two thousand characters. */
export const UNIT_MAX = 40000;

const int = (n: unknown, min: number, max: number): n is number => typeof n === "number" && Number.isInteger(n) && n >= min && n <= max;
const unitId = (u: unknown): u is string => typeof u === "string" && /^[a-z]{2,10}$/.test(u);
/** Who made a change: a mate's id, or nobody yet. */
const author = (a: unknown): a is string => typeof a === "string" && /^([a-z0-9]{10})?$/.test(a);

/** A message as it arrived, checked. Null: not one of ours, or not well made. */
export function readEvent(raw: unknown): RoomEvent | null {
  if (!raw || typeof raw !== "object") return null;
  const x = raw as Record<string, unknown>;
  switch (x.t) {
    case "call":
      return unitId(x.unit) && int(x.call, 1, 500) && typeof x.hints === "boolean" && int(x.n, 1, 100000) ? { t: "call", unit: x.unit, call: x.call, hints: x.hints, n: x.n } : null;
    case "readings":
      return unitId(x.unit) && int(x.call, 1, 500) && Array.isArray(x.list) && x.list.length >= 1 && x.list.length <= READINGS_MAX && x.list.every((s) => typeof s === "string" && s.length <= ENTRY_MAX)
        ? { t: "readings", unit: x.unit, call: x.call, list: x.list as string[] }
        : null;
    case "unit":
      return unitId(x.unit) && int(x.call, 1, 500) && int(x.n, 1, 100000) && typeof x.u === "string" && x.u.length <= UNIT_MAX ? { t: "unit", unit: x.unit, call: x.call, n: x.n, u: x.u } : null;
    case "beat":
      return unitId(x.unit) && int(x.call, 1, 500) && int(x.n, 1, 100000) && int(x.rev, 0, 1000000) && author(x.by) && typeof x.time === "number" && Number.isFinite(x.time) && x.time >= 0
        ? { t: "beat", unit: x.unit, call: x.call, n: x.n, rev: x.rev, by: x.by, time: x.time }
        : null;
    case "said":
      return int(x.i, 0, SAYINGS.length - 1) ? { t: "said", i: x.i } : null;
    case "picked":
      return typeof x.right === "boolean" && typeof x.proven === "boolean" ? { t: "picked", right: x.right, proven: x.proven } : null;
    default:
      return null;
  }
}

// ------------------------------------------------------------------ a reading on the wire
/** JSON, with the numbers JSON can't carry (an open circuit reads infinity) kept. */
export const pack = (value: unknown): string => JSON.stringify(value, (_key, v: unknown) => (typeof v === "number" && !Number.isFinite(v) ? { $n: String(v) } : v));
export const unpack = (text: string): unknown =>
  JSON.parse(text, (_key, v: unknown) => {
    if (v && typeof v === "object" && !Array.isArray(v)) {
      const keys = Object.keys(v);
      const n = (v as { $n?: unknown }).$n;
      if (keys.length === 1 && typeof n === "string" && /^(Infinity|-Infinity|NaN)$/.test(n)) return Number(n);
    }
    return v;
  });

const text = (s: unknown, max: number): s is string => typeof s === "string" && s.length <= max;
const num = (n: unknown): n is number => typeof n === "number" && !Number.isNaN(n);
/** How long the leads stayed on and what they saw: only its own fields, each a number. Undefined: none. Null: not well made. */
function readSpan(raw: unknown): SharedEntry["span"] | null | undefined {
  if (raw === undefined) return undefined;
  if (!raw || typeof raw !== "object") return null;
  const x = raw as Record<string, unknown>;
  if (!num(x.from) || !num(x.to) || !num(x.min) || !num(x.max)) return null;
  if (x.last !== undefined && !num(x.last)) return null;
  if (x.since !== undefined && !num(x.since)) return null;
  const held = x.held as { value?: unknown; age?: unknown } | undefined;
  if (held !== undefined && (!held || typeof held !== "object" || !num(held.value) || !num(held.age))) return null;
  return { from: x.from, to: x.to, min: x.min, max: x.max, ...(x.last === undefined ? {} : { last: x.last }), ...(x.since === undefined ? {} : { since: x.since }), ...(held ? { held: { value: held.value as number, age: held.age as number } } : {}) };
}
/**
 * A crew mate's reading, unpacked and checked for shape: a tool this unit has, a value that is a number or a short line
 * of words, a scene with an age, controls with their lifted wires. Whether it makes sense as evidence is the bench's to
 * say (engine/bench.ts adoptBench grades it and drops it if it can't).
 */
export function unpackEntry(packed: string, tools: readonly string[]): SharedEntry | null {
  if (packed.length > ENTRY_MAX) return null;
  let raw: unknown;
  try {
    raw = unpack(packed);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object") return null;
  const x = raw as Record<string, unknown>;
  const test = x.test as { tool?: unknown } | null;
  const scene = x.scene as { age?: unknown } | null;
  const controls = x.controls as { lifted?: unknown } | null;
  if (!int(x.eid, 1, 1000000)) return null;
  if (!test || typeof test !== "object" || typeof test.tool !== "string" || !tools.includes(test.tool)) return null;
  if (!(typeof x.value === "number" || text(x.value, 300))) return null;
  if (!scene || typeof scene !== "object" || typeof scene.age !== "number" || !Number.isFinite(scene.age) || scene.age < 0) return null;
  if (!controls || typeof controls !== "object" || !Array.isArray(controls.lifted) || !controls.lifted.every((w) => text(w, 40))) return null;
  if (!text(x.label, 120) || !text(x.unit, 16) || !text(x.when, 160)) return null;
  const span = readSpan(x.span);
  if (span === null) return null;
  return { eid: x.eid, test: x.test, value: x.value, controls: x.controls, scene: x.scene, label: x.label, unit: x.unit, when: x.when, quiet: x.quiet === true, ...(span ? { span } : {}) } as SharedEntry;
}

/**
 * The crew's unit as a mate sent it, unpacked and checked for its outline: a change count, who made the newest change,
 * a state and controls that are objects, a speed, the lifted wires by mate. Whether this bench can run from it is the
 * bench's to say (engine/bench.ts adoptUnit checks it against its own unit and tries it before keeping any of it).
 */
export function unpackUnit(packed: string): SharedUnit | null {
  if (packed.length > UNIT_MAX) return null;
  let raw: unknown;
  try {
    raw = unpack(packed);
  } catch {
    return null;
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const x = raw as Record<string, unknown>;
  const thing = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === "object" && !Array.isArray(v);
  if (!int(x.rev, 0, 1000000) || !author(x.by) || !thing(x.s) || !thing(x.controls) || !thing(x.lift)) return null;
  if (typeof x.since !== "number" || !Number.isFinite(x.since) || typeof x.hold !== "boolean" || typeof x.speed !== "number") return null;
  // (A browser still on the page from before locks crossed sends none.)
  return { rev: x.rev, by: x.by, s: x.s, controls: x.controls, since: x.since, hold: x.hold, speed: x.speed, lift: x.lift as SharedUnit["lift"], locks: (thing(x.locks) ? x.locks : {}) as SharedUnit["locks"] };
}
