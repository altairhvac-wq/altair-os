/**
 * The HVAC Lab's furnace, checked five ways:
 *
 *  1. AGAINST THE MANUAL. Readings, timings and codes Goodman service manual
 *     RS6621008 prints, at the step of the cycle where it prints them.
 *  2. AGAINST PHYSICS. Every pair of test points, for every fault, at every
 *     distinct moment: voltages that no real furnace could give are an error.
 *  3. EVERY FAULT SHOWS. Each one stops or upsets the heat.
 *  4. EVERY FAULT CAN BE PROVEN. A test technician that knows nothing but the
 *     readings must narrow each fault to one answer.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab.mjs
 *   (npm run verify:hvac-lab, add -- --full after changing how readings are graded)
 */
import { isLiveAt, WIRES } from "@/shared/lib/hvac-lab/circuit";
import * as F from "@/shared/lib/hvac-lab/furnace";
import { callNumber, DIAGNOSES, faultForCall, FAULTS, partsFor, SECTIONS } from "@/shared/lib/hvac-lab/faults";
import { callerFor, complaint, readBack, SAY, SAYS, symptom } from "@/shared/lib/hvac-lab/customer";
import * as E from "@/shared/lib/hvac-lab/evidence";
import { HINT_TESTS, POINTS, pressSpot, TEST_PAIRS, TERMINALS } from "@/shared/lib/hvac-lab/points";

