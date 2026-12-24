/**
 * The Lab as a game (owner 2026-12-21: "think of this like an HVAC game"): the Call of the Day, a career rank earned
 * only by proven calls, and missed calls that come back after 2 and 7 days. Pure rules over every unit's calls; the
 * learner's record lives in progress.ts (their own browser, nothing sent anywhere).
 *
 * Pure module.
 */
import { AC_FAULTS } from "@/shared/lib/hvac-lab/ac/faults";
import { BO_FAULTS } from "@/shared/lib/hvac-lab/bo/faults";
import { FAULTS } from "@/shared/lib/hvac-lab/faults";
import { GP_FAULTS } from "@/shared/lib/hvac-lab/gp/faults";
import { HP_FAULTS } from "@/shared/lib/hvac-lab/hp/faults";
import { MS_FAULTS } from "@/shared/lib/hvac-lab/ms/faults";
import { RT_FAULTS } from "@/shared/lib/hvac-lab/rt/faults";
import { WI_FAULTS } from "@/shared/lib/hvac-lab/wi/faults";
import { CH_FAULTS } from "@/shared/lib/hvac-lab/ch/faults";
import { AH_FAULTS } from "@/shared/lib/hvac-lab/ah/faults";

export type UnitId = "furnace" | "ac" | "hp" | "ms" | "gp" | "bo" | "rt" | "wi" | "ch" | "ah";
export type GameCall = { readonly unit: UnitId; readonly id: string; readonly level: number };

/**
 * Every call on the public Lab, unit by unit (the Call of the Day depends on the order: new units go at the end). A unit
 * still in testing (the IntelliPak) isn't here, so nobody is sent to a unit they can't pick.
 */
export const ALL_CALLS: readonly GameCall[] = [
  ...FAULTS.map((f) => ({ unit: "furnace" as const, id: f.id, level: f.level })),
  ...AC_FAULTS.map((f) => ({ unit: "ac" as const, id: f.id, level: f.level })),
  ...HP_FAULTS.map((f) => ({ unit: "hp" as const, id: f.id, level: f.level })),
  ...MS_FAULTS.map((f) => ({ unit: "ms" as const, id: f.id, level: f.level })),
  ...GP_FAULTS.map((f) => ({ unit: "gp" as const, id: f.id, level: f.level })),
  ...BO_FAULTS.map((f) => ({ unit: "bo" as const, id: f.id, level: f.level })),
  ...RT_FAULTS.map((f) => ({ unit: "rt" as const, id: f.id, level: f.level })),
  ...WI_FAULTS.map((f) => ({ unit: "wi" as const, id: f.id, level: f.level })),
  ...CH_FAULTS.map((f) => ({ unit: "ch" as const, id: f.id, level: f.level })),
  ...AH_FAULTS.map((f) => ({ unit: "ah" as const, id: f.id, level: f.level })),
];
const byId = new Map(ALL_CALLS.map((c) => [c.id, c] as const));
export const gameCall = (id: string) => byId.get(id) ?? null;

// ------------------------------------------------------------------ days
/** The learner's own calendar day as a whole number (days since 1970-01-01 in their time zone). */
export function dayNumber(d: Date = new Date()): number {
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
}

