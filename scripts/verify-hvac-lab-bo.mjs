/**
 * Checks the HVAC Lab's boiler (shared/lib/hvac-lab/bo):
 *
 *  1. A HEALTHY BOILER READS LIKE ONE against the Burnham ES2 manual's sequence and settings [M].
 *  2. THE CONTROL SHOWS THE MANUAL'S STATUS for the calls that cause them.
 *  3. EVERY PROBLEM CAN BE PROVEN by a tech with every tool.
 *  4. THE LISTS hang together.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-bo.mjs
 *   (npm run verify:hvac-lab-bo)
 */
import { readBoAmps, readBoMicroamps, readBoOhms, readBoVolts } from "@/shared/lib/hvac-lab/bo/circuit";
import { BO_DIAGNOSES, BO_FAULTS, BO_SECTIONS, boPartsFor } from "@/shared/lib/hvac-lab/bo/faults";
import * as U from "@/shared/lib/hvac-lab/bo/unit";
import { BO_EVIDENCE, BO_HINT_TESTS, BO_UNIT, boSight, boWiresAt } from "@/shared/lib/hvac-lab/bo/lab";

let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`);
};
const near = (x, want, tol) => Math.abs(x - want) <= tol;
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);
function run(parts, seconds, controls, from = null, each = null) {
  let s = from ?? U.startBo(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) { s = U.stepBo(s, parts, controls, 0.1); each?.(s); }
  return s;
}
const good = U.GOOD_BO;
const COLD = { ...U.BO_CONTROLS, outdoorF: 22, insideF: 61, startWaterF: 82 };
const dayOf = (f) => ({ ...U.BO_CONTROLS, ...f.day });

// ------------------------------------------------------------------ 1. a healthy boiler
{
  const t = {};
  run(good, 3600, COLD, null, (x) => {
    if (x.circRunning && t.circ === undefined) t.circ = x.time;
    if (x.endSwitch && t.damper === undefined) t.damper = x.time;
    if (x.sparking && t.spark === undefined) t.spark = x.time;
    if (x.mainLit && t.main === undefined) t.main = x.time;
    if (x.phase === "satisfied" && t.sat === undefined) { t.sat = x.time; t.satF = x.waterF; }
  });
  check("[M] the circulator starts with the call", t.circ !== undefined && t.circ < 1);
  check("[M] the damper opens and proves before the spark", t.damper < t.spark, `${r1(t.damper)} / ${r1(t.spark)}`);
  check("[M] 2 s pre-purge after the damper proves", near(t.spark - t.damper, 2, 0.3), r1(t.spark - t.damper));
  check("[M] the main burners light off a proven pilot", t.main > t.spark && t.main - t.spark < 15);
  check("[M] the burner stops at the 180 F setpoint", t.sat !== undefined && near(t.satF, 180, 1.5), r1(t.satF));
  const run1 = run(good, 600, COLD);
  check("[T] a good flame signal on the rod, about 4 µA", near(readBoMicroamps(run1), 4.2, 0.4), r1(readBoMicroamps(run1)));
  check("running: STA 8", run1.status === 8);
  check("[M] cold fill about 12 psi, rising a few psi as it heats", near(U.startBo(good, COLD).psi, 13, 1.5) && run1.psi > 13 && run1.psi < 20, `${r1(U.startBo(good, COLD).psi)} -> ${r1(run1.psi)}`);
  check("a 5 to 25 F drop from supply to return (smaller at part load)", near(run1.waterF - run1.returnF, 15, 10), r1(run1.waterF - run1.returnF));
  check("120 V at the control, 24 V on T1 and at the pilot and main", near(readBoVolts(run1, "CL", "CN"), 120, 2) && near(readBoVolts(run1, "T1", "XC"), 24.4, 1) && near(readBoVolts(run1, "PV", "GVC"), 24.4, 1) && near(readBoVolts(run1, "MV", "GVC"), 24.4, 1));
  check("[T] manifold 3.5 in. w.c., inlet about 6.4 flowing", near(U.readGas(run1, "manifold"), 3.5, 0.1) && near(U.readGas(run1, "inlet"), 6.4, 0.2));
  check("the circulator draws about 0.8 A", near(readBoAmps(run1, "circulator"), 0.8, 0.1));
  const warm = run(good, 60, { ...COLD, startWaterF: 160 });
  check("[M] a warm boiler circulates first (pre-purge) before it fires", warm.circRunning && !warm.mainLit && warm.status === 1);
  const off = run(good, 3, { ...COLD, serviceSwitch: false, call: false }, run1);
  check("power off: the circulator reads its winding, the valve its coils", near(readBoOhms(off, "CIRC1", "CIRC2"), 58, 3) && near(readBoOhms(off, "MV", "GVC"), 33, 3) && near(readBoOhms(off, "PV", "GVC"), 48, 3));
  check("power off: nothing reads live", readBoVolts(off, "CL", "CN") < 1 && readBoVolts(off, "CIRC1", "CIRC2") < 1);
}

// ------------------------------------------------------------------ 2. the control's status [M]
{
  const want = {
    "bo-switch": ["off"], "bo-low-water": ["off"], "bo-sensor": ["Err"], "bo-damper": [18, 20], "bo-end-switch": [20], "bo-harness": [20],
    "bo-chimney": [15], "bo-rollout": [15], "bo-aux-limit": [15], "bo-spark": [6, 10], "bo-pilot": [6, 10], "bo-rod": [7, 10], "bo-gas-off": [10],
    "bo-low-gas": [8, 10, 13], "bo-main-coil": [8],
  };
  for (const f of BO_FAULTS) {
    const w = want[f.id];
    if (!w) continue;
    const seen = new Set();
    run(boPartsFor(f), 1200, dayOf(f), null, (s) => seen.add(String(s.status)));
    for (const code of w) check(`${f.id}: the display shows ${code}`, seen.has(String(code)), [...seen].join(","));
  }
}

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = [["CIRC1", "CIRC2"], ["XR", "XC"], ["PV", "GVC"], ["MV", "GVC"], ["DM5", "DC"], ["SP1", "SP2"], ["RO1", "RO2"], ["AL1", "AL2"], ["SEN1", "SEN2"]].map(([a, b]) => ({ tool: "ohms", a, b }));
  for (const f of BO_FAULTS) {
    const parts = BO_UNIT.partsFor(f);
    const day = dayOf(f);
    let s = BO_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = boSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: BO_UNIT.read(s, parts, t), controls: c, scene: { ...boSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = BO_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    go(day, 12); take(BO_HINT_TESTS, day);
    go(day, 60); take(BO_HINT_TESTS, day);
    go(day, 300); take(BO_HINT_TESTS, day);
    go(day, 400); take(BO_HINT_TESTS, day);
    for (const t of DEAD) {
      const dead = BO_UNIT.deadControls(day, t);
      let d = BO_UNIT.start(parts, dead);
      for (let i = 0; i < 30; i += 1) d = BO_UNIT.step(d, parts, dead, 0.1);
      readings.push({ test: t, value: BO_UNIT.read(d, parts, t), controls: dead, scene: { ...boSight(d), age: 3 } });
    }
    const g = BO_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("24 calls", BO_FAULTS.length === 24);
check("call ids are unique", new Set(BO_FAULTS.map((f) => f.id)).size === BO_FAULTS.length);
check("every call's answer is on the answer sheet", BO_FAULTS.every((f) => BO_DIAGNOSES[f.answer]));
check("every call is in a section", BO_FAULTS.every((f) => BO_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(BO_DIAGNOSES).every((d) => BO_FAULTS.some((f) => f.answer === d)));
check("ohms lifts the thermostat wires on T1", boWiresAt("T1").length === 1);

for (const f of failures.slice(0, process.argv.includes("--all") ? 999 : 60)) console.error(`  FAIL  ${f}`);
console.log(`\n${passed}/${passed + failures.length} checks passed`);
if (failures.length) process.exitCode = 1;
