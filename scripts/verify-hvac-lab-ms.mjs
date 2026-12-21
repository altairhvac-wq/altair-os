/**
 * Checks the HVAC Lab's mini split (shared/lib/hvac-lab/ms):
 *  1. A HEALTHY UNIT READS LIKE ONE in cooling and heat, with the manual's numbers.
 *  2. THE CODES: each call shows the lamp and LED codes the manual gives for it.
 *  3. EVERY PROBLEM CAN BE PROVEN by a tech with every tool, the S2-S3 bridge and power-off tests.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-ms.mjs
 *   (npm run verify:hvac-lab-ms)
 */
import { readMsDc, readMsOhms, readMsVolts } from "@/shared/lib/hvac-lab/ms/circuit";
import { MS_DIAGNOSES, MS_FAULTS, MS_SECTIONS, msPartsFor } from "@/shared/lib/hvac-lab/ms/faults";
import * as U from "@/shared/lib/hvac-lab/ms/unit";
import { MS_EVIDENCE, MS_HINT_TESTS, MS_UNIT, msSight } from "@/shared/lib/hvac-lab/ms/lab";

let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`);
};
const near = (x, want, tol) => Math.abs(x - want) <= tol;
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);
function run(parts, seconds, controls = U.MS_CONTROLS, from = null) {
  let s = from ?? U.startMs(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) s = U.stepMs(s, parts, controls, 0.1);
  return s;
}
const good = U.GOOD_MS;
const dayOf = (f) => ({ ...U.MS_CONTROLS, ...f.day });

// ------------------------------------------------------------------ 1. a healthy unit
{
  const s = run(good, 600);
  check("cool: the compressor runs at a part-load frequency", s.compRunning && s.compFreq > 30 && s.compFreq < 95, r1(s.compFreq));
  check("cool: suction about 115 to 130 psig on the service port", near(U.readGauge(s), 122, 10), r1(U.readGauge(s)));
  check("cool: supply air 50 to 62", near(s.supplyAir, 56, 6), r1(s.supplyAir));
  check("cool: lamp lit, LED lit, no codes", s.lamp === 0 && s.led === "lit");
  check("[M] 230 V class at the head's S1-S2", near(readMsVolts(s, good, "IS1", "IS2"), 240, 8));
  check("[M] the bus 260 to 370 VDC", readMsDc(s, good, "BUSP", "BUSN") > 260 && readMsDc(s, good, "BUSP", "BUSN") < 370, r1(readMsDc(s, good, "BUSP", "BUSN")));
  const serial = Array.from({ length: 30 }, (_, i) => readMsDc(run(good, 0.1 * i, U.MS_CONTROLS, s), good, "IS3", "IS2"));
  check("[M] S2-S3 jumps between about 10 and 20 VDC", Math.min(...serial) > 9 && Math.max(...serial) < 21 && Math.max(...serial) - Math.min(...serial) > 4, `${r1(Math.min(...serial))}..${r1(Math.max(...serial))}`);
  const off = run(good, 1, { ...U.MS_CONTROLS, disconnect: false }, s);
  check("[M] the bus still holds a charge just after the disconnect is pulled", readMsDc(off, good, "BUSP", "BUSN") > 250);
  const dead = run(good, 150, { ...U.MS_CONTROLS, disconnect: false }, s);
  check("[M] compressor U-V 1.60 to 2.17 ohms", readMsOhms(dead, good, "CU", "CV") >= 1.6 && readMsOhms(dead, good, "CU", "CV") <= 2.17, r1(readMsOhms(dead, good, "CU", "CV")));
  check("[M] fan motor 29 to 40 ohms between leads", near(readMsOhms(dead, good, "FU", "FV"), 34, 6));
  check("[M] reversing valve coil 0.97 to 1.38 k", near(readMsOhms(dead, good, "RV1", "RV2"), 1170, 210));
  check("[M] LEV coil 37 to 54 ohms per phase", near(readMsOhms(dead, good, "LVR", "LVA"), 46, 9));
  const heat = run(good, 600, { ...U.MS_CONTROLS, mode: "heat", outdoorF: 34, roomF: 66 });
  check("heat: the valve shifts and the service port reads the high side", heat.valve > 0.9 && U.readGauge(heat) > 250, r1(U.readGauge(heat)));
  check("heat: warm air at the vents", heat.supplyAir > 85, r1(heat.supplyAir));
  check("heat: 230 V on the reversing valve coil", near(readMsVolts(heat, good, "RV1", "RV2"), 240, 8));
  const bridge = run(good, 20, { ...U.MS_CONTROLS, bridgeS2S3: true });
  check("[M] the S2-S3 bridge test: a good inverter board blinks quickly", bridge.led === "bridge");
}

// ------------------------------------------------------------------ 2. the codes
{
  const want = {
    "ms-s3": ["fast", 6], "ms-swapped": ["fast", 6], "ms-no-comm": ["fast", 6], "ms-inverter-fuse": ["fast", "off"],
    "ms-indoor-board": [4, null], "ms-coil-therm": [2, null], "ms-room-therm": [2, null], "ms-ambient-therm": [6, 2], "ms-discharge-therm": [6, 2],
    "ms-indoor-fan": [3, null], "ms-comp-winding": [5, 1], "ms-comp-locked": [5, 1], "ms-valves": [null, 11], "ms-leak": [null, 17],
    "ms-rv-coil": [null, 16], "ms-rv-stuck": [null, 16], "ms-filters": [null, 1], "ms-outdoor-coil": [null, 3], "ms-overcharge": [null, 1],
  };
  for (const f of MS_FAULTS) {
    const w = want[f.id];
    if (!w) continue;
    const parts = msPartsFor(f);
    const seen = { lamp: new Set(), led: new Set() };
    let s = U.startMs(parts, dayOf(f));
    for (let i = 0; i < 4200; i += 1) {
      s = U.stepMs(s, parts, dayOf(f), 0.1);
      seen.lamp.add(String(s.lamp));
      seen.led.add(String(s.led));
    }
    if (w[0] !== null) check(`${f.id}: the head's lamp shows ${w[0]}`, seen.lamp.has(String(w[0])), [...seen.lamp].join(","));
    if (w[1] !== null) check(`${f.id}: the inverter board's LED shows ${w[1]}`, seen.led.has(String(w[1])), [...seen.led].join(","));
  }
}

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = [["CU", "CV"], ["CV", "CW"], ["CU", "CW"], ["FU", "FV"], ["RV1", "RV2"], ["LVR", "LVA"], ["TR1", "TR2"], ["TI1", "TI2"], ["TA1", "TA2"], ["TD1", "TD2"], ["TF1", "TF2"], ["IFU1", "IFU2"], ["OFU1", "OFU2"], ["OS1", "IS1"], ["OS2", "IS2"], ["OS3", "IS3"]].map(([a, b]) => ({ tool: "ohms", a, b }));
  for (const f of MS_FAULTS) {
    const parts = MS_UNIT.partsFor(f);
    const day = dayOf(f);
    let s = MS_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = msSight(s, parts);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: MS_UNIT.read(s, parts, t), controls: c, scene: { ...msSight(s, parts), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = MS_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    go(day, 400);
    take(MS_HINT_TESTS, day);
    const bridge = { ...day, bridgeS2S3: true };
    go(bridge, 20);
    take(MS_HINT_TESTS.filter((t) => t.tool === "code" || t.tool === "vdc"), bridge);
    const dead = { ...day, disconnect: false, remoteOn: false };
    go(dead, 150);
    take(DEAD, dead);
    const g = MS_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("31 calls", MS_FAULTS.length === 31);
check("call ids are unique", new Set(MS_FAULTS.map((f) => f.id)).size === MS_FAULTS.length);
check("every call's answer is on the answer sheet", MS_FAULTS.every((f) => MS_DIAGNOSES[f.answer]));
check("every call is in a section", MS_FAULTS.every((f) => MS_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(MS_DIAGNOSES).every((d) => MS_FAULTS.some((f) => f.answer === d)));

for (const f of failures.slice(0, 60)) console.error(`  FAIL  ${f}`);
console.log(`\n${passed}/${passed + failures.length} checks passed`);
if (failures.length) process.exitCode = 1;
