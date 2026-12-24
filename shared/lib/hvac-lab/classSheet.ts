/**
 * Class sheets (2026-12-24, owner: "I want school houses to get undeniable value out of it"): an instructor picks calls,
 * gets a link, and each student ends with a one-page proof of work: every reading in order, what it ruled out, wrong
 * answers, hints, time and score.
 *
 * No accounts and nothing sent: the whole assignment is in the link, and the student's name and work stay in their own
 * browser until they print or save the page themselves.
 *
 * Pure module except for `localStorage` at the bottom.
 */

export type SheetCall = { readonly unit: string; readonly call: number };
export type Sheet = { readonly title: string; readonly calls: readonly SheetCall[]; readonly hints: boolean; readonly pass: number; /** A repair that needs a lockout only passes with one. */ readonly lockout?: boolean };

export const MAX_CALLS = 12;
export const MAX_TITLE = 60;
export const PASS_MARKS = [70, 80, 90] as const;

/** The link's query: /hvac-lab?class=1&t=Week+4&c=furnace-3.ac-12&h=0&p=80. It names call numbers, never the problem. */
export function sheetQuery(s: Sheet): string {
  const q = new URLSearchParams({ class: "1", t: s.title.trim().slice(0, MAX_TITLE), c: s.calls.map((c) => `${c.unit}-${c.call}`).join("."), h: s.hints ? "1" : "0", p: String(s.pass) });
  // Only when it is on, so links made before it keep their work.
  if (s.lockout) q.set("l", "1");
  return q.toString();
}

/** Reads a sheet from a link. Anything that isn't a real call is dropped; no calls left means no sheet. */
export function readSheet(query: URLSearchParams, exists: (unit: string, call: number) => boolean): Sheet | null {
  if (query.get("class") !== "1") return null;
  const seen = new Set<string>();
  const calls: SheetCall[] = [];
  for (const part of (query.get("c") ?? "").split(".").slice(0, 60)) {
    const m = /^([a-z]{2,12})-(\d{1,3})$/.exec(part);
    if (!m || seen.has(part) || calls.length >= MAX_CALLS) continue;
    const call = Number(m[2]);
    if (!exists(m[1], call)) continue;
    seen.add(part);
    calls.push({ unit: m[1], call });
  }
  if (!calls.length) return null;
  const pass = Number(query.get("p"));
  return { title: (query.get("t") ?? "").trim().slice(0, MAX_TITLE) || "Troubleshooting practice", calls, hints: query.get("h") !== "0", pass: Number.isInteger(pass) && pass >= 0 && pass <= 100 ? pass : 80, ...(query.get("l") === "1" ? { lockout: true } : {}) };
}

/** One reading as the proof prints it. */
export type PathStep = { readonly label: string; readonly value: string; /** How many problems it ruled out, and their names. */ readonly out: readonly string[]; /** It read wrong: it showed the problem itself. */ readonly showed: boolean };
/** One finished try at a call. */
export type Try = {
  readonly at: number;
  /** 0 to 100, or null when the answer was looked up. */
  readonly points: number | null;
  readonly proven: boolean;
  readonly seconds: number;
  readonly hints: number;
  readonly unsafe: number;
  readonly wrong: readonly string[];
  readonly found: string;
  readonly path: readonly PathStep[];
  /** The lockout before the repair. `null`: this repair didn't need one. Not there: the repair hasn't been made. */
  readonly lockout?: { readonly done: boolean; readonly words: string } | null;
};
export type Work = { readonly name: string; readonly tries: Readonly<Record<string, readonly Try[]>> };
export const NO_WORK: Work = { name: "", tries: {} };
export const callId = (c: SheetCall) => `${c.unit}-${c.call}`;

/** The best scored try (the first one, if two tie), or null. */
export function bestTry(tries: readonly Try[] | undefined): Try | null {
  return (tries ?? []).reduce<Try | null>((best, t) => (t.points === null ? best : best === null || t.points > (best.points ?? -1) ? t : best), null);
}
/** Passed: the best try reached the mark and its readings proved the answer. A right guess never passes. */
export const passed = (s: Sheet, w: Work, c: SheetCall): boolean => (w.tries[callId(c)] ?? []).some((t) => t.points !== null && t.points >= s.pass && t.proven && (!s.lockout || t.lockout === null || t.lockout?.done === true));

export function sheetResult(s: Sheet, w: Work): { readonly done: number; readonly passed: number; readonly average: number | null } {
  const best = s.calls.map((c) => bestTry(w.tries[callId(c)]));
  const scored = best.filter((t): t is Try => t !== null);
  return { done: scored.length, passed: s.calls.filter((c) => passed(s, w, c)).length, average: scored.length === s.calls.length ? Math.round(scored.reduce((n, t) => n + (t.points ?? 0), 0) / scored.length) : null };
}

