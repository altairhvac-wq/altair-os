/**
 * Checks the HVAC Lab's heat pump (shared/lib/hvac-lab/hp) the way verify-hvac-lab-ac checks the AC:
 *
 *  1. A HEALTHY UNIT READS LIKE ONE in heat (35 F and 17 F), in cooling, and through a defrost.
 *  2. THE METER TELLS THE TRUTH: voltages in heat, cool and defrost; windings, coils, sensor and elements on an ohmmeter.
 *  3. EVERY PROBLEM SHOWS WHAT ITS LESSON SAYS, on the call's own day.
 *  4. EVERY PROBLEM CAN BE PROVEN by a tech with every tool, the TEST pins and the thermostat.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-hp.mjs
 *   (npm run verify:hvac-lab-hp)
 */
import { readHpAmps, readHpVolts } from "@/shared/lib/hvac-lab/hp/circuit";
import { HP_DIAGNOSES, HP_FAULTS, HP_SECTIONS, hpPartsFor } from "@/shared/lib/hvac-lab/hp/faults";
import * as U from "@/shared/lib/hvac-lab/hp/unit";
import { HP_EVIDENCE, HP_HINT_TESTS, HP_UNIT, hpSight, hpWiresAt } from "@/shared/lib/hvac-lab/hp/lab";