let half0 = false;
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail ? `: ${detail}` : ""}`);
};
const near = (a, b, t) => Math.abs(a - b) <= t;

/** Adds the slow checks: every starting point, and half-hour calls. About eight minutes. */
const FULL = process.argv.includes("--full");

const ON = { serviceSwitch: true, callForHeat: true, lifted: [] };
const OFF = { serviceSwitch: false, callForHeat: true, lifted: [] };
const V = F.readFurnaceVolts;
const O = F.readFurnaceOhms;

function run(parts, controls, seconds, each) {
  let f = F.startFurnace(parts, controls);
  for (let t = 0; t < seconds; t += 0.1) {
    f = F.stepFurnace(f, parts, controls, 0.1);
    each?.(f);
  }
  return f;
}
/** The furnace `after` seconds into a phase. */
function at(fault, phase, after = 2, controls = ON) {
  const parts = partsFor(fault ? FAULTS.find((x) => x.id === fault) : null);
  let found = null;
  run(parts, controls, 400, (f) => {
    if (!found && f.phase === phase && f.phaseTime >= after) found = f;
  });
  if (!found) throw new Error(`${fault ?? "good"} never reached ${phase}`);
  return { f: found, parts };
}

// ------------------------------------------------------------------ 1. manual
{
  const { f: check1 } = at(null, "check", 0.2);
  check("p9: on a call, 24 V on W", near(V(check1, "W", "C"), 24, 3));
  check("p9: limits closed, 24 V on pin 8", near(V(check1, "PIN8", "C"), 24, 3));
  check("p9: pressure switch open, 0 V on pin 5 before the inducer", V(check1, "PIN5", "C") < 0.5);
  const { f: purge } = at(null, "purge");
  check("p9: pre-purge starts once pin 5 has 24 V", near(V(purge, "PIN5", "C"), 24, 3));
  check("p30: line voltage 115 V +/-10%", near(V(purge, "LINEH", "LINEN"), 115, 11.5));
  check("p40: 120 V to the inducer", near(V(purge, "IM1", "IM2"), 120, 6));
  check("p9: igniter off in pre-purge", V(purge, "IG1", "IG2") < 1);
  check("p41: vacuum past the switch's -0.85 make point", F.readPressure(purge, F.GOOD_PARTS, "switchHose") <= -0.85);
  const { f: warm } = at(null, "warmup", 6);
  check("p40: 120 V to the igniter in warm-up", near(V(warm, "IG1", "IG2"), 120, 6));
  check("p9: gas valve off in warm-up", V(warm, "GVH", "GVC") < 0.5);
  const { f: trial } = at(null, "trial", 0.8);
  check("p40: 24 V to the gas valve after warm-up", near(V(trial, "GVH", "GVC"), 24, 3));
  const { f: heat } = at(null, "heat", 60);
  check("p40: flame signal 1 to 4 microamps", heat.flameUa >= 1 && heat.flameUa <= 4, String(heat.flameUa));
  check("p37: manifold 3.5 +/-0.3 in. w.c.", near(F.readPressure(heat, F.GOOD_PARTS, "gasOut"), 3.5, 0.3));
  const inlet = F.readPressure(heat, F.GOOD_PARTS, "gasIn");
  check("install p13: inlet 4.5 to 10 in. w.c.", inlet >= 4.5 && inlet <= 10);
  const rise = F.readTemperature(heat, "supplyAir") - F.readTemperature(heat, "returnAir");
  check("spec: temperature rise 35 to 65 F", rise >= 35 && rise <= 65, String(rise));
  check("p9: igniter off once flame is sensed", V(heat, "IG1", "IG2") < 1);
  check("p31: 24 V from COM to the speed tap", near(V(heat, "T5", "COM"), 24, 3));
  check("p30: blower voltage 115 V +/-10% running", near(V(heat, "BM1", "BM2"), 115, 11.5));
  check("p30: L1 to R about 96 V, in phase", near(V(heat, "LINEH", "R"), 96, 6), V(heat, "LINEH", "R").toFixed(1));
  check("gas valve draws 0.28 A", near(F.readFurnaceAmps(heat, "valveHot"), 0.28, 0.04), F.readFurnaceAmps(heat, "valveHot").toFixed(3));
  check("furnace draws less than its 12.45 A circuit rating", F.readFurnaceAmps(heat, "line") < 12.45);
  const off = run(F.GOOD_PARTS, OFF, 2);
  check("p38: igniter 37 to 68 ohms cold", O(off, "IG1", "IG2") >= 37 && O(off, "IG1", "IG2") <= 68);
  check("p39: neutral to burner under 10 ohms", O(off, "LINEN", "CHASSIS") < 10);
  check("p33: a good limit reads continuous", O(off, "PL1", "PL2") < 0.5);
  const pulled = run(F.GOOD_PARTS, { ...OFF, lifted: ["psC", "psNO"] }, 2);
  check("p38: a resting pressure switch reads open", O(pulled, "PSC", "PSNO") === Infinity);
  // Safety: the ohmmeter has to refuse anywhere a real one would be ruined.
  const hot = (id, controls, a, b) => isLiveAt(run(partsFor(FAULTS.find((x) => x.id === id) ?? null), controls, 3).circuit, a, b);
  check("switch off: its line side is still live", hot("", OFF, "SW1", "SW2"));
  check("switch off: the board is dead", !hot("", OFF, "LINEH", "LINEN") && !hot("", OFF, "R", "C"));
  check("swapped polarity, switch off: the board is still live", hot("polarity", OFF, "LINEH", "LINEN"));
  check("loose neutral: the white wires are live", hot("neutral", ON, "LINEN", "CHASSIS"));
  const cable = run(partsFor(FAULTS.find((x) => x.id === "cable-short")), { ...OFF, lifted: ["statR", "statC"] }, 2);
  check("a shorted cable reads short with its wires lifted", O(cable, "STR", "STC") < 2, O(cable, "STR", "STC").toFixed(1));
  check("and the board it was lifted from does not", O(cable, "R", "C") > 5);
  const bond = run(F.GOOD_PARTS, { ...ON, lifted: ["secBlue"] }, 3);
  check("p54: the transformer's common is bonded, not the board's", V(bond, "TS1", "CHASSIS") > 24);
  const weakGas = partsFor(FAULTS.find((x) => x.id === "gas-low"));
  const resting = run(weakGas, ON, 10);
  const pulling = at("gas-low", "trial", 4);
  check("a weak gas supply looks normal at rest", F.readPressure(resting, weakGas, "gasIn") > 4.5);
  check("and falls away when the valve opens", F.readPressure(pulling.f, weakGas, "gasIn") < 1.5 && pulling.f.flame < 0.1);
  const half = run({ ...F.GOOD_PARTS, filterOpen: 0.5 }, ON, 900, (f) => { if (f.limitTripped) half0 = true; });
  check("a half-dirty filter does not trip the limit", !half0 && half.blowerSpeed > 0.9);
  let trip = 0;
  let blowing = 0;
  run(partsFor(FAULTS.find((x) => x.id === "filter")), ON, 600, (f) => { if (!blowing && f.relays.blower) blowing = f.time; if (!trip && f.limitTripped) trip = f.time; });
  check("a plugged filter takes a few minutes to trip the limit", trip - blowing > 100 && trip - blowing < 360, `${(trip - blowing).toFixed(0)} s`);
  // A blown fuse with nothing shorted: "approximately 13 volts between (C) and (R)".
  const fuse = run({ ...F.GOOD_PARTS, fuseBlown: true }, { ...ON, callForHeat: false }, 5);
  check("p40: blown fuse leaves about 13 V from R to C", near(V(fuse, "R", "C"), 13, 2.5), V(fuse, "R", "C").toFixed(1));
  check("p52: blown fuse shows EE5", F.displayText(fuse) === "EE5", F.displayText(fuse));

  const shown = (id, code, seconds = 260) => {
    let seen = false;
    run(partsFor(FAULTS.find((x) => x.id === id)), ON, seconds, (f) => { if (F.displayText(f) === code) seen = true; });
    check(`p52-54: ${id} shows ${code}`, seen);
  };
  for (const [id, code] of [["gas-off", "EE0"], ["sensor-dirty", "EE0"], ["switch-stuck", "EE1"], ["hose", "EE2"], ["flue", "EE2"], ["inducer-weak", "EE2"], ["switch-wire", "EE2"],
    ["limit", "EE3"], ["filter", "EE3"], ["blower-motor", "EE3"], ["limit-wire", "EE3"], ["sensor-grounded", "EE4"], ["cable-short", "EE5"], ["igniter-relay", "EEL"], ["polarity", "EEA"],
    ["valve-relay", "EEb"], ["ground", "E10"], ["rollout", "E11"], ["igniter", "EEn"], ["inducer-relay", "EEJ"]]) shown(id, code);
  const weak = at("sensor-dirty", "trial", 4);
  check("p40: a dirty sensor reads under 1 microamp with the burners lit", weak.f.flame > 0.8 && weak.f.flameUa < 1);
  const stuck = run(partsFor(FAULTS.find((x) => x.id === "switch-stuck")), ON, 60);
  check("p52: a stuck pressure switch keeps the inducer off", stuck.inducerSpeed < 0.05);
  const blocked = run(partsFor(FAULTS.find((x) => x.id === "flue")), ON, 120);
  check("p52: EE2 leaves the inducer running", blocked.inducerSpeed > 0.9);
  const limit = run(partsFor(FAULTS.find((x) => x.id === "limit")), ON, 60);
  check("p52: EE3 leaves the blower running", limit.blowerSpeed > 0.9);
  const grounded = run(partsFor(FAULTS.find((x) => x.id === "sensor-grounded")), ON, 60);
  check("p52: EE4 runs both blowers", grounded.blowerSpeed > 0.9 && grounded.inducerSpeed > 0.9);
  const rolled = run(partsFor(FAULTS.find((x) => x.id === "rollout")), ON, 60);
  check("p34: an open rollout runs the circulating blower", rolled.blowerSpeed > 0.9);
  check("p34: rollout has voltage on one side only", V(rolled, "RO1A", "CHASSIS") > 20 && V(rolled, "RO1B", "CHASSIS") < 18);
  const tries = run(partsFor(FAULTS.find((x) => x.id === "gas-off")), ON, 260);
  check("p52: three tries, then lockout", tries.phase === "fault" && tries.tries === 3 && tries.code === "EE0");

  // Timings the manual prints.
  let valveOn = null;
  let blowerOn = null;
  let offAt = null;
  let inducerOff = null;
  let blowerOff = null;
  let f = F.startFurnace(F.GOOD_PARTS, ON);
  for (let t = 0; t < 400; t += 0.1) {
    const controls = t < 200 ? ON : { ...ON, callForHeat: false };
    const n = F.stepFurnace(f, F.GOOD_PARTS, controls, 0.1);
    if (!valveOn && n.relays.valve) valveOn = n.time;
    if (!blowerOn && n.relays.blower) blowerOn = n.time;
    if (!offAt && t >= 200 && !n.relays.valve) offAt = n.time;
    if (offAt && !inducerOff && !n.relays.inducer) inducerOff = n.time;
    if (offAt && !blowerOff && !n.relays.blower) blowerOff = n.time;
    f = n;
  }
  check("p9: blower 30 s after the gas valve", near(blowerOn - valveOn, 30, 1.5), (blowerOn - valveOn).toFixed(1));
  check("p9: 15 s post-purge", near(inducerOff - offAt, 15, 0.6), (inducerOff - offAt).toFixed(1));
  check("p9: 90 s blower off delay", near(blowerOff - offAt, 90, 1), (blowerOff - offAt).toFixed(1));
  check("the cycle ends idle, with no code", F.displayText(f) === "IdL" && f.code === "");
}

// ----------------------------------------------------------------- 2. physics
{
  const nodes = [...new Set(TERMINALS.map((t) => t.node))];
  check("at least 60 electrical test points", nodes.length >= 60, String(nodes.length));
  let readings = 0;
  for (const fault of [null, ...FAULTS]) {
    const name = fault?.id ?? "good furnace";
    const seen = new Map();
    for (const c of [ON, { ...ON, callForHeat: false }, OFF]) for (const m of E.moments(fault, c)) seen.set(JSON.stringify(m.f.circuit), m.f);
    for (const f of seen.values()) {
      // Against the cabinet first, then every pair by difference, then a sample with the real meter.
      const volts = Object.fromEntries(nodes.map((n) => [n, V(f, n, "EARTH")]));
      for (const n of nodes) {
        readings += 1;
        if (!(volts[n] >= 0 && volts[n] <= 121)) check(`${name}: ${n} to earth`, false, String(volts[n]));
      }
      for (const [a, b] of TEST_PAIRS) {
        readings += 1;
        const v = V(f, a, b);
        const back = V(f, b, a);
        if (!Number.isFinite(v) || v > 121) check(`${name}: ${a}-${b}`, false, String(v));
        if (Math.abs(v - back) > 1e-6) check(`${name}: ${a}-${b} reads the same with the leads swapped`, false);
      }
      if (!f.circuit.serviceSwitch && !f.circuit.reversed) {
        for (const [a, b] of TEST_PAIRS) if (V(f, a, b) > 0.5 && !["PANELL", "SW1"].some((n) => [a, b].includes(n))) check(`${name}: power off but ${a}-${b} is live`, false, V(f, a, b).toFixed(1));
      }
      // Kirchhoff: current in on the hot wire comes back on the neutral.
      const inAmps = F.readFurnaceAmps(f, "line");
      const outAmps = f.circuit.openWires.includes("neutral") ? 0 : F.readFurnaceAmps(f, "neutral");
      if (!near(inAmps, outAmps, 0.02)) check(`${name}: current in equals current out`, false, `${inAmps} vs ${outAmps}`);
    }
    passed += 1;
  }
  console.log(`  ${readings.toLocaleString()} voltage readings checked`);
  for (const [a, b] of TEST_PAIRS) {
    const r = O(run(F.GOOD_PARTS, OFF, 1), a, b);
    check(`ohms ${a}-${b} is a real value`, r === Infinity || (r >= 0 && Number.isFinite(r)));
  }
}

// ------------------------------------------------------------ 3. every fault shows
for (const fault of FAULTS) {
  let heated = 0;
  let coded = false;
  const f = run(partsFor(fault), ON, 900, (s) => {
    if (s.phase === "heat" && !s.limitTripped) heated += 0.1;
    if (s.code) coded = true;
  });
  check(`${fault.id} keeps the house cold`, heated < 450, `${heated.toFixed(0)} s of heat in 15 minutes`);
  check(`${fault.id} has a section, an answer and words`, SECTIONS.some((s) => s.id === fault.section) && DIAGNOSES[fault.answer] && fault.why.length > 60 && fault.fix.length > 10);
  void f;
  void coded;
}
check("ids are unique", new Set(FAULTS.map((f) => f.id)).size === FAULTS.length);
check("every call number is its own, 1 to the number of faults", new Set(FAULTS.map((f) => callNumber(f.id))).size === FAULTS.length && FAULTS.every((f) => faultForCall(callNumber(f.id)) === f));
check("every wire joins two terminals", Object.values(WIRES).every((w) => w.ends[0] !== w.ends[1]));

// ------------------------------------------------------ 4. every fault can be proven
{
  const LOOK = Object.keys(E.LOOKS).map((item) => ({ tool: "look", item }));
  const PORTS = ["gasIn", "gasOut", "inducerPort", "switchHose", "vent", "returnStatic", "supplyStatic"].map((port) => ({ tool: "pressure", port }));
  const AMPS = ["indHot", "ignHot", "blowerHot", "valveHot"].map((wire) => ({ tool: "amps", wire }));
  const volts = TEST_PAIRS.map(([a, b]) => ({ tool: "volts", a, b }));
  let most = 0;
  let total = 0;
  for (const fault of FAULTS) {
    const parts = partsFor(fault);
    const live = E.moments(fault, ON);
    const scenes = live.map((m) => ({ scene: m.scene, controls: ON }));
    let left = [...E.suspectsFromScenes(scenes)];
    const symptoms = E.problemsIn(left).length;
    check(`${fault.id} still fits its own symptoms`, left.some((x) => x.id === fault.id));
    // One moment per distinct scene and circuit: what a patient tech could hold and measure.
    const held = [...new Map(live.map((m) => [E.sceneKey(m.scene) + JSON.stringify({ ...m.f.circuit, igniterHeat: 0 }), m])).values()];
    const options = [...held.flatMap((m) => [...volts, ...AMPS, ...PORTS, { tool: "microamps" }].map((test) => ({ test, m }))), ...LOOK.map((test) => ({ test, m: held.at(-1) }))];
    // And the same leads left on for a whole scene, as MIN/MAX would catch it.
    for (const { samples: during, end: to } of E.visits(fault, ON)) {
      const from = during[0].scene.age;
      if (to - from < 8) continue;
      for (const test of [...volts, ...AMPS]) {
        const seen = during.map((m) => E.takeReading(m.f, parts, test));
        options.push({ test, m: during.at(-1), span: { from, to, min: Math.min(...seen), max: Math.max(...seen) } });
      }
    }
    const path = [];
    const done = () => new Set(left.map((x) => x.answer)).size === 1 && path.some(E.isAbnormal);
    while (!done() && path.length < 8) {
      let best = null;
      for (const { test, m, span } of options) {
        const reading = { test, value: E.takeReading(m.f, parts, test), controls: ON, scene: m.scene, span };
        const next = left.filter((x) => E.couldRead(x, reading));
        if (!next.some((x) => x.id === fault.id)) {
          check(`${fault.id} agrees with its own reading`, false, JSON.stringify(test));
          continue;
        }
        const score = E.problemsIn(next).length * 10 + next.length / 100 - (E.isAbnormal(reading) ? 5 : 0) + (span ? 1 : 0);
        if (!best || score < best.score) best = { next, reading, score };
      }
      if (!best || (best.next.length === left.length && !E.isAbnormal(best.reading))) break;
      left = best.next;
      path.push(best.reading);
    }
    const answers = new Set(left.map((x) => x.answer));
    check(`${fault.id} can be proven`, answers.size === 1 && answers.has(fault.answer) && path.some(E.isAbnormal), `left with ${left.map((x) => x.id).join(", ")}`);
    most = Math.max(most, path.length);
    total += path.length;
    if (process.argv.includes("--json")) console.log(`PATH ${JSON.stringify({ id: fault.id, call: callNumber(fault.id), answer: DIAGNOSES[fault.answer].label, tests: path.map((p) => p.test) })}`);
    if (process.argv.includes("--paths")) console.log(`  ${fault.id.padEnd(22)} ${symptoms} suspects -> ${path.map((p) => `${p.test.tool} ${p.test.a ? `${p.test.a}-${p.test.b}` : p.test.port ?? p.test.wire ?? p.test.item ?? ""}=${p.span ? `held ${p.span.min.toFixed(1)}..${p.span.max.toFixed(1)}` : typeof p.value === "number" ? p.value.toFixed(2) : p.value}`).join(" -> ")}`);
  }
  console.log(`  ${FAULTS.length} faults proven by readings alone, ${(total / FAULTS.length).toFixed(1)} readings on average, ${most} at most`);
}

// ------------------------------------------------- a press puts the leads where it says
{
  const at = (id) => POINTS.find((p) => p.id === id);
  const two = POINTS.filter((p) => p.spot.kind === "terminal");
  const node = (p) => p?.spot.node ?? null;
  const key = (l) => `${node(l.red)}/${node(l.black)}`;
  const none = { red: null, black: null };
  let finger = "", mouse = "", off = "";
  for (const a of two) for (const b of two) {
    if (node(a) === node(b)) continue;
    const want = `${node(a)}/${node(b)}`;
    // Whatever the last test left behind, two taps on two new spots must test those two spots.
    for (const left of [none, { red: at("str"), black: at("stc") }]) {
      if ([node(left.red), node(left.black)].some((n) => n && (n === node(a) || n === node(b)))) continue;
      if (key(pressSpot(pressSpot(left, a, "finger"), b, "finger")) !== want) finger = want;
      if (key(pressSpot(pressSpot(left, a, "red"), b, "black")) !== want) mouse = want;
      if (key(pressSpot(pressSpot(left, b, "black"), a, "red")) !== want) mouse = want;
    }
    const on = { red: a, black: b };
    if (pressSpot(on, a, "red").red || pressSpot(on, b, "black").black || pressSpot(on, a, "finger").red || pressSpot(on, b, "finger").black) off = want;
  }
  check("two taps always test the two spots that were tapped", !finger, finger);
  check("left then right click, in either order, tests those two spots", !mouse, mouse);
  check("the same press on the same spot takes that lead off", !off, off);
}

// ------------------------------------------------- the thermostat tells one story
{
  // Read each thermostat terminal to C, then every pair: the two must agree, for every problem, the whole time it runs.
  const T = ["STR", "STW", "STY", "STG"];
  for (const fault of FAULTS) {
    let wrong = "";
    run(partsFor(fault), ON, 200, (f) => {
      if (wrong || Math.round(f.time * 10) % 20) return;
      for (const a of T) for (const b of T) {
        const said = V(f, a, b);
        const should = Math.abs(V(f, a, "STC") - V(f, b, "STC"));
        if (Math.abs(said - should) > 0.4) wrong = `${a}-${b} reads ${said.toFixed(1)}, to C they differ by ${should.toFixed(1)} at ${f.time.toFixed(0)} s`;
      }
    });
    check(`${fault.id}: every pair at the thermostat agrees with the readings to C`, !wrong, wrong);
  }
}

// ---------------------------------------------------- the customer's side of it
{
  for (const fault of FAULTS) {
    const said = SAY[fault.id];
    check(`${fault.id}: there is a way to tell the customer`, Boolean(said));
    const back = readBack(said ?? "", fault.answer);
    check(`${fault.id}: it says what was wrong, what was done and what comes next`, back.named && back.did && back.next, JSON.stringify(back));
    check(`${fault.id}: it is in plain words`, back.shop.length === 0, back.shop.join(", "));
    // The caller may only say what the house can see and hear, so calls that look alike must sound alike.
    const caller = callerFor(fault);
    const words = [caller.dispatch, ...caller.lines].join(" ").toLowerCase();
    check(`${fault.id}: the caller doesn't name the part`, !/switch|igniter|sensor|valve|board|limit|filter|thermostat wire|hose|flue|inducer|transformer|fuse/.test(words), words);
    check(`${fault.id}: the caller describes what this furnace really does`, SAYS[symptom(fault)].includes(complaint(fault)) && caller.lines.includes(complaint(fault)));
    const lit = E.moments(fault, ON).some((m) => m.scene.lit);
    check(`${fault.id}: "dead" is said only of a dead furnace`, (symptom(fault) === "dead") === !lit);
  }
  // Every way of saying a symptom must stay part-free, even the ones no call uses yet.
  for (const [kind, all] of Object.entries(SAYS)) {
    for (const w of all) check(`"${kind}" said as "${w.slice(0, 30)}..." names no part`, !/switch|igniter|sensor|valve|board|limit|filter|hose|flue|inducer|transformer|fuse|breaker trip/.test(w.toLowerCase()));
  }
  const openings = new Set(FAULTS.map((f) => callerFor(f).lines[0]));
  check("calls don't all open the same way (owner, 2026-12-17)", openings.size >= 20, `${openings.size} different first lines`);
  console.log(`  ${openings.size} different openings over ${FAULTS.length} calls`);
  check("every way to tell the customer belongs to a problem", Object.keys(SAY).length === FAULTS.length);
  console.log(`  callers describe ${new Set(FAULTS.map(symptom)).size} different symptoms in ${new Set(FAULTS.map(complaint)).size} different ways`);
}

