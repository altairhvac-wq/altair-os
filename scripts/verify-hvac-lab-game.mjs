/**
 * Checks the HVAC Lab's game rules (shared/lib/hvac-lab/game.ts) and how progress keeps them:
 *  1. The Call of the Day: the same call for a day, never the same unit two days running, every unit comes up.
 *  2. The career: ranks earned only by proven calls, in order, with the right requirements.
 *  3. Missed calls come back after 2 days, then once more 7 days after they're proven.
 *  4. The streak, and progress saving and reading all of it back.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-game.mjs
 */
const G = await import("@/shared/lib/hvac-lab/game");
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };

// 1. the Call of the Day
check("282 calls across the 10 public units", G.ALL_CALLS.length === 282 && new Set(G.ALL_CALLS.map((c) => c.unit)).size === 10, G.ALL_CALLS.length);
check("call ids are unique across units", new Set(G.ALL_CALLS.map((c) => c.id)).size === G.ALL_CALLS.length);
const start = G.dayNumber(new Date(2026, 11, 21));
check("the same day gives the same call", G.callOfTheDay(start).id === G.callOfTheDay(start).id);
let sameUnit = 0;
const units = new Map();
const ids = new Set();
for (let d = start; d < start + 365; d += 1) {
  const c = G.callOfTheDay(d);
  if (c.unit === G.callOfTheDay(d - 1).unit) sameUnit += 1;
  units.set(c.unit, (units.get(c.unit) ?? 0) + 1);
  ids.add(c.id);
}
check("never the same unit two days running (a year)", sameUnit === 0, sameUnit);
check("every unit comes up about equally (once a round)", units.size === 10 && Math.min(...units.values()) >= 35, JSON.stringify(Object.fromEntries(units)));
check("over 100 different calls in a year", ids.size > 100, ids.size);
check("local midnight starts a new day", G.dayNumber(new Date(2026, 11, 21, 23, 59)) + 1 === G.dayNumber(new Date(2026, 11, 22, 0, 1)));

// 2. the career
const solve = (pred, n) => Object.fromEntries(G.ALL_CALLS.filter(pred).slice(0, n).map((c) => [c.id, true]));
check("nothing proven: Apprentice", G.careerOf({}).rank.id === "apprentice");
check("guesses never count", G.careerOf(Object.fromEntries(G.ALL_CALLS.map((c) => [c.id, false]))).rank.id === "apprentice");
check("5 proven: Helper", G.careerOf(solve(() => true, 5)).rank.id === "helper");
check("20 proven on one unit, no hard ones: still Helper", G.careerOf(solve((c) => c.unit === "furnace" && c.level < 3, 20)).rank.id === "helper");
const service = { ...solve((c) => c.unit === "furnace" && c.level < 3, 18), ...solve((c) => c.unit === "ac" && c.level === 3, 2) };
check("20 proven, 2 units, 2 hard: Service tech", G.careerOf(service).rank.id === "service", JSON.stringify(G.careerOf(service)));
check("everything proven: Master tech, nothing next", G.careerOf(solve(() => true, 999)).rank.id === "master" && G.careerOf(solve(() => true, 999)).next === null);
check("the bar grows with each proven call and stays short of full until the rank", G.careerOf({}).toNext < G.careerOf(solve(() => true, 2)).toNext && G.careerOf(solve(() => true, 2)).toNext < G.careerOf(solve(() => true, 4)).toNext && G.careerOf(solve(() => true, 4)).toNext < 1);
check("the bar says what the words under it say: nothing proven is empty, 1 of 5 is a fifth", G.careerOf({}).toNext === 0 && Math.abs(G.careerOf(solve(() => true, 1)).toNext - 0.2) < 1e-9);
check("all the calls but not the hard ones: nearly there, not full", (() => { const t = G.careerOf(solve((c) => c.unit === "furnace" && c.level < 3, 20)).toNext; return t > 0.8 && t < 1; })());
{
  // Every call in the Lab, one at a time: the bar only drops when a rank is earned, and is never full or below empty.
  let bad = 0, before = G.careerOf({});
  for (let n = 1; n <= G.ALL_CALLS.length; n += 1) {
    const now = G.careerOf(solve(() => true, n));
    if (now.next && (now.toNext < 0 || now.toNext >= 1)) bad += 1;
    if (now.rank.id === before.rank.id && now.toNext < before.toNext) bad += 1;
    before = now;
  }
  check("the bar never slips back inside a rank", bad === 0, bad);
}
check("there are enough hard calls for Master tech", G.ALL_CALLS.filter((c) => c.level >= 3).length >= G.RANKS.at(-1).hard, G.ALL_CALLS.filter((c) => c.level >= 3).length);

