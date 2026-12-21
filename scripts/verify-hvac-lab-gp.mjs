/**
 * Checks the HVAC Lab's gas pack (shared/lib/hvac-lab/gp):
 *
 *  1. A HEALTHY UNIT READS LIKE ONE in heat and in cooling, against the Goodman GPG manual's sequence [M].
 *  2. THE BOARD SHOWS THE MANUAL'S CODES for the calls that cause them.
 *  3. EVERY PROBLEM CAN BE PROVEN by a tech with every tool.
 *  4. THE LISTS hang together.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-gp.mjs
 *   (npm run verify:hvac-lab-gp)
 */
import { readGpAmps, readGpMicroamps, readGpMicrofarads, readGpOhms, readGpVolts } from "@/shared/lib/hvac-lab/gp/circuit";
import { GP_DIAGNOSES, GP_FAULTS, GP_SECTIONS, gpPartsFor } from "@/shared/lib/hvac-lab/gp/faults";
import * as U from "@/shared/lib/hvac-lab/gp/unit";
import { GP_EVIDENCE, GP_HINT_TESTS, GP_UNIT, gpSight, gpWiresAt } from "@/shared/lib/hvac-lab/gp/lab";

let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`);
};
const near = (x, want, tol) => Math.abs(x - want) <= tol;
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);
function run(parts, seconds, controls, from = null, each = null) {
  let s = from ?? U.startGp(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) { s = U.stepGp(s, parts, controls, 0.1); each?.(s); }
  return s;
}
const good = U.GOOD_GP;
const HEAT = { ...U.GP_CONTROLS, mode: "heat", outdoorF: 30, insideF: 64 };
const COOL = { ...U.GP_CONTROLS, mode: "cool", outdoorF: 92, insideF: 78 };
const dayOf = (f) => ({ ...U.GP_CONTROLS, ...f.day });

// ------------------------------------------------------------------ 1. a healthy unit
{
  const times = {};
  run(good, 400, HEAT, null, (s) => {
    if (s.inducerOn && times.inducer === undefined) times.inducer = s.time;
    if (s.sparking && times.spark === undefined) times.spark = s.time;
    if (s.flame && times.flame === undefined) times.flame = s.time;
    if (s.blowerRunning && times.blower === undefined) times.blower = s.time;
    if (s.highFire && times.high === undefined) times.high = s.time;
  });
  check("[M] heat: 15 s pre-purge before the spark", near(times.spark - times.inducer, 15, 1), r1(times.spark - times.inducer));
  check("[M] heat: the burners light on the trial", times.flame >= times.spark && times.flame - times.spark < 7, r1(times.flame - times.spark));
  check("[M] heat: the blower starts 30 s after the burners light", near(times.blower - times.flame, 30, 1), r1(times.blower - times.flame));
  check("[M] heat: low fire for 5 minutes, then high fire", near(times.high - times.flame, 300, 2), r1(times.high - times.flame));
  const lowFire = run(good, 120, HEAT);
  check("[M] low fire manifold 2.0 in. w.c.", near(U.readGas(lowFire, "manifold"), 2.0, 0.05), r1(U.readGas(lowFire, "manifold")));
  check("[M] inlet 5.0 to 10.0 in. w.c. with gas flowing", U.readGas(lowFire, "inlet") >= 5 && U.readGas(lowFire, "inlet") <= 10);
  check("[M] flame signal 4 to 6 µA", readGpMicroamps(lowFire) >= 4 && readGpMicroamps(lowFire) <= 6, r1(readGpMicroamps(lowFire)));
  check("heat: 24 V at the gas valve's main coil", near(readGpVolts(lowFire, "GVM", "GVC"), 24.6, 1));
  check("heat: warm air at the registers, a 20 to 35 F rise on low fire", near(U.readProbe(lowFire, "supplyAir") - 64, 27, 8), r1(U.readProbe(lowFire, "supplyAir")));
  const highFire = run(good, 500, HEAT);
  check("[M] high fire manifold 3.5 in. w.c.", near(U.readGas(highFire, "manifold"), 3.5, 0.05));
  check("heat: high fire rise 30 to 50 F", near(U.readProbe(highFire, "supplyAir") - 64, 40, 10), r1(U.readProbe(highFire, "supplyAir")));
  check("heat: the limit stays closed with a clean filter", !highFire.limitOpen && highFire.red === 0);
  const ended = run(good, 40, { ...HEAT, call: false }, highFire);
  check("[M] call over: the gas closes, the inducer post-purges 30 s", !ended.flame && !ended.inducerOn && ended.blowerRunning);
  const later = run(good, 130, { ...HEAT, call: false }, ended);
  check("[M] the blower stops about 150 s after the call ends", !later.blowerRunning);

  const ct = {};
  const cool = run(good, 500, COOL, null, (s) => {
    if (s.red === 6) ct.code6 = true;
    if (s.contactClosed && ct.cc === undefined) ct.cc = s.time;
    if (s.blowerRunning && ct.blower === undefined) ct.blower = s.time;
  });
  check("[M] cool: code 6 while the board holds the compressor off at power-up", ct.code6);
  check("[M] cool: 180 s anti-short-cycle at power-up", near(ct.cc, 180, 1), r1(ct.cc));
  check("[M] cool: the blower starts about 6 s after the compressor", near(ct.blower - ct.cc, 6, 1), r1(ct.blower - ct.cc));
  check("cool: suction about 115 to 135 psig", near(U.readGauge(cool, "suction"), 124, 12), r1(U.readGauge(cool, "suction")));
  check("cool: superheat about 10 (TXV)", near(U.superheatFrom(cool), 10, 3), r1(U.superheatFrom(cool)));
  check("cool: subcooling about 11", near(U.subcoolingFrom(cool), 11, 3), r1(U.subcoolingFrom(cool)));
  check("cool: a 17 to 23 F temperature split", near(78 - U.readProbe(cool, "supplyAir"), 20, 3), r1(U.readProbe(cool, "supplyAir")));
  check("cool: 24 V on the contactor coil, 240 at the compressor", near(readGpVolts(cool, "CC1", "CC2"), 24.6, 1) && near(readGpVolts(cool, "COMPC", "COMPR"), 241, 4));
  check("cool: the compressor draws 10 to 16 A", near(readGpAmps(cool, "compC"), 13, 3), r1(readGpAmps(cool, "compC")));
  const off = run(good, 2, { ...COOL, disconnect: false, call: false }, cool);
  check("power off: compressor C-R, C-S, R-S", near(readGpOhms(off, "COMPC", "COMPR"), 0.8, 0.15) && near(readGpOhms(off, "COMPC", "COMPS"), 2.1, 0.3) && near(readGpOhms(off, "COMPR", "COMPS"), 2.9, 0.4));
  check("power off: the capacitor reads 45 + 5 µF", readGpMicrofarads(off, "CAPH", "CAPC") === 45 && readGpMicrofarads(off, "CAPF", "CAPC") === 5);
  check("power off: nothing reads live", readGpVolts(off, "COMPC", "COMPR") === 0 && readGpVolts(off, "BR", "BC") < 1);
}

// ------------------------------------------------------------------ 2. the board's codes [M]
{
  const want = {
    "gp-inducer": [2], "gp-inducer-relay": [2], "gp-hose": [2], "gp-flue": [2], "gp-ps-closed": [3], "gp-igniter": [1], "gp-valve": [1], "gp-gas-off": [1],
    "gp-low-gas": [1], "gp-sensor": [1], "gp-limit": [4], "gp-rollout": [4], "gp-blower": [4, 7], "gp-fan": [9], "gp-outdoor-coil": [9],
    "gp-transformer": ["off"], "gp-r-short": ["off"], "gp-breaker": ["off"],
  };
  for (const f of GP_FAULTS) {
    const w = want[f.id];
    if (!w) continue;
    const seen = new Set();
    run(gpPartsFor(f), 900, dayOf(f), null, (s) => seen.add(String(s.red)));
    for (const code of w) check(`${f.id}: the red LED shows ${code}`, seen.has(String(code)), [...seen].join(","));
  }
  const amber = new Set();
  run(gpPartsFor(GP_FAULTS.find((f) => f.id === "gp-sensor")), 60, HEAT, null, (s) => amber.add(s.amber));
  check("[M] a coated sensor shows amber 1 (low flame signal)", amber.has(1));
}

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = [["CAPH", "CAPC", "microfarads"], ["COMPC", "COMPR"], ["COMPC", "COMPS"], ["COMPR", "COMPS"], ["CC1", "CC2"], ["FANC", "FANR"], ["GVM", "GVC"], ["IND1", "IND2"], ["BLW1", "BLW2"], ["XR", "XC"], ["FU1", "FU2"], ["RO1", "RO2"], ["LM1", "LM2"], ["PS1", "PS2"]]
    .map(([a, b, tool]) => ({ tool: tool ?? "ohms", a, b }));
  for (const f of GP_FAULTS) {
    const parts = GP_UNIT.partsFor(f);
    const day = dayOf(f);
    let s = GP_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = gpSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: GP_UNIT.read(s, parts, t), controls: c, scene: { ...gpSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = GP_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    go(day, 30);
    take(GP_HINT_TESTS, day);
    go(day, 170);
    take(GP_HINT_TESTS, day);
    go(day, 220);
    take(GP_HINT_TESTS, day);
    for (const t of DEAD) {
      const dead = GP_UNIT.deadControls(day, t);
      let d = GP_UNIT.start(parts, dead);
      for (let i = 0; i < 30; i += 1) d = GP_UNIT.step(d, parts, dead, 0.1);
      readings.push({ test: t, value: GP_UNIT.read(d, parts, t), controls: dead, scene: { ...gpSight(d), age: 3 } });
    }
    const g = GP_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("31 calls", GP_FAULTS.length === 31);
check("call ids are unique", new Set(GP_FAULTS.map((f) => f.id)).size === GP_FAULTS.length);
check("every call's answer is on the answer sheet", GP_FAULTS.every((f) => GP_DIAGNOSES[f.answer]));
check("every call is in a section", GP_FAULTS.every((f) => GP_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(GP_DIAGNOSES).every((d) => GP_FAULTS.some((f) => f.answer === d)));
check("ohms lifts the thermostat wires on the board's strip", gpWiresAt("BR", "BC").length === 2);

// ------------------------------------------------------------------ 5. the customer
{
  const C = await import("@/shared/lib/hvac-lab/gp/customer");
  const { GP_KIT } = await import("@/shared/lib/hvac-lab/kits/gp");
  for (const f of GP_FAULTS) {
    const caller = C.gpCallerFor(f);
    check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
    check(`${f.id}: the caller's house temperature is the call's`, caller.lines[0].includes(String(f.day.insideF)), caller.lines[0]);
    check(`${f.id}: a winter call is about heat, a summer call about cooling`, f.day.mode === "heat" ? /heat|warm|cold/i.test(caller.lines.join(" ")) : /cool|AC|cold|air/i.test(caller.lines.join(" ")));
    const say = C.GP_SAY[f.id] ?? "";
    const back = C.gpReadBack(say, f.answer);
    check(`${f.id}: the explanation names it, says what was done and what's next`, say.length > 60 && back.named && back.did && back.next, `${back.named}/${back.did}/${back.next}: ${say.slice(0, 60)}`);
    check(`${f.id}: the explanation has no shop talk`, back.shop.length === 0, back.shop.join(","));
    check(`${f.id}: the complaint never names the part`, !/breaker|disconnect|transformer|fuse|wire|inducer|hose|flue|pressure switch|spark|igniter|valve|gas|sensor|limit|rollout|contactor|capacitor|compressor|refrigerant|filter|duct|motor|board/i.test(C.gpComplaint(f)), C.gpComplaint(f));
    // The complaint is what the house shows when the tech arrives.
    const parts = gpPartsFor(f);
    const c = GP_KIT.controlsFor(f);
    const s = run(parts, GP_KIT.walkUp + GP_KIT.arrive, c);
    const sg = gpSight(s);
    const sym = C.GP_SYMPTOM[f.answer];
    const ok = {
      dark: sg.light === "off" && !sg.blower && !sg.inducer,
      silentHeat: sg.light === "steady" && !sg.inducer && !sg.blower,
      noStartHeat: sg.light === "flashing" && !sg.inducer,
      runsNoHeat: sg.inducer && !sg.flame,
      triesThenQuits: sg.light === "flashing" && !sg.flame && !sg.blower,
      coldAirNonstop: sg.blower && sg.inducer && !sg.flame,
      noAirHeat: !sg.blower,
      heatsThenQuits: sg.blower && sg.warmAir,
      blowsNotCold: sg.blower && !sg.comp && !sg.coolAir,
      coolsWithBuzz: sg.comp && sg.coolAir && sg.buzz,
      coolsThenWarm: !sg.coolAir,
      barelyCool: sg.comp && !sg.coolAir,
      cantKeepUp: sg.comp && sg.coolAir,
      littleAirAtVents: sg.comp && !sg.coolAir,
    }[sym];
    check(`${f.id}: what the caller says (${sym}) is what the house shows when the tech arrives`, ok, JSON.stringify({ ...sg, red: s.red }));
  }
}