// ------------------------------------------------- 5. people working a call
/**
 * Works one call the way the bench records it: the furnace keeps running, and
 * leads left on keep the low and the high for each way the furnace looks.
 */
function bench(fault) {
  const parts = partsFor(fault);
  let controls = ON;
  let f = F.startFurnace(parts, controls);
  let since = 0;
  let now = "";
  const scenes = new Map();
  const log = [];
  const key = () => JSON.stringify(controls) + E.sceneKey(E.sceneOf(f));
  const sceneNow = () => ({ ...E.sceneOf(f), age: f.time - since });
  const settle = () => {
    if (key() === now) return;
    now = key();
    since = f.time;
  };
  const remember = (scene, at) => {
    const k = JSON.stringify(at) + E.sceneKey(scene);
    if (scene.age >= 0.6 && !(scenes.get(k)?.scene.age >= scene.age)) scenes.set(k, { scene, controls: at });
  };
  const record = (test, placed) => {
    const scene = sceneNow();
    remember(scene, controls);
    const value = E.takeReading(f, parts, test);
    const top = log.at(-1);
    const number = typeof value === "number" && Number.isFinite(value);
    if (top && number && top.span && JSON.stringify(top.test) === JSON.stringify(test) && top.controls === controls && E.sceneKey(top.scene) === E.sceneKey(scene) && scene.age >= top.span.to) {
      log[log.length - 1] = { ...top, value, span: E.extendSpan(test, top.span, scene.age, value) };
    } else log.push({ test, value, controls, scene, span: number ? E.beginSpan(scene.age, value, placed) : undefined });
  };
  const wait = (seconds, test = null) => {
    for (let i = 0; i < seconds * 10; i += 1) {
      settle();
      const before = sceneNow();
      f = F.stepFurnace(f, parts, controls, 0.1);
      if (key() !== now) remember(before, controls);
      settle();
      if (test && i % 5 === 0) record(test, i === 0);
    }
  };
  const grade = () => E.gradeEvidence([...scenes.values()], log, fault);
  return {
    wait,
    grade,
    call: (on) => { controls = on ? ON : { ...ON, callForHeat: false }; },
    advice: () => {
      settle();
      return E.adviseNext(grade(), f, sceneNow(), controls, HINT_TESTS);
    },
  };
}
{
  // Somebody who does exactly what "What should I test next?" says, starting
  // early, late, and long after the board locked out, always gets there.
  let most = 0;
  for (const start of FULL ? [2, 12, 60, 400, 1500] : [12, 400]) {
    for (const fault of FAULTS) {
      const b = bench(fault);
      b.wait(start);
      let turns = 0;
      let advice = b.advice();
      while (advice.kind !== "done" && turns < 20) {
        turns += 1;
        if (advice.kind === "restart") {
          b.call(false);
          b.wait(2, advice.test);
          b.call(true);
          b.wait(75, advice.test);
        } else b.wait(advice.kind === "watch" ? 45 : advice.test.tool === "look" ? 0.6 : 12, advice.test);
        advice = b.advice();
      }
      const g = b.grade();
      check(`${fault.id}: the hints lead to it, asking first after ${start} s`, advice.kind === "done" && g.answers.length === 1 && g.answers[0] === fault.answer, g.suspects.map((s) => s.id).join(", "));
      most = Math.max(most, turns);
    }
  }
  console.log(`  hints alone reach every answer, ${most} steps at most`);
}
if (FULL) {
  // A test taken late in a long call counts as much as one taken early.
  for (const fault of FAULTS) {
    const b = bench(fault);
    b.wait(1800);
    for (const test of HINT_TESTS) {
      b.call(false);
      b.wait(3);
      b.call(true);
      b.wait(test.tool === "look" ? 0.6 : 80, test);
      if (b.grade().proven) break;
    }
    const g = b.grade();
    check(`${fault.id}: proven by working straight through, half an hour in`, g.proven && g.answers[0] === fault.answer, g.suspects.map((s) => s.id).join(", "));
  }
}

