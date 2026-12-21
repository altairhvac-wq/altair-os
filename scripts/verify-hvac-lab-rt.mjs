/**
 * Checks the HVAC Lab's rooftop unit (shared/lib/hvac-lab/rt):
 *
 *  1. A HEALTHY ROOFTOP RUNS LIKE ONE against the controller guide's sequence [M] and the R-454B table.
 *  2. THE CONTROLLER SHOWS THE GUIDE'S DIAGNOSTICS for the calls that cause them.
 *  3. EVERY PROBLEM CAN BE PROVEN by a tech with every tool.
 *  4. THE LISTS hang together.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-rt.mjs
 *   (npm run verify:hvac-lab-rt)
 */
import { readRtAmps, readRtDcVolts, readRtOhms, readRtVolts } from "@/shared/lib/hvac-lab/rt/circuit";
import { RT_DIAGNOSES, RT_FAULTS, RT_SECTIONS, rtPartsFor } from "@/shared/lib/hvac-lab/rt/faults";
import * as U from "@/shared/lib/hvac-lab/rt/unit";
import { bubblePsig, dewPsig } from "@/shared/lib/hvac-lab/rt/r454b";
import { RT_EVIDENCE, RT_HINT_TESTS, RT_UNIT, rtSight, rtWiresAt } from "@/shared/lib/hvac-lab/rt/lab";