let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`);
};
const near = (x, want, tol) => Math.abs(x - want) <= tol;
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);

function run(parts, seconds, controls = U.HP_CONTROLS, from = null, each = null) {
  let s = from ?? U.startHp(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) {
    s = U.stepHp(s, parts, controls, 0.1);
    each?.(s);
  }
  return s;
}
const ohms = (s, a, b) => HP_UNIT.read({ ...s, circuit: { ...s.circuit, openWires: [...s.circuit.openWires, ...hpWiresAt(a, b)] } }, U.GOOD_HP, { tool: "ohms", a, b });
const good = U.GOOD_HP;
const dayOf = (f) => ({ ...U.HP_CONTROLS, ...f.day });

// ------------------------------------------------------------------ 1. a healthy unit
{
  const heat = run(good, 300);
  check("heat 35 F: suction 76 to 90 psig at the accumulator", near(U.readGauge(heat, "suction"), 83, 7), r1(U.readGauge(heat, "suction")));
  check("heat 35 F: discharge 315 to 345 psig", near(U.readGauge(heat, "vapor"), 330, 15), r1(U.readGauge(heat, "vapor")));
  check("heat 35 F: the vapor valve's port reads discharge, not suction", U.readGauge(heat, "vapor") > U.readGauge(heat, "suction") + 150);
  check("heat 35 F: supply air 90 to 100", near(U.readProbe(heat, "supplyAir"), 95, 5), r1(U.readProbe(heat, "supplyAir")));
  check("heat 35 F: superheat about 10", near(U.superheatFrom(heat), 10, 3), r1(U.superheatFrom(heat)));
  check("heat 35 F: subcooling about 8", near(U.subcoolingFrom(heat), 8, 3), r1(U.subcoolingFrom(heat)));
  check("heat 35 F: compressor 11 to 15 A on its C wire", near(readHpAmps(heat.circuit, "compC"), 13, 2), r1(readHpAmps(heat.circuit, "compC")));
  check("heat 35 F: the valve's coil has no voltage in heat", readHpVolts(heat.circuit, "RV1", "RV2") < 1);
  check("heat 35 F: the coil sensor is closed on a coil below freezing", heat.sensorClosed && heat.coilTemp < 30, r1(heat.coilTemp));
  const cold = run(good, 300, { ...U.HP_CONTROLS, outdoorF: 17, insideF: 67, setF: 70 });
  check("heat 17 F: suction drops to about 50 psig", near(U.readGauge(cold, "suction"), 50, 8), r1(U.readGauge(cold, "suction")));
  check("heat 17 F, house 3 behind: both strips on, about 20 A each", near(readHpAmps(cold.circuit, "h1Feed"), 20.5, 1.5) && near(readHpAmps(cold.circuit, "h2Feed"), 20.5, 1.5));
  check("heat 17 F with aux: supply over 105", U.readProbe(cold, "supplyAir") > 105, r1(U.readProbe(cold, "supplyAir")));
  const cool = run(good, 300, { ...U.HP_CONTROLS, mode: "cool", outdoorF: 92, insideF: 78, setF: 74 });
  check("cool 92 F: valve shifted, 24 V on its coil", cool.valve > 0.9 && readHpVolts(cool.circuit, "RV1", "RV2") > 22);
  check("cool 92 F: suction about 118, head about 400", near(U.readGauge(cool, "suction"), 118, 8) && near(U.readGauge(cool, "liquid"), 400, 30), `${r1(U.readGauge(cool, "suction"))}/${r1(U.readGauge(cool, "liquid"))}`);
  check("cool: the vapor valve's port reads suction", near(U.readGauge(cool, "vapor"), U.readGauge(cool, "suction"), 1));
  // A full defrost cycle on its own timer.
  let started = -1;
  let ended = -1;
  let t = 0;
  let midDefrost = null;
  run(good, 2400, U.HP_CONTROLS, null, (s) => {
    t += 0.1;
    if (s.defrosting && started < 0) started = t;
    if (s.defrosting && started > 0 && t - started > 20 && !midDefrost) midDefrost = s;
    if (!s.defrosting && started > 0 && ended < 0) ended = t;
  });
  check("defrost starts after 30 minutes of run time on a frosted coil", near(started, 1800, 60), r1(started));
  check("defrost ends within 10 minutes, on the coil sensor", ended > started && ended - started < 600, r1(ended - started));
  if (midDefrost) {
    const c = midDefrost.circuit;
    check("in defrost: the board puts 24 V on the valve's coil", readHpVolts(c, "RV1", "RV2") > 22);
    check("in defrost: the board sends W2 back to the air handler", readHpVolts(c, "BW", "OC") > 22 && readHpAmps(c, "h1Feed") > 15);
    check("in defrost: the outdoor fan stops (its relay is open)", !midDefrost.fanRunning && readHpVolts(c, "OF1", "OF2") > 150);
  } else check("defrost: caught mid-defrost", false);
  // The TEST pins: one forced defrost per jumper.
  const warm = run(good, 300);
  let forced = 0;
  let was = false;
  run(good, 900, { ...U.HP_CONTROLS, testPins: true }, warm, (s) => {
    if (s.defrosting && !was) forced += 1;
    was = s.defrosting;
  });
  check("TEST pins: a jumper forces one defrost, not a string of them", forced === 1, forced);
}

// ------------------------------------------------------------------ 2. the meter
{
  const s = run(good, 300);
  const dead = { ...s, circuit: { ...s.circuit, breaker: false, ahBreaker: false, compMotion: "stopped", fanMotion: "stopped" } };
  check("ohms: run winding about 0.8", near(ohms(dead, "COMPC", "COMPR"), 0.8, 0.2));
  check("ohms: reversing valve coil about 22", near(ohms(dead, "RV1", "RV2"), 22, 2));
  check("ohms: a 5 kW element about 10.5", near(ohms(dead, "EL1A", "EL1B"), 10.5, 1));
  check("ohms: a closed limit reads zero", ohms(dead, "LM1A", "LM1B") < 0.2);
  check("ohms: the coil sensor reads closed on a cold coil", ohms(dead, "DS1", "DS2") < 0.2);
  check("volts: 240 at the air handler", near(readHpVolts(s.circuit, "AL1", "AL2"), 240, 6));
  check("volts: 24 V class R to C", near(readHpVolts(s.circuit, "AR", "AC"), 25.5, 2));
  check("volts: about 325 across HERM to C while running", near(readHpVolts(s.circuit, "CAPH", "CAPC"), 325, 20), r1(readHpVolts(s.circuit, "CAPH", "CAPC")));
}

// ------------------------------------------------------------------ 3. every problem shows what its lesson says
{
  const after = (f, secs = 300, extra = {}) => {
    const parts = hpPartsFor(f);
    const c = { ...dayOf(f), ...extra };
    const seen = { hps: false, lps: false, overload: false, limit: false, defrost: false };
    const s = run(parts, secs, c, null, (x) => {
      if (x.hpsOpen) seen.hps = true;
      if (x.lpsOpen) seen.lps = true;
      if (x.overloadOpen) seen.overload = true;
      if (x.kitLimitOpen) seen.limit = true;
      if (x.defrosting) seen.defrost = true;
    });
    return { s, seen, parts, c };
  };
  const byId = Object.fromEntries(HP_FAULTS.map((f) => [f.id, f]));
  const V = (s, a, b) => readHpVolts(s.circuit, a, b);
  const A = (s, w) => readHpAmps(s.circuit, w);
  let x;
  x = after(byId["hp-breaker"]);
  check("hp-breaker: no 240 at the disconnect, the strips carry the house", V(x.s, "DL1", "DL2") < 5 && A(x.s, "h1Feed") > 15 && !x.s.compRunning);
  x = after(byId["hp-ah-breaker"]);
  check("hp-ah-breaker: no 240 at the air handler, no 24 V anywhere", V(x.s, "AL1", "AL2") < 5 && V(x.s, "STR", "STC") < 1);
  x = after(byId["hp-r-short"]);
  check("hp-r-short: 240 at the air handler, the fuse is blown", V(x.s, "AL1", "AL2") > 200 && !x.s.lowFuse && V(x.s, "AR", "AC") < 1);
  x = after(byId["hp-y-wire"]);
  check("hp-y-wire: Y at the air handler, not at the heat pump; strips on", V(x.s, "AY", "AC") > 22 && V(x.s, "OY", "OC") < 1 && A(x.s, "h1Feed") > 15);
  x = after(byId["hp-w-wire"]);
  check("hp-w-wire: W2 leaves the thermostat, never reaches the air handler", V(x.s, "STW", "STC") > 22 && V(x.s, "AW", "AC") < 1 && x.s.compRunning);
  x = after(byId["hp-stat-b"]);
  check("hp-stat-b: cold air in heat with 24 V on the valve's coil", x.s.supplyAir < x.s.insideF - 8 && V(x.s, "RV1", "RV2") > 22);
  x = after(byId["hp-rv-stuck"]);
  check("hp-rv-stuck: cold air in heat with NO voltage on the valve's coil", x.s.supplyAir < x.s.insideF - 8 && V(x.s, "RV1", "RV2") < 1);
  x = after(byId["hp-em-heat"]);
  check("hp-em-heat: strips and blower only, no Y", !x.s.contactClosed && A(x.s, "h1Feed") > 15 && V(x.s, "STY", "STC") < 1);
  x = after(byId["hp-o-wire"]);
  check("hp-o-wire: warm air in cool, O at the air handler and not outside", x.s.supplyAir > x.s.insideF + 12 && V(x.s, "AO", "AC") > 22 && V(x.s, "OO", "OC") < 1);
  x = after(byId["hp-rv-coil"]);
  check("hp-rv-coil: warm air in cool with 24 V at the valve's coil", x.s.supplyAir > x.s.insideF + 12 && V(x.s, "RV1", "RV2") > 22);
  x = after(byId["hp-rv-leak"]);
  const healthy = run(good, 300);
  check("hp-rv-leak: suction up, discharge down, low amps", U.readGauge(x.s, "suction") > U.readGauge(healthy, "suction") + 10 && U.readGauge(x.s, "vapor") < U.readGauge(healthy, "vapor") - 30 && A(x.s, "compC") < A(healthy, "compC") - 3, `${r1(A(x.s, "compC"))} A vs ${r1(A(healthy, "compC"))}`);
  for (const id of ["hp-sensor-open", "hp-board-rv"]) {
    x = after(byId[id]);
    check(`${id}: the coil is iced and has not defrosted`, x.s.frost > 0.8 && !x.seen.defrost);
    const t = after(byId[id], 300, { testPins: true });
    if (id === "hp-sensor-open") check("hp-sensor-open: on the TEST pins it ends the defrost at once (the coil stays iced)", t.s.frost > 0.7);
    else check("hp-board-rv: on the TEST pins the fan stops and W2 comes on, but the valve's coil gets nothing", (() => {
      const s0 = run(x.parts, 240, x.c);
      const s1 = run(x.parts, 3, { ...x.c, testPins: true }, s0);
      return s1.defrosting && readHpVolts(s1.circuit, "BW", "OC") > 22 && readHpVolts(s1.circuit, "RV1", "RV2") < 1;
    })());
  }
  x = after(byId["hp-fan-relay"]);
  check("hp-fan-relay: 240 into the board's fan relay, none out; the fan stands still", !x.s.fanRunning && x.s.compRunning && V(x.s, "OF1", "CAPC") > 200 && V(x.s, "FANCOM", "FANRUN") < 5);
  x = after(byId["hp-sensor-short"]);
  check("hp-sensor-short: the sensor reads closed on a 50 F day's warm coil", x.s.sensorClosed && x.s.coilTemp > 35, r1(x.s.coilTemp));
  for (const [id, wire, want] of [["hp-element", "h1Feed", 0], ["hp-limit", "h1Feed", 0], ["hp-strip-wire", "h1Feed", 0], ["hp-link", "h2Feed", 0], ["hp-stage2", "h2Feed", 0]]) {
    x = after(byId[id]);
    check(`${id}: that stage draws nothing while the other heats`, A(x.s, wire) < 1 + want && A(x.s, wire === "h1Feed" ? "h2Feed" : "h1Feed") > 15);
  }
  for (const id of ["hp-cap-herm", "hp-contacts", "hp-comp-locked"]) {
    x = after(byId[id]);
    check(`${id}: the compressor stalls and trips its overload`, x.seen.overload && !x.s.compRunning);
  }
  x = after(byId["hp-cap-fan"]);
  check("hp-cap-fan: the fan hums and won't turn", !x.s.fanRunning && x.s.compRunning);
  x = after(byId["hp-low-charge"]);
  check("hp-low-charge: high superheat, no subcooling", U.superheatFrom(x.s) > 20 && U.subcoolingFrom(x.s) < 3, `${r1(U.superheatFrom(x.s))}/${r1(U.subcoolingFrom(x.s))}`);
  x = after(byId["hp-piston"]);
  check("hp-piston: high superheat, normal subcooling", U.superheatFrom(x.s) > 20 && near(U.subcoolingFrom(x.s), 8, 3), `${r1(U.superheatFrom(x.s))}/${r1(U.subcoolingFrom(x.s))}`);
  x = after(byId["hp-overcharge"]);
  check("hp-overcharge: high subcooling, low superheat", U.subcoolingFrom(x.s) > 15 && U.superheatFrom(x.s) < 5);
  x = after(byId["hp-filter"]);
  check("hp-filter: the high pressure switch trips in heat", x.seen.hps);
  x = after(byId["hp-blower"]);
  check("hp-blower: high pressure switch and the strip limits both trip", x.seen.hps && x.seen.limit);
  x = after(byId["hp-coil-blocked"]);
  check("hp-coil-blocked: low suction with the fan running", U.readGauge(x.s, "suction") < U.readGauge(healthy, "suction") - 15 && x.s.fanRunning);
}

// ------------------------------------------------------------------ 4. every problem can be proven
{
  const DEAD = [
    ["COMPC", "COMPR"], ["COMPC", "COMPS"], ["COMPR", "COMPS"], ["CC1", "CC2"], ["FANCOM", "FANRUN"], ["RV1", "RV2"], ["DS1", "DS2"],
    ["EL1A", "EL1B"], ["EL2A", "EL2B"], ["LM1A", "LM1B"], ["LM2B", "EL2A"], ["OR", "OCHASSIS"],
  ].map(([a, b]) => ({ tool: "ohms", a, b }));
  const UF = [{ tool: "microfarads", a: "CAPH", b: "CAPC" }, { tool: "microfarads", a: "CAPF", b: "CAPC" }];
  const VOLTS = HP_HINT_TESTS.filter((t) => t.tool === "volts");
  for (const f of HP_FAULTS) {
    const parts = HP_UNIT.partsFor(f);
    const day = dayOf(f);
    let s = HP_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = hpSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: HP_UNIT.read(s, parts, t), controls: c, scene: { ...hpSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = HP_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    go(day, 120);
    take(HP_HINT_TESTS, day);
    const test = { ...day, testPins: true };
    go(test, 5);
    take(VOLTS, test);
    const em = { ...day, emHeat: true };
    go(em, 45);
    take(HP_HINT_TESTS.filter((t) => t.tool === "volts" || t.tool === "amps"), em);
    const other = { ...day, mode: day.mode === "heat" ? "cool" : "heat" };
    go(other, 120);
    take(HP_HINT_TESTS.filter((t) => t.tool !== "look"), other);
    const deadC = { ...day, disconnect: false, ahBreaker: false, call: false };
    go(deadC, 3);
    for (const t of [...DEAD, ...UF]) {
      const c = { ...deadC, lifted: t.tool === "ohms" ? hpWiresAt(t.a, t.b) : [] };
      let s2 = s;
      for (let i = 0; i < 3; i += 1) s2 = HP_UNIT.step(s2, parts, c, 0.1);
      readings.push({ test: t, value: HP_UNIT.read(s2, parts, t), controls: c, scene: { ...hpSight(s2), age: 3 } });
    }
    const g = HP_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 5. the lists
check("30 calls", HP_FAULTS.length === 30);
check("call ids are unique", new Set(HP_FAULTS.map((f) => f.id)).size === HP_FAULTS.length);
check("every call's answer is a diagnosis on the answer sheet", HP_FAULTS.every((f) => HP_DIAGNOSES[f.answer]));
check("every call is in a section", HP_FAULTS.every((f) => HP_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(HP_DIAGNOSES).every((d) => HP_FAULTS.some((f) => f.answer === d)));

// ------------------------------------------------------------------ 6. the customer
{
  const C = await import("@/shared/lib/hvac-lab/hp/customer");
  for (const f of HP_FAULTS) {
    const caller = C.hpCallerFor(f);
    check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
    check(`${f.id}: the caller's house temperature is the call's`, caller.lines[0].includes(String(f.day.insideF)), caller.lines[0]);
    check(`${f.id}: a summer call is a cooling complaint, a winter one a heating one`, f.day.mode === "cool" ? /cool|AC/.test(caller.lines.join(" ")) : !/set to cool|on cool/.test(caller.lines.join(" ")));
    const say = C.HP_SAY[f.id] ?? "";
    const back = C.hpReadBack(say, f.answer);
    check(`${f.id}: the explanation names it, says what was done and what's next`, say.length > 60 && back.named && back.did && back.next, `${back.named}/${back.did}/${back.next}: ${say.slice(0, 60)}`);
    check(`${f.id}: the explanation has no shop talk`, back.shop.length === 0, back.shop.join(","));
    check(`${f.id}: the complaint never names the part`, !/capacitor|contactor|compressor|valve|sensor|board|relay|element|limit|link|filter|wire|fuse|piston|refrigerant/i.test(C.hpComplaint(f)), C.hpComplaint(f));
  }
}