// ------------------------------------------------------------- the callers' voices (2026-12-17)
{
  const { existsSync } = await import("node:fs");
  const { CALLER_VOICES, THANKS_ASK, THANKS_DONE, clipFor } = await import("@/shared/lib/hvac-lab/voices");
  const missing = [];
  for (const fault of FAULTS) {
    const c = callerFor(fault);
    check(`${fault.id}: the caller ${c.name} has a voice`, Boolean(CALLER_VOICES[c.name]));
    for (const words of [...c.lines, THANKS_ASK, THANKS_DONE]) if (!existsSync(`public${clipFor(c.name, words)}`)) missing.push(`${c.name}: ${words.slice(0, 40)}`);
  }
  check("every line a caller says has its clip (run scripts/make-hvac-lab-voices.mjs after changing any words)", missing.length === 0, missing.slice(0, 5).join(" | "));
}

// ------------------------------------------------------------- the call report (2026-12-17)
{
  const { scoreCall, SECTION_LESSON } = await import("@/shared/lib/hvac-lab/score");
  const { findOpenLesson } = await import("@/shared/lib/resources/school");
  const base = { wrong: [], hints: 0, proven: true, unsafe: 0, shown: false, seconds: 200 };
  const clean = scoreCall(base);
  check("report: a clean, proven, safe call on your own scores 100 and three stars", clean.points === 100 && clean.stars === 3);
  check("report: each wrong answer costs 15", scoreCall({ ...base, wrong: ["igniter", "board"] }).points === 70);
  check("report: hints cost a little and never more than 25", scoreCall({ ...base, hints: 2 }).points === 90 && scoreCall({ ...base, hints: 40 }).points === 75);
  check("report: unproven and unsafe each cost 20", scoreCall({ ...base, proven: false, unsafe: 3 }).points === 60);
  check("report: time never changes the score", scoreCall({ ...base, seconds: 5 }).points === scoreCall({ ...base, seconds: 3000 }).points);
  check("report: the score never goes below 0", scoreCall({ ...base, wrong: Array(12).fill("board"), hints: 9, proven: false, unsafe: 1 }).points === 0);
  check("report: looking at the answer gives no score", scoreCall({ ...base, shown: true }).points === null);
  for (const s of SECTIONS) {
    const l = SECTION_LESSON[s.id];
    const found = l ? findOpenLesson(l.slug) : undefined;
    check(`report: "${s.title}" links to a School lesson that has a video, with its real title`, Boolean(found?.lesson.video) && found?.lesson.title === l.title, l?.slug);
  }
}