const ALL = process.argv.includes("--all");
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`);
};
const near = (x, want, tol) => Math.abs(x - want) <= tol;
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);
function run(parts, seconds, controls, from = null, each = null) {
  let s = from ?? U.startRt(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) { s = U.stepRt(s, parts, controls, 0.1); each?.(s); }
  return s;
}
const good = U.GOOD_RT;
const HOT = { ...U.RT_CONTROLS, outdoorF: 92, insideF: 77 };
const MILD = { ...U.RT_CONTROLS, outdoorF: 58, insideF: 75 };
const dayOf = (f) => ({ ...U.RT_CONTROLS, ...f.day });

// ------------------------------------------------------------------ 0. the R-454B table [M]
check("[M] R-454B: 40 F dew 107.0 psig, bubble 112.0", near(dewPsig(40), 107.0, 0.1) && near(bubblePsig(40), 112.0, 0.1));
check("[M] R-454B: 100 F bubble 300.8 psig", near(bubblePsig(100), 300.8, 0.1));

// ------------------------------------------------------------------ 1. a healthy rooftop
{
  const t = { stages: new Set() };
  let minOnOk = true;
  const on = { 1: null, 2: null, 3: null };
  run(good, 2400, HOT, null, (x) => {
    if (x.phase === "running" && t.boot === undefined) t.boot = x.time;
    if (x.fanRunning && t.fan === undefined) t.fan = x.time;
    if (Object.values(x.running).some(Boolean) && t.comp === undefined) t.comp = x.time;
    t.stages.add(x.stage);
    for (const k of [1, 2, 3]) {
      if (x.outputs[k] && on[k] === null) on[k] = x.time;
      if (!x.outputs[k] && on[k] !== null) { if (x.time - on[k] < U.TIMING.minOn - 0.2) minOnOk = false; on[k] = null; }
      if (x.outputs[k] && !U.STAGES[x.stage].includes(k) && x.onTime[k] >= U.TIMING.minOn + 1) minOnOk = false;
    }
  });
  check("[M] the controller starts in 60 s", near(t.boot, 60, 0.2), r1(t.boot));
  check("[M] the supply fan starts after start-up and proves before any compressor", t.fan >= 60 && t.comp >= t.fan + 29, `${r1(t.fan)} / ${r1(t.comp)}`);
  check("[M] it stages up through all five stages on a hot day", [1, 2, 3, 4, 5].every((k) => t.stages.has(k)), [...t.stages].join(","));
  check("[M] every compressor keeps its 3-minute minimum on", minOnOk);
  const s = run(good, 1500, HOT);
  check("[M] stage 4 or 5 runs CPR2+3 or all three", [4, 5].includes(s.stage) && s.running[2] && s.running[3]);
  check("[T] the drive holds 1.5 in. at about 54 Hz", near(s.sensedStatic, 1.5, 0.05) && near(s.hz, 54, 3), `${r1(s.sensedStatic)} at ${r1(s.hz)}`);
  check("[M] at 92 F all four condenser fans run at the high stages", s.fans.every(Boolean));
  check("[T] about 40-48 F saturated suction and 12 F superheat at stages 4-5", near(s.te, 44, 4) && near(s.superheat, 12, 1.5), `${r1(s.te)} / ${r1(s.superheat)}`);
  check("[M] subcooling inside the IOM's 8-16 F band", s.subcooling >= 8 && s.subcooling <= 16, r1(s.subcooling));
  check("[T] about 115 psig suction and 390 psig discharge at 92 F", near(U.readGauge(s, "suction"), 115, 12) && near(U.readGauge(s, "discharge"), 390, 30), `${r1(U.readGauge(s, "suction"))} / ${r1(U.readGauge(s, "discharge"))}`);
  check("[T] discharge air near the 55 F setpoint", near(s.dischargeAir, 55, 6), r1(s.dischargeAir));
  check("208 between every pair of legs, 120 to ground", near(readRtVolts(s, "DT1", "DT2"), 208, 2) && near(readRtVolts(s, "DT2", "DT3"), 208, 2) && near(readRtVolts(s, "DT1", "DT3"), 208, 2) && near(readRtVolts(s, "DT1", "GND"), 120, 2));
  check("24 V at the controller and on the running compressors' coils", near(readRtVolts(s, "XB", "XC"), 24.3, 0.5) && near(readRtVolts(s, "HP2", "XC"), 24.3, 0.5));
  check("[M] compressor 2 draws under its 45.9 A RLA", readRtAmps(s, "c2T1") > 25 && readRtAmps(s, "c2T1") < 45.9, r1(readRtAmps(s, "c2T1")));
  check("[M] the supply fan draws under its 56.1 A FLA", readRtAmps(s, "motor") > 15 && readRtAmps(s, "motor") < 56.1, r1(readRtAmps(s, "motor")));
  check("[T] the economizer's command and feedback agree at minimum (4 V = 25%)", near(readRtDcVolts(s, "AY", "ACOM"), 4, 0.2) && near(readRtDcVolts(s, "AU", "ACOM"), 4, 0.3));
  const mild = run(good, 900, MILD);
  check("[M] on a 58 F day it economizes first: the damper opens wide", mild.econ && mild.damper > 0.9, r1(mild.damper));
  check("[M] the mixed air is close to the outdoor air when economizing", near(mild.mixedAir, 58, 3), r1(mild.mixedAir));
  const off = run(good, 3, { ...HOT, disconnect: false }, s);
  check("power off: the compressor windings and the coils read", near(readRtOhms(off, "K2T1", "K2T2"), 0.41, 0.05) && near(readRtOhms(off, "HP2", "XC"), 14, 1), `${r1(readRtOhms(off, "K2T1", "K2T2"))} / ${r1(readRtOhms(off, "HP2", "XC"))}`);
  check("power off: the supply fan motor reads open to ground", readRtOhms(off, "MU", "GND") === Infinity);
  check("power off: nothing reads live", readRtVolts(off, "DT1", "DT2") < 1);
  const cycled = run(good, 5, HOT, run(good, 5, { ...HOT, disconnect: false }, run(rtPartsFor(RT_FAULTS.find((f) => f.id === "rt-coil")), 900, HOT)));
  check("[M] power-up clears every diagnostic", cycled.diags.length === 0 && cycled.history.length === 0);
}

// ------------------------------------------------------------------ 2. the controller's diagnostics [M]
{
  const want = {
    "rt-phase": ["phase"], "rt-leg": ["phase"], "rt-estop": ["estop"], "rt-belt": ["brokenBelt", "fanFailure"], "rt-ground": ["vfdGround"],
    "rt-fire-damper": ["ductTrip"], "rt-oat": ["oat"], "rt-dat": ["dat"], "rt-coil": ["proving2Lockout"], "rt-welded": ["contactor3"], "rt-hpc": ["proving2Lockout"],
    "rt-charge": ["lpcTrip"], "rt-condenser": ["proving2Trip"], "rt-drain": ["condensate"], "rt-leak": ["leak"], "rt-leak-sensor": ["leakSensor"],
  };
  const none = ["rt-tube", "rt-actuator", "rt-locked", "rt-lead", "rt-drier", "rt-fan", "rt-overcharge", "rt-filters", "rt-evap"];
  for (const f of RT_FAULTS) {
    const s = run(rtPartsFor(f), 1500, dayOf(f));
    const w = want[f.id];
    if (w) for (const d of w) check(`${f.id}: the controller shows ${d}`, s.history.includes(d), s.history.join(","));
    if (none.includes(f.id)) check(`${f.id}: no diagnostic (it has to be found with the meter)`, s.history.length === 0, s.history.join(","));
  }
  const welded = run(rtPartsFor(RT_FAULTS.find((f) => f.id === "rt-welded")), 900, HOT);
  check("[M] a welded contactor: the circuit locks out but its compressor keeps running", welded.running[3] && welded.stage === 0);
  const tube = run(rtPartsFor(RT_FAULTS.find((f) => f.id === "rt-tube")), 900, HOT);
  check("a kinked static tube: the drive runs flat out, the real static far above the setpoint", tube.hz > 59 && U.readStatic(tube, "duct") > 2.4);
  const lead = run(rtPartsFor(RT_FAULTS.find((f) => f.id === "rt-lead")), 1200, { ...HOT, outdoorF: 100, insideF: 79 }, null);
  const leadSeen = [];
  run(rtPartsFor(RT_FAULTS.find((f) => f.id === "rt-lead")), 1500, { ...HOT, outdoorF: 100, insideF: 79 }, null, (x) => { if (x.stalled[3] > 1 && leadSeen.length === 0) leadSeen.push([readRtAmps(x, "c3T1"), readRtAmps(x, "c3T2")]); });
  check("a burned lead: compressor 3 pulls on two legs, nothing on the third", leadSeen.length === 1 && leadSeen[0][0] === 0 && leadSeen[0][1] > 150, JSON.stringify(leadSeen));
  void lead;
}

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = [["HP1", "XC"], ["HP2", "XC"], ["HP3", "XC"], ["OUT1", "HP1"], ["OUT2", "HP2"], ["K2T1", "K2T2"], ["K3T1", "K3T2"], ["C3T1", "K3T1"], ["F1T1", "F1T2"], ["MV", "GND"], ["OA1", "OA2"], ["DA1", "DA2"], ["A24", "GND"]].map(([a, b]) => ({ tool: "ohms", a, b }));
  for (const f of RT_FAULTS) {
    const parts = RT_UNIT.partsFor(f);
    const day = dayOf(f);
    let s = RT_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = rtSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: RT_UNIT.read(s, parts, t), controls: c, scene: { ...rtSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = RT_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    for (const secs of [30, 90, 300, 300, 300]) { go(day, secs); take(RT_HINT_TESTS, day); }
    for (const t of DEAD) {
      const dead = RT_UNIT.deadControls(day, t);
      let d = RT_UNIT.start(parts, dead);
      for (let i = 0; i < 30; i += 1) d = RT_UNIT.step(d, parts, dead, 0.1);
      readings.push({ test: t, value: RT_UNIT.read(d, parts, t), controls: dead, scene: { ...rtSight(d), age: 3 } });
    }
    const g = RT_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 5. the customer
const WALK_UP = 1200;
{
  const C = await import("@/shared/lib/hvac-lab/rt/customer");
  for (const f of RT_FAULTS) {
    const caller = C.rtCallerFor(f);
    check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
    check(`${f.id}: the caller's building temperature is the call's`, caller.lines[0].includes(String(f.day.insideF)), caller.lines[0]);
    const say = C.RT_SAY[f.id] ?? "";
    const back = C.rtReadBack(say, f.answer);
    check(`${f.id}: the explanation names it, says what was done and what's next`, say.length > 60 && back.named && back.did && back.next, `${back.named}/${back.did}/${back.next}: ${say.slice(0, 60)}`);
    check(`${f.id}: the explanation has no shop talk`, back.shop.length === 0, back.shop.join(","));
    check(`${f.id}: the complaint never names the part`, !/\b(belt|motor|drive|sensor|damper|actuator|compressors?|contactor|switch|refrigerant|coil|filters?|drain|fuse|phase|breaker|transformer|tube)\b/i.test(C.rtComplaint(f)), C.rtComplaint(f));
    const s = run(rtPartsFor(f), WALK_UP, dayOf(f));
    const sg = rtSight(s);
    const sym = C.RT_SYMPTOM[f.answer];
    const ok = {
      noAir: !sg.supplyFan,
      warmAir: sg.supplyFan && sg.compressors === 0,
      weakAir: sg.supplyFan && s.air < 0.5,
      roaring: sg.roar,
      cantKeepUp: sg.supplyFan && sg.compressors >= 1 && !sg.roar,
      onAndOff: sg.supplyFan && s.history.length > 0,
      energy: sg.supplyFan && sg.compressors >= 1 && !sg.damperOpen && s.outdoorF < 62,
      alarmRunning: sg.display && sg.compressors >= 1 && s.diags.length > 0,
    }[sym];
    check(`${f.id}: what the caller says (${sym}) is what the unit shows when the tech arrives`, ok, JSON.stringify({ ...sg, air: Math.round(s.air * 100) / 100, diags: s.diags }));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("26 calls", RT_FAULTS.length === 26);
