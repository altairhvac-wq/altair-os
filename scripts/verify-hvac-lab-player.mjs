/**
 * Checks the HVAC Lab's player card (shared/lib/hvac-lab/player.ts) and dares (shared/lib/hvac-lab/dare.ts):
 *  1. Call signs: what may be typed, the length, and the words that are not allowed.
 *  2. The score sheet: career points, the average, perfect calls and each unit's line, from saved progress.
 *  3. The log of finished calls: newest first, one line per call per day, never longer than its limit.
 *  4. Dares: a link's score and name are untrusted, and what the report says about each result.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-player.mjs
 */
const P = await import("@/shared/lib/hvac-lab/player");
const D = await import("@/shared/lib/hvac-lab/dare");
const G = await import("@/shared/lib/hvac-lab/game");
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };

// 1. call signs
check("a plain call sign is kept", P.cleanName("Big Mike 42") === "Big Mike 42");
check("anything that could be markup or a link is dropped", P.cleanName('<img src=x onerror="a()">') === "img srcx onerror" && !/[<>"'=()/:]/.test(P.cleanName("javascript:alert(1)//https://x.y")) && !/[<>"'=()/:&]/.test(P.cleanName("a&b<c>d\"e'f")), P.cleanName('<img src=x onerror="a()">'));
check("at most 16 characters", P.cleanName("a".repeat(40)).length === P.NAME_MAX);
check("one space at a time, none in front", P.cleanName("   Sam    the   tech") === "Sam the tech");
check("accented letters are letters", P.cleanName("José Ñ") === "José Ñ");
check("ordinary names are allowed", ["Sam", "Cassidy", "Dickson", "Hancock", "Scunthorpe Tech", "Class 3B", "Assistant", "Ashkenazi", "Grape Ape", ""].every(P.nameAllowed));
check("blocked words are refused: spelled with digits, spaced out, or stuck to another word", ["sh1t", "F.U.C.K", "Nazi Tech", "b1tch", "dumbshit", "Sh1thead 99", "f u c k"].every((n) => !P.nameAllowed(n)));
check("a player with no call sign is called Tech", P.playerName(P.NO_PLAYER) === "Tech" && P.playerName({ name: "Sam" }) === "Sam");
check("eight badges and six colors, all named", P.BADGES.length === 8 && P.BADGES.every((b) => P.BADGE_NAMES[b]) && Object.keys(P.COLORS).length === 6 && Object.keys(P.COLORS).every((c) => P.COLOR_NAMES[c] && /^#[0-9a-f]{6}$/.test(P.COLORS[c])));

// 2. the score sheet
const furnace = G.ALL_CALLS.filter((c) => c.unit === "furnace");
const ac = G.ALL_CALLS.filter((c) => c.unit === "ac");
const none = P.careerStats({ solved: {}, best: {}, streak: G.NO_STREAK });
check("nothing played: zeros, no average, every unit listed", none.proven === 0 && none.points === 0 && none.average === null && none.perfect === 0 && none.units.length === 10 && none.total === G.ALL_CALLS.length);
const some = P.careerStats({
  solved: { [furnace[0].id]: true, [furnace[1].id]: true, [furnace[2].id]: false, [ac[0].id]: true, "not-a-call": true },
  best: { [furnace[0].id]: 100, [furnace[1].id]: 85, [furnace[2].id]: 70, [ac[0].id]: 100, "not-a-call": 100 },
  streak: { last: 10, count: 2, best: 5 },
});
check("career points are the best scores added up", some.points === 355, some.points);
check("the average is over scored calls", some.average === 89, some.average);
check("perfect calls and proven calls are counted (a call that isn't the Lab's is ignored)", some.perfect === 2 && some.proven === 3);
check("the best streak", some.bestStreak === 5);
const fu = some.units.find((u) => u.unit === "furnace");
check("each unit has its own line", fu.proven === 2 && fu.scored === 3 && fu.points === 255 && fu.total === furnace.length && some.units.find((u) => u.unit === "ac").points === 100, JSON.stringify(fu));
check("the units add up to the whole", some.units.reduce((n, u) => n + u.total, 0) === some.total && some.units.reduce((n, u) => n + u.points, 0) === some.points);

// 3. the log
const entry = (id, day, points = 80) => ({ id, unit: "furnace", call: 1, points, proven: true, seconds: 100, day });
let log = [];
for (let i = 0; i < 60; i += 1) log = P.logWith(log, entry(`c${i}`, 100 + i));
check("the log keeps the newest calls, newest first", log.length === P.LOG_MAX && log[0].id === "c59" && log[log.length - 1].id === `c${60 - P.LOG_MAX}`);
const again = P.logWith(log, entry("c59", 159, 95));
check("the same call on the same day replaces its line", again.length === P.LOG_MAX && again[0].points === 95 && again.filter((e) => e.id === "c59").length === 1);
const nextDay = P.logWith(log, entry("c59", 160, 95));
check("the same call on another day is a new line", nextDay.filter((e) => e.id === "c59").length === 2);

// 4. dares
const q = (s) => new URLSearchParams(s);
check("a dare is read from a link", JSON.stringify(D.readDare(q("call=12&beat=87&by=Sam"))) === JSON.stringify({ points: 87, by: "Sam" }));
check("no score, no dare", D.readDare(q("call=12")) === null && D.readDare(q("beat=")) === null);
check("a score that isn't 0 to 100 is no dare", ["101", "-5", "9.5", "1e2", "abc", "0087"].every((b) => D.readDare(q(`beat=${b}`)) === null) && D.readDare(q("beat=0")).points === 0 && D.readDare(q("beat=100")).points === 100);
check("the name is cleaned, and a blocked one is dropped", D.readDare(q("beat=90&by=%3Cb%3ESam%3C%2Fb%3E")).by === "bSamb" && D.readDare(q("beat=90&by=sh1thead")).by === "" && D.readDare(q(`beat=90&by=${"x".repeat(80)}`)).by.length === 16);
check("a scored call's link carries the dare; a looked-up answer doesn't", JSON.stringify(D.dareQuery(87, "Sam")) === JSON.stringify({ beat: "87", by: "Sam" }) && JSON.stringify(D.dareQuery(87, "")) === JSON.stringify({ beat: "87" }) && JSON.stringify(D.dareQuery(null, "Sam")) === "{}");
check("a link made from a score reads back the same", (() => { const d = D.readDare(q(new URLSearchParams(D.dareQuery(64, "Big Mike 42")).toString())); return d.points === 64 && d.by === "Big Mike 42"; })());
check("said as the call opens", D.dareLine({ points: 87, by: "Sam" }) === "Sam scored 87 on this call. Can you beat it?" && D.dareLine({ points: 87, by: "" }) === "Someone scored 87 on this call. Can you beat it?");
const sam = { points: 87, by: "Sam" };
check("beaten", D.dareResult(sam, 95).beaten === true && D.dareResult(sam, 95).text === "You beat Sam\u2019s 87 by 8.");
check("tied, short, and no score are not beaten", !D.dareResult(sam, 87).beaten && !D.dareResult(sam, 80).beaten && !D.dareResult(sam, null).beaten && D.dareResult(sam, 80).text === "Sam\u2019s 87 stands. You were 7 short." && D.dareResult({ points: 87, by: "" }, 80).text === "The 87 stands. You were 7 short.", D.dareResult({ points: 87, by: "" }, 80).text);

for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
