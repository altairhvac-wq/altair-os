/**
 * Checks the HVAC Lab's chiller plant (shared/lib/hvac-lab/ch/*): Carrier's R-134a table, the plant's start sequence
 * and its alarms, the circuit (what a meter reads), that a technician with every tool proves every call to its one
 * answer, the lists, the callers' words against what the plant shows, and the pictures and points.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-ch.mjs
 */
import fs from "node:fs";
import { satF, satPsig } from "@/shared/lib/hvac-lab/ch/r134a";
import * as U from "@/shared/lib/hvac-lab/ch/unit";
import { readChAmps, readChDcVolts, readChOhms, readChVolts } from "@/shared/lib/hvac-lab/ch/circuit";
import { CH_DIAGNOSES, CH_FAULTS, CH_SECTIONS, chDayControls, chPartsFor } from "@/shared/lib/hvac-lab/ch/faults";
import { CH_EVIDENCE, CH_HINT_TESTS, CH_LOOKS, CH_UNIT, chSight } from "@/shared/lib/hvac-lab/ch/lab";
import * as C from "@/shared/lib/hvac-lab/ch/customer";
import { CH_POINTS, CH_VIEWS } from "@/shared/lib/hvac-lab/ch/points";
import { SENSOR_FAULT, chHome, chSequence } from "@/shared/lib/hvac-lab/ch/service";

let passed = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else { failed += 1; console.log(`FAIL ${name}${detail ? `: ${detail}` : ""}`); }
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const run = (parts, secs, c, each) => {
  let s = U.startCh(parts, c);
  for (let i = 0; i < secs; i += 1) { s = U.stepCh(s, parts, c, 1); if (each) each(s); }
  return s;
};
const HOT = chDayControls(CH_FAULTS.find((f) => f.id === "ch-strainer"));
const at = (id, secs) => { const f = CH_FAULTS.find((x) => x.id === id); return run(chPartsFor(f), secs, chDayControls(f)); };

// ------------------------------------------------------------------ 1. the refrigerant and the plant
check("R-134a: 40 F is about 35 psig", near(satPsig(40), 35, 1.5), satPsig(40));
check("R-134a: 100 F is about 124 psig", near(satPsig(100), 124, 2), satPsig(100));
check("R-134a: the table runs both ways", near(satF(satPsig(55)), 55, 0.3));
{
  let order = [];
  const s = run(U.GOOD_CH, 1500, HOT, (x) => { if (order.at(-1) !== x.phase) order.push(x.phase); });
  check("a healthy plant starts in order: pumps, vanes, oil, prelube, start, run", ["pumps", "vanes", "oil", "prelube", "starting", "running"].every((p, i, a) => order.indexOf(p) >= 0 && (i === 0 || order.indexOf(p) > order.indexOf(a[i - 1]))), order.join(">"));
  check("a healthy plant runs with no alarm", s.phase === "running" && s.alarms.length === 0, `${s.phase} ${s.alarms}`);
  check("a healthy plant brings the leaving water to its setpoint in 25 minutes", s.lcw < U.SETPOINT + 1, s.lcw);
}
for (const f of CH_FAULTS) {
  const s = at(f.id, 1500);
  check(`${f.id}: the plant does something wrong (a trip, an alert, an override, a wait or no power)`, !s.control || s.alarms.length > 0 || s.alerts.length > 0 || s.override !== "" || s.phase === "prestart", `${s.phase}`);
}