// ------------------------------------------------- School lessons send people to a matching call (2026-12-17)
{
  const { labCallForLesson, SECTION_LESSON } = await import("@/shared/lib/hvac-lab/score");
  const lessons = [...new Set(Object.values(SECTION_LESSON).map((l) => l.slug))];
  for (const slug of lessons) {
    const n = labCallForLesson(slug);
    const f = n ? faultForCall(n) : undefined;
    check(`lesson ${slug}: its Lab card opens a call from the part of the furnace it teaches`, Boolean(f) && SECTION_LESSON[f.section].slug === slug, f?.id);
  }
  const inducer = faultForCall(labCallForLesson("inducer-runs-no-heat"));
  check("lesson inducer-runs-no-heat: its call is one where the inducer really runs", Boolean(inducer) && !["inducer-open", "inducer-seized", "inducer-relay", "inducer-plug"].includes(inducer.id), inducer?.id);
}

{
  // "Watch it solved" (2026-12-20): the bench plays the plan back step by step while the owner's voice explains it.
  const fs = await import("node:fs");
  const { planWalkthrough } = await import("@/shared/lib/hvac-lab/walkthrough");
  const { WALK_WORDS, closeWords, voiceId } = await import("@/shared/lib/hvac-lab/walkthrough-words");
  let lines = 0;
  for (const fault of FAULTS) {
    const plan = planWalkthrough(fault);
    const words = WALK_WORDS[fault.id];
    check(`${fault.id}: watching it solved reaches the answer`, plan.solved, plan.steps.length);
    check(`${fault.id}: the voice has one explanation for each step it takes`, Boolean(words) && words.steps.length === plan.steps.length, `${words?.steps.length} words, ${plan.steps.length} steps`);
    for (const t of words ? [words.intro, ...words.steps, closeWords(fault.name, fault.why)] : []) {
      lines += 1;
      const file = `public/marketing/hvac-lab/walk/${voiceId(t)}.mp3`;
      check(`${fault.id}: a recording for "${t.slice(0, 40)}..."`, fs.existsSync(file), file);
    }
  }
  console.log(`  watch it solved: ${FAULTS.length} calls, ${lines} spoken lines, each recorded`);
}

for (const f of failures.slice(0, 60)) console.error(`  FAIL  ${f}`);
console.log(`\n${passed}/${passed + failures.length} checks passed`);
process.exit(failures.length ? 1 : 0);
