/**
 * Checks the HVAC Lab's IntelliPak controls bench (shared/lib/hvac-lab/ip):
 *
 *  1. A HEALTHY UNIT READS ITS HUMIDITY against the drawings [W] and Dwyer's scaling [D].
 *  2. EACH CALL SHOWS WHAT IT SHOULD on the TD7, and the owner's own call reads what he saw.
 *  3. EVERY PROBLEM CAN BE PROVEN by a tech with every tool.
 *  4. THE LISTS hang together.
 *  5. THE CALLER says what the building shows when the tech arrives.
 *  6. WATCH IT SOLVED reaches every answer, and the kit's points and pictures are in place.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-ip.mjs [--plans] [--all]
 *   (npm run verify:hvac-lab-ip)
 */
import { IP_DIAGNOSES, IP_FAULTS, IP_SECTIONS, ipPartsFor } from "@/shared/lib/hvac-lab/ip/faults";
import * as U from "@/shared/lib/hvac-lab/ip/unit";
import { IP_EVIDENCE, IP_HINT_TESTS, IP_UNIT, ipSight, readIpAc, readIpDc, readIpMa } from "@/shared/lib/hvac-lab/ip/lab";
import { ohmsBetween } from "@/shared/lib/hvac-lab/ip/circuit";

const ALL = process.argv.includes("--all");
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => {
  if (ok) passed += 1;
  else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`);
};
const near = (x, want, tol) => Math.abs(x - want) <= tol;
const r1 = (x) => (typeof x === "number" ? Math.round(x * 10) / 10 : x);
function run(parts, seconds, controls, from = null) {
  let s = from ?? U.startIp(parts, controls);
  for (let i = 0; i < Math.round(seconds * 10); i += 1) s = U.stepIp(s, parts, controls, 0.1);
  return s;
}
const good = U.GOOD_IP;
const dayOf = (f) => ({ ...U.IP_CONTROLS, ...f.day });
const SPRING = { ...U.IP_CONTROLS, outdoorF: 58, outdoorRh: 40, insideF: 74, insideRh: 36 };

// ------------------------------------------------------------------ 1. a healthy unit
{
  let s = U.startIp(good, SPRING);
  let boot;
  for (let i = 0; i < 1200; i += 1) { s = U.stepIp(s, good, SPRING, 0.1); if (s.phase === "running" && boot === undefined) boot = s.time; }
  check("[T] the controller runs 45 s after power-up", near(boot, 45, 0.2), r1(boot));
  check("a healthy unit has no alarms", s.diags.length === 0, s.diags.join(","));
  check("[D] 40% RH outside is 10.4 mA on the outdoor loop (4 + 16 x 40%)", near(readIpMa(s, "c509a"), 10.4, 0.05), r1(readIpMa(s, "c509a")));
  check("[D] the TD7 reads the outdoor humidity it's sent", near(s.oaRhLocal, 40, 0.5), r1(s.oaRhLocal));
  check("the return reads the building's 36%", near(s.raRhLocal, 36, 0.5), r1(s.raRhLocal));
  check("[W] J5-2 has about 24 V DC to GND", near(readIpDc(s, "J52", "JG"), 24, 0.5), r1(readIpDc(s, "J52", "JG")));
  check("[D] the RHPX has at least 10 V across VIN+ and OUT 1", readIpDc(s, "SVP", "SO1") >= 10, r1(readIpDc(s, "SVP", "SO1")));
  check("[W] 27 V AC into 6TA4's J2", near(readIpAc(s, "TA", "TB"), 27.4, 0.5), r1(readIpAc(s, "TA", "TB")));
  check("DC on the AC setting reads nothing", readIpAc(s, "J52", "JG") < 0.5);
  check("[M] comparative enthalpy, economizing on a 58 F, 40% morning", s.changeover === "comparative" && s.econ);
  check("the loop current is the same everywhere in a healthy loop", ["c508a", "c509a", "c508b", "c509b"].every((w) => near(readIpMa(s, w), 10.4, 0.05)));
  check("[M] enthalpy: 75 F, 50% is about 28.1 Btu/lb", near(U.enthalpy(75, 50), 28.1, 0.4), r1(U.enthalpy(75, 50)));
  const off = run(good, 5, { ...SPRING, power: false }, s);
  check("control power off: the TD7 dark and no 24 V", !off.powered && readIpDc(off, "J52", "JG") < 0.5);
}

// ------------------------------------------------------------------ 2. what each call shows
{
  const want = {
    "ip-your-call": ["oaHumidity"], "ip-black-loose": ["oaHumidity"], "ip-swapped": ["oaHumidity"], "ip-blue-open": ["oaHumidity"], "ip-plug-pin": ["oaHumidity"],
    "ip-short": ["oaHumidity"], "ip-sw3": ["oaHumidity"], "ip-rhpx-dead": ["oaHumidity"], "ip-stuck": [], "ip-ra": ["raHumidity"], "ip-ra-wire": ["raHumidity"], "ip-board-24": ["oaHumidity", "raHumidity"],
  };
  for (const f of IP_FAULTS) {
    const s = run(ipPartsFor(f), 300, dayOf(f));
    check(`${f.id}: the TD7 shows ${want[f.id].join(" and ") || "no alarm"}`, JSON.stringify([...s.diags].sort()) === JSON.stringify([...want[f.id]].sort()), s.diags.join(","));
  }
  // The owner's call (2026-12-22): the alarm, dashes for the outdoor RH, and the sensor powered.
  const mine = IP_FAULTS.find((f) => f.id === "ip-your-call");
  const s = run(ipPartsFor(mine), 300, dayOf(mine));
  check("your call: dashes for Outdoor Air Relative Humidity Local", s.oaRhLocal === null);
  check("your call: the clamp shows about 2 mA, not a signal", near(readIpMa(s, "c509a"), 2, 0.2), r1(readIpMa(s, "c509a")));
  check("your call: VIN+ to VIN- is about 24 V DC (the sensor is powered)", readIpDc(s, "SVP", "SVM") > 20, r1(readIpDc(s, "SVP", "SVM")));
  check("your call: on the AC setting, VIN+ to VIN- reads almost nothing", readIpAc(s, "SVP", "SVM") < 0.5);
  check("your call: the return still reads", s.raRhLocal !== null);
  check("your call: dry bulb takes over and still economizes at 58 F", s.changeover === "dryBulb" && s.econ);
  const stuck = IP_FAULTS.find((f) => f.id === "ip-stuck");
  const t = run(ipPartsFor(stuck), 600, dayOf(stuck));
  check("stuck sensor: 100% on the TD7, no alarm, the damper at minimum and compressors on", near(t.oaRhLocal, 100, 0.5) && t.diags.length === 0 && !t.econ && t.compressors > 0, JSON.stringify({ rh: t.oaRhLocal, econ: t.econ, c: t.compressors }));
  const swapped = run(ipPartsFor(IP_FAULTS.find((f) => f.id === "ip-swapped")), 120, SPRING);
  check("swapped: VIN+ to OUT 1 reads minus 24", readIpDc(swapped, "SVP", "SO1") < -20, r1(readIpDc(swapped, "SVP", "SO1")));
  const short = run(ipPartsFor(IP_FAULTS.find((f) => f.id === "ip-short")), 120, SPRING);
  check("short: far over 20 mA at the board, nothing at the sensor", readIpMa(short, "c508a") > 60 && readIpMa(short, "c509b") < 1, `${r1(readIpMa(short, "c508a"))} / ${r1(readIpMa(short, "c509b"))}`);
  const pin = run(ipPartsFor(IP_FAULTS.find((f) => f.id === "ip-plug-pin")), 120, SPRING);
  check("pin backed out: the sensor's side of pin 1 is high, the board's side is zero", readIpDc(pin, "PP1", "JG") > 15 && readIpDc(pin, "PJ1", "JG") < 0.5);
  check("pin backed out: ohms across pin 1 read open, power off", ohmsBetween(pin.parts, { ...SPRING, power: false }, "PJ1", "PP1") === Infinity);
  check("a good pin reads closed", ohmsBetween(good, { ...SPRING, power: false }, "PJ1", "PP1") < 1);
  check("a good wire reads end to end", ohmsBetween(good, { ...SPRING, power: false }, "PP2", "SVP") < 3);
}

// ------------------------------------------------------------------ 3. every problem can be proven
{
  const DEAD = IP_UNIT.deadTests;
  for (const f of IP_FAULTS) {
    const parts = IP_UNIT.partsFor(f);
    const day = dayOf(f);
    let s = IP_UNIT.start(parts, day);
    const scenes = [];
    const readings = [];
    let since = 0;
    let key = "";
    const look = (c) => {
      const sg = ipSight(s);
      const k = JSON.stringify(sg) + JSON.stringify(c);
      if (k !== key) { key = k; since = s.time; }
      scenes.push({ scene: { ...sg, age: s.time - since }, controls: c });
    };
    const take = (tests, c) => { for (const t of tests) readings.push({ test: t, value: IP_UNIT.read(s, parts, t), controls: c, scene: { ...ipSight(s), age: s.time - since } }); };
    const go = (c, secs) => { for (let i = 0; i < secs * 10; i += 1) { s = IP_UNIT.step(s, parts, c, 0.1); if (i % 10 === 0) look(c); } };
    for (const secs of [30, 90, 300, 900]) { go(day, secs); take(IP_HINT_TESTS, day); }
    for (const t of DEAD) {
      const dead = IP_UNIT.deadControls(day, t);
      let d = IP_UNIT.start(parts, dead);
      for (let i = 0; i < 30; i += 1) d = IP_UNIT.step(d, parts, dead, 0.1);
      readings.push({ test: t, value: IP_UNIT.read(d, parts, t), controls: dead, scene: { ...ipSight(d), age: 3 } });
    }
    const g = IP_EVIDENCE.grade(scenes, readings, f);
    check(`${f.id}: a tech with every tool proves it`, g.proven && g.answers.length === 1 && g.answers[0] === f.answer, g.answers.join(","));
  }
}

// ------------------------------------------------------------------ 4. the lists
check("12 calls", IP_FAULTS.length === 12);
check("call ids are unique", new Set(IP_FAULTS.map((f) => f.id)).size === IP_FAULTS.length);
check("every call's answer is on the answer sheet", IP_FAULTS.every((f) => IP_DIAGNOSES[f.answer]));
check("every call is in a section", IP_FAULTS.every((f) => IP_SECTIONS.some((s) => s.id === f.section)));
check("every diagnosis is some call's answer", Object.keys(IP_DIAGNOSES).every((d) => IP_FAULTS.some((f) => f.answer === d)));
check("call 1 is the owner's own call", IP_FAULTS[0].id === "ip-your-call");

// ------------------------------------------------------------------ 5. the caller
{
  const WALK_UP = 1200;
  const C = await import("@/shared/lib/hvac-lab/ip/customer");
  for (const f of IP_FAULTS) {
    const caller = C.ipCallerFor(f);
    check(`${f.id}: a caller with a dispatch note and at least two lines`, caller.name && caller.dispatch.length > 10 && caller.lines.length >= 2);
    check(`${f.id}: the caller gives the call's outdoor temperature`, caller.lines[0].includes(String(f.day.outdoorF)), caller.lines[0]);
    const words = C.ipComplaint(f).toLowerCase();
    check(`${f.id}: the complaint never names the part`, !/\b(sensors?|rhpx|wires?|plugs?|board|llid|switch|humidity|volts?)\b/.test(words), words);
    check(`${f.id}: there's a plain explanation to give`, (C.IP_SAY[f.id] ?? "").length > 60);
    const told = C.ipReadBack(C.IP_SAY[f.id], f.answer);
    check(`${f.id}: the explanation names it, says what was done and what's next`, told.named && told.did && told.next, JSON.stringify(told));
    check(`${f.id}: the explanation has no shop talk`, told.shop.length === 0, told.shop.join(","));
    const s = run(ipPartsFor(f), WALK_UP, dayOf(f));
    const sg = ipSight(s);
    const sym = C.ipSymptom(f);
    const ok = sym === "alarm" ? sg.alarms === 1 && !sg.clammy : sym === "alarms" ? sg.alarms === 2 : sym === "clammy" ? sg.alarms >= 1 && sg.clammy && sg.damperOpen : sg.alarms === 0 && sg.compressors > 0 && !sg.damperOpen;
    check(`${f.id}: what the caller says (${sym}) is what the unit shows when the tech arrives`, ok, JSON.stringify(sg));
  }
}