// ------------------------------------------------------------------ 2. what a meter reads
{
  const s = run(U.GOOD_CH, 300, HOT);
  const dead = { ...s, ctl: { ...s.ctl, disconnect: false } };
  check("480 between phases on the feeder lugs", near(readChVolts(s, "ML1", "ML2"), 480, 3));
  check("277 from a phase to ground", near(readChVolts(s, "DL1", "G"), 277, 3));
  check("120 on the control transformer's secondary", near(readChVolts(s, "X1", "X2"), 120, 2));
  check("the chilled water pump's starter is called: 120 on its output", near(readChVolts(s, "OCP", "X2"), 120, 2));
  check("flow proven: the input sees 24 V, the switch reads 0 across", near(readChVolts(s, "IN1", "INC"), 24, 1) && readChVolts(s, "FC1", "FC2") < 1);
  check("the transducer answers 0.5 to 4.5 V DC on a 5 V supply", readChDcVolts(s, "ETS", "ETG") > 0.5 && readChDcVolts(s, "ETS", "ETG") < 4.5 && near(readChDcVolts(s, "ET5", "ETG"), 5, 0.05));
  check("a pump motor's winding reads about an ohm", near(readChOhms(dead, "PC1", "PC2"), 1.2, 0.3));
  check("the leaving water thermistor reads kilohms", readChOhms(dead, "LW1", "LW2") > 3000 && readChOhms(dead, "LW1", "LW2") < 20000);
  check("the pumps draw their amps", near(readChAmps(s, "chwPump"), 30, 1) && near(readChAmps(s, "cwPump"), 48, 1));
}
check("main breaker left off: its line side live, its load side dead", (() => { const s = at("ch-main", 30); return near(readChVolts(s, "ML1", "ML2"), 480, 3) && readChVolts(s, "DL1", "DL2") === 0; })());
check("control fuse open: 120 before it, nothing after", (() => { const s = at("ch-ctrl-fuse", 30); return near(readChVolts(s, "F1A", "X2"), 120, 2) && readChVolts(s, "F1B", "X2") === 0; })());
check("a lost phase reads dead from the feeder lugs on", (() => { const s = at("ch-phase-loss", 30); return readChVolts(s, "ML1", "ML3") === 0 && near(readChVolts(s, "ML1", "ML2"), 480, 3); })());
check("low line: the feeder reads well under 480", (() => { const s = at("ch-low-line", 30); return readChVolts(s, "ML1", "ML2") < 440; })());
check("a dead chilled water pump: 480 at the motor, no amps, its winding open", (() => { const s = at("ch-chw-pump", 200); const d = { ...s, ctl: { ...s.ctl, disconnect: false } }; return near(readChVolts(s, "PC1", "PC2"), 480, 3) && readChAmps(s, "chwPump") === 0 && readChOhms(d, "PC1", "PC2") === Infinity; })());
check("a broken flow switch lead: the switch closed, the input dead", (() => { const s = run({ ...U.GOOD_CH, openWires: ["chwSwitchLead"] }, 200, HOT); return readChVolts(s, "FC1", "FC2") < 1 && readChVolts(s, "IN1", "INC") < 1; })());
check("a failed transducer: no signal", (() => { const s = at("ch-evap-xducer", 20); return readChDcVolts(s, "ETS", "ETG") === 0; })());

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = CH_UNIT.deadTests;
  for (const f of CH_FAULTS) {
    const parts = CH_UNIT.partsFor(f);
    const day = chDayControls(f);
    let s = CH_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = chSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (c) => { for (const t of CH_HINT_TESTS) readings.push({ test: t, value: CH_UNIT.read(s, parts, t), controls: c, scene: { ...chSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = CH_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    for (const secs of [30, 90, 120, 160, 200, 300, 300, 300]) { go(day, secs); take(day); }
    for (const t of DEAD) {
      const deadC = CH_UNIT.deadControls(day, t);
      let d = CH_UNIT.start(parts, deadC);
      for (let i = 0; i < 30; i += 1) d = CH_UNIT.step(d, parts, deadC, 0.1);
      readings.push({ test: t, value: CH_UNIT.read(d, parts, t), controls: deadC, scene: { ...chSight(d), age: 3 } });
    }
    const g = CH_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("22 calls", CH_FAULTS.length === 22, CH_FAULTS.length);
check("call ids are unique", new Set(CH_FAULTS.map((f) => f.id)).size === CH_FAULTS.length);
check("every call's answer is on the answer sheet", CH_FAULTS.every((f) => CH_DIAGNOSES[f.answer]));
check("every call is in a section", CH_FAULTS.every((f) => CH_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(CH_DIAGNOSES).every((d) => CH_FAULTS.some((f) => f.answer === d)));
check("both kinds of day have calls", CH_FAULTS.some((f) => f.day.wetBulbF >= 60) && CH_FAULTS.some((f) => f.day.wetBulbF < 60));

// ------------------------------------------------------------------ 5. the callers
for (const f of CH_FAULTS) {
  const caller = C.chCallerFor(f);
  check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
  const say = C.CH_SAY[f.id] ?? "";
  const back = C.chReadBack(say, f.answer);
  check(`${f.id}: the explanation names it, says what was done and what's next`, say.length > 60 && back.named && back.did && back.next, `${back.named}/${back.did}/${back.next}`);
  check(`${f.id}: the explanation has no shop talk`, back.shop.length === 0, back.shop.join(","));
  check(`${f.id}: the complaint never names the part`, !/\b(disconnect|breaker|fuse|phase|utility|pump|switch|valve|strainer|tower fan|bypass|tubes|refrigerant|oil|heater|motor|sensor|transducer|vane|actuator)\b/i.test(C.chComplaint(f)), C.chComplaint(f));
  const parts = chPartsFor(f);
  const c = chDayControls(f);
  let ran = false;
  let tripped = false;
  let ranThenTripped = false;
  const s = run(parts, 1500, c, (x) => { if (x.compRunning) ran = true; if (x.phase === "tripped") { if (ran) ranThenTripped = true; tripped = true; } });
  const truth = {
    dark: !s.control, wontStart: tripped && !ranThenTripped, waiting: !tripped && !ran && s.phase === "prestart", runsThenTrips: ranThenTripped,
    runsWarm: s.compRunning && !tripped && s.lcw > U.SETPOINT + 1, warning: s.compRunning && !tripped && s.alerts.length > 0,
  }[C.CH_SYMPTOM[f.answer]];
  check(`${f.id}: the complaint is what the plant does (${C.CH_SYMPTOM[f.answer]})`, truth, `${s.phase} lcw ${s.lcw.toFixed(1)}`);
}

// ------------------------------------------------------------------ 7. the touchscreen and the two-speed fan
{
  const on = run(U.GOOD_CH, 300, HOT);
  check("screen: a running plant reads its water and setpoint", chHome(on).setpoint === U.SETPOINT && !chHome(on).lcwFault && chSequence(on).length === 7);
  check("screen: no test of the outputs while it runs", !U.chCanTest(on));
  const stopped = { ...HOT, run: false };
  check("screen: a stopped plant can test an output", U.chCanTest(run(U.GOOD_CH, 5, stopped)));
  const t = run(U.GOOD_CH, 30, { ...stopped, test: { chwPump: true, towerFan: true } });
  check("screen: the test runs that pump and the fan on low, nothing else", t.chwPumpOut && !t.cwPumpOut && t.towerLow && !t.towerHigh && !t.compRunning);
  check("two speed: on low the low leads are live, the high leads dead", near(readChVolts(t, "TL1", "TL2"), 480, 3) && readChVolts(t, "TW1", "TW2") < 1);
  check("two speed: the feed lead draws the low speed amps", near(readChAmps(t, "towerFan"), 12, 1));
  const hot = { ...on, towerLow: true, towerHigh: true };
  check("two speed: on high the high leads are live, the low leads dead", near(readChVolts(hot, "TW1", "TW2"), 480, 3) && readChVolts(hot, "TL1", "TL2") < 1);
  const higher = run(U.GOOD_CH, 1500, { ...HOT, lcwSp: 48 });
  check("screen: the setpoint is the one the vanes hold", near(higher.lcw, 48, 1), higher.lcw);
  const dead = at("ch-tower-fan", 1500);
  check("tower fan failed: both windings read open", !Number.isFinite(readChOhms({ ...dead, ctl: { ...dead.ctl, disconnect: false } }, "TW1", "TW2")) || readChOhms({ ...dead, ctl: { ...dead.ctl, disconnect: false } }, "TW1", "TW2") > 1e6);
  const sensor = run({ ...U.GOOD_CH, lcwSensorOpen: true }, 30, HOT);
  check("screen: a failed sensor reads as a fault", chHome(sensor).lcwFault && chHome(sensor).lcw === SENSOR_FAULT);
}

// ------------------------------------------------------------------ 6. the pictures and points
const views = new Set(CH_VIEWS.map((v) => v.id));
check("every point is on one of the views", CH_POINTS.every((p) => views.has(p.view)));
check("point ids are unique", new Set(CH_POINTS.map((p) => p.id)).size === CH_POINTS.length);
check("every point sits inside its picture", CH_POINTS.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), CH_POINTS.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
check("every look has a spot on a picture", Object.keys(CH_LOOKS).every((k) => CH_POINTS.some((p) => p.spot.kind === "look" && p.spot.item === k)), Object.keys(CH_LOOKS).filter((k) => !CH_POINTS.some((p) => p.spot.kind === "look" && p.spot.item === k)).join(","));
for (const v of CH_VIEWS) {
  for (const size of ["", "-3520", "-thumb"]) check(`picture ${v.id}${size}`, fs.existsSync(`public/marketing/hvac-lab/ch/v2/${v.id}${size}.webp`));
}
check("the Lab home card", fs.existsSync("public/marketing/hvac-lab/unit-ch.webp"));
const nodes = new Set(CH_POINTS.filter((p) => p.spot.kind === "terminal").map((p) => p.spot.node));
check("every terminal a hint can test has a point", CH_HINT_TESTS.filter((t) => t.tool === "volts" || t.tool === "vdc" || t.tool === "ohms").every((t) => nodes.has(t.a) && nodes.has(t.b)),
  CH_HINT_TESTS.filter((t) => (t.tool === "volts" || t.tool === "vdc") && !(nodes.has(t.a) && nodes.has(t.b))).map((t) => `${t.a}-${t.b}`).join(","));

console.log(`${passed}/${passed + failed} checks passed`);
if (failed) process.exit(1);
