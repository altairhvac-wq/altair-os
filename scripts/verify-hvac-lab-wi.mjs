/**
 * Checks the HVAC Lab's walk-in (shared/lib/hvac-lab/wi):
 *
 *  0. THE R-404A TABLE matches Arkema's (NIST REFPROP) at a few points.
 *  1. A HEALTHY WALK-IN HOLDS ITS BOX, freezer and cooler, at believable pressures.
 *  2. THE CONTROLLER RUNS THE MANUAL'S SEQUENCE [M]: start-up defrost, drip, fan delay, differential, minimum off,
 *     defrost every 6 hours ending at 65 F or 40 minutes, and its alarm codes.
 *  3. EVERY PROBLEM CAN BE PROVEN by a tech with every tool.
 *  4. THE LISTS hang together.
 *  5. THE CUSTOMER says what the walk-in shows when the tech arrives, and the explanations read right.
 *  6. WATCH IT SOLVED reaches every answer, and the bench reads what the planner read.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-wi.mjs
 *   (npm run verify:hvac-lab-wi)
 */
import { readWiAmps, readWiMicrofarads, readWiOhms, readWiVolts } from "@/shared/lib/hvac-lab/wi/circuit";
import { WI_DIAGNOSES, WI_FAULTS, WI_SECTIONS, wiPartsFor } from "@/shared/lib/hvac-lab/wi/faults";
import * as U from "@/shared/lib/hvac-lab/wi/unit";
import { bubblePsig, dewPsig } from "@/shared/lib/hvac-lab/wi/r404a";
import { WI_EVIDENCE, WI_HINT_TESTS, WI_UNIT, wiSight } from "@/shared/lib/hvac-lab/wi/lab";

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
  let s = from ?? U.startWi(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) { s = U.stepWi(s, parts, controls, 0.1); each?.(s); }
  return s;
}
const good = U.GOOD_WI;
const FREEZER = { ...U.WI_CONTROLS, box: "freezer", roomF: 82, startBoxF: -9 };
const COOLER = { ...U.WI_CONTROLS, box: "cooler", roomF: 82, startBoxF: 35 };
const dayOf = (f) => ({ ...U.WI_CONTROLS, ...f.day });

// ------------------------------------------------------------------ 0. the R-404A table [M]
check("R-404A dew at -10 F is 22.0 psig", near(dewPsig(-10), 22.0, 0.3), r1(dewPsig(-10)));
check("R-404A bubble at -10 F is 22.9 psig", near(bubblePsig(-10), 22.9, 0.3), r1(bubblePsig(-10)));
check("R-404A dew at -20 F is 14.6 psig", near(dewPsig(-20), 14.6, 0.3), r1(dewPsig(-20)));
check("R-404A bubble at 100 F is 230.0 psig", near(bubblePsig(100), 230.0, 0.5), r1(bubblePsig(100)));
check("R-404A bubble rises through 150 F", bubblePsig(150) > bubblePsig(140) && bubblePsig(160) > bubblePsig(150));

// ------------------------------------------------------------------ 1. a healthy walk-in
for (const [name, c, set] of [["freezer", FREEZER, -10], ["cooler", COOLER, 34]]) {
  let lo = Infinity;
  let hi = -Infinity;
  let suction = [];
  let starts = 0;
  let was = false;
  run(good, 7200, c, null, (s) => {
    if (s.time > 1800) { lo = Math.min(lo, s.boxF); hi = Math.max(hi, s.boxF); }
    if (s.compRunning && s.time > 1800) suction.push(U.readGauge(s, "suction"));
    if (s.compRunning && !was) starts += 1;
    was = s.compRunning;
  });
  suction = suction.slice(-200);
  const suc = suction.reduce((a, b) => a + b, 0) / suction.length;
  check(`healthy ${name}: holds its box within the 2 F differential`, lo > set - 1.5 && hi < set + 3, `${r1(lo)} to ${r1(hi)}`);
  check(`healthy ${name}: it cycles, it doesn't run nonstop or short-cycle`, starts >= 3 && starts <= 12, starts);
  check(`healthy ${name}: suction about 10 F below the box`, name === "freezer" ? suc > 12 && suc < 20 : suc > 50 && suc < 70, r1(suc));
  check(`healthy ${name}: no alarms`, run(good, 3600, c).alarms.length === 0);
}

