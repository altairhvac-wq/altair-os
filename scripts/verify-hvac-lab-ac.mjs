/**
 * Checks the HVAC Lab's air conditioner (shared/lib/hvac-lab/ac) the way verify-hvac-lab checks the furnace:
 *
 *  1. A HEALTHY UNIT READS LIKE ONE. At 90 F outdoors and 78 F return air the numbers land where the nameplate and
 *     the standard charging charts put them, and the pressure table matches R-410A (CoolProp).
 *  2. THE METER TELLS THE TRUTH. Line and leg voltages, the coil, the capacitor's running voltage, windings on an
 *     ohmmeter, microfarads, amps.
 *  3. EVERY PROBLEM SHOWS WHAT ITS LESSON SAYS. Each call's `why` names the evidence; the model has to produce it.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-ac.mjs
 *   (npm run verify:hvac-lab-ac)
 */
import { AC_WIRES, readAcAmps, readAcOhms as ohmsInCircuit, readAcVolts, readMicrofarads } from "@/shared/lib/hvac-lab/ac/circuit";
import { AC_DIAGNOSES, AC_FAULTS, AC_SECTIONS, acDayOf, acPartsFor } from "@/shared/lib/hvac-lab/ac/faults";
import * as U from "@/shared/lib/hvac-lab/ac/unit";
import { AC_EVIDENCE, AC_HINT_TESTS, AC_UNIT, acSight } from "@/shared/lib/hvac-lab/ac/lab";

