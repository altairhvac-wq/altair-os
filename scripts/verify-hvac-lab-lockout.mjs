/**
 * Lockout before the repair (shared/lib/hvac-lab/lockout.ts): every unit, every repair, on the real running unit.
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-lockout.mjs
 */
import fs from "node:fs";
const L = await import("@/shared/lib/hvac-lab/lockout");
const { scoreCall } = await import("@/shared/lib/hvac-lab/score");
const C = await import("@/shared/lib/hvac-lab/classSheet");
const { callControls } = await import("@/shared/lib/hvac-lab/kit");
const ids = ["furnace", "ac", "hp", "ms", "gp", "bo", "rt", "wi", "ch", "ah", "ip"];
const KITS = Object.fromEntries(await Promise.all(ids.map(async (id) => [id, Object.values(await import(`@/shared/lib/hvac-lab/kits/${id}`)).find((k) => k?.toggles && k?.points)])));
let n = 0, bad = 0;
const check = (name, ok, d = "") => { n += 1; if (!ok) { bad += 1; console.log("FAIL", name, d); } };

// 1. every repair has an answer, and every listed exception is a real call
const all = new Set(ids.flatMap((id) => KITS[id].faults.map((f) => f.id)));
for (const id of L.lockListed()) check(`${id} is a real call`, all.has(id));
check("no call is listed twice", new Set(L.lockListed()).size === L.lockListed().length);
for (const id of ids) for (const f of KITS[id].faults) {
  const p = L.lockPlan(id, f);
  check(`${f.id} has a plan`, id === "ip" ? p === null : p !== null && (p.kind === "lock" || p.why.length > 20));
}