// ------------------------------------------------------------------ 7. watch it solved, and the kit the bench uses
{
  const { HP_KIT } = await import("@/shared/lib/hvac-lab/kits/hp");
  const { HP_WALK_WORDS } = await import("@/shared/lib/hvac-lab/hp/walkthrough-words");
  const W = await import("@/shared/lib/hvac-lab/walkthrough");
  const B = await import("@/shared/lib/hvac-lab/engine/bench");
  const { callControls } = await import("@/shared/lib/hvac-lab/kit");
  const fs = await import("node:fs");
  let steps = 0;
  for (const f of HP_FAULTS) {
    const plan = W.planWalkthrough(f, HP_KIT);
    const words = HP_WALK_WORDS[f.id];
    steps += plan.steps.length;
    check(`${f.id}: watching it solved reaches the answer`, plan.solved, plan.steps.length);
    check(`${f.id}: no more than 8 steps`, plan.steps.length <= 8, plan.steps.length);
    check(`${f.id}: one line of words for each step`, Boolean(words) && words.steps.length === plan.steps.length, `${words?.steps.length} words, ${plan.steps.length} steps`);
    check(`${f.id}: the words were written against this plan`, words?.sig === W.walkthroughSig(plan, !words?.live), `${words?.sig} vs ${W.walkthroughSig(plan, !words?.live)}`);
    if (words?.live) {
      const missing = [-1, ...plan.steps.keys()].flatMap((i) => {
        const text = i < 0 ? words.intro : words.steps[i];
        const tokens = HP_KIT.wordTokens(plan.steps, i, f);
        return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !(k in tokens) || tokens[k] === "?").map((k) => `step ${i + 1}: {${k}}`);
      });
      check(`${f.id}: every number in the words is filled from the plan`, missing.length === 0, missing.join(", "));
    }
    for (const s of plan.steps) check(`${f.id}: the bench can place "${HP_KIT.describeTest(s.test)}"`, B.pointsOfTest(HP_KIT, s.test).length > 0);
    // The player's way through it (WatchSolved.enter), on the call's own day.
    const base = callControls(HP_KIT, f);
    const r = B.beginBench(HP_KIT, f, 1);
    const ticks = (sec) => { for (let i = Math.round(sec / B.TICK); i > 0; i -= 1) B.advanceBench(r, B.TICK); };
    ticks(HP_KIT.arrive);
    let same = true;
    plan.steps.forEach((s, to) => {
      if (W.restoreBefore(plan.steps, to)) { B.setControlsBench(r, base); ticks(W.RUN_FOR.restore); }
      if (s.kind === "dead" || s.kind === "set") B.setControlsBench(r, s.controls);
      B.placeTestBench(r, s.test);
      if (s.kind === "restart") {
        const t = HP_KIT.toggles.find((x) => x.id === (s.toggle ?? "call")) ?? HP_KIT.call;
        B.setControlsBench(r, t.set(r.controls, false)); ticks(W.RUN_FOR.restartOff); B.setControlsBench(r, t.set(r.controls, true));
      }
      ticks(s.run);
      const v = B.measureBench(r).value;
      const got = typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? "");
      if (got !== s.seen.at(-1)?.value) { same = false; console.error(`    ${f.id} step ${to + 1}: player ${got}, planner ${s.seen.at(-1)?.value}`); }
    });
    check(`${f.id}: the player reads what the planner read`, same);
  }
  console.log(`  watch it solved: ${HP_FAULTS.length} calls, ${steps} steps, each with its words`);
  for (const t of HP_KIT.hintTests) check(`kit: the bench can place "${HP_KIT.describeTest(t)}"`, B.pointsOfTest(HP_KIT, t).length > 0);
  check("kit: every point sits on its picture", HP_KIT.points.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), HP_KIT.points.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
  check("kit: every point is on a known view", HP_KIT.points.every((p) => HP_KIT.views.some((v) => v.id === p.view)));
  check("kit: point ids are unique", new Set(HP_KIT.points.map((p) => p.id)).size === HP_KIT.points.length);
  for (const v of HP_KIT.views) check(`kit: the ${v.id} picture exists at all sizes`, ["", "-3520", "-thumb"].every((x) => fs.existsSync(`public${v.picture}${x}.webp`)));
  check("kit: the iced unit picture exists", fs.existsSync("public/marketing/hvac-lab/hp/unit-ice.webp"));
  check("kit: points from the 3D scenes carry their world position", HP_KIT.points.filter((p) => p.world).length >= 80, HP_KIT.points.filter((p) => p.world).length);
  check("kit: every call starts on its own day", HP_FAULTS.every((f) => callControls(HP_KIT, f).outdoorF === f.day.outdoorF && callControls(HP_KIT, f).mode === f.day.mode));
  for (const f of HP_FAULTS) check(`kit: ${f.id} has a complaint and a call number`, HP_KIT.complaint(f).length > 20 && HP_KIT.faultForCall(HP_KIT.callNumber(f.id))?.id === f.id);
}

// ------------------------------------------------------------------ the result
for (const f of failures.slice(0, 60)) console.error(`  FAIL  ${f}`);
console.log(`\n${passed}/${passed + failures.length} checks passed`);
if (failures.length) process.exitCode = 1;