// ------------------------------------------------------------------ 6. watch it solved, and the kit the bench uses
{
  const { GP_KIT } = await import("@/shared/lib/hvac-lab/kits/gp");
  const W = await import("@/shared/lib/hvac-lab/walkthrough");
  const B = await import("@/shared/lib/hvac-lab/engine/bench");
  const { callControls } = await import("@/shared/lib/hvac-lab/kit");
  const fs = await import("node:fs");
  let WORDS = null;
  try { WORDS = (await import("@/shared/lib/hvac-lab/gp/walkthrough-words")).GP_WALK_WORDS; } catch { WORDS = null; }
  const showPlans = process.argv.includes("--plans");
  let steps = 0;
  for (const f of GP_FAULTS) {
    const plan = W.planWalkthrough(f, GP_KIT);
    steps += plan.steps.length;
    if (showPlans) {
      console.log(`\n${f.id} [${W.walkthroughSig(plan, true)}] solved=${plan.solved}`);
      plan.steps.forEach((st, i) => console.log(`  ${i + 1}. ${st.kind} ${GP_KIT.describeTest(st.test)} = ${st.seen.map((x) => x.value).join(" / ")}`));
    }
    check(`${f.id}: watching it solved reaches the answer`, plan.solved, plan.steps.length);
    check(`${f.id}: no more than 8 steps`, plan.steps.length <= 8, plan.steps.length);
    const words = WORDS?.[f.id];
    check(`${f.id}: one line of words for each step`, Boolean(words) && words.steps.length === plan.steps.length, `${words?.steps.length} words, ${plan.steps.length} steps`);
    check(`${f.id}: the words were written against this plan`, words?.sig === W.walkthroughSig(plan, !words?.live), `${words?.sig} vs ${W.walkthroughSig(plan, !words?.live)}`);
    if (words?.live) {
      const missing = [-1, ...plan.steps.keys()].flatMap((i) => {
        const text = i < 0 ? words.intro : words.steps[i];
        const tokens = GP_KIT.wordTokens?.(plan.steps, i, f) ?? {};
        return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !(k in tokens) || tokens[k] === "?").map((k) => `step ${i + 1}: {${k}}`);
      });
      check(`${f.id}: every number in the words is filled from the plan`, missing.length === 0, missing.join(", "));
    }
    for (const st of plan.steps) check(`${f.id}: the bench can place "${GP_KIT.describeTest(st.test)}"`, B.pointsOfTest(GP_KIT, st.test).length > 0);
    // The player's way through it (WatchSolved.enter), on the call's own day.
    const base = callControls(GP_KIT, f);
    const r = B.beginBench(GP_KIT, f, 1);
    const ticks = (sec) => { for (let i = Math.round(sec / B.TICK); i > 0; i -= 1) B.advanceBench(r, B.TICK); };
    ticks(GP_KIT.arrive);
    let same = true;
    plan.steps.forEach((st, to) => {
      if (W.restoreBefore(plan.steps, to)) { B.setControlsBench(r, base); ticks(W.RUN_FOR.restore); }
      if (st.kind === "dead" || st.kind === "set") B.setControlsBench(r, st.controls);
      B.placeTestBench(r, st.test);
      if (st.kind === "restart") {
        const t = GP_KIT.toggles.find((x) => x.id === (st.toggle ?? "call")) ?? GP_KIT.call;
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
  console.log(`  watch it solved: ${GP_FAULTS.length} calls, ${steps} steps`);
  for (const t of GP_KIT.hintTests) check(`kit: the bench can place "${GP_KIT.describeTest(t)}"`, B.pointsOfTest(GP_KIT, t).length > 0);
  check("kit: every point sits on its picture", GP_KIT.points.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), GP_KIT.points.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
  check("kit: every point is on a known view", GP_KIT.points.every((p) => GP_KIT.views.some((v) => v.id === p.view)));
  check("kit: point ids are unique", new Set(GP_KIT.points.map((p) => p.id)).size === GP_KIT.points.length);
  for (const v of GP_KIT.views) check(`kit: the ${v.id} picture exists at all sizes`, ["", "-3520", "-thumb"].every((x) => fs.existsSync(`public${v.picture}${x}.webp`)));
    check("kit: the Lab home card picture exists", fs.existsSync("public/marketing/hvac-lab/unit-gp.webp"));
  check("kit: points from the 3D scenes carry their world position", GP_KIT.points.filter((p) => p.world).length >= 60, GP_KIT.points.filter((p) => p.world).length);
  check("kit: every call starts on its own day", GP_FAULTS.every((f) => callControls(GP_KIT, f).outdoorF === f.day.outdoorF && callControls(GP_KIT, f).mode === f.day.mode));
  for (const f of GP_FAULTS) check(`kit: ${f.id} has a complaint and a call number`, GP_KIT.complaint(f).length > 20 && GP_KIT.faultForCall(GP_KIT.callNumber(f.id))?.id === f.id);
}

for (const f of failures.slice(0, process.argv.includes("--all") ? 999 : 60)) console.error(`  FAIL  ${f}`);
console.log(`\n${passed}/${passed + failures.length} checks passed`);
if (failures.length) process.exitCode = 1;
