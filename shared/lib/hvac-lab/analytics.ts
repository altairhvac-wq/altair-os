/**
 * The HVAC Lab's analytics (owner, 2026-12-22: "track what's keeping people on the system, if they get stuck on
 * anything and if they are actually solving the problems"). Two halves, both pure:
 *
 *  - The labels the bench sends. Every one rides on the existing `calculator_used` engagement event (no database
 *    change), is a slug built here from our own ids (the unit, the call number, a fixed step name, a bucket), and
 *    never carries anything a visitor typed. Each step goes out twice: once for the call ("lab-solved-ms-25-..."),
 *    once for the unit ("lab-u-solved-ms"), so a unit's count of people is exact (adding up the calls would count a
 *    person once per call they played).
 *  - The summary the platform analytics page shows, from the engagement counts (label, times, people).
 *
 * Pure module.
 */

export const LAB_PREFIX = "lab-";

export type LabStep = "open" | "read1" | "hint" | "giveup" | "wrong" | "solved" | "repaired" | "told" | "report" | "next";
/** Where someone was when they left a call unfinished. */
export type LabStage = "call" | "reading" | "answer" | "repaired" | "report";
export const LAB_STAGES: Readonly<Record<LabStage, string>> = {
  call: "Reading the customer's call",
  reading: "Taking readings",
  answer: "Picking the answer",
  repaired: "After the repair",
  report: "On the score report",
};

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24);

/** Seconds into a call, in four buckets: t1 under a minute, t2 1-3 minutes, t3 3-10, t4 over 10. */
export const timeBucket = (seconds: number) => (seconds < 60 ? "t1" : seconds < 180 ? "t2" : seconds < 600 ? "t3" : "t4");
export const TIME_BUCKETS: Readonly<Record<string, string>> = { t1: "Under 1 min", t2: "1 to 3 min", t3: "3 to 10 min", t4: "Over 10 min" };
/** Meter readings taken: r1 0-2, r2 3-6, r3 7-12, r4 13 or more. */
export const readingsBucket = (n: number) => (n <= 2 ? "r1" : n <= 6 ? "r2" : n <= 12 ? "r3" : "r4");

/** The labels one moment of a call sends (the call's own, then the unit's). */
export function labLabels(step: LabStep, unit: string, call: number, extra: { readonly mode?: string; readonly seconds?: number; readonly answer?: string; readonly proven?: boolean; readonly readings?: number } = {}): string[] {
  const u = slug(unit);
  const head = `${LAB_PREFIX}${step}`;
  switch (step) {
    case "open":
      return [`${head}-${slug(extra.mode ?? "help")}-${u}-${call}`, `${LAB_PREFIX}u-open-${u}`];
    case "read1":
      return [`${head}-${u}-${call}-${timeBucket(extra.seconds ?? 0)}`, `${LAB_PREFIX}u-read1-${u}`];
    case "wrong":
      return [`${head}-${u}-${call}-${slug(extra.answer ?? "x")}`, `${LAB_PREFIX}u-wrong-${u}`];
    case "solved":
      return [`${head}-${u}-${call}-${extra.proven ? "p" : "u"}-${timeBucket(extra.seconds ?? 0)}-${readingsBucket(extra.readings ?? 0)}`, `${LAB_PREFIX}u-solved-${u}`];
    default:
      return [`${head}-${u}-${call}`, `${LAB_PREFIX}u-${step}-${u}`];
  }
}
export const labLeftLabel = (stage: LabStage, unit: string, call: number) => `${LAB_PREFIX}left-${stage}-${slug(unit)}-${call}`;
/** Once a day, from a browser that played the Lab on an earlier day. */
export const LAB_RETURN_LABEL = `${LAB_PREFIX}return`;