// 2. each lockout, on the call's own broken unit: live before, dead after, by the unit's own readings
const zones = new Map();
for (const id of ids) {
  const kit = KITS[id];
  for (const f of kit.faults) {
    const p = L.lockPlan(id, f);
    if (p?.kind !== "lock") continue;
    const z = p.zone;
    const key = `${id}/${z.device}`;
    const parts = kit.unit.partsFor(f);
    let c = callControls(kit, f), s = kit.unit.start(parts, c);
    const run = (sec, dt = 0.1) => { for (let i = 0; i < sec / dt; i += 1) s = kit.unit.step(s, parts, c, dt); };
    run(5);
    const before = z.pairs.map((q) => L.pairVolts(kit, s, parts, q));
    for (const t of z.off) c = kit.toggles.find((x) => x.id === t).set(c, false);
    run(1);
    const after = z.pairs.map((q) => L.pairVolts(kit, s, parts, q));
    check(`${f.id}: every leg reads dead with ${z.device} off`, after.every((v) => v <= L.DEAD), after.join());
    if (z.bleed?.kind === "bus") {
      run(300);
      check(`${f.id}: the board drains`, L.pairVolts(kit, s, parts, z.bleed, z.bleed.mode) <= L.BUS_SAFE);
    }
    const had = zones.get(key) ?? { kit, z, live: false };
    zones.set(key, { ...had, live: had.live || before.slice(0, z.pairs.length > 3 ? 3 : 1).every((v) => v > 100) });
  }
}
for (const [key, { kit, z, live }] of zones) {
  check(`${key}: those legs are live with the power on`, live);
  check(`${key}: its switches are the unit's own`, z.off.every((t) => kit.toggles.some((x) => x.id === t)));
  check(`${key}: the thermostat or run command is never the lockout`, z.off.every((t) => t !== "call" && t !== "run" && t !== "remote" && t !== "occupied"));
  for (const q of z.pairs) {
    const at = L.pairPoints(kit, z, q);
    check(`${key}: ${q.words} is on one picture`, at !== null && at.red.view === at.black.view && kit.views.some((v) => v.id === at.red.view), JSON.stringify(at && [at.red.view, at.black.view]));
  }
  check(`${key}: every leg to ground is tested`, new Set(z.pairs.filter((q) => /to ground/.test(q.words)).map((q) => q.a)).size === (z.pairs.length > 5 ? 3 : 2));
  if (z.bleed?.kind === "bus") check(`${key}: the bus has a picture`, L.pairPoints(kit, z, z.bleed) !== null && kit.tools.some((t) => t.mode === z.bleed.mode));
  if (z.lock) check(`${key}: the lock hangs on a picture that exists`, kit.views.some((v) => v.id === z.lock.view) && fs.existsSync(`public${kit.views.find((v) => v.id === z.lock.view).picture ?? `${kit.pictures}/${z.lock.view}`}.webp`));

  // 3. the steps, in order, finish; out of order they don't count
  const play = (events, from = L.LOCK_START) => events.reduce((s, e) => L.lockTurn(z, s, e).state, from);
  const off = { do: "switch", off: true };
  const bleed = z.bleed ? [{ do: "bleed", volts: 0 }] : [];
  const tests = z.pairs.map((_, i) => ({ do: "test", pair: i, volts: 0 }));
  const whole = [{ do: "meter" }, off, { do: "lock" }, { do: "try" }, ...bleed, ...tests, { do: "meter" }];
  const done = play(whole);
  check(`${key}: the whole lockout is safe`, L.nextStep(z, done) === null && L.lockMissed(z, done).length === 0 && L.lockRecord(z, done).done);
  check(`${key}: the count of steps is right`, L.lockDone(z, done) === L.lockSteps(z) && whole.length === L.lockSteps(z), `${L.lockDone(z, done)} ${L.lockSteps(z)} ${whole.length}`);
  for (let i = 0; i < whole.length; i += 1) check(`${key}: leaving out step ${i + 1} is never safe`, L.nextStep(z, play(whole.filter((_, k) => k !== i))) !== null);
  let s = L.LOCK_START;
  for (let i = 0; i < 40 && L.nextStep(z, s); i += 1) {
    const step = L.nextStep(z, s);
    s = L.lockTurn(z, s, step === "again" || step === "meter" ? { do: "meter" } : step === "switch" ? off : step === "test" ? { do: "test", pair: L.nextPair(z, s), volts: 0 } : { do: step, volts: 0 }).state;
  }
  check(`${key}: following the guide finishes it`, L.nextStep(z, s) === null);
  const locked = play([{ do: "meter" }, off, { do: "lock" }]);
  check(`${key}: a lock can't go on while it's on`, !L.lockTurn(z, L.LOCK_START, { do: "lock" }).ok);
  check(`${key}: nobody turns it on with the lock on`, L.lockTurn(z, locked, { do: "switch", off: false }).state.off);
  check(`${key}: a live leg never counts`, !L.lockTurn(z, locked, { do: "test", pair: 0, volts: 240 }).ok);
  check(`${key}: zero on an unproven meter never counts`, !L.lockTurn(z, play([off, { do: "lock" }]), { do: "test", pair: 0, volts: 0 }).ok);
  check(`${key}: zero without a lock never counts`, !L.lockTurn(z, play([{ do: "meter" }, off]), { do: "test", pair: 0, volts: 0 }).ok);
  check(`${key}: the second meter check waits for the tests`, !L.lockTurn(z, locked, { do: "meter" }).ok);
  check(`${key}: turning it back on throws the tests away`, Object.keys(L.lockTurn(z, play([{ do: "meter" }, off, ...tests]), { do: "switch", off: false }).state.dead).length === 0);
  if (z.bleed?.kind === "bus") check(`${key}: a charged board isn't safe`, !L.lockTurn(z, locked, { do: "bleed", volts: 200 }).ok);
  if (z.bleed) check(`${key}: nothing is discharged with the power on`, !L.lockTurn(z, L.LOCK_START, { do: "bleed", volts: 0 }).ok);
  // Plain words on every line a player can see.
  const words = [z.device, z.still, ...whole.map((e, i) => L.lockTurn(z, play(whole.slice(0, i)), e).say), L.lockRecord(z, done).words, L.lockRecord(z, L.LOCK_START).words, ...L.lockMissed(z, L.LOCK_START)];
  check(`${key}: no dashes for commas, no blanks`, words.every((w) => w && !/[\u2013\u2014]|undefined|NaN/.test(w)), words.find((w) => !w || /[\u2013\u2014]|undefined|NaN/.test(w)));
}
check("twelve places to lock out", zones.size === 12, zones.size);

