/**
 * The player's own card (owner 2026-12-26: "some way to personalize your own experience while on the game with score
 * tracking"): a call sign, a badge and a color they pick, how they like to play, and a log of the calls they finished.
 * Kept in their own browser like the rest of their progress; nothing here is sent anywhere, and a call sign never goes
 * into an analytics label. It leaves the device only when the player shares their card or plays a call with someone.
 *
 * The rules (names, the stats) are pure; the store at the bottom is the browser's.
 */
import { ALL_CALLS, type GameCall, type Streak } from "@/shared/lib/hvac-lab/game";

// ------------------------------------------------------------------ the card
export const BADGES = ["wrench", "flame", "snow", "bolt", "gauge", "fan", "shield", "wind"] as const;
export type BadgeId = (typeof BADGES)[number];
export const BADGE_NAMES: Readonly<Record<BadgeId, string>> = { wrench: "Wrench", flame: "Flame", snow: "Snowflake", bolt: "Bolt", gauge: "Gauge", fan: "Fan", shield: "Shield", wind: "Airflow" };

export const COLORS = { brass: "#c2a05a", flame: "#6f9bff", copper: "#d98a5f", mint: "#8fd3b0", red: "#e3766b", steel: "#b9c4cf" } as const;
export type ColorId = keyof typeof COLORS;
export const COLOR_NAMES: Readonly<Record<ColorId, string>> = { brass: "Brass", flame: "Flame blue", copper: "Copper", mint: "Mint", red: "Signal red", steel: "Steel" };

export type Player = {
  /** The call sign; empty until the player picks one. */
  readonly name: string;
  readonly badge: BadgeId;
  readonly color: ColorId;
  /** How they like to play: hints offered in the simulator, the bench's sound, and the unit they played last. */
  readonly hints: boolean;
  readonly quiet: boolean;
  readonly last: string;
};
export const NO_PLAYER: Player = { name: "", badge: "wrench", color: "brass", hints: true, quiet: false, last: "" };
/** What a player with no call sign is called. */
export const playerName = (p: Pick<Player, "name">): string => p.name || "Tech";

// ------------------------------------------------------------------ call signs
export const NAME_MAX = 16;
/** Letters, digits, spaces and . _ - only; one space at a time; at most 16 characters. */
export function cleanName(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N} ._-]+/gu, "")
    .replace(/\s+/g, " ")
    .trimStart()
    .slice(0, NAME_MAX);
}
/**
 * A short list of words no call sign may start or end a word with: the Lab is used in classrooms, and a call sign is
 * shown to a partner. Only the start and the end of each word are looked at (and of the whole name with its spaces and
 * dots taken out), so real names that happen to hold one in the middle, like Scunthorpe, are left alone.
 */
const BLOCKED = ["fuck", "shit", "bitch", "cunt", "nigg", "fagg", "porn", "pussy", "whore", "slut", "hitler", "retard"];
/** Looked for at the start of a word only (Ashkenazi is a name). */
const BLOCKED_START = ["nazi"];
const LOOKALIKE: Readonly<Record<string, string>> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t" };
export function nameAllowed(name: string): boolean {
  const plain = name.toLowerCase().replace(/[013457]/g, (c) => LOOKALIKE[c] ?? c);
  const words = [...plain.split(/[^a-z]+/).filter(Boolean), plain.replace(/[^a-z]+/g, "")];
  return !words.some((w) => BLOCKED.some((b) => w.startsWith(b) || w.endsWith(b)) || BLOCKED_START.some((b) => w.startsWith(b)));
}

// ------------------------------------------------------------------ the log of finished calls
export type CallLog = {
  /** The call's own id, and where it is: the unit and its number there. */
  readonly id: string;
  readonly unit: string;
  readonly call: number;
  /** 0 to 100, or null when the answer was looked up. */
  readonly points: number | null;
  readonly proven: boolean;
  readonly seconds: number;
  /** The player's own calendar day (game.ts dayNumber). */
  readonly day: number;
};
export const LOG_MAX = 40;
/** The newest call first; a call played again on the same day replaces its earlier line that day. */
export function logWith(log: readonly CallLog[], entry: CallLog): CallLog[] {
  return [entry, ...log.filter((e) => !(e.id === entry.id && e.day === entry.day))].slice(0, LOG_MAX);
}