// ------------------------------------------------------------------ the installed Lab app
/**
 * The HVAC Lab can be installed as its own app (owner, 2026-12-25: "will we be able to track what people are doing on
 * the app too? like if they are actually using it"). Everything above is sent from the app exactly as from a browser.
 * These labels are sent as well, only from the app, so the same steps can be read for app users alone:
 *   lab-app-launch          the app was opened
 *   lab-app-press-<place>   an Install button was pressed, and where
 *   lab-app-installed       the browser reported the install (Chrome and Edge; an iPhone never tells us)
 *   lab-app-<step>          a step of a call, taken inside the app (open, read1, solved, repaired, ...)
 *   lab-app-start           Start or Continue was pressed on the app's title screen (2026-12-26: the app has its own
 *                           front, so this is how many people who open the app go on to play)
 *   lab-app-pick-<unit>     a unit was picked on the app's board
 */
export const LAB_APP_PREFIX = `${LAB_PREFIX}app-`;
export const LAB_APP_LAUNCH_LABEL = `${LAB_APP_PREFIX}launch`;
export const LAB_APP_INSTALLED_LABEL = `${LAB_APP_PREFIX}installed`;
export const labAppStepLabel = (step: LabStep) => `${LAB_APP_PREFIX}${step}`;
export const LAB_APP_START_LABEL = `${LAB_APP_PREFIX}start`;
export const labAppPickLabel = (unit: string) => `${LAB_APP_PREFIX}pick-${slug(unit)}`;

// ------------------------------------------------------------------ the game around the calls
/**
 * Things a player does around the calls (2026-12-26), from the app or a browser: lab-do-<action>. Fixed names only;
 * nothing a player typed (a call sign, an invite key) is ever in a label.
 */
export const LAB_ACTIONS = {
  "front-web": "Opened the game front from the website",
  profile: "Opened their player card",
  callsign: "Set a call sign",
  badge: "Picked a badge or color",
  "share-rank": "Shared their player card",
  "share-call": "Shared a call result",
  "share-lab": "Shared the Lab itself",
  "dare-sent": "Sent a beat-my-score dare",
  "dare-opened": "Opened a dare from someone",
  "dare-beaten": "Beat the score they were dared with",
  "room-made": "Made a room to play together",
  "room-joined": "Joined someone's room",
  "room-call": "Played a call together",
  "room-met": "Got into a room with someone else in it",
  "room-empty": "Joined a key nobody was using (mistyped, or the room had closed)",
  "room-full": "Was told the room is full",
  "room-failed": "Could not connect to a room",
  "room-back": "Reconnected to their room after the connection dropped",
  "room-resumed": "Came back to their room after a reload",
  "room-invite": "Invited someone from inside a call",
  "lock-held": "A crew mate's lock stopped them turning the power on",
  "ray-spoke": "Ray spoke up before a first reading",
  "ray-placed": "Used the step Ray offered (Put my leads there)",
  "ray-solved": "Watched Ray solve the call",
  "level-picked": "Picked a level",
} as const;
export type LabAction = keyof typeof LAB_ACTIONS;
const DO_PREFIX = `${LAB_PREFIX}do-`;
export const labActionLabel = (action: LabAction) => `${DO_PREFIX}${action}`;

export type LabAppSummary = {
  /** Times an Install button was pressed where the browser could install in one press. */
  readonly presses: number;
  /** Installs the browser reported. */
  readonly installs: number;
  /** Times the app was opened, and by how many different people. */
  readonly launches: number;
  readonly people: number;
  /** Different people at each step, inside the app. */
  readonly opened: number;
  readonly firstReading: number;
  readonly solved: number;
  readonly repaired: number;
  /** Different people who pressed Start or Continue on the app's title screen. */
  readonly started: number;
  /** The units picked on the app's board, most picked first. */
  readonly picks: readonly { readonly unit: string; readonly people: number }[];
};
export type LabActionRow = { readonly action: LabAction; readonly times: number; readonly people: number };

// ------------------------------------------------------------------ the summary
export type LabCountRow = { readonly label: string; readonly events: number; readonly visitors: number };