let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`);
};
const near = (x, want, tol) => Math.abs(x - want) <= tol;
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);

/** Runs a unit for `seconds`, optionally changing the controls part way. */
function run(parts, seconds, controls = U.AC_CONTROLS, from = null) {
  let s = from ?? U.startAc(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) s = U.stepAc(s, parts, controls, 0.1);
  return s;
}
/** Power off the way a tech does it: disconnect pulled, thermostat off, so the contactor drops out (unless welded). */
const off = (s) => ({ ...s.circuit, disconnect: false, breaker: false, statY: false, statG: false, contactClosed: s.circuit.contactClosed && s.contactClosed && !s.compRunning ? s.circuit.contactClosed : false, compMotion: "stopped", fanMotion: "stopped" });
/** Ohms with the wires lifted off both terminals, the way the bench's "lift the wires" does and a tech must. */
const readAcOhms = (state, a, b) => {
  const lifted = Object.entries(AC_WIRES).filter(([, w]) => w.ends.includes(a) || w.ends.includes(b)).map(([id]) => id);
  return ohmsInCircuit({ ...state, openWires: [...state.openWires, ...lifted] }, a, b);
};
const sat = (s) => ({ suction: U.readGauge(s, "suction"), liquid: U.readGauge(s, "liquid"), sh: U.superheatFrom(s), condF: U.bubbleAt(U.readGauge(s, "liquid")) });

// ------------------------------------------------------------------ 1. the R-410A table
// CoolProp 8.0 (R410A, saturated): 40 F dew 118.4 psig, 110 F bubble 366.5, 150 F bubble 613.9.
check("R-410A: 40 F evaporating is 118 psig", near(U.suctionPsigAt(40), 118.4, 0.2));
check("R-410A: 110 F condensing is 366 psig", near(U.liquidPsigAt(110), 366.5, 0.2));
check("R-410A: the high pressure switch's 610 psig is about 150 F", near(U.bubbleAt(610), 149.5, 1));
check("R-410A: 50 psig (low pressure switch) is about 1 F", near(U.dewAt(50), 1.3, 0.5), r1(U.dewAt(50)));

// ------------------------------------------------------------------ 2. a healthy unit
const good = U.GOOD_AC;
const healthy = run(good, 600);
{
  const g = sat(healthy);
  const c = healthy.circuit;
  check("healthy: compressor, condenser fan and blower all run", healthy.compRunning && healthy.fanRunning && healthy.blowerRunning);
  check("healthy: suction about 118 psig (40 F)", near(g.suction, 118, 4), r1(g.suction));
  check("healthy: condensing 20 to 25 F over the 90 F outdoor air", g.condF - U.OUTDOOR_F >= 19 && g.condF - U.OUTDOOR_F <= 26, r1(g.condF));
  check("healthy: superheat 8 to 14 F (TXV)", g.sh >= 8 && g.sh <= 14, r1(g.sh));
  check("healthy: subcooling at the nameplate's 10 F (+/-2)", near(U.subcoolingFrom(healthy, good), 10, 2), r1(U.subcoolingFrom(healthy, good)));
  const split = U.RETURN_F - U.readProbe(healthy, good, "supplyAir");
  check("healthy: temperature split 16 to 22 F", split >= 16 && split <= 22, r1(split));
  const comp = readAcAmps(c, "compC");
  check("healthy: compressor amps under its RLA of 16 [M]", comp > 11 && comp < 16, r1(comp));
  const fan = readAcAmps(c, "fanCom");
  check("healthy: fan amps under its FLA of 1.2 [M] (+ a little)", fan > 0.8 && fan < 1.3, r1(fan));
  check("healthy: about 240 across L1 and L2", near(readAcVolts(c, "CL1", "CL2"), 240, 5));
  check("healthy: about 120 from each leg to ground", near(readAcVolts(c, "CL1", "OCHASSIS"), 120, 3) && near(readAcVolts(c, "CL2", "OCHASSIS"), 120, 3));
  check("healthy: 24 to 27 V on the contactor coil", readAcVolts(c, "CC1", "CC2") > 23 && readAcVolts(c, "CC1", "CC2") < 28);
  check("healthy: nothing across a good closed contact", readAcVolts(c, "CL1", "CT1") < 1);
  const herm = readAcVolts(c, "CAPH", "CAPC");
  check("healthy: a running compressor puts 1.2 to 1.6 times line voltage across HERM to C", herm > 1.2 * 240 && herm < 1.6 * 240, r1(herm));
  const fanC = readAcVolts(c, "CAPF", "CAPC");
  check("healthy: and the fan does the same across FAN to C", fanC > 1.1 * 240 && fanC < 1.6 * 240, r1(fanC));
  const dead = off(healthy);
  check("power off: C to R under 1 ohm", readAcOhms(dead, "COMPC", "COMPR") < 1);
  check("power off: C to S about 2 ohms", near(readAcOhms(dead, "COMPC", "COMPS"), 2.1, 0.3));
  check("power off: R to S is the two added together", near(readAcOhms(dead, "COMPR", "COMPS"), readAcOhms(dead, "COMPC", "COMPR") + readAcOhms(dead, "COMPC", "COMPS"), 0.1));
  check("power off: no terminal reads to ground", readAcOhms(dead, "COMPC", "OCHASSIS") === Infinity);
  check("power off: HERM to C reads 45 uF and FAN to C 5 uF [M]", readMicrofarads(dead, "CAPH", "CAPC") === 45 && readMicrofarads(dead, "CAPF", "CAPC") === 5);
  check("power off: a microfarad reading on a winding is not a capacitance", readMicrofarads(dead, "COMPC", "COMPR") === null);
  const rest = U.startAc(good, { ...U.AC_CONTROLS, callCool: false });
  check("at rest: both sides equalized near 244 psig", near(U.readGauge(rest, "suction"), U.readGauge(rest, "liquid"), 3) && near(U.readGauge(rest, "suction"), 244, 8));
  const stopped = run(good, 300, { ...U.AC_CONTROLS, callCool: false }, healthy);
  check("call off: the contactor drops out, everything stops", !stopped.contactClosed && !stopped.compRunning && !stopped.fanRunning && !stopped.blowerRunning);
  check("call off: L2 is still live at the unit (single-pole contactor)", readAcVolts(stopped.circuit, "CT2", "OCHASSIS") > 100);
  check("call off: the pressures equalize", Math.abs(U.readGauge(stopped, "suction") - U.readGauge(stopped, "liquid")) < 15);
}

// ------------------------------------------------------------------ 2b. the day changes the numbers, not the physics
{
  const at = (outdoorF, returnF) => sat(run(good, 600, { ...U.AC_CONTROLS, outdoorF, returnF }));
  const hot = at(100, 78);
  const mild = at(78, 78);
  const warmHouse = at(90, 84);
  check("a 100 F day: still 20 to 25 F condensing over outdoor air", hot.condF - 100 >= 19 && hot.condF - 100 <= 26, r1(hot.condF));
  check("a 100 F day: higher head pressure than a 78 F day", hot.liquid > mild.liquid + 60, `${r1(hot.liquid)} vs ${r1(mild.liquid)}`);
  check("a warmer house (84 F return): higher suction than 78 F", warmHouse.suction > sat(healthy).suction + 5, r1(warmHouse.suction));
  check("every day: superheat stays in the TXV's range", [hot, mild, warmHouse].every((g) => g.sh >= 8 && g.sh <= 14));
}

// ------------------------------------------------------------------ 3. every problem
check("30 problems", AC_FAULTS.length === 30, AC_FAULTS.length);
check("every problem has a known section and answer", AC_FAULTS.every((f) => AC_SECTIONS.some((s) => s.id === f.section) && AC_DIAGNOSES[f.answer]));
check("problem ids are unique", new Set(AC_FAULTS.map((f) => f.id)).size === AC_FAULTS.length);
check("every answer is somebody's", Object.keys(AC_DIAGNOSES).every((d) => AC_FAULTS.some((f) => f.answer === d)));

const at = new Map(AC_FAULTS.map((f) => [f.id, run(acPartsFor(f), 300)]));
const P = (id) => acPartsFor(AC_FAULTS.find((f) => f.id === id));
const S = (id) => at.get(id);
const V = (id, a, b) => readAcVolts(S(id).circuit, a, b);
const A = (id, tag) => readAcAmps(S(id).circuit, tag);
const G = (id) => sat(S(id));
const SC = (id) => U.subcoolingFrom(S(id), P(id));
/** The highest compressor current seen while it tries, over `seconds`. */
const peakAmps = (id, seconds) => {
  const p = P(id);
  let s = U.startAc(p);
  let most = 0;
  for (let i = 0; i < seconds * 10; i += 1) {
    s = U.stepAc(s, p, U.AC_CONTROLS, 0.1);
    most = Math.max(most, readAcAmps(s.circuit, "compC"));
  }
  return most;
};

// 240 volts in
check("ac-breaker: no 240 at the disconnect's line side", V("ac-breaker", "DL1", "DL2") < 5);
check("ac-breaker: but the blower runs (the furnace has its own power)", S("ac-breaker").blowerRunning);
check("ac-fuse: 240 in at the line side", V("ac-fuse", "DL1", "DL2") > 230);
check("ac-fuse: no 240 across the load side", V("ac-fuse", "DT1", "DT2") < 5);
check("ac-fuse: the dead leg is back-fed through the windings, so both legs still read about 120 to ground (the trap)", V("ac-fuse", "DT1", "DCHASSIS") > 100 && V("ac-fuse", "DT2", "DCHASSIS") > 100);
check("ac-fuse: the blown fuse reads 240 across it, the good one zero", V("ac-fuse", "DL1", "DT1") > 200 && V("ac-fuse", "DL2", "DT2") < 2);
check("an in-circuit ohms reading can lie: C to R through the fan winding with the compressor's overload open", ohmsInCircuit(off(S("ac-comp-hot")), "COMPC", "COMPR") < 100);
check("ac-comp-wire: 240 at the contactor's load side, none at the compressor", V("ac-comp-wire", "CT1", "CT2") > 230 && V("ac-comp-wire", "COMPC", "COMPR") < 5);
check("ac-comp-wire: the fan still runs", S("ac-comp-wire").fanRunning && !S("ac-comp-wire").compRunning);

// The call for cooling
check("ac-stat: R at the thermostat, no Y back", V("ac-stat", "STR", "STC") > 23 && V("ac-stat", "STY", "STC") < 2);
check("ac-stat: G works, so the blower runs", S("ac-stat").blowerRunning);
check("ac-y-wire: 24 V on Y at the furnace, nothing at the condenser", V("ac-y-wire", "FS2", "EARTH") > 23 && V("ac-y-wire", "OY", "OC") < 2);
check("ac-y-short: the 3 A fuse is blown, no 24 V anywhere", !S("ac-y-short").lowFuse && V("ac-y-short", "STR", "STC") < 1);
check("ac-y-short: Y reads to ground with the wire off the furnace", readAcOhms({ ...off(S("ac-y-short")), openWires: ["outY"] }, "OY", "OCHASSIS") < 5);
{
  const p = P("ac-y-short");
  const fresh = run(p, 5, U.AC_CONTROLS, { ...U.startAc(p), lowFuse: true });
  check("ac-y-short: a new fuse blows the moment Y closes", !fresh.lowFuse);
}

// The safeties
check("ac-float: Y goes in the float switch and not out", V("ac-float", "FS1", "EARTH") > 23 && V("ac-float", "FS2", "EARTH") < 2);
check("ac-lps: the low pressure switch is open with pressure far above its 50 psig", V("ac-lps", "LP1", "LP2") > 23 && U.readGauge(S("ac-lps"), "suction") > 200);
check("ac-hps: the high pressure switch is open with pressure far below its 610 psig", V("ac-hps", "HP1", "HP2") > 23 && U.readGauge(S("ac-hps"), "liquid") < 300);

// The contactor
check("ac-coil: 24 V across the coil and the contactor stays out", V("ac-coil", "CC1", "CC2") > 23 && !S("ac-coil").contactClosed);
check("ac-coil: the coil reads open on an ohmmeter", readAcOhms(off(S("ac-coil")), "CC1", "CC2") === Infinity);
{
  const p = P("ac-contacts");
  let s = U.startAc(p);
  let most = 0;
  for (let i = 0; i < 600; i += 1) {
    s = U.stepAc(s, p, U.AC_CONTROLS, 0.1);
    if (s.contactClosed) most = Math.max(most, readAcVolts(s.circuit, "CL1", "CT1"));
  }
  check("ac-contacts: pulled in, with real voltage across the closed contact while it tries", most > 50, r1(most));
}
{
  const p = P("ac-welded");
  const s = run(p, 300, { ...U.AC_CONTROLS, callCool: false }, S("ac-welded"));
  check("ac-welded: thermostat off, no 24 V on the coil", readAcVolts(s.circuit, "CC1", "CC2") < 2);
  check("ac-welded: and the condenser keeps running", s.compRunning && readAcVolts(s.circuit, "CT1", "CT2") > 220);
  check("ac-welded: with no blower the indoor coil heads for ice", !s.blowerRunning && U.readGauge(s, "suction") < 100);
}

// The capacitor
check("ac-cap-herm: the compressor hums at locked-rotor amps and trips", peakAmps("ac-cap-herm", 30) > 60 && !S("ac-cap-herm").compRunning);
check("ac-cap-herm: HERM to C reads 28 uF", readMicrofarads(off(S("ac-cap-herm")), "CAPH", "CAPC") === 28);
check("ac-cap-fan: the fan hums and won't turn, the compressor runs", !S("ac-cap-fan").fanRunning && A("ac-cap-fan", "fanCom") > 1.5);
{
  const p = P("ac-cap-fan");
  let s = U.startAc(p);
  let most = 0;
  let opened = false;
  for (let i = 0; i < 3000; i += 1) {
    s = U.stepAc(s, p, U.AC_CONTROLS, 0.1);
    most = Math.max(most, U.readGauge(s, "liquid"));
    opened ||= s.hpsOpen;
  }
  check("ac-cap-fan: head pressure climbs until the high pressure switch opens", opened && most > 590, r1(most));
}
check("ac-cap-both: neither motor runs", !S("ac-cap-both").compRunning && !S("ac-cap-both").fanRunning);

// The compressor
check("ac-comp-hot: 240 at the terminals and no current", V("ac-comp-hot", "COMPC", "COMPR") > 220 && A("ac-comp-hot", "compC") < 0.5);
{
  const d = off(S("ac-comp-hot"));
  check("ac-comp-hot: C to R and C to S open, R to S reads both windings", readAcOhms(d, "COMPC", "COMPR") === Infinity && readAcOhms(d, "COMPC", "COMPS") === Infinity && near(readAcOhms(d, "COMPR", "COMPS"), 2.9, 0.3));
}
{
  // Right after it trips, the overload is open too; once it has cooled it closes again.
  const d = { ...off(S("ac-start-winding")), overloadClosed: true };
  check("ac-start-winding: C to R normal, C to S and R to S open", readAcOhms(d, "COMPC", "COMPR") < 1 && readAcOhms(d, "COMPC", "COMPS") === Infinity && readAcOhms(d, "COMPR", "COMPS") === Infinity);
  check("ac-start-winding: it hums at locked-rotor amps", peakAmps("ac-start-winding", 30) > 60);
}
{
  const p = P("ac-comp-ground");
  check("ac-comp-ground: found with the breaker tripped", S("ac-comp-ground").tripped);
  check("ac-comp-ground: a terminal reads a few ohms to ground", readAcOhms(off(S("ac-comp-ground")), "COMPC", "OCHASSIS") < 10);
  const reset = run(p, 1, { ...U.AC_CONTROLS, breaker: false }, S("ac-comp-ground"));
  const again = run(p, 5, U.AC_CONTROLS, reset);
  check("ac-comp-ground: reset the breaker and it trips again", !reset.tripped && again.tripped);
}
check("ac-comp-locked: once cool, the windings read normal and the capacitor tests good", readAcOhms({ ...off(S("ac-comp-locked")), overloadClosed: true }, "COMPC", "COMPR") < 1 && readMicrofarads(off(S("ac-comp-locked")), "CAPH", "CAPC") === 45);
check("ac-comp-locked: right after a trip, C to R reads open (the overload): wait before you condemn it", readAcOhms(off(S("ac-comp-locked")), "COMPC", "COMPR") === Infinity);
check("ac-comp-locked: it draws locked-rotor amps and trips", peakAmps("ac-comp-locked", 30) > 60 && !S("ac-comp-locked").compRunning);

// The condenser fan
check("ac-fan-seized: 240 at the motor, FAN capacitor good, the blade still", V("ac-fan-seized", "FANCOM", "FANRUN") > 200 && readMicrofarads(off(S("ac-fan-seized")), "CAPF", "CAPC") === 5 && !S("ac-fan-seized").fanRunning);
check("ac-fan-winding: 240 at the leads and no current", V("ac-fan-winding", "FANCOM", "FANRUN") > 200 && A("ac-fan-winding", "fanCom") < 0.05);
check("ac-fan-winding: a winding reads open", readAcOhms(off(S("ac-fan-winding")), "FANCOM", "FANRUN") === Infinity);
check("ac-fan-wire: 240 on the contactor's load side, none at the fan's common", V("ac-fan-wire", "CT1", "CT2") > 220 && V("ac-fan-wire", "FANCOM", "FANRUN") < 5);

// The refrigerant side
{
  const g = G("ac-dirty-coil");
  check("ac-dirty-coil: condensing 35 F or more over outdoor air", g.condF - U.OUTDOOR_F > 35, r1(g.condF));
  check("ac-dirty-coil: high amps", A("ac-dirty-coil", "compC") > 16);
}
{
  const g = G("ac-low-charge");
  check("ac-low-charge: low suction, high superheat, low subcooling", g.suction < 105 && g.sh > 18 && SC("ac-low-charge") < 4, `${r1(g.suction)} / ${r1(g.sh)} / ${r1(SC("ac-low-charge"))}`);
  check("ac-low-charge: low amps", A("ac-low-charge", "compC") < 13);
}
check("ac-overcharge: high head and high subcooling", G("ac-overcharge").liquid > 415 && SC("ac-overcharge") > 16);
check("ac-txv: low suction and high superheat, but HIGH subcooling", G("ac-txv").suction < 100 && G("ac-txv").sh > 18 && SC("ac-txv") > 14, `${r1(G("ac-txv").suction)} / ${r1(G("ac-txv").sh)} / ${r1(SC("ac-txv"))}`);
check("ac-drier: starved, high subcooling, and a temperature drop across the drier", G("ac-drier").sh > 18 && SC("ac-drier") > 12 && U.readProbe(S("ac-drier"), P("ac-drier"), "liquidLine") - U.readProbe(S("ac-drier"), P("ac-drier"), "drierOut") > 5);
check("ac-drier: no such drop on a healthy unit", U.readProbe(healthy, good, "liquidLine") - U.readProbe(healthy, good, "drierOut") < 1.5);
check("ac-txv-bulb: superheat near zero with normal charge and airflow", G("ac-txv-bulb").sh < 4 && near(SC("ac-txv-bulb"), 10, 2.5));

// Indoor airflow
{
  const split = U.RETURN_F - U.readProbe(S("ac-filter"), P("ac-filter"), "supplyAir");
  check("ac-filter: low suction and a big temperature split", G("ac-filter").suction < 108 && split > 21, `${r1(G("ac-filter").suction)} / ${r1(split)}`);
}
check("ac-blower: G reaches the furnace and the blower doesn't run", V("ac-blower", "FG", "EARTH") > 20 && !S("ac-blower").blowerRunning);
check("ac-blower: suction drops and the coil ices", G("ac-blower").suction < 95 && S("ac-blower").ice > 0.3);

// ------------------------------------------------------------------ 4. every problem can be proven
// A technician who runs it, reads everything the hints can suggest, turns the thermostat off and reads the voltages
// again, then pulls the disconnect and ohms each part with its wires lifted, must narrow every call to its answer.
{
  const OHMS = [["COMPC", "COMPR"], ["COMPC", "COMPS"], ["COMPR", "COMPS"], ["COMPC", "OCHASSIS"], ["CC1", "CC2"], ["FANCOM", "FANRUN"], ["LP1", "LP2"], ["HP1", "HP2"]].map(([a, b]) => ({ tool: "ohms", a, b }));
  const UF = [{ tool: "microfarads", a: "CAPH", b: "CAPC" }, { tool: "microfarads", a: "CAPF", b: "CAPC" }];
  for (const f of AC_FAULTS) {
    const parts = AC_UNIT.partsFor(f);
    const day = { ...U.AC_CONTROLS, ...acDayOf(f) };
    let s = AC_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = acSight(s);
      const k = JSON.stringify(sg);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: AC_UNIT.read(s, parts, t), controls: c, scene: { ...acSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = AC_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    go(day, 120);
    take(AC_HINT_TESTS, day);
    const callOff = { ...day, callCool: false };
    go(callOff, 30);
    take(AC_HINT_TESTS.filter((t) => t.tool === "volts"), callOff);
    const dead = { ...day, disconnect: false, callCool: false };
    go(dead, 3);
    for (const t of [...OHMS, ...UF]) {
      const lifted = t.tool === "ohms" ? Object.entries(AC_WIRES).filter(([, w]) => w.ends.includes(t.a) || w.ends.includes(t.b)).map(([id]) => id) : [];
      const c = { ...dead, lifted };
      let s2 = s;
      for (let i = 0; i < 3; i += 1) s2 = AC_UNIT.step(s2, parts, c, 0.1);
      readings.push({ test: t, value: AC_UNIT.read(s2, parts, t), controls: c, scene: { ...acSight(s2), age: 3 } });
    }
    const g = AC_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 5. the kit the bench uses
{
  const fs = await import("node:fs");
  const { AC_KIT } = await import("@/shared/lib/hvac-lab/kits/ac");
  const pointFor = (t) => {
    const k = AC_KIT.points;
    if (t.tool === "volts" || t.tool === "ohms" || t.tool === "microfarads") return k.some((p) => p.spot.kind === "terminal" && p.spot.node === t.a) && k.some((p) => p.spot.kind === "terminal" && p.spot.node === t.b);
    if (t.tool === "amps") return k.some((p) => p.spot.kind === "clamp" && p.spot.wire === t.wire);
    if (t.tool === "pressure") return k.some((p) => p.spot.kind === "port" && p.spot.port === t.port);
    if (t.tool === "temperature") return k.some((p) => p.spot.kind === "probe" && p.spot.probe === t.probe);
    if (t.tool === "look") return k.some((p) => p.spot.kind === "look" && p.spot.item === t.item);
    return false;
  };
  for (const t of AC_KIT.hintTests) check(`kit: the bench can place "${AC_KIT.describeTest(t)}"`, pointFor(t));
  check("kit: every point sits on its picture", AC_KIT.points.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), AC_KIT.points.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
  check("kit: every point is on a known view", AC_KIT.points.every((p) => AC_KIT.views.some((v) => v.id === p.view)));
  check("kit: point ids are unique", new Set(AC_KIT.points.map((p) => p.id)).size === AC_KIT.points.length);
  for (const v of AC_KIT.views) check(`kit: the ${v.id} picture exists at both sizes`, fs.existsSync(`public${v.picture}.webp`) && fs.existsSync(`public${v.picture}-3520.webp`));
  check("kit: the iced coil and the full pan pictures exist", fs.existsSync("public/marketing/hvac-lab/ac/indoor-ice.webp") && fs.existsSync("public/marketing/hvac-lab/ac/indoor-pan.webp"));
  check("kit: every point from the 3D scene carries its world position", AC_KIT.points.filter((p) => p.world).length >= 40, AC_KIT.points.filter((p) => p.world).length);
  for (const f of AC_FAULTS) check(`kit: ${f.id} has a customer complaint and a call number`, AC_KIT.complaint(f).length > 20 && AC_KIT.faultForCall(AC_KIT.callNumber(f.id))?.id === f.id);
  const live = U.startAc(good);
  check("kit: ohms across a live contactor is flagged", AC_KIT.liveAcross(run(good, 30), { tool: "ohms", a: "CL1", b: "CL2" }));
  check("kit: microfarads with the disconnect pulled is allowed", !AC_KIT.liveAcross(run(good, 5, { ...U.AC_CONTROLS, disconnect: false, callCool: false }, live), { tool: "microfarads", a: "CAPH", b: "CAPC" }));
}

// ------------------------------------------------------------------ 6. watch it solved
// Every call can be watched solved; each step can be placed on the bench; the in-app player, doing what it does
// (WatchSolved.enter), reads what the planner read; and the text was written against the plan as it stands now.
{
  const { AC_KIT } = await import("@/shared/lib/hvac-lab/kits/ac");
  const { AC_WALK_WORDS } = await import("@/shared/lib/hvac-lab/ac/walkthrough-words");
  const W = await import("@/shared/lib/hvac-lab/walkthrough");
  const B = await import("@/shared/lib/hvac-lab/engine/bench");
  const { pointsOfTest } = B;
  let steps = 0;
  for (const f of AC_FAULTS) {
    const plan = W.planWalkthrough(f, AC_KIT);
    const words = AC_WALK_WORDS[f.id];
    steps += plan.steps.length;
    check(`${f.id}: watching it solved reaches the answer`, plan.solved, plan.steps.length);
    check(`${f.id}: no more than 8 steps`, plan.steps.length <= 8, plan.steps.length);
    check(`${f.id}: one line of words for each step`, Boolean(words) && words.steps.length === plan.steps.length, `${words?.steps.length} words, ${plan.steps.length} steps`);
    check(`${f.id}: the words were written against this plan`, words?.sig === W.walkthroughSig(plan, !words?.live), `${words?.sig} vs ${W.walkthroughSig(plan, !words?.live)}`);
    if (words?.live) {
      const missing = [-1, ...plan.steps.keys()].flatMap((i) => {
        const text = i < 0 ? words.intro : words.steps[i];
        const tokens = AC_KIT.wordTokens(plan.steps, i, f);
        return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).filter((k) => !(k in tokens) || tokens[k] === "?").map((k) => `step ${i + 1}: {${k}}`);
      });
      check(`${f.id}: every number in the words is filled from the plan`, missing.length === 0, missing.join(", "));
    }
    for (const s of plan.steps) check(`${f.id}: the bench can place "${AC_KIT.describeTest(s.test)}"`, pointsOfTest(AC_KIT, s.test).length > 0);
    // The player's way through it.
    const r = B.beginBench(AC_KIT, f, 1);
    const ticks = (sec) => { for (let i = Math.round(sec / B.TICK); i > 0; i -= 1) B.advanceBench(r, B.TICK); };
    ticks(AC_KIT.arrive);
    let same = true;
    plan.steps.forEach((s, to) => {
      if (W.restoreBefore(plan.steps, to)) { B.setControlsBench(r, { ...AC_KIT.controls, ...acDayOf(f) }); ticks(W.RUN_FOR.restore); }
      if (s.kind === "dead" || s.kind === "set") B.setControlsBench(r, s.controls);
      B.placeTestBench(r, s.test);
      if (s.kind === "restart") {
        const t = AC_KIT.toggles.find((x) => x.id === (s.toggle ?? "call")) ?? AC_KIT.call;
        B.setControlsBench(r, t.set(r.controls, false)); ticks(W.RUN_FOR.restartOff); B.setControlsBench(r, t.set(r.controls, true));
      }
      ticks(s.run);
      const v = B.measureBench(r).value;
      const want = s.seen.at(-1)?.value;
      const got = typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? "");
      if (got !== want) { same = false; console.error(`    ${f.id} step ${to + 1}: player ${got}, planner ${want}`); }
    });
    check(`${f.id}: the player reads what the planner read`, same);
  }
  console.log(`  watch it solved: ${AC_FAULTS.length} calls, ${steps} steps, each with its words`);
}

// ------------------------------------------------------------------ 7. the customer
// Every call has a caller, words that fit the house (hot, or cold when it won't shut off), and one plain way to explain
// the repair that would pass its own read-back: it names the problem, says what was done and what's next, no shop talk.
{
  const { AC_KIT } = await import("@/shared/lib/hvac-lab/kits/ac");
  const C = AC_KIT.customer;
  const names = new Set();
  for (const f of AC_FAULTS) {
    const caller = C.caller(f);
    names.add(caller.name);
    check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
    const temp = Number(caller.lines[0].match(/(\d+) (degrees|in|inside|now|\.)/)?.[1] ?? caller.lines[0].match(/\b(\d{2})\b/)?.[1]);
    const cold = f.answer === "contactorWelded";
    check(`${f.id}: the caller's house is the call's own return air`, temp === acDayOf(f).returnF && (cold ? temp < 70 : temp >= 74), caller.lines[0]);
    check(`${f.id}: dispatch gives the call's weather`, cold || caller.dispatch.includes(`${acDayOf(f).outdoorF}\u00b0F outside`), caller.dispatch);
    const say = C.say(f);
    check(`${f.id}: one plain way to explain it`, say.length > 60, say);
    const back = C.readBack(say, f);
    check(`${f.id}: the explanation names what was wrong`, back.named, say);
    check(`${f.id}: the explanation says what was done`, back.did, say);
    check(`${f.id}: the explanation says what comes next`, back.next, say);
    check(`${f.id}: the explanation has no shop talk`, back.shop.length === 0, back.shop.join(","));
    check(`${f.id}: the complaint never names the part`, !/capacitor|contactor|compressor|txv|valve|drier|filter|fuse|breaker|switch|coil|refrigerant|freon/i.test(AC_KIT.complaint(f)) || /breaker/.test(AC_KIT.complaint(f)) && f.answer !== "breaker", AC_KIT.complaint(f));
  }
  check("customer: more than one caller", names.size > 5, names.size);
  const healthy = run(good, 300);
  check("every call happens on one of several days", new Set(AC_FAULTS.map((f) => acDayOf(f).outdoorF)).size >= 5);
  check("customer: the repaired line gives the vent temperature", /cooling: \d+\u00b0F at the vents/.test(C.repaired(healthy)), C.repaired(healthy));
  check("customer: no lesson link points at a furnace lesson", AC_KIT.sections.every((x) => AC_KIT.lessonFor(x.id) === null));
}

// ------------------------------------------------------------------ the result
for (const f of failures.slice(0, 60)) console.error(`  FAIL  ${f}`);
console.log(`\n${passed}/${passed + failures.length} checks passed`);
process.exit(failures.length ? 1 : 0);