// ------------------------------------------------------------------ the score sheet
export type UnitStat = { readonly unit: string; readonly proven: number; readonly total: number; readonly scored: number; readonly points: number };
export type CareerStats = {
  readonly proven: number;
  readonly total: number;
  /** Career points: the best score on every call ever scored, added up. It only goes up. */
  readonly points: number;
  /** The average of those best scores, or null before the first scored call. */
  readonly average: number | null;
  /** Calls with a best score of 100. */
  readonly perfect: number;
  readonly bestStreak: number;
  /** Every unit, in the Lab's own order. */
  readonly units: readonly UnitStat[];
};
export function careerStats(p: { readonly solved: Readonly<Record<string, boolean>>; readonly best: Readonly<Record<string, number>>; readonly streak: Streak }, calls: readonly GameCall[] = ALL_CALLS): CareerStats {
  const units = new Map<string, { proven: number; total: number; scored: number; points: number }>();
  let points = 0;
  let scored = 0;
  let perfect = 0;
  let proven = 0;
  for (const c of calls) {
    const u = units.get(c.unit) ?? { proven: 0, total: 0, scored: 0, points: 0 };
    u.total += 1;
    if (p.solved[c.id] === true) { u.proven += 1; proven += 1; }
    const best = p.best[c.id];
    if (typeof best === "number") {
      u.scored += 1;
      u.points += best;
      scored += 1;
      points += best;
      if (best === 100) perfect += 1;
    }
    units.set(c.unit, u);
  }
  return {
    proven,
    total: calls.length,
    points,
    average: scored ? Math.round(points / scored) : null,
    perfect,
    bestStreak: Math.max(p.streak.best, p.streak.count),
    units: [...units].map(([unit, u]) => ({ unit, ...u })),
  };
}

// ------------------------------------------------------------------ the browser's copy
const KEY = "altair_hvac_lab_player_v1";
const LOG_KEY = "altair_hvac_lab_log_v1";
const listeners = new Set<() => void>();
let cachedPlayer: { readonly raw: string | null; readonly value: Player } = { raw: null, value: NO_PLAYER };
let cachedLog: { readonly raw: string | null; readonly value: readonly CallLog[] } = { raw: null, value: [] };
const NO_LOG: readonly CallLog[] = [];

function parsePlayer(raw: string | null): Player {
  try {
    const p: unknown = raw ? JSON.parse(raw) : null;
    if (!p || typeof p !== "object") return NO_PLAYER;
    const x = p as Partial<Record<keyof Player, unknown>>;
    const name = typeof x.name === "string" ? cleanName(x.name).trim() : "";
    return {
      name: nameAllowed(name) ? name : "",
      badge: (BADGES as readonly unknown[]).includes(x.badge) ? (x.badge as BadgeId) : NO_PLAYER.badge,
      color: typeof x.color === "string" && x.color in COLORS ? (x.color as ColorId) : NO_PLAYER.color,
      hints: x.hints !== false,
      quiet: x.quiet === true,
      last: typeof x.last === "string" ? x.last.slice(0, 12) : "",
    };
  } catch {
    return NO_PLAYER;
  }
}
function parseLog(raw: string | null): readonly CallLog[] {
  try {
    const list: unknown = raw ? JSON.parse(raw) : null;
    if (!Array.isArray(list)) return NO_LOG;
    const int = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
    return list
      .filter((e): e is CallLog => Boolean(e) && typeof e === "object" && typeof (e as CallLog).id === "string" && typeof (e as CallLog).unit === "string" && int((e as CallLog).call) && int((e as CallLog).seconds) && int((e as CallLog).day) && ((e as CallLog).points === null || int((e as CallLog).points)) && typeof (e as CallLog).proven === "boolean")
      .slice(0, LOG_MAX);
  } catch {
    return NO_LOG;
  }
}

export function readPlayer(): Player {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cachedPlayer.value; // blocked storage keeps it for this visit only
  }
  if (raw !== cachedPlayer.raw) cachedPlayer = { raw, value: parsePlayer(raw) };
  return cachedPlayer.value;
}
export const noPlayer = (): Player => NO_PLAYER;
export function savePlayer(change: Partial<Player>): Player {
  const next = { ...readPlayer(), ...change };
  const raw = JSON.stringify(next);
  cachedPlayer = { raw, value: next };
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    cachedPlayer = { raw: null, value: next };
  }
  for (const l of listeners) l();
  return next;
}

export function readLog(): readonly CallLog[] {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(LOG_KEY);
  } catch {
    return cachedLog.value;
  }
  if (raw !== cachedLog.raw) cachedLog = { raw, value: parseLog(raw) };
  return cachedLog.value;
}
export const noLog = (): readonly CallLog[] => NO_LOG;
export function addLog(entry: CallLog) {
  const next = logWith(readLog(), entry);
  const raw = JSON.stringify(next);
  cachedLog = { raw, value: next };
  try {
    window.localStorage.setItem(LOG_KEY, raw);
  } catch {
    cachedLog = { raw: null, value: next };
  }
  for (const l of listeners) l();
}

export function subscribePlayer(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}