export type LabUnitRow = {
  readonly unit: string;
  /** People at each step (exact: one count per person per unit). */
  readonly opened: number;
  readonly firstReading: number;
  readonly solved: number;
  readonly told: number;
  readonly report: number;
  readonly wrong: number;
  readonly hints: number;
  readonly gaveUp: number;
};
export type LabCallRow = {
  readonly unit: string;
  readonly call: number;
  readonly opened: number;
  readonly solved: number;
  readonly proven: number;
  readonly gaveUp: number;
  readonly hints: number;
  readonly wrong: number;
  /** The wrong answer picked most often (its slug), and how many times. */
  readonly topWrong: { readonly answer: string; readonly times: number } | null;
  /** The time bucket most solves landed in. */
  readonly usualTime: string | null;
  readonly left: number;
  /** Higher is more stuck: people who opened it and didn't solve it, plus wrong answers and give-ups. */
  readonly stuck: number;
};
export type LabSummary = {
  readonly players: number;
  readonly returning: number;
  readonly callsOpened: number;
  readonly callsSolved: number;
  readonly units: readonly LabUnitRow[];
  readonly calls: readonly LabCallRow[];
  readonly left: readonly { readonly stage: LabStage; readonly times: number }[];
  readonly firstReading: readonly { readonly bucket: string; readonly times: number }[];
  readonly solveTime: readonly { readonly bucket: string; readonly times: number }[];
  /** The installed Lab app on its own. */
  readonly app: LabAppSummary;
  /** What people do around the calls (player card, sharing, dares, playing together), in the catalog's order. */
  readonly actions: readonly LabActionRow[];
};