// the pictures of each switch in its off position
const { SWITCH_PICTURES } = await import("@/shared/lib/hvac-lab/switchPictures");
for (const id of ids.filter((x) => x !== "ip")) for (const p of SWITCH_PICTURES[id] ?? [null]) {
  check(`${id}: its switch has an off picture that exists`, p && fs.existsSync(`public${p.src}`) && KITS[id].views.some((v) => v.id === p.view) && KITS[id].toggles.some((t) => t.id === p.toggle));
  check(`${id}: the off picture is where the lock hangs`, L.lockPlan(id, KITS[id].faults.find((f) => L.lockPlan(id, f).kind === "lock" && !["hp-element"].includes(f.id))).zone.lock?.view === p?.view);
}
// every lockout shows its own switch and the lock on it, at the unit or away from it
for (const id of ids.filter((x) => x !== "ip")) for (const z of new Set(KITS[id].faults.map((f) => L.lockPlan(id, f)).filter((p) => p.kind === "lock").map((p) => p.zone))) {
  check(`${id}: the lock on ${z.device} can be seen`, z.lock ? KITS[id].views.some((v) => v.id === z.lock.view) : z.away && [`${z.away.picture}-3520.webp`, z.away.off.src].every((s) => fs.existsSync(`public${s}`)));
}
check("the lock and tag pictures exist", ["lock", "lock-clip"].every((n) => fs.existsSync(`public/marketing/hvac-lab/off/${n}.webp`)));

// 4. the wrong switch doesn't make a heat pump's air handler safe
{
  const kit = KITS.hp, f = kit.faults.find((x) => x.id === "hp-blower"), z = L.lockPlan("hp", f).zone, parts = kit.unit.partsFor(f);
  let c = callControls(kit, f), s = kit.unit.start(parts, c);
  for (const t of ["breaker", "disconnect"]) c = kit.toggles.find((x) => x.id === t).set(c, false);
  for (let i = 0; i < 50; i += 1) s = kit.unit.step(s, parts, c, 0.1);
  check("the heat pump's disconnect leaves the air handler live", L.pairVolts(kit, s, parts, z.pairs[0]) > 200);
}

// 5. the score and the class sheet
const base = { wrong: [], hints: 0, proven: true, unsafe: 0, shown: false, seconds: 60 };
check("no lockout needed: the score doesn't mention it", scoreCall(base).points === 100 && !scoreCall(base).lines.some((l) => l.name === "Lockout"));
check("a full lockout costs nothing", scoreCall({ ...base, lockout: { done: true, missed: [] } }).points === 100);
const skipped = scoreCall({ ...base, lockout: { done: false, missed: ["prove your meter first", "a", "b", "c"] } });
check("skipping it costs 10 and still leaves three stars", skipped.points === 90 && skipped.stars === 3);
const sheet = { title: "T", calls: [{ unit: "ac", call: 1 }], hints: false, pass: 80, lockout: true };
const old = { title: "T", calls: sheet.calls, hints: false, pass: 80 };
check("the link carries the lockout", C.readSheet(new URLSearchParams(C.sheetQuery(sheet)), () => true).lockout === true);
check("a link without it reads and keeps its old address", C.readSheet(new URLSearchParams(C.sheetQuery(old)), () => true).lockout === undefined && !/l=/.test(C.sheetQuery(old)));
const t = { at: 1, points: 95, proven: true, seconds: 1, hints: 0, unsafe: 0, wrong: [], found: "x", path: [] };
const w = (x) => ({ name: "", tries: { "ac-1": [x] } });
check("required: no lockout, no pass", !C.passed(sheet, w(t), sheet.calls[0]) && !C.passed(sheet, w({ ...t, lockout: { done: false, words: "" } }), sheet.calls[0]));
check("required: done, or not needed, passes", C.passed(sheet, w({ ...t, lockout: { done: true, words: "" } }), sheet.calls[0]) && C.passed(sheet, w({ ...t, lockout: null }), sheet.calls[0]));
check("not required: passes without", C.passed(old, w(t), sheet.calls[0]));
{
  const store = new Map();
  globalThis.window = { localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) } };
  C.saveTry(sheet, sheet.calls[0], t);
  const kept = C.saveTry(sheet, sheet.calls[0], { ...t, points: 95, lockout: { done: true, words: "y" } });
  check("the repair updates the same try", kept.tries["ac-1"].length === 1 && kept.tries["ac-1"][0].lockout.done && C.readWork(sheet).tries["ac-1"].length === 1);
}
console.log(`${n - bad}/${n} checks passed`);
process.exit(bad ? 1 : 0);
