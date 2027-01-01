/**
 * What this learner has worked out, kept in their own browser. Nothing is
 * sent anywhere and there is no account. Read through `subscribe` and
 * `readProgress` so the page and the bench stay in step.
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
import { IP_FAULTS } from "@/shared/lib/hvac-lab/ip/faults";
import { NO_STREAK, type Review, type Streak, nextReview, nextStreak } from "@/shared/lib/hvac-lab/game";

/** One store for every unit: problem ids are unique across units (the AC's start "ac-", the boiler's "bo-"...). */
type Problem = { readonly id: string; readonly section: string; readonly level: number };

const KEY = "altair_hvac_lab_v1";

export type Progress = {
  /** Fault id -> whether the readings proved it. */
  readonly solved: Readonly<Record<string, boolean>>;
  readonly toured: boolean;
  /** Fault id -> best call-report score, 0 to 100 (2026-12-17). */
  readonly best: Readonly<Record<string, number>>;
  /** The game (2026-12-21): missed calls waiting to come back, and the Call of the Day streak. */
  readonly review: Readonly<Record<string, Review>>;
  readonly streak: Streak;
  /** Unit id -> the level the learner chose there (2027-01-01). Absent: the lowest one with calls left. */
  readonly level: Readonly<Record<string, Level>>;
};

export type Level = 1 | 2 | 3;
export const LEVELS: readonly { readonly level: Level; readonly name: string }[] = [
  { level: 1, name: "Basics" },
  { level: 2, name: "Field" },
  { level: 3, name: "Tough" },
];

const EMPTY: Progress = { solved: {}, toured: false, best: {}, review: {}, streak: NO_STREAK, level: {} };
let cached: { readonly raw: string | null; readonly value: Progress } = { raw: null, value: EMPTY };
const listeners = new Set<() => void>();

export function readProgress(): Progress {
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    return cached.value; // private windows and blocked storage keep it for this visit only
  }
  if (raw === cached.raw) return cached.value;
  let value = EMPTY;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") {
      const p = parsed as { solved?: unknown; toured?: unknown; best?: unknown; review?: unknown; streak?: unknown; level?: unknown };
      // Every unit's calls (the first version kept only the furnace's and the AC's, so the newer units' progress was dropped on reading).
      const known = new Set([...FAULTS, ...AC_FAULTS, ...HP_FAULTS, ...MS_FAULTS, ...GP_FAULTS, ...BO_FAULTS, ...RT_FAULTS, ...WI_FAULTS, ...CH_FAULTS, ...AH_FAULTS, ...IP_FAULTS].map((f) => f.id));
      const solved = p.solved && typeof p.solved === "object" ? Object.fromEntries(Object.entries(p.solved).filter(([id, v]) => known.has(id) && typeof v === "boolean")) : {};
      const best = p.best && typeof p.best === "object" ? Object.fromEntries(Object.entries(p.best).filter(([id, v]) => known.has(id) && typeof v === "number" && v >= 0 && v <= 100)) : {};
      const int = (x: unknown) => typeof x === "number" && Number.isInteger(x);
      const review = p.review && typeof p.review === "object"
        ? Object.fromEntries(Object.entries(p.review).filter(([id, v]) => known.has(id) && v && typeof v === "object" && int((v as Review).due) && ((v as Review).box === 0 || (v as Review).box === 1)))
        : {};
      const st = p.streak as Streak | undefined;
      const streak = st && typeof st === "object" && int(st.last) && int(st.count) && int(st.best) && st.count >= 0 ? st : NO_STREAK;
      const level = p.level && typeof p.level === "object" ? Object.fromEntries(Object.entries(p.level).filter(([, v]) => v === 1 || v === 2 || v === 3)) : {};
      value = { level: level as Record<string, Level>, solved: solved as Record<string, boolean>, toured: p.toured === true, best: best as Record<string, number>, review: review as Record<string, Review>, streak };
    }
  } catch {
    value = EMPTY;
  }
  cached = { raw, value };
  return value;
}

export const emptyProgress = (): Progress => EMPTY;

function save(next: Progress) {
  const raw = JSON.stringify(next);
  cached = { raw, value: next };
  try {
    window.localStorage.setItem(KEY, raw);
  } catch {
    cached = { raw: null, value: next };
  }
  for (const l of listeners) l();
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function markSolved(id: string, proven: boolean) {
  const now = readProgress();
  save({ ...now, solved: { ...now.solved, [id]: proven || now.solved[id] === true } });
}

/** Keeps the higher score. Returns the best before this call, or null on the first scored try. */
export function markBest(id: string, points: number): number | null {
  const now = readProgress();
  const before = now.best[id] ?? null;
  if (before === null || points > before) save({ ...now, best: { ...now.best, [id]: points } });
  return before;
}

/** A finished call: reschedules it if it was missed (or was on the list), and counts the Call of the Day. */
export function markGame(id: string, proven: boolean, day: number, daily: boolean) {
  const now = readProgress();
  const r = nextReview(now.review[id], day, proven);
  const review = { ...now.review };
  if (r) review[id] = r;
  else delete review[id];
  save({ ...now, review, streak: daily ? nextStreak(now.streak, day, proven) : now.streak });
}

export function setLevel(unit: string, level: Level) {
  const now = readProgress();
  save({ ...now, level: { ...now.level, [unit]: level } });
}

/** Proven out of all, level by level, on one unit's calls. */
export function levelsOf(p: Progress, faults: readonly Problem[]): readonly { readonly level: Level; readonly name: string; readonly proven: number; readonly total: number }[] {
  return LEVELS.map(({ level, name }) => {
    const all = faults.filter((f) => f.level === level);
    return { level, name, proven: all.filter((f) => p.solved[f.id] === true).length, total: all.length };
  });
}

/** The level the next call on this unit comes from: the chosen one while it has calls left, else the lowest that does. */
export function levelFor(p: Progress, unit: string, faults: readonly Problem[]): Level {
  const levels = levelsOf(p, faults);
  const chosen = p.level[unit];
  if (chosen && levels.some((l) => l.level === chosen && l.proven < l.total)) return chosen;
  return levels.find((l) => l.proven < l.total)?.level ?? chosen ?? 3;
}

export function markToured() {
  const now = readProgress();
  if (!now.toured) save({ ...now, toured: true });
}

export function clearProgress() {
  save(EMPTY);
}

export function sectionProgress(p: Progress, section: string, faults: readonly Problem[] = FAULTS): { readonly proven: number; readonly total: number } {
  const all = faults.filter((f) => f.section === section);
  return { proven: all.filter((f) => p.solved[f.id] === true).length, total: all.length };
}

/** A call at random, leaning toward the ones this learner has not proven. */
export function pickCall(p: Progress, section: string | null, avoid: string | null, random: () => number = Math.random, faults: readonly Problem[] = FAULTS, level?: Level): string {
  const pool = faults.filter((f) => (!section || f.section === section) && f.id !== avoid);
  const open = pool.filter((f) => p.solved[f.id] !== true);
  // Start people on the plainer calls; the traps come once a few are behind them.
  const proven = faults.filter((f) => p.solved[f.id] === true).length;
  const gentle = !section && proven < 4 ? open.filter((f) => f.level < 3) : open;
  // A level was asked for (not one part's practice): its unproven calls come first.
  const here = !section && level ? open.filter((f) => f.level === level) : [];
  const from = here.length ? here : gentle.length ? gentle : open.length ? open : pool.length ? pool : faults;
  return from[Math.floor(random() * from.length) % from.length].id;
}
