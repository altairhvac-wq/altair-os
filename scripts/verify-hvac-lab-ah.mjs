/**
 * Checks the HVAC Lab's air handler (shared/lib/hvac-lab/ah/*): the unit's sequence in summer, a mild day and winter,
 * its alarms, the circuit (what a meter reads), that a technician with every tool proves every call to its one answer,
 * the lists, the callers' words against what the unit does, and the pictures and points.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-ah.mjs
 */
import fs from "node:fs";
import * as U from "@/shared/lib/hvac-lab/ah/unit";
import { readAhAmps, readAhDcVolts, readAhOhms, readAhVolts } from "@/shared/lib/hvac-lab/ah/circuit";
import { AH_DIAGNOSES, AH_FAULTS, AH_SECTIONS, MILD, SUMMER, WINTER, ahDayControls, ahPartsFor } from "@/shared/lib/hvac-lab/ah/faults";
import { AH_EVIDENCE, AH_HINT_TESTS, AH_LOOKS, AH_UNIT, ahSight, displayWords, keypadWords } from "@/shared/lib/hvac-lab/ah/lab";
import * as C from "@/shared/lib/hvac-lab/ah/customer";
import { AH_POINTS, AH_VIEWS } from "@/shared/lib/hvac-lab/ah/points";
import { ahServiceAlarms, ahServiceRows, ahServiceSummary } from "@/shared/lib/hvac-lab/ah/service";
import { AH_KIT } from "@/shared/lib/hvac-lab/kits/ah";
import { pressSpot } from "@/shared/lib/hvac-lab/kit";

let passed = 0;
let failed = 0;
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else { failed += 1; console.log(`FAIL ${name}${detail ? `: ${detail}` : ""}`); }
};
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const run = (parts, secs, c, each) => {
  let s = U.startAh(parts, c);
  for (let i = 0; i < secs * 10; i += 1) { s = U.stepAh(s, parts, c, 0.1); if (each) each(s); }
  return s;
};
const day = (d) => ({ ...U.AH_CONTROLS, ...d });
const at = (id, secs) => { const f = AH_FAULTS.find((x) => x.id === id); return run(ahPartsFor(f), secs, ahDayControls(f)); };

// ------------------------------------------------------------------ 1. the unit
check("a 10k Type III thermistor reads 10,000 ohms at 77 F", near(U.ntcOhms(77), 10000, 1));
check("and about 32,600 at 32 F (the Type III table)", near(U.ntcOhms(32), 32650, 1600), U.ntcOhms(32));
check("the thermistor curve runs both ways", near(U.ntcF(U.ntcOhms(55)), 55, 0.1));
for (const [name, d] of [["summer", SUMMER()], ["a mild day", MILD()], ["winter", WINTER()]]) {
  let proven = -1;
  const s = run(U.GOOD_AH, 1500, day(d), (x) => { if (proven < 0 && x.proven) proven = x.time; });
  check(`${name}: a healthy unit proves its fan within 15 seconds`, proven > 0 && proven < 15, proven);
  check(`${name}: and runs with no alarm or alert`, s.phase === "running" && s.alarms.length === 0 && s.alerts.length === 0, `${s.phase} ${s.alarms} ${s.alerts}`);
  check(`${name}: holding 55 F supply air`, near(s.sat, U.SAT_SP, 1), s.sat.toFixed(1));
  check(`${name}: and 1.5 in. of duct static`, near(s.static, U.STATIC_SP, 0.1), s.static.toFixed(2));
  check(`${name}: never heating and cooling at once`, !(s.chwPos > 5 && s.hwPos > 5), `${s.chwPos.toFixed(0)}/${s.hwPos.toFixed(0)}`);
}
{
  const s = run(U.GOOD_AH, 1500, day(SUMMER()));
  check("summer: the economizer stays at minimum above its 75 F high limit", near(s.oaPos, U.MIN_OA * 100, 1), s.oaPos);
  const m = run(U.GOOD_AH, 1500, day(MILD()));
  check("a mild day: the economizer opens the outdoor air", m.oaPos > 90, m.oaPos);
  const w = run(U.GOOD_AH, 1500, day(WINTER()));
  check("winter: the outdoor air at its minimum, the preheat coil heating", near(w.oaPos, U.MIN_OA * 100, 1) && w.hwPos > 2, `${w.oaPos} ${w.hwPos}`);
  check("winter: the freezestat's capillary stays well above 38", w.bulb > 44, w.bulb);
}
for (const f of AH_FAULTS) {
  const s = at(f.id, 1500);
  check(`${f.id}: the unit does something wrong (an alarm, an alert, its static off, its air wrong, no power)`,
    !s.control || s.alarms.length > 0 || s.alerts.length > 0 || Math.abs(s.static - U.STATIC_SP) > 0.5 || Math.abs(s.sat - U.SAT_SP) > 4 || s.oaFrac < 0.05 || (s.chwCmd < 1 && s.hwPos > 10), `${s.phase}`);
}
check("the freezestat trips: the fan stops, the outdoor air closes, both valves open [G36]", (() => { const s = at("ah-oa-linkage", 900); return s.phase === "tripped" && !s.driveRun && s.oaCmd === 0 && s.chwCmd === 100 && s.hwCmd === 100; })());
check("a lost 24 V: the springs close the outdoor air and the cooling valve and open the heating valve", (() => { const s = at("ah-24v", 120); return s.oaPos === 0 && s.chwPos === 0 && s.hwPos === 100; })());