// ------------------------------------------------------------------ the Call of the Day
/** A small fixed hash of the day, so everyone gets the same call on the same day. */
function mix(n: number): number {
  let x = (n ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0;
  x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}
const UNITS: readonly UnitId[] = ["furnace", "ac", "hp", "ms", "gp", "bo", "rt", "wi", "ch", "ah"];
/** Each round's order of the units (a fixed shuffle of the round's number). A round is one day per unit. */
function roundOrder(week: number): UnitId[] {
  const order = [...UNITS];
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = mix(week * 31 + i) % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}
/**
 * Today's call: the same for everyone. Every unit comes up once a round, never the same unit two days running (a
 * round that would start with the last one's final unit swaps its first two days).
 */
export function callOfTheDay(day: number): GameCall {
  const n = UNITS.length;
  const round = Math.floor(day / n);
  const order = roundOrder(round);
  if (order[0] === roundOrder(round - 1)[n - 1]) [order[0], order[1]] = [order[1], order[0]];
  const unit = order[((day % n) + n) % n];
  const calls = ALL_CALLS.filter((c) => c.unit === unit);
  return calls[mix(day) % calls.length];
}

/** The streak after the Call of the Day on `day` is proven (or not). */
export type Streak = { readonly last: number; readonly count: number; readonly best: number };
export const NO_STREAK: Streak = { last: -1, count: 0, best: 0 };
export function nextStreak(s: Streak, day: number, proven: boolean): Streak {
  if (!proven) return s;
  if (s.last === day) return s;
  const count = s.last === day - 1 ? s.count + 1 : 1;
  return { last: day, count, best: Math.max(s.best, count) };
}
/** What the streak shows today: still alive if yesterday (or today) was proven. */
export const liveStreak = (s: Streak, day: number) => (s.last === day || s.last === day - 1 ? s.count : 0);

// ------------------------------------------------------------------ the career
export type Rank = { readonly id: string; readonly title: string; readonly proven: number; readonly units: number; readonly hard: number };
/** Earned only by proven calls. `hard` counts level-3 calls; `units` how many units have at least one proven. */
export const RANKS: readonly Rank[] = [
  { id: "apprentice", title: "Apprentice", proven: 0, units: 0, hard: 0 },
  { id: "helper", title: "Helper", proven: 5, units: 1, hard: 0 },
  { id: "service", title: "Service tech", proven: 20, units: 2, hard: 2 },
  { id: "lead", title: "Lead tech", proven: 50, units: 4, hard: 8 },
  { id: "master", title: "Master tech", proven: 120, units: 5, hard: 25 },
];
export type Career = { readonly rank: Rank; readonly next: Rank | null; readonly proven: number; readonly units: number; readonly hard: number; readonly toNext: number };
export function careerOf(solved: Readonly<Record<string, boolean>>): Career {
  const done = ALL_CALLS.filter((c) => solved[c.id] === true);
  const proven = done.length;
  const units = new Set(done.map((c) => c.unit)).size;
  const hard = done.filter((c) => c.level >= 3).length;
  const meets = (r: Rank) => proven >= r.proven && units >= r.units && hard >= r.hard;
  let i = 0;
  while (i + 1 < RANKS.length && meets(RANKS[i + 1])) i += 1;
  const next = RANKS[i + 1] ?? null;
  // Progress toward the next rank: the average of its three requirements, each capped at done, 0 to 1 (the bar moves
  // with every proven call; the words under it say which requirement is still short).
  const part = (have: number, need: number) => (need ? Math.min(1, have / need) : 1);
  const toNext = next ? (part(proven, next.proven) + part(units, next.units) + part(hard, next.hard)) / 3 : 1;
  return { rank: RANKS[i], next, proven, units, hard, toNext: Math.max(0, Math.min(1, toNext)) };
}

// ------------------------------------------------------------------ missed calls come back
/** box 0: missed, back in 2 days. box 1: proven once after a miss, back in 7 days to check it stuck. */
export type Review = { readonly due: number; readonly box: 0 | 1 };
export const MISSED_AFTER = 2;
export const CHECK_AFTER = 7;
/** The review after this try (null: off the list). Only calls already on the list, or missed now, are scheduled. */
export function nextReview(r: Review | undefined, day: number, proven: boolean): Review | null {
  if (!proven) return { due: day + MISSED_AFTER, box: 0 };
  if (!r) return null;
  return r.box === 0 ? { due: day + CHECK_AFTER, box: 1 } : null;
}
/** The calls back for another try today, oldest due first. */
export function dueCalls(reviews: Readonly<Record<string, Review>>, day: number): readonly GameCall[] {
  return Object.entries(reviews)
    .filter(([id, r]) => r.due <= day && byId.has(id))
    .sort((a, b) => a[1].due - b[1].due)
    .map(([id]) => byId.get(id) as GameCall);
}
