/**
 * Checks the HVAC Lab's analytics (shared/lib/hvac-lab/analytics.ts): every label it builds is one the engagement
 * collector accepts, and the summary the platform analytics page shows adds them up right.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-analytics.mjs
 */
import { isValidEngagementLabel } from "@/shared/lib/analytics/engagement";
import { LAB_ACTIONS, LAB_APP_INSTALLED_LABEL, LAB_APP_LAUNCH_LABEL, LAB_APP_PREFIX, LAB_APP_START_LABEL, LAB_RETURN_LABEL, labActionLabel, labAppPickLabel, labAppStepLabel, labLabels, labLeftLabel, summarizeLab } from "@/shared/lib/hvac-lab/analytics";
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
// The installed Lab app (2026-12-25): its own labels are valid, are counted on their own, and change nothing above.
const steps = ["open", "read1", "hint", "giveup", "wrong", "solved", "repaired", "told", "report", "next"];
const pickUnits = ["furnace", "ac", "hp", "ms", "gp", "bo", "rt", "wi", "ch", "ah", "ip"];
const appLabels = [LAB_APP_LAUNCH_LABEL, LAB_APP_INSTALLED_LABEL, LAB_APP_START_LABEL, `${LAB_APP_PREFIX}press-lab`, `${LAB_APP_PREFIX}press-page`, ...steps.map(labAppStepLabel), ...pickUnits.map(labAppPickLabel), ...Object.keys(LAB_ACTIONS).map(labActionLabel)];
const badApp = appLabels.filter((l) => !isValidEngagementLabel(l));
check("every Lab app label is a valid engagement label", badApp.length === 0, badApp.join(", "));
const appRows = [
  { label: LAB_APP_LAUNCH_LABEL, events: 9, visitors: 3 },
  { label: `${LAB_APP_PREFIX}press-lab`, events: 2, visitors: 2 },
  { label: `${LAB_APP_PREFIX}press-page`, events: 1, visitors: 1 },
  { label: LAB_APP_INSTALLED_LABEL, events: 2, visitors: 2 },
  { label: labAppStepLabel("open"), events: 7, visitors: 3 },
  { label: labAppStepLabel("read1"), events: 6, visitors: 2 },
  { label: labAppStepLabel("solved"), events: 4, visitors: 2 },
  { label: labAppStepLabel("repaired"), events: 3, visitors: 1 },
  { label: labAppStepLabel("hint"), events: 5, visitors: 2 },
  { label: LAB_APP_START_LABEL, events: 8, visitors: 3 },
  { label: labAppPickLabel("furnace"), events: 4, visitors: 2 },
  { label: labAppPickLabel("ms"), events: 6, visitors: 3 },
  { label: labActionLabel("share-rank"), events: 4, visitors: 2 },
  { label: labActionLabel("room-made"), events: 1, visitors: 1 },
  { label: "lab-do-somethingelse", events: 9, visitors: 9 },
];
const withApp = summarizeLab([...rows, ...appRows]);
check("the app's counts", JSON.stringify(withApp.app) === JSON.stringify({ presses: 3, installs: 2, launches: 9, people: 3, opened: 3, firstReading: 2, solved: 2, repaired: 1, started: 3, picks: [{ unit: "ms", people: 3 }, { unit: "furnace", people: 2 }] }), JSON.stringify(withApp.app));
check("the app's labels change nothing else", JSON.stringify({ ...withApp, app: null, actions: null }) === JSON.stringify({ ...s, app: null, actions: null }));
check("no app use reads as zeros", Object.values(s.app).every((n) => n === 0 || (Array.isArray(n) && n.length === 0)), JSON.stringify(s.app));
// The game around the calls (2026-12-26): the player card, sharing, dares and playing together.
check("what people do around the calls is counted by action", withApp.actions.find((a) => a.action === "share-rank")?.times === 4 && withApp.actions.find((a) => a.action === "share-rank")?.people === 2 && withApp.actions.find((a) => a.action === "room-made")?.people === 1, JSON.stringify(withApp.actions));
check("every action is listed, and an unknown one is ignored", withApp.actions.length === Object.keys(LAB_ACTIONS).length && s.actions.every((a) => a.times === 0 && a.people === 0));
// Names for the page.
check("unit names", labUnitName("ms") === "Mini split" && labUnitName("wi") === "Walk-in");
check("call names", labCallName("ms", 25).length > 5 && labCallName("furnace", 1).length > 5, labCallName("ms", 25));
check("a wrong answer's slug turns back into its label", labAnswerLabel("ms", "levstuck") !== "levstuck", labAnswerLabel("ms", "levstuck"));

for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