/** Groups the Lab's engagement counts into what the page shows. Rows that aren't the Lab's are ignored. */
export function summarizeLab(rows: readonly LabCountRow[]): LabSummary {
  const units = new Map<string, { opened: number; firstReading: number; solved: number; told: number; report: number; wrong: number; hints: number; gaveUp: number }>();
  const calls = new Map<string, { unit: string; call: number; opened: number; solved: number; proven: number; gaveUp: number; hints: number; wrong: number; wrongs: Map<string, number>; times: Map<string, number>; left: number }>();
  const left = new Map<LabStage, number>();
  const firstReading = new Map<string, number>();
  const solveTime = new Map<string, number>();
  let returning = 0;
  let players = 0;
  const app = { presses: 0, installs: 0, launches: 0, people: 0, opened: 0, firstReading: 0, solved: 0, repaired: 0, started: 0 };
  const picks = new Map<string, number>();
  const actions = new Map<string, { times: number; people: number }>();
  const unit = (u: string) => {
    let x = units.get(u);
    if (!x) { x = { opened: 0, firstReading: 0, solved: 0, told: 0, report: 0, wrong: 0, hints: 0, gaveUp: 0 }; units.set(u, x); }
    return x;
  };
  const call = (u: string, n: number) => {
    const k = `${u}-${n}`;
    let x = calls.get(k);
    if (!x) { x = { unit: u, call: n, opened: 0, solved: 0, proven: 0, gaveUp: 0, hints: 0, wrong: 0, wrongs: new Map(), times: new Map(), left: 0 }; calls.set(k, x); }
    return x;
  };
  for (const r of rows) {
    if (!r.label.startsWith(LAB_PREFIX)) continue;
    const parts = r.label.slice(LAB_PREFIX.length).split("-");
    const [step] = parts;
    if (r.label === LAB_RETURN_LABEL) { returning += r.visitors; continue; }
    if (step === "do") {
      const action = r.label.slice(DO_PREFIX.length);
      if (action in LAB_ACTIONS) {
        const x = actions.get(action) ?? { times: 0, people: 0 };
        actions.set(action, { times: x.times + r.events, people: x.people + r.visitors });
      }
      continue;
    }
    if (step === "app") {
      const [, what] = parts;
      if (what === "launch") { app.launches += r.events; app.people += r.visitors; }
      else if (what === "press") app.presses += r.events;
      else if (what === "installed") app.installs += r.events;
      else if (what === "open") app.opened += r.visitors;
      else if (what === "read1") app.firstReading += r.visitors;
      else if (what === "solved") app.solved += r.visitors;
      else if (what === "repaired") app.repaired += r.visitors;
      else if (what === "start") app.started += r.visitors;
      else if (what === "pick" && parts[2]) picks.set(parts[2], (picks.get(parts[2]) ?? 0) + r.visitors);
      continue;
    }
    if (step === "u") {
      // lab-u-<step>-<unit>: people, exact per unit.
      const [, s, u] = parts;
      if (!u) continue;
      const x = unit(u);
      if (s === "open") { x.opened += r.visitors; players += r.visitors; }
      else if (s === "read1") x.firstReading += r.visitors;
      else if (s === "solved") x.solved += r.visitors;
      else if (s === "told") x.told += r.visitors;
      else if (s === "report") x.report += r.visitors;
      else if (s === "wrong") x.wrong += r.events;
      else if (s === "hint") x.hints += r.events;
      else if (s === "giveup") x.gaveUp += r.visitors;
      continue;
    }
    if (step === "left") {
      const [, stage, u, n] = parts;
      if (!(stage in LAB_STAGES) || !u) continue;
      left.set(stage as LabStage, (left.get(stage as LabStage) ?? 0) + r.events);
      call(u, Number(n)).left += r.events;
      continue;
    }
    if (step === "open") {
      const [, , u, n] = parts;
      if (u && Number(n)) call(u, Number(n)).opened += r.visitors;
      continue;
    }
    const [, u, n, a, b, c] = parts;
    if (!u || !Number(n)) continue;
    const x = call(u, Number(n));
    if (step === "read1" && a) firstReading.set(a, (firstReading.get(a) ?? 0) + r.events);
    else if (step === "hint") x.hints += r.events;
    else if (step === "giveup") x.gaveUp += r.visitors;
    else if (step === "wrong") { x.wrong += r.events; if (a) x.wrongs.set(a, (x.wrongs.get(a) ?? 0) + r.events); }
    else if (step === "solved") {
      x.solved += r.visitors;
      if (a === "p") x.proven += r.visitors;
      if (b) { x.times.set(b, (x.times.get(b) ?? 0) + r.events); solveTime.set(b, (solveTime.get(b) ?? 0) + r.events); }
      void c;
    }
  }
  const top = <K,>(m: Map<K, number>) => [...m].sort((p, q) => q[1] - p[1])[0] ?? null;
  const callRows: LabCallRow[] = [...calls.values()].map((x) => {
    const w = top(x.wrongs);
    const t = top(x.times);
    return {
      unit: x.unit, call: x.call, opened: x.opened, solved: x.solved, proven: x.proven, gaveUp: x.gaveUp, hints: x.hints, wrong: x.wrong,
      topWrong: w ? { answer: w[0], times: w[1] } : null, usualTime: t ? t[0] : null, left: x.left,
      stuck: Math.max(0, x.opened - x.solved) + x.wrong + x.gaveUp * 2,
    };
  });
  const unitRows: LabUnitRow[] = [...units].map(([u, x]) => ({ unit: u, ...x }));
  const order = Object.keys(TIME_BUCKETS);
  return {
    players,
    returning,
    callsOpened: callRows.reduce((n, x) => n + x.opened, 0),
    callsSolved: callRows.reduce((n, x) => n + x.solved, 0),
    units: unitRows.sort((p, q) => q.opened - p.opened),
    calls: callRows.sort((p, q) => q.stuck - p.stuck || q.opened - p.opened),
    left: (Object.keys(LAB_STAGES) as LabStage[]).map((stage) => ({ stage, times: left.get(stage) ?? 0 })),
    firstReading: order.map((bucket) => ({ bucket, times: firstReading.get(bucket) ?? 0 })),
    solveTime: order.map((bucket) => ({ bucket, times: solveTime.get(bucket) ?? 0 })),
    app: { ...app, picks: [...picks].map(([u, people]) => ({ unit: u, people })).sort((p, q) => q.people - p.people || p.unit.localeCompare(q.unit)) },
    actions: (Object.keys(LAB_ACTIONS) as LabAction[]).map((action) => ({ action, times: actions.get(action)?.times ?? 0, people: actions.get(action)?.people ?? 0 })),
  };
}