/**
 * Published topics each unit practices. HVAC Excellence numbers and names are from its own Task and Competencies file
 * (escogroup.org, read 2026-12-24); NCCER's are HVACR 6th edition module numbers and titles (nccer.org craft catalog,
 * read the same day). A unit lists only what its calls cover.
 */
export type Topic = { readonly body: "HVAC Excellence" | "NCCER HVACR"; readonly code: string; readonly name: string };
const X = (code: string, name: string): Topic => ({ body: "HVAC Excellence", code, name });
const N = (code: string, name: string): Topic => ({ body: "NCCER HVACR", code, name });
export const TOPICS: Readonly<Record<string, readonly Topic[]>> = {
  furnace: [X("Gas Heat 69", "Troubleshooting and problem solving"), N("03209", "Troubleshooting Gas Heating")],
  ac: [X("Residential Air Conditioning 93", "Troubleshooting and problem solving"), X("Residential Air Conditioning 73", "Determine superheat and subcooling on an operating system"), N("03210", "Troubleshooting Cooling")],
  hp: [X("Heat Pump 88", "Troubleshooting and problem solving"), N("03311", "Troubleshooting Heat Pumps")],
  ms: [N("03315", "Zoning, Ductless, and Variable Refrigerant Flow Systems")],
  gp: [X("Gas Heat 69", "Troubleshooting and problem solving"), X("Residential Air Conditioning 93", "Troubleshooting and problem solving"), N("03209", "Troubleshooting Gas Heating"), N("03210", "Troubleshooting Cooling")],
  bo: [N("03203", "Introduction to Hydronic Systems")],
  rt: [X("Light Commercial Air Conditioning 152", "Troubleshooting and problem solving"), N("03201", "Commercial Airside Systems")],
  wi: [X("Commercial Refrigeration 146", "Troubleshooting and problem solving"), N("03304", "Retail Refrigeration Systems")],
  ch: [N("03305", "Commercial Hydronic Systems")],
  ah: [N("03201", "Commercial Airside Systems")],
};
export function topicsFor(s: Sheet): readonly Topic[] {
  const seen = new Set<string>();
  return s.calls.flatMap((c) => TOPICS[c.unit] ?? []).filter((t) => (seen.has(t.code) ? false : (seen.add(t.code), true)));
}

// ------------------------------------------------------------------ the student's own browser
const KEY = "altair_hvac_lab_class_v1";
type Store = Readonly<Record<string, Work>>;
let memory: Store = {};
function load(): Store {
  try {
    const raw: unknown = JSON.parse(window.localStorage.getItem(KEY) ?? "null");
    return raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Store) : memory;
  } catch {
    return memory; // blocked storage keeps it for this visit
  }
}
function keep(next: Store) {
  memory = next;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // Kept in memory for this visit.
  }
}
const step = (x: unknown): x is PathStep => Boolean(x) && typeof x === "object" && typeof (x as PathStep).label === "string" && typeof (x as PathStep).value === "string" && Array.isArray((x as PathStep).out);
const tried = (x: unknown): x is Try => {
  const t = x as Try;
  return Boolean(t) && typeof t === "object" && (t.points === null || (typeof t.points === "number" && t.points >= 0 && t.points <= 100)) && typeof t.at === "number" && typeof t.seconds === "number" && typeof t.hints === "number" && Array.isArray(t.wrong) && Array.isArray(t.path) && t.path.every(step) && (t.lockout === undefined || t.lockout === null || (typeof t.lockout === "object" && typeof t.lockout.done === "boolean" && typeof t.lockout.words === "string"));
};
/** What this browser has for a sheet. Anything damaged is left out rather than breaking the page. */
export function readWork(s: Sheet): Work {
  const w = load()[sheetQuery(s)];
  if (!w || typeof w !== "object") return NO_WORK;
  const tries = w.tries && typeof w.tries === "object" ? Object.fromEntries(Object.entries(w.tries).flatMap(([id, list]) => (Array.isArray(list) ? [[id, list.filter(tried)]] : []))) : {};
  return { name: typeof w.name === "string" ? w.name.slice(0, 80) : "", tries };
}
export function saveName(s: Sheet, name: string): Work {
  const next = { ...readWork(s), name: name.slice(0, 80) };
  keep({ ...load(), [sheetQuery(s)]: next });
  return next;
}
/** Keeps a try. The same try again (its `at`) replaces the first copy: the lockout is added when the repair is made. */
export function saveTry(s: Sheet, c: SheetCall, t: Try): Work {
  const was = readWork(s);
  const id = callId(c);
  const next = { ...was, tries: { ...was.tries, [id]: [...(was.tries[id] ?? []).filter((x) => x.at !== t.at), t].slice(-20) } };
  keep({ ...load(), [sheetQuery(s)]: next });
  return next;
}