// ------------------------------------------------------------------ 2. what a meter reads
{
  const s = run(U.GOOD_AH, 600, day(SUMMER()));
  const dead = { ...s, ctl: { ...s.ctl, disconnect: false } };
  check("480 between phases at the disconnect", near(readAhVolts(s, "ML1", "ML2"), 480, 3));
  check("277 from a phase to ground", near(readAhVolts(s, "DL1", "G"), 277, 3));
  check("24 on the control transformer's secondary", near(readAhVolts(s, "X1", "X2"), 24, 0.5));
  check("the drive's output tracks its speed", near(readAhVolts(s, "T1", "T2"), (480 * s.hz) / 60, 3), readAhVolts(s, "T1", "T2"));
  check("the fan proven: the input sees 24 V, the switch reads 0 across", near(readAhVolts(s, "BI1", "X2"), 24, 0.5) && readAhVolts(s, "FP1", "FP2") < 0.5);
  check("the drive's 24 V DC: start on DI1, the interlock made on DI4", near(readAhDcVolts(s, "DI1", "DCOM"), 24, 0.1) && near(readAhDcVolts(s, "DI4", "DCOM"), 24, 0.1));
  check("the safety string's contacts read 0 across, made", readAhDcVolts(s, "FZ1", "FZ2") === 0 && readAhDcVolts(s, "SD1", "SD2") === 0);
  check("the speed signal is 2-10 V and arrives at AI1", readAhDcVolts(s, "AO1", "AC") > 2 && near(readAhDcVolts(s, "AI1", "AGND"), readAhDcVolts(s, "AO1", "AC"), 0.01));
  check("the cooling valve's feedback follows its command", near(readAhDcVolts(s, "FB2", "AC"), readAhDcVolts(s, "AO2", "AC"), 0.3));
  check("the static transducer: 2 V per inch", near(readAhDcVolts(s, "SP", "AC"), 2 * s.static, 0.01));
  check("a motor winding pair reads a couple of ohms", near(readAhOhms(dead, "T1", "T2"), 2.4, 0.05), readAhOhms(dead, "T1", "T2"));
  check("the supply air thermistor reads its table", near(readAhOhms(dead, "SA", "AC"), U.ntcOhms(s.sat), 5), readAhOhms(dead, "SA", "AC"));
  check("the fan motor draws its amps, under its 14 A full load", readAhAmps(s, "fanMotor") > 6 && readAhAmps(s, "fanMotor") < U.FLA, readAhAmps(s, "fanMotor"));
}
check("the 24 V breaker: 480 on its primary, nothing on its secondary", (() => { const s = at("ah-24v", 30); return near(readAhVolts(s, "H1", "H2"), 480, 3) && readAhVolts(s, "X1", "X2") === 0; })());
check("the 24 V breaker, locked out: its 24V to COM ohms as a short to ground (the chafed lead), not an open winding; healthy, the winding, under an ohm", (() => {
  const dead = (id) => AH_UNIT.start(AH_UNIT.partsFor(id ? AH_FAULTS.find((f) => f.id === id) : null), { ...U.AH_CONTROLS, disconnect: false, run: false });
  const bad = readAhOhms(dead("ah-24v"), "X1", "X2");
  const good = readAhOhms(dead(null), "X1", "X2");
  return bad < 0.4 && good > 0.5 && good < 3;
})(), `${readAhOhms(AH_UNIT.start(AH_UNIT.partsFor(AH_FAULTS.find((f) => f.id === "ah-24v")), { ...U.AH_CONTROLS, disconnect: false, run: false }), "X1", "X2")}`);
check("a blown drive fuse: about 416 V across it (its load side fed back through the drive), a good fuse 0", (() => {
  const s = at("ah-phase", 30);
  return near(readAhVolts(s, "ML1", "ML3"), 480, 3) && near(readAhVolts(s, "ML3", "DL3"), 416, 4) && readAhVolts(s, "ML1", "DL1") < 0.5 && near(readAhVolts(s, "DL1", "DL2"), 480, 3);
})());
check("a broken speed lead: the controller sends, the drive's AI1 reads nothing", (() => { const s = at("ah-speed-lead", 30); return readAhDcVolts(s, "AO1", "AC") >= 2 && readAhDcVolts(s, "AI1", "AGND") === 0; })());
check("the smoke detector in alarm: 24 V across its contact", (() => { const s = at("ah-smoke", 30); return near(readAhDcVolts(s, "SD1", "SD2"), 24, 0.1) && readAhDcVolts(s, "FZ1", "FZ2") === 0; })());
check("a failed freezestat: 24 V across its contact, the controller's input sees it", (() => { const s = at("ah-freezestat", 30); return near(readAhDcVolts(s, "FZ1", "FZ2"), 24, 0.1) && near(readAhVolts(s, "BI3", "X2"), 24, 0.5); })());
check("a broken belt: the motor draws its no-load amps (about a third of nameplate), below a healthy fan at full speed", (() => {
  const s = at("ah-belt", 8);
  const a = readAhAmps(s, "fanMotor");
  return s.driveRun && a > 0.25 * U.FLA && a < 0.4 * U.FLA;
})());
check("a dead cooling valve actuator: 10 V command, 2 V feedback, 24 V power", (() => { const s = at("ah-chw-actuator", 900); return near(readAhDcVolts(s, "AO2", "AC"), 10, 0.1) && near(readAhDcVolts(s, "FB2", "AC"), 2, 0.1) && near(readAhVolts(s, "X1", "X2"), 24, 0.5); })());
check("a pegged transducer: 10 V with the duct well under an inch", (() => { const s = at("ah-static-xducer", 600); return readAhDcVolts(s, "SP", "AC") === 10 && s.static < 0.5; })());
check("the drive's keypad names its fault", keypadWords(at("ah-phase", 30)).includes("3130") && keypadWords(at("ah-speed-lead", 5)).includes("80A0"));
check("the drive's keypad shows Off, and the interlock warning", keypadWords(at("ah-drive-off", 5)).includes("Off") && keypadWords(at("ah-smoke", 5)).includes("interlock"));
check("the controller shows what its sensors say (a broken one too)", displayWords(at("ah-sat-sensor", 30)).includes("Supply air -40"));

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = AH_UNIT.deadTests;
  for (const f of AH_FAULTS) {
    const parts = AH_UNIT.partsFor(f);
    const d = ahDayControls(f);
    let s = AH_UNIT.start(parts, d);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = ahSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (c) => { for (const t of AH_HINT_TESTS) readings.push({ test: t, value: AH_UNIT.read(s, parts, t), controls: c, scene: { ...ahSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = AH_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    for (const secs of [5, 10, 30, 60, 120, 300, 300, 300]) { go(d, secs); take(d); }
    for (const t of DEAD) {
      const deadC = AH_UNIT.deadControls(d, t);
      let x = AH_UNIT.start(parts, deadC);
      for (let i = 0; i < 30; i += 1) x = AH_UNIT.step(x, parts, deadC, 0.1);
      readings.push({ test: t, value: AH_UNIT.read(x, parts, t), controls: deadC, scene: { ...ahSight(x), age: 3 } });
    }
    const g = AH_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("22 calls", AH_FAULTS.length === 22, AH_FAULTS.length);
check("call ids are unique", new Set(AH_FAULTS.map((f) => f.id)).size === AH_FAULTS.length);
check("every call's answer is on the answer sheet", AH_FAULTS.every((f) => AH_DIAGNOSES[f.answer]));
check("every call is in a section", AH_FAULTS.every((f) => AH_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(AH_DIAGNOSES).every((dg) => AH_FAULTS.some((f) => f.answer === dg)));
check("every kind of day has calls", AH_FAULTS.some((f) => f.day.oatF >= 80) && AH_FAULTS.some((f) => f.day.oatF < 32) && AH_FAULTS.some((f) => f.day.oatF > 32 && f.day.oatF < 80));
check("every look a call needs exists", Object.keys(AH_LOOKS).length === 24);
check("the motor's terminal box: its leads read the drive's output running, and two windings (about 2.4 ohms) locked out; a winding to the frame reads open", (() => {
  const run = at("ah-filters", 60);
  const dead = AH_UNIT.start(AH_UNIT.partsFor(null), { ...U.AH_CONTROLS, disconnect: false, run: false });
  return near(readAhVolts(run, "MT1", "MT2"), readAhVolts(run, "T1", "T2"), 1) && readAhVolts(run, "MT1", "MT2") > 100
    && near(readAhOhms(dead, "MT1", "MT2"), 2.4, 0.06) && readAhOhms(dead, "MT1", "MG") === Infinity;
})());

// ------------------------------------------------------------------ 5. the callers
for (const f of AH_FAULTS) {
  const caller = C.ahCallerFor(f);
  check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
  const say = C.AH_SAY[f.id] ?? "";
  const back = C.ahReadBack(say, f.answer);
  check(`${f.id}: the explanation names it, says what was done and what's next`, say.length > 60 && back.named && back.did && back.next, `${back.named}/${back.did}/${back.next}`);
  check(`${f.id}: the explanation has no shop talk`, back.shop.length === 0, back.shop.join(","));
  check(`${f.id}: the complaint never names the part`, !/\b(breaker|transformer|fuses?|drive|vfd|belts?|filters?|switch|tubes?|transducer|valves?|actuator|strainer|dampers?|linkage|sensors?|freezestat|detector|coils?)\b/i.test(C.ahComplaint(f)), C.ahComplaint(f));
  const parts = ahPartsFor(f);
  const c = ahDayControls(f);
  let airFor = 0;
  let ranLong = false;
  let tripped = false;
  let ranThenTripped = false;
  const s = run(parts, 1500, c, (x) => {
    airFor = x.q > 0.3 ? airFor + 0.1 : 0;
    if (airFor > 20) ranLong = true;
    if (x.phase === "tripped") { if (ranLong) ranThenTripped = true; tripped = true; }
  });
  const running = s.phase === "running" && s.q > 0.2;
  const truth = {
    dark: !s.control,
    wontRun: s.control && tripped && !ranLong,
    runsThenTrips: ranThenTripped,
    weakAir: running && s.static < U.STATIC_SP - 0.5,
    roaring: running && s.static > U.STATIC_SP + 0.6,
    warm: running && s.sat > U.SAT_SP + 5,
    cold: running && s.sat < U.SAT_SP - 5,
    fighting: running && s.chwCmd < 1 && s.hwPos > 10 && s.pht - s.sat > 5,
    stuffy: running && s.oaFrac < 0.05,
  }[C.AH_SYMPTOM[f.answer]];
  check(`${f.id}: the complaint is what the unit does (${C.AH_SYMPTOM[f.answer]})`, truth, `${s.phase} sat ${s.sat.toFixed(1)} static ${s.static.toFixed(2)}`);
}

// ------------------------------------------------------------------ 6. the pictures and points
const views = new Set(AH_VIEWS.map((v) => v.id));
check("the views", AH_VIEWS.length >= 8, AH_VIEWS.length);
check("every point is on one of the views", AH_POINTS.every((p) => views.has(p.view)));
check("point ids are unique", new Set(AH_POINTS.map((p) => p.id)).size === AH_POINTS.length);
check("every point sits inside its picture", AH_POINTS.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), AH_POINTS.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
check("every look has a spot on a picture", Object.keys(AH_LOOKS).every((k) => AH_POINTS.some((p) => p.spot.kind === "look" && p.spot.item === k)), Object.keys(AH_LOOKS).filter((k) => !AH_POINTS.some((p) => p.spot.kind === "look" && p.spot.item === k)).join(","));
check("both readouts have a spot", ["display", "keypad"].every((k) => AH_POINTS.some((p) => p.spot.kind === "readout" && p.spot.item === k)));
for (const v of AH_VIEWS) {
  for (const size of ["", "-3520", "-thumb"]) check(`picture ${v.id}${size}`, fs.existsSync(`public/marketing/hvac-lab/ah/${v.id}${size}.webp`));
}
check("the Lab home card", fs.existsSync("public/marketing/hvac-lab/unit-ah.webp"));
const nodes = new Set(AH_POINTS.filter((p) => p.spot.kind === "terminal").map((p) => p.spot.node));
check("every terminal a hint can test has a point", AH_HINT_TESTS.filter((t) => t.tool === "volts" || t.tool === "vdc" || t.tool === "ohms").every((t) => nodes.has(t.a) && nodes.has(t.b)),
  [...new Set(AH_HINT_TESTS.filter((t) => t.tool === "volts" || t.tool === "vdc" || t.tool === "ohms").flatMap((t) => [t.a, t.b]).filter((n) => !nodes.has(n)))].join(","));
for (const pr of ["oat", "mat", "pht", "sat", "rat", "chwIn", "chwOut", "hwIn", "hwOut"]) check(`a probe spot for ${pr}`, AH_POINTS.some((p) => p.spot.kind === "probe" && p.spot.probe === pr));
for (const port of ["filter", "static", "fan"]) check(`a manometer spot for ${port}`, AH_POINTS.some((p) => p.spot.kind === "port" && p.spot.port === port));
check("a clamp spot on the fan motor", AH_POINTS.some((p) => p.spot.kind === "clamp" && p.spot.wire === "fanMotor"));

// ------------------------------------------------------------------ the setpoints, changed from the service tool
{
  const c = { ...day(SUMMER()), satSp: 60, staticSp: 1.0, minOa: 0.6 };
  const s = run(U.GOOD_AH, 1800, c);
  check("a 60 F discharge setpoint is held", near(s.sat, 60, 1), s.sat.toFixed(1));
  check("a 1.0 in. static setpoint is held", near(s.static, 1.0, 0.1), s.static.toFixed(2));
  check("a 60% minimum outdoor air opens the damper to it", near(s.oaPos, 60, 1), s.oaPos);
  check("and changed setpoints raise no alert of their own", s.alarms.length === 0 && s.alerts.length === 0, `${s.alarms} ${s.alerts}`);
  check("the screen and the tool show the new setpoints", displayWords(s).includes("setpoint 60") && displayWords(s).includes("setpoint 1.00") && ahServiceSummary(s).compare.some((x) => x.cmd === "60.0 \u00b0F"));
  check("changing a setpoint changes the controls' key", AH_UNIT.controlsKey(c) !== AH_UNIT.controlsKey(day(SUMMER())));
}

// ------------------------------------------------------------------ the service tool and its overrides
{
  const base = ahDayControls(AH_FAULTS.find((x) => x.id === "ah-good") ?? AH_FAULTS[0]);
  const good = U.GOOD_AH;
  const row = (s, id) => [...ahServiceRows(s).inputs, ...ahServiceRows(s).outputs, ...ahServiceRows(s).values].find((r) => r.id === id);
  const s1 = run(good, 600, base);
  check("the tool: the discharge air reads what the meter's thermistor says", Math.abs(Number(row(s1, "dat").value.split(" ")[0]) - U.sensed(s1, base.oatF ?? 92).sat) < 0.06);
  const s2 = run(good, 200, { ...base, overrides: { chw: 100 } });
  check("an override drives the CHW valve: AO2 at 10 V, the valve follows", near(readAhDcVolts(s2, "AO2", "AC"), 10, 0.05) && s2.chwPos > 95 && row(s2, "chw").overridden);
  const s3 = run(good, 120, { ...base, run: false, overrides: { fan: true } });
  check("BO1 overridden on with the unit unoccupied: 24 VAC to the RIB, the fan runs", near(readAhVolts(s3, "BO1", "X2"), 24, 0.5) && s3.driveRun);
  const dead = { ...good, chwActuatorDead: true };
  const s4 = run(dead, 200, { ...base, overrides: { chw: 100 } });
  check("a dead actuator: commanded 100 %, the feedback stays put", row(s4, "chw").value === "100 %" && s4.chwPos < 50);
  const sat = run({ ...good, satOpen: true }, 60, base);
  check("an open discharge air sensor reads failed on the tool", row(sat, "dat").fault === true);
  const fz = at("ah-freezestat", 30);
  check("a tripped freezestat shows on UI13 and in the alarms", row(fz, "lowLimit").value === "Alarm" && ahServiceAlarms(fz).some((a) => a.code === "LOWLIMIT"));
  // an override with a time limit: held, then back to the program when it runs out
  const lim = { ...base, overrides: { chw: 100 }, overrideUntil: { chw: 120 } };
  const s5 = run(good, 100, lim);
  const s6 = run(good, 400, lim);
  check("a 2-minute override holds, then lapses back to the program", s5.chwCmd === 100 && s6.chwCmd < 100 && !row(s6, "chw").overridden && ahServiceSummary(s6).overrides.length === 0);
  // the tool's alarm reset: a freezestat still tripped raises its alarm again on the same scan; a fan failure whose
  // cause is fixed stays cleared
  const fzF = AH_FAULTS.find((x) => x.id === "ah-freezestat");
  const fzParts = ahPartsFor(fzF);
  let s7 = U.startAh(fzParts, ahDayControls(fzF));
  for (let i = 0; i < 300; i += 1) s7 = U.stepAh(s7, fzParts, ahDayControls(fzF), 0.1);
  const s8 = U.stepAh(s7, fzParts, { ...ahDayControls(fzF), alarmResets: 1 }, 0.1);
  const tube = { ...good, proofTubeOff: true };
  let s9 = U.startAh(tube, base);
  for (let i = 0; i < 1500; i += 1) s9 = U.stepAh(s9, tube, base, 0.1);
  let s10 = U.stepAh(s9, good, { ...base, alarmResets: 1 }, 0.1);
  for (let i = 0; i < 50; i += 1) s10 = U.stepAh(s10, good, { ...base, alarmResets: 1 }, 0.1);
  check("the tool's alarm reset: a tripped freezestat re-raises; a fixed fan failure stays cleared",
    s7.alarms.includes("LOWLIMIT") && s8.alarms.includes("LOWLIMIT") && s9.alarms.includes("FANFAIL") && !s10.alarms.includes("FANFAIL"));
  check("the summary compares each command with its result", ahServiceSummary(s4).compare.find((c) => c.name === "Chilled water valve").cmd === "100 %");
}


// ------------------------------------------------------------------ the audit's fixes (2026-12-23)
{
  const hot = at("ah-filters", 1500);
  check("an actuator's command reads at the actuator itself (wire 3 to wire 1) the same as at the controller", near(readAhDcVolts(hot, "AO2", "X2"), readAhDcVolts(hot, "AO2", "AC"), 0.01) && readAhDcVolts(hot, "AO2", "X2") >= 2, readAhDcVolts(hot, "AO2", "X2"));
  check("the drive's +24 V reads 24 V DC to ground", near(readAhDcVolts(hot, "D24", "G"), 24, 0.01));
  const oat = at("ah-oat-sensor", 60);
  const head = readAhOhms(oat, "OAS", "AC");
  const ui3 = readAhOhms(oat, "OA", "AC");
  check("the outdoor air sensor's splice: the head reads the thermistor alone, UI3 reads it plus the splice", near(head, U.ntcOhms(oat.ctl.oatF ?? 92), 30) && near(ui3 - head, 12000, 50), `${head} ${ui3}`);
  const fz = at("ah-freezestat", 30);
  const fz1 = AH_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === "FZ1");
  const fz2 = AH_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === "FZ2");
  check("the meaning of 24 V DC across the freezestat's contact: it is open", /open/.test(AH_KIT.meaning("vdc", readAhDcVolts(fz, "FZ1", "FZ2"), { red: fz1, black: fz2 })));
  check("AC volts on DC terminals says to turn the dial to V=", /V=/.test(AH_KIT.meaning("volts", 0, { red: fz1, black: fz2 })));
  // The freezestat's alarm pole (LINE 1 - M1, QA 2026-12-24): open (24 VAC across it) while normal, closed when tripped.
  const fz3 = AH_POINTS.find((p) => p.id === "fz3");
  const fz4 = AH_POINTS.find((p) => p.id === "fz4");
  const fzOk = at("ah-belt", 30);
  check("the freezestat's alarm pole terminals are points in the Coils view", fz3?.view === "coils" && fz4?.view === "coils" && fz3.spot.node === "X1" && fz4.spot.node === "BI3");
  check("the alarm pole: 24 VAC across it while normal, 0 when tripped, and UI13 sees 24 V when tripped", near(readAhVolts(fzOk, "X1", "BI3"), 24, 0.5) && readAhVolts(fz, "X1", "BI3") < 0.5 && near(readAhVolts(fz, "BI3", "X2"), 24, 0.5));
  check("the meaning of 24 VAC across the alarm pole names it as open", /alarm pole/.test(AH_KIT.meaning("volts", readAhVolts(fzOk, "X1", "BI3"), { red: fz3, black: fz4 })) && /open/.test(AH_KIT.meaning("volts", readAhVolts(fzOk, "X1", "BI3"), { red: fz3, black: fz4 })));
  const fzDead = { ...fz, ctl: { ...fz.ctl, disconnect: false } };
  check("locked out: the tripped freezestat's alarm pole ohms closed, its safety pole open", readAhOhms(fzDead, "X1", "BI3") < 0.5 && readAhOhms(fzDead, "FZ1", "FZ2") === Infinity, `${readAhOhms(fzDead, "X1", "BI3")} ${readAhOhms(fzDead, "FZ1", "FZ2")}`);
  // The fuses' own end caps (QA 2026-12-24): read straight across a fuse, live or locked out.
  const blown = at("ah-phase", 30);
  const ft3 = AH_POINTS.find((p) => p.id === "ft3");
  const fl3 = AH_POINTS.find((p) => p.id === "fl3");
  check("every fuse has a point on each end cap, in the Power view", ["ft1", "ft2", "ft3", "fl1", "fl2", "fl3"].every((id) => AH_POINTS.some((p) => p.id === id && p.view === "disc")));
  check("the controller's 24 VAC hot terminal is a point, beside its common", AH_POINTS.some((p) => p.id === "x1c" && p.view === "panel" && p.spot.node === "X1"));
  check("a blown fuse read across its own caps: about 416 V; a good one 0; the switch's pole 0", near(readAhVolts(blown, "FT3", "DL3"), 416, 4) && readAhVolts(blown, "FT1", "DL1") < 0.5 && readAhVolts(blown, "ML3", "FT3") < 0.5);
  check("the meaning of volts across a fuse's caps names that fuse as open", /L3 fuse/.test(AH_KIT.meaning("volts", readAhVolts(blown, "FT3", "DL3"), { red: ft3, black: fl3 })) && /open/.test(AH_KIT.meaning("volts", readAhVolts(blown, "FT3", "DL3"), { red: ft3, black: fl3 })));
  const blownDead = { ...blown, ctl: { ...blown.ctl, disconnect: false } };
  check("locked out: a good fuse ohms near zero, the blown one reads open", readAhOhms(blownDead, "FT1", "DL1") < 0.5 && readAhOhms(blownDead, "FT3", "DL3") === Infinity, `${readAhOhms(blownDead, "FT1", "DL1")} ${readAhOhms(blownDead, "FT3", "DL3")}`);
  check("locked out: the fuse's line end is dead", readAhVolts(blownDead, "FT3", "G") === 0 && near(readAhVolts(blownDead, "ML3", "G"), 277, 3));
  const panelAo2 = AH_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === "AO2" && p.view === "panel");
  const actAo2 = AH_POINTS.find((p) => p.spot.kind === "terminal" && p.spot.node === "AO2" && p.view !== "panel");
  const moved = pressSpot({ red: panelAo2, black: null }, actAo2, "red");
  check("moving the red lead along a wire to another part moves it (it isn't taken off)", moved.red?.id === actAo2.id);
  const hintWords = AH_KIT.describeTest({ tool: "vdc", a: "AO2", b: "AC" });
  check("a hint names the panel's common, not the outdoor air sensor's", !/Outdoor air sensor/.test(hintWords), hintWords);
}
console.log(`${passed}/${passed + failed} checks passed`);
if (failed) process.exit(1);