// ------------------------------------------------------------------ 2. the controller's sequence [M]
{
  // Power-up with a cold coil: a start-up defrost first.
  const off = run(good, 60, { ...FREEZER, breaker: false });
  let s = run(good, 1, FREEZER, off);
  check("power-up with a cold coil: a start-up defrost", s.phase === "startupDefrost" && s.heaters && !s.compRunning && !s.evapFans, s.phase);
  check("defrost shows dF", s.alarms.includes("dF"));
  let ended = null;
  let drip = null;
  let delay = null;
  let cooling = null;
  s = run(good, 3000, FREEZER, s, (x) => {
    if (ended === null && x.phase === "drip") ended = x.time;
    if (drip === null && x.phase === "fanDelay") drip = x.time;
    if (delay === null && x.phase === "cooling") delay = x.time;
    if (x.phase === "fanDelay" && cooling === null) cooling = { comp: x.compRunning, fans: x.evapFans };
  });
  check("the defrost ends on the probe's 65 F, before 40 minutes", ended !== null && ended < 2400 && !s.endedOnTime, ended);
  check("2 minutes of drip", drip !== null && near(drip - ended, 120, 1), drip - ended);
  check("then 2 minutes of fan delay: compressor on, fans off", delay !== null && near(delay - drip, 120, 1) && cooling?.comp && !cooling?.fans, JSON.stringify(cooling));

  // Satisfied at the set point (fans keep running), back on 2 F above, never under 4 minutes off.
  let stopAt = null;
  let stopBox = null;
  let restartBox = null;
  let minOff = Infinity;
  let offSince = null;
  let fansWhileOff = true;
  run(good, 7200, FREEZER, null, (x) => {
    if (x.phase === "satisfied" && offSince === null) { offSince = x.time; if (stopAt === null) { stopAt = x.time; stopBox = x.boxF; } }
    if (x.phase === "satisfied" && !x.evapFans) fansWhileOff = false;
    if (x.phase === "cooling" && offSince !== null) {
      minOff = Math.min(minOff, x.time - offSince);
      if (restartBox === null) restartBox = x.boxF;
      offSince = null;
    }
  });
  check("satisfied at the set point", stopBox !== null && near(stopBox, -10.1, 0.3), r1(stopBox));
  check("calls again 2 F above the set point", restartBox !== null && near(restartBox, -8, 0.3), r1(restartBox));
  check("never less than 4 minutes off", minOff >= 240 - 0.2, r1(minOff));
  check("the evaporator fans keep running while satisfied", fansWhileOff);
  check("the condenser fan runs with the compressor", run(good, 300, FREEZER).condFan === run(good, 300, FREEZER).compRunning);

  // A defrost every 6 hours.
  let defrostAt = null;
  run(good, 6.2 * 3600, { ...FREEZER, nextDefrostMin: 360 }, null, (x) => { if (defrostAt === null && x.phase === "defrost") defrostAt = x.time; });
  check("a timed defrost every 6 hours", defrostAt !== null && near(defrostAt, 6 * 3600, 2), defrostAt);
  // A manual defrost.
  s = run(good, 30, FREEZER);
  s = run(good, 2, { ...FREEZER, manualDefrost: true }, s);
  check("the manual defrost starts a defrost", s.phase === "defrost", s.phase);

  // No heat: the defrost runs its 40 minutes, then Ed until a defrost ends right.
  const cold = { ...good, heatersOpen: 3 };
  let timedOut = null;
  s = run(cold, 3000, { ...FREEZER, nextDefrostMin: 1 }, null, (x) => { if (timedOut === null && x.phase === "drip") timedOut = x.time; });
  check("no heat: the defrost ends on time after 40 minutes", timedOut !== null && near(timedOut, 60 + 2400, 2), timedOut);
  check("no heat: Ed", s.alarms.includes("Ed"));
  check("E0 with no box probe, and no cooling", (() => { const x = run({ ...good, controlProbeOpen: true }, 600, FREEZER); return x.alarms.includes("E0") && !x.compRunning; })());
  check("E1 with no defrost probe", run({ ...good, defrostProbeOpen: true }, 30, FREEZER).alarms.includes("E1"));
  check("HI ten degrees above the set point", run(good, 30, { ...FREEZER, startBoxF: 5 }).alarms.includes("HI"));
  check("a tripped breaker: a dark display", run({ ...good, breakerTripped: true }, 30, FREEZER).alarms.length === 0 && !run({ ...good, breakerTripped: true }, 30, FREEZER).line);
  // The high pressure switch.
  let opened = false;
  run({ ...good, condFanDead: true }, 1200, COOLER, null, (x) => { if (x.hpsOpen) opened = true; });
  check("a dead condenser fan opens the high pressure switch", opened);
}