// ------------------------------------------------------------------ 6. watch it solved, and the kit the bench uses
{
  const { IP_KIT } = await import("@/shared/lib/hvac-lab/kits/ip");
  const W = await import("@/shared/lib/hvac-lab/walkthrough");
  const B = await import("@/shared/lib/hvac-lab/engine/bench");
  const { callControls } = await import("@/shared/lib/hvac-lab/kit");
  const fs = await import("node:fs");
  let WORDS = null;
  try { WORDS = (await import("@/shared/lib/hvac-lab/ip/walkthrough-words")).IP_WALK_WORDS; } catch { WORDS = null; }
  const showPlans = process.argv.includes("--plans");
  let steps = 0;
  for (const f of IP_FAULTS) {
    const plan = W.planWalkthrough(f, IP_KIT);
    steps += plan.steps.length;
    if (showPlans) {
      console.log(`\n${f.id} [${W.walkthroughSig(plan, true)}] solved=${plan.solved}`);
      plan.steps.forEach((st, i) => console.log(`  ${i + 1}. ${st.kind} ${IP_KIT.describeTest(st.test)} = ${st.seen.map((x) => x.value).join(" / ")}`));
    }
    check(`${f.id}: watching it solved reaches the answer`, plan.solved, plan.steps.length);
    check(`${f.id}: no more than 8 steps`, plan.steps.length <= 8, plan.steps.length);
    const words = WORDS?.[f.id];
    check(`${f.id}: one line of words for each step`, Boolean(words) && words.steps.length === plan.steps.length, `${words?.steps.length} words, ${plan.steps.length} steps`);
    check(`${f.id}: the words were written against this plan`, words?.sig === W.walkthroughSig(plan, true), `${words?.sig} vs ${W.walkthroughSig(plan, true)}`);
    for (const st of plan.steps) check(`${f.id}: the bench can place "${IP_KIT.describeTest(st.test)}"`, B.pointsOfTest(IP_KIT, st.test).length > 0);
    const base = callControls(IP_KIT, f);
    const r = B.beginBench(IP_KIT, f, 1);
    const ticks = (sec) => { for (let i = Math.round(sec / B.TICK); i > 0; i -= 1) B.advanceBench(r, B.TICK); };
    ticks(IP_KIT.arrive);
    let same = true;
    plan.steps.forEach((st, to) => {
      if (W.restoreBefore(plan.steps, to)) { B.setControlsBench(r, base); ticks(W.RUN_FOR.restore); }
      if (st.kind === "dead" || st.kind === "set") B.setControlsBench(r, st.controls);
      B.placeTestBench(r, st.test);
      if (st.kind === "restart") {
        const t = IP_KIT.toggles.find((x) => x.id === (st.toggle ?? "call")) ?? IP_KIT.call;
        B.setControlsBench(r, t.set(r.controls, false)); ticks(W.RUN_FOR.restartOff); B.setControlsBench(r, t.set(r.controls, true));
      }
      ticks(st.run);
      const v = B.measureBench(r).value;
      const got = typeof v === "number" ? Math.round(v * 10) / 10 : (v ?? "");
      const want = st.seen.at(-1)?.value;
      if (got !== want) { same = false; console.error(`    ${f.id} step ${to + 1}: player ${got}, planner ${want}`); }
    });
    check(`${f.id}: the player reads what the planner read`, same);
  }
  console.log(`  watch it solved: ${IP_FAULTS.length} calls, ${steps} steps`);
  for (const t of IP_KIT.hintTests) check(`kit: the bench can place "${IP_KIT.describeTest(t)}"`, B.pointsOfTest(IP_KIT, t).length > 0);
  check("kit: every point sits on its picture", IP_KIT.points.every((p) => p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98), IP_KIT.points.filter((p) => !(p.x > 0.02 && p.x < 0.98 && p.y > 0.02 && p.y < 0.98)).map((p) => p.id).join(","));
  check("kit: every point is on a known view", IP_KIT.points.every((p) => IP_KIT.views.some((v) => v.id === p.view)));
  check("kit: point ids are unique", new Set(IP_KIT.points.map((p) => p.id)).size === IP_KIT.points.length);
  for (const v of IP_KIT.views) check(`kit: the ${v.id} picture exists at all sizes`, ["", "-3520", "-thumb"].every((x) => fs.existsSync(`public${v.picture}${x}.webp`)));
  for (const x of ["vinm", "loose", "swapped", "sw3"]) check(`kit: the RHPX's ${x} picture exists`, fs.existsSync(`public/marketing/hvac-lab/ip/rhpx-${x}.webp`));
  check("kit: the Lab home card picture exists", fs.existsSync("public/marketing/hvac-lab/unit-ip.webp"));
  check("kit: points from the 3D scene carry their world position", IP_KIT.points.filter((p) => p.world).length >= 30, IP_KIT.points.filter((p) => p.world).length);
  check("kit: every call starts on its own day", IP_FAULTS.every((f) => callControls(IP_KIT, f).outdoorF === f.day.outdoorF && callControls(IP_KIT, f).outdoorRh === f.day.outdoorRh));
  for (const f of IP_FAULTS) check(`kit: ${f.id} has a complaint and a call number`, IP_KIT.complaint(f).length > 20 && IP_KIT.faultForCall(IP_KIT.callNumber(f.id))?.id === f.id);
}

for (const f of failures.slice(0, ALL ? failures.length : 40)) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
