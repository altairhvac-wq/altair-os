/**
 * Checks the HVAC Lab's analytics (shared/lib/hvac-lab/analytics.ts): every label it builds is one the engagement
 * collector accepts, and the summary the platform analytics page shows adds them up right.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-analytics.mjs
 */
import { isValidEngagementLabel } from "@/shared/lib/analytics/engagement";
import { LAB_RETURN_LABEL, labLabels, labLeftLabel, summarizeLab } from "@/shared/lib/hvac-lab/analytics";
import { labAnswerLabel, labCallName, labUnitName } from "@/shared/lib/hvac-lab/analytics-catalog";

let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };

// Every label the bench can send is a valid engagement label (lowercase slug, 64 characters at most).
const units = ["furnace", "ac", "hp", "ms", "gp", "bo", "rt", "wi", "ip", "ch", "ah"];
const all = [LAB_RETURN_LABEL];
for (const u of units) {
  for (const step of ["open", "read1", "hint", "giveup", "wrong", "solved", "repaired", "told", "report", "next"]) {
    all.push(...labLabels(step, u, 26, { mode: "solo", seconds: 700, answer: "transformerSecondaryOpenLongName", proven: true, readings: 14 }));
  }
  for (const stage of ["call", "reading", "answer", "repaired", "report"]) all.push(labLeftLabel(stage, u, 26));
}
const bad = all.filter((l) => !isValidEngagementLabel(l));
check("every Lab label is a valid engagement label", bad.length === 0, bad.join(", "));

// Simulated plays, as the collector would count them (times and different people per label).
const counts = new Map();
const play = (person, labels) => { for (const l of labels) { const x = counts.get(l) ?? { events: 0, people: new Set() }; x.events += 1; x.people.add(person); counts.set(l, x); } };
// Three people open mini split call 25; two take a reading; one picks the wrong part twice, then the right one; one gives up.
for (const p of ["a", "b", "c"]) play(p, labLabels("open", "ms", 25, { mode: "help" }));
play("a", labLabels("read1", "ms", 25, { seconds: 20 }));
play("b", labLabels("read1", "ms", 25, { seconds: 200 }));
play("a", labLabels("wrong", "ms", 25, { answer: "levStuck" }));
play("a", labLabels("wrong", "ms", 25, { answer: "levStuck" }));
play("a", labLabels("solved", "ms", 25, { proven: true, seconds: 400, readings: 5 }));
play("a", labLabels("told", "ms", 25));
play("a", labLabels("report", "ms", 25));
play("b", labLabels("hint", "ms", 25));
play("b", labLabels("giveup", "ms", 25));
play("c", [labLeftLabel("call", "ms", 25)]);
// One of them also opens a furnace call and solves it, unproven, fast.
play("a", labLabels("open", "furnace", 3, { mode: "solo" }));
play("a", labLabels("solved", "furnace", 3, { proven: false, seconds: 50, readings: 1 }));
play("b", [LAB_RETURN_LABEL]);
// Labels that aren't the Lab's new ones (the older generic ones, other tools) are ignored.
play("z", ["lab-start-help", "lab-wrong", "lab-share-picture", "labor-rate"]);
const rows = [...counts].map(([label, x]) => ({ label, events: x.events, visitors: x.people.size }));
const s = summarizeLab(rows);
const ms = s.units.find((u) => u.unit === "ms");
const c25 = s.calls.find((c) => c.unit === "ms" && c.call === 25);
check("players: everyone who opened a call, per unit", s.players === 4, s.players);
check("calls opened", s.callsOpened === 4, s.callsOpened);
check("calls solved", s.callsSolved === 2, s.callsSolved);
check("came back another day", s.returning === 1, s.returning);
check("mini split: 3 opened, 2 read, 1 solved, 1 told, 1 report", ms && ms.opened === 3 && ms.firstReading === 2 && ms.solved === 1 && ms.told === 1 && ms.report === 1, JSON.stringify(ms));
check("mini split: 2 wrong answers, 1 hint, 1 gave up", ms && ms.wrong === 2 && ms.hints === 1 && ms.gaveUp === 1, JSON.stringify(ms));
check("call 25: opened 3, solved 1 proven", c25 && c25.opened === 3 && c25.solved === 1 && c25.proven === 1, JSON.stringify(c25));
check("call 25: the wrong part picked most", c25?.topWrong?.answer === "levstuck" && c25.topWrong.times === 2, JSON.stringify(c25?.topWrong));
check("call 25: left during the customer's call once", c25?.left === 1 && s.left.find((x) => x.stage === "call")?.times === 1);
check("the most stuck call is first", s.calls[0].unit === "ms" && s.calls[0].call === 25);
check("time to the first reading in buckets", s.firstReading.find((x) => x.bucket === "t1")?.times === 1 && s.firstReading.find((x) => x.bucket === "t3")?.times === 1, JSON.stringify(s.firstReading));
check("time to solve in buckets", s.solveTime.find((x) => x.bucket === "t1")?.times === 1 && s.solveTime.find((x) => x.bucket === "t3")?.times === 1, JSON.stringify(s.solveTime));
// Names for the page.
check("unit names", labUnitName("ms") === "Mini split" && labUnitName("wi") === "Walk-in");
check("call names", labCallName("ms", 25).length > 5 && labCallName("furnace", 1).length > 5, labCallName("ms", 25));
check("a wrong answer's slug turns back into its label", labAnswerLabel("ms", "levstuck") !== "levstuck", labAnswerLabel("ms", "levstuck"));

for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