// ------------------------------------------------------------------ the meter, on the calls a reading decides
{
  const at = (id, secs) => { const f = WI_FAULTS.find((x) => x.id === id); return run(wiPartsFor(f), secs, dayOf(f)); };
  const dead = (s) => ({ ...s, line: false, ctl: { ...s.ctl, breaker: false } });
  check("208 V across the breaker's line side", near(readWiVolts(at("wi-breaker", 5), "PL1", "PL2"), 208, 2));
  check("120 V from a line to ground", near(readWiVolts(at("wi-breaker", 5), "PL1", "G"), 120, 2));
  check("failed relay: no volts out of the compressor output", readWiVolts(at("wi-relay", 30), "K1", "TB2") < 3);
  check("open contactor coil: 208 across the coil", near(readWiVolts(at("wi-contactor", 30), "CCA", "CCB"), 208, 3));
  check("a stalled compressor draws locked-rotor amps", near(readWiAmps(at("wi-startcap", 5), "common"), U.LRA, 1));
  check("a dead start capacitor reads nothing", readWiMicrofarads(dead(at("wi-startcap", 5)), "SCA", "SCB") === 0);
  check("a good start capacitor reads in its rating", near(readWiMicrofarads(dead(at("wi-locked", 5)), "SCA", "SCB"), 97, 10));
  check("the windings read C-R + C-S = R-S", near(readWiOhms(dead(at("wi-locked", 5)), "CMC", "CMR") + readWiOhms(dead(at("wi-locked", 5)), "CMC", "CMS"), readWiOhms(dead(at("wi-locked", 5)), "CMR", "CMS"), 0.3));
  check("two heaters open: a third of the heater amps", near(readWiAmps(at("wi-heaters", 400), "heaters"), 208 / U.HEATER_OHMS, 0.2));
  check("an open limit: 208 across it in defrost", near(readWiVolts(at("wi-limit", 400), "HL1", "HL2"), 208, 3));
  check("a dead condenser fan: 208 at the fan, no amps", (() => { const s = at("wi-cond-fan", 5); return near(readWiVolts(s, "CF1", "CF2"), 208, 3) && readWiAmps(s, "condFan") === 0; })());
}

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = WI_UNIT.deadTests;
  const LIVE = WI_HINT_TESTS;
  for (const f of WI_FAULTS) {
    const parts = WI_UNIT.partsFor(f);
    const day = dayOf(f);
    let s = WI_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = wiSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: WI_UNIT.read(s, parts, t), controls: c, scene: { ...wiSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = WI_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    for (const secs of [30, 90, 300, 300, 300]) { go(day, secs); take(LIVE, day); }
    for (const t of DEAD) {
      const deadC = WI_UNIT.deadControls(day, t);
      let d = WI_UNIT.start(parts, deadC);
      for (let i = 0; i < 30; i += 1) d = WI_UNIT.step(d, parts, deadC, 0.1);
      readings.push({ test: t, value: WI_UNIT.read(d, parts, t), controls: deadC, scene: { ...wiSight(d), age: 3 } });
    }
    const g = WI_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("22 calls", WI_FAULTS.length === 22, WI_FAULTS.length);
check("call ids are unique", new Set(WI_FAULTS.map((f) => f.id)).size === WI_FAULTS.length);
check("every call's answer is on the answer sheet", WI_FAULTS.every((f) => WI_DIAGNOSES[f.answer]));
check("every call is in a section", WI_FAULTS.every((f) => WI_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(WI_DIAGNOSES).every((d) => WI_FAULTS.some((f) => f.answer === d)));
check("both boxes have calls", WI_FAULTS.some((f) => f.day.box === "freezer") && WI_FAULTS.some((f) => f.day.box === "cooler"));

// ------------------------------------------------------------------ 5. the customer
const WALK_UP = 60;
{
  const C = await import("@/shared/lib/hvac-lab/wi/customer");
  for (const f of WI_FAULTS) {
    const caller = C.wiCallerFor(f);
    check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
    check(`${f.id}: the caller's box temperature is the call's`, caller.lines[0].includes(String(f.day.startBoxF)), caller.lines[0]);
    const say = C.WI_SAY[f.id] ?? "";
    const back = C.wiReadBack(say, f.answer);
    check(`${f.id}: the explanation names it, says what was done and what's next`, say.length > 60 && back.named && back.did && back.next, `${back.named}/${back.did}/${back.next}: ${say.slice(0, 60)}`);
    check(`${f.id}: the explanation has no shop talk`, back.shop.length === 0, back.shop.join(","));
    check(`${f.id}: the complaint never names the part`, !/\b(breaker|relay|contactor|capacitor|compressor|probe|sensor|heaters?|limit|drain heater|fan motor|gasket|refrigerant|valve|drier|filter|condenser|charge|wire)\b/i.test(C.wiComplaint(f)), C.wiComplaint(f));
    const set = U.SETPOINT[f.day.box];
    let hummed = false;
    let cycledOnHead = false;
    let s = run(wiPartsFor(f), WALK_UP, dayOf(f), null, (x) => { if (x.stalled > 0) hummed = true; });
    run(wiPartsFor(f), 1200, dayOf(f), null, (x) => { if (x.hpsOpen) cycledOnHead = true; });
    const sg = wiSight(s);
    const sym = C.WI_SYMPTOM[f.answer];
    const ok = {
      dead: !sg.display,
      warmQuiet: sg.evapFan && !sg.compressor && sg.warm,
      clicking: hummed && !sg.compressor,
      iced: s.ice > 0.5 && s.boxF > set + 3,
      codes: s.alarms.some((a) => a === "E1" || a === "Ed") && s.boxF > set + 3,
      waterFloor: sg.waterOnFloor,
      noAir: sg.compressor && !sg.evapFan,
      cutsOut: cycledOnHead,
      runsWarm: sg.compressor && s.boxF > set + 3,
      frostyDoor: sg.compressor && s.boxF > set + 3,
      doorSticks: sg.compressor && s.boxF > set + 3,
    }[sym];
    check(`${f.id}: what the caller says (${sym}) is what the walk-in shows when the tech arrives`, ok, JSON.stringify({ ...sg, box: r1(s.boxF), ice: r1(s.ice), alarms: s.alarms }));
  }
}

// ------------------------------------------------------------------ 6. watch it solved, and the kit the bench uses
{
  const { WI_KIT } = await import("@/shared/lib/hvac-lab/kits/wi");
  const W = await import("@/shared/lib/hvac-lab/walkthrough");
  const B = await import("@/shared/lib/hvac-lab/engine/bench");
  const { callControls } = await import("@/shared/lib/hvac-lab/kit");
  const fs = await import("node:fs");
  let WORDS = null;
  try { WORDS = (await import("@/shared/lib/hvac-lab/wi/walkthrough-words")).WI_WALK_WORDS; } catch { WORDS = null; }
  const showPlans = process.argv.includes("--plans");
  let steps = 0;
  for (const f of WI_FAULTS) {
    const plan = W.planWalkthrough(f, WI_KIT);
    steps += plan.steps.length;
    if (showPlans) {
      console.log(`\n${f.id} [${W.walkthroughSig(plan, true)}] solved=${plan.solved}`);
      plan.steps.forEach((st, i) => console.log(`  ${i + 1}. ${st.kind} ${WI_KIT.describeTest(st.test)} = ${st.seen.map((x) => r1(x.value)).slice(-3).join(" / ")}`));
    }
    check(`${f.id}: watching it solved reaches the answer`, plan.solved, plan.steps.length);
    check(`${f.id}: no more than 8 steps`, plan.steps.length <= 8, plan.steps.length);
    const words = WORDS?.[f.id];
    check(`${f.id}: one line of words for each step`, Boolean(words) && words.steps.length === plan.steps.length, `${words?.steps.length} words, ${plan.steps.length} steps`);
    check(`${f.id}: the words were written against this plan`, words?.sig === W.walkthroughSig(plan, !words?.live), `${words?.sig} vs ${W.walkthroughSig(plan, !words?.live)}`);
    if (words?.live) {
      const missing = [-1, ...plan.steps.keys()].flatMap((i) => {
        const text = i < 0 ? words.intro : words.steps[i];
        const tokens = WI_KIT.wordTokens?.(plan.steps, i, f) ?? {};
        return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !(k in tokens) || tokens[k] === "?").map((k) => `step ${i + 1}: {${k}}`);
      });
      check(`${f.id}: every number in the words is filled from the plan`, missing.length === 0, missing.join(", "));
    }
    for (const st of plan.steps) check(`${f.id}: the bench can place "${WI_KIT.describeTest(st.test)}"`, B.pointsOfTest(WI_KIT, st.test).length > 0);
    const base = callControls(WI_KIT, f);
    const r = B.beginBench(WI_KIT, f, 1);
    const ticks = (sec) => { for (let i = Math.round(sec / B.TICK); i > 0; i -= 1) B.advanceBench(r, B.TICK); };
    ticks(WI_KIT.arrive);
    let same = true;
    plan.steps.forEach((st, to) => {
      if (W.restoreBefore(plan.steps, to)) { B.setControlsBench(r, base); ticks(W.RUN_FOR.restore); }
      if (st.kind === "dead" || st.kind === "set") B.setControlsBench(r, st.controls);
      B.placeTestBench(r, st.test);
      if (st.kind === "restart") {
        const t = WI_KIT.toggles.find((x) => x.id === (st.toggle ?? "call")) ?? WI_KIT.call;
        B.setControlsBench(r, t.set(r.controls, false)); ticks(W.RUN_FOR.restartOff); B.setControlsBench(r, t.set(r.controls, true));
      }
      ticks(st.run);
      const v = B.measureBench(r).value;
      const got = typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? "");
      const want = st.seen.at(-1)?.value;
      if (got !== want) { same = false; console.error(`    ${f.id} step ${to + 1}: player ${got}, planner ${want}`); }
    });
    check(`${f.id}: the player reads what the planner read`, same);
    // The repaired walk-in does its job on the call's own day.
    const fixed = B.beginBench(WI_KIT, null, 1, base);
    for (let i = Math.round(120 / B.TICK); i > 0; i -= 1) B.advanceBench(fixed, B.TICK);
    check(`${f.id}: repaired, it is cooling right within 2 minutes`, WI_KIT.working(fixed.s), `${fixed.s.phase} ${r1(fixed.s.boxF)} ${fixed.s.alarms}`);
  }
  console.log(`  watch it solved: ${WI_FAULTS.length} calls, ${steps} steps`);
  for (const t of WI_KIT.hintTests) check(`kit: the bench can place "${WI_KIT.describeTest(t)}"`, B.pointsOfTest(WI_KIT, t).length > 0);
  for (const t of WI_UNIT.deadTests) check(`kit: the bench can place "${WI_KIT.describeTest(t)}"`, B.pointsOfTest(WI_KIT, t).length > 0);
  check("kit: every point sits on its picture", WI_KIT.points.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), WI_KIT.points.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
  check("kit: every point is on a known view", WI_KIT.points.every((p) => WI_KIT.views.some((v) => v.id === p.view)));
  check("kit: point ids are unique", new Set(WI_KIT.points.map((p) => p.id)).size === WI_KIT.points.length);
  for (const v of WI_KIT.views) check(`kit: the ${v.id} picture exists at all sizes`, ["", "-3520", "-thumb"].every((x) => fs.existsSync(`public${v.picture}${x}.webp`)));
  check("kit: the Lab home card picture exists", fs.existsSync("public/marketing/hvac-lab/unit-wi.webp"));
  check("kit: points from the 3D scene carry their world position", WI_KIT.points.filter((p) => p.world).length >= 60, WI_KIT.points.filter((p) => p.world).length);
  check("kit: every call starts on its own day", WI_FAULTS.every((f) => callControls(WI_KIT, f).box === f.day.box && callControls(WI_KIT, f).startBoxF === f.day.startBoxF));
  for (const f of WI_FAULTS) check(`kit: ${f.id} has a complaint and a call number`, WI_KIT.complaint(f).length > 20 && WI_KIT.faultForCall(WI_KIT.callNumber(f.id))?.id === f.id);
}

for (const f of failures.slice(0, ALL ? failures.length : 40)) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