check("call ids are unique", new Set(RT_FAULTS.map((f) => f.id)).size === RT_FAULTS.length);
check("every call's answer is on the answer sheet", RT_FAULTS.every((f) => RT_DIAGNOSES[f.answer]));
check("every call is in a section", RT_FAULTS.every((f) => RT_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(RT_DIAGNOSES).every((d) => RT_FAULTS.some((f) => f.answer === d)));
check("ohms lifts the shutdown loop at ES2", rtWiresAt("ES2").length === 1);

// ------------------------------------------------------------------ 6. watch it solved, and the kit the bench uses
{
  const { RT_KIT } = await import("@/shared/lib/hvac-lab/kits/rt");
  const W = await import("@/shared/lib/hvac-lab/walkthrough");
  const B = await import("@/shared/lib/hvac-lab/engine/bench");
  const { callControls } = await import("@/shared/lib/hvac-lab/kit");
  const fs = await import("node:fs");
  let WORDS = null;
  try { WORDS = (await import("@/shared/lib/hvac-lab/rt/walkthrough-words")).RT_WALK_WORDS; } catch { WORDS = null; }
  const showPlans = process.argv.includes("--plans");
  let steps = 0;
  for (const f of RT_FAULTS) {
    const plan = W.planWalkthrough(f, RT_KIT);
    steps += plan.steps.length;
    if (showPlans) {
      console.log(`\n${f.id} [${W.walkthroughSig(plan, true)}] solved=${plan.solved}`);
      plan.steps.forEach((st, i) => console.log(`  ${i + 1}. ${st.kind} ${RT_KIT.describeTest(st.test)} = ${st.seen.map((x) => x.value).join(" / ")}`));
    }
    check(`${f.id}: watching it solved reaches the answer`, plan.solved, plan.steps.length);
    check(`${f.id}: no more than 8 steps`, plan.steps.length <= 8, plan.steps.length);
    const words = WORDS?.[f.id];
    check(`${f.id}: one line of words for each step`, Boolean(words) && words.steps.length === plan.steps.length, `${words?.steps.length} words, ${plan.steps.length} steps`);
    check(`${f.id}: the words were written against this plan`, words?.sig === W.walkthroughSig(plan, !words?.live), `${words?.sig} vs ${W.walkthroughSig(plan, !words?.live)}`);
    if (words?.live) {
      const missing = [-1, ...plan.steps.keys()].flatMap((i) => {
        const text = i < 0 ? words.intro : words.steps[i];
        const tokens = RT_KIT.wordTokens?.(plan.steps, i, f) ?? {};
        return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !(k in tokens) || tokens[k] === "?").map((k) => `step ${i + 1}: {${k}}`);
      });
      check(`${f.id}: every number in the words is filled from the plan`, missing.length === 0, missing.join(", "));
    }
    for (const st of plan.steps) check(`${f.id}: the bench can place "${RT_KIT.describeTest(st.test)}"`, B.pointsOfTest(RT_KIT, st.test).length > 0);
    // The player's way through it (WatchSolved.enter), on the call's own day.
    const base = callControls(RT_KIT, f);
    const r = B.beginBench(RT_KIT, f, 1);
    const ticks = (sec) => { for (let i = Math.round(sec / B.TICK); i > 0; i -= 1) B.advanceBench(r, B.TICK); };
    ticks(RT_KIT.arrive);
    let same = true;
    plan.steps.forEach((st, to) => {
      if (W.restoreBefore(plan.steps, to)) { B.setControlsBench(r, base); ticks(W.RUN_FOR.restore); }
      if (st.kind === "dead" || st.kind === "set") B.setControlsBench(r, st.controls);
      B.placeTestBench(r, st.test);
      if (st.kind === "restart") {
        const t = RT_KIT.toggles.find((x) => x.id === (st.toggle ?? "call")) ?? RT_KIT.call;
        B.setControlsBench(r, t.set(r.controls, false)); ticks(W.RUN_FOR.restartOff); B.setControlsBench(r, t.set(r.controls, true));
      }
      ticks(st.run);
      const v = B.measureBench(r).value;
      const got = typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? "");
      const want = st.seen.at(-1)?.value;
      // DC on the signal line jumps 10 to 20 V: the same reading within the meter's tolerance.
      const match = got === want || (st.test.tool === "vdc" && typeof got === "number" && typeof want === "number" && Math.abs(got - want) <= Math.max(0.6, Math.abs(want) * 0.35));
      if (!match) { same = false; console.error(`    ${f.id} step ${to + 1}: player ${got}, planner ${want}`); }
    });
    check(`${f.id}: the player reads what the planner read`, same);
  }
  console.log(`  watch it solved: ${RT_FAULTS.length} calls, ${steps} steps`);
  for (const t of RT_KIT.hintTests) check(`kit: the bench can place "${RT_KIT.describeTest(t)}"`, B.pointsOfTest(RT_KIT, t).length > 0);
  check("kit: every point sits on its picture", RT_KIT.points.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), RT_KIT.points.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
  check("kit: every point is on a known view", RT_KIT.points.every((p) => RT_KIT.views.some((v) => v.id === p.view)));
  check("kit: point ids are unique", new Set(RT_KIT.points.map((p) => p.id)).size === RT_KIT.points.length);
  for (const v of RT_KIT.views) check(`kit: the ${v.id} picture exists at all sizes`, ["", "-3520", "-thumb"].every((x) => fs.existsSync(`public${v.picture}${x}.webp`)));
    check("kit: the Lab home card picture exists", fs.existsSync("public/marketing/hvac-lab/unit-rt.webp"));
  check("kit: points from the 3D scenes carry their world position", RT_KIT.points.filter((p) => p.world).length >= 100, RT_KIT.points.filter((p) => p.world).length);
  check("kit: every call starts on its own day", RT_FAULTS.every((f) => callControls(RT_KIT, f).outdoorF === f.day.outdoorF && callControls(RT_KIT, f).insideF === f.day.insideF));
  for (const f of RT_FAULTS) check(`kit: ${f.id} has a complaint and a call number`, RT_KIT.complaint(f).length > 20 && RT_KIT.faultForCall(RT_KIT.callNumber(f.id))?.id === f.id);
}

for (const f of failures.slice(0, ALL ? failures.length : 40)) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