// 3. missed calls come back
const d0 = 20000;
const miss = G.nextReview(undefined, d0, false);
check("a miss comes back in 2 days", miss.due === d0 + 2 && miss.box === 0);
check("a proven call that was never missed isn't scheduled", G.nextReview(undefined, d0, true) === null);
const proven1 = G.nextReview(miss, d0 + 2, true);
check("proven after a miss: back once more in 7 days", proven1.due === d0 + 9 && proven1.box === 1);
check("proven again: off the list", G.nextReview(proven1, d0 + 9, true) === null);
check("missed again: back in 2 days", G.nextReview(proven1, d0 + 9, false).due === d0 + 11);
const due = G.dueCalls({ [G.ALL_CALLS[3].id]: { due: d0 + 1, box: 0 }, [G.ALL_CALLS[5].id]: { due: d0 - 1, box: 1 }, gone: { due: d0, box: 0 } }, d0 + 1);
check("due calls: oldest first, unknown ids ignored", due.length === 2 && due[0].id === G.ALL_CALLS[5].id);

// 4. the streak and progress
let s = G.NO_STREAK;
s = G.nextStreak(s, d0, true); s = G.nextStreak(s, d0 + 1, true); s = G.nextStreak(s, d0 + 1, true);
check("two days in a row: streak 2 (twice in a day counts once)", s.count === 2 && s.best === 2);
check("a day missed: the streak shows 0 until the next proof", G.liveStreak(s, d0 + 3) === 0 && G.liveStreak(s, d0 + 2) === 2);
s = G.nextStreak(s, d0 + 3, true);
check("after a gap it starts over at 1, best kept", s.count === 1 && s.best === 2);
check("not proven: no change", G.nextStreak(s, d0 + 4, false) === s);
const store = {};
globalThis.window = { localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, addEventListener() {}, removeEventListener() {} };
const P = await import("@/shared/lib/hvac-lab/progress");
const rt = G.ALL_CALLS.find((c) => c.unit === "rt");
P.markSolved(rt.id, false); P.markGame(rt.id, false, d0, true);
P.markSolved("bo-tank", true); P.markGame("bo-tank", true, d0, true);
store.altair_hvac_lab_v1 += " ";
const p = P.readProgress();
check("progress keeps a missed rooftop call's review", p.review[rt.id]?.due === d0 + 2, JSON.stringify(p.review));
check("progress keeps the streak", p.streak.count === 1 && p.streak.last === d0, JSON.stringify(p.streak));
check("progress from before the game reads fine", (() => { store.altair_hvac_lab_v1 = JSON.stringify({ solved: { "ac-breaker": true }, toured: true, best: {} }); const q = P.readProgress(); return q.solved["ac-breaker"] && q.streak.count === 0 && Object.keys(q.review).length === 0; })());
check("junk in storage is ignored", (() => { store.altair_hvac_lab_v1 = JSON.stringify({ review: { "rt-belt": { due: "x", box: 3 } }, streak: { last: "y" } }); const q = P.readProgress(); return Object.keys(q.review).length === 0 && q.streak.count === 0; })());

for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
