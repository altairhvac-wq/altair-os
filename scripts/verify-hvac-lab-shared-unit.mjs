/**
 * Checks a crew's one shared unit (engine/bench.ts "one unit, shared by a crew", and its messages in room.ts):
 *  1. Its two messages are read only when well made.
 *  2. On every unit: a switch one player flips happens on the other's unit, and from then on both run the same.
 *  3. An older unit is never taken; the same unit is taken only when it is further along (a player who fell behind).
 *  4. Two changes made at the same moment end the same way on both, with both changes kept.
 *  5. Pause and speed cross. Lifted wires are kept for each player, and go back on when power comes back.
 *  6. A unit that is not well made is never taken and never breaks a bench; a repaired bench takes none.
 *  7. Nobody's own words reach another player's screen: a unit's words are short codes only, past the call sign
 *     filter, and a control that is a word is only ever set to one the unit has. Every word a real unit holds passes.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-shared-unit.mjs
 */
const R = await import("@/shared/lib/hvac-lab/room");
const B = await import("@/shared/lib/hvac-lab/engine/bench");
const KITS = [
  (await import("@/shared/lib/hvac-lab/kits/furnace")).FURNACE_KIT, (await import("@/shared/lib/hvac-lab/kits/ac")).AC_KIT, (await import("@/shared/lib/hvac-lab/kits/hp")).HP_KIT,
  (await import("@/shared/lib/hvac-lab/kits/ms")).MS_KIT, (await import("@/shared/lib/hvac-lab/kits/gp")).GP_KIT, (await import("@/shared/lib/hvac-lab/kits/bo")).BO_KIT,
  (await import("@/shared/lib/hvac-lab/kits/rt")).RT_KIT, (await import("@/shared/lib/hvac-lab/kits/wi")).WI_KIT, (await import("@/shared/lib/hvac-lab/kits/ip")).IP_KIT,
  (await import("@/shared/lib/hvac-lab/kits/ch")).CH_KIT, (await import("@/shared/lib/hvac-lab/kits/ah")).AH_KIT,
];
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };
const notes = [];

// 1. the messages
const unitMsg = { t: "unit", unit: "ac", call: 3, n: 2, u: "{}" };
const beatMsg = { t: "beat", unit: "ac", call: 3, n: 2, rev: 4, by: "abcdefghij", time: 12.5 };
check("a unit message is read", JSON.stringify(R.readEvent(unitMsg)) === JSON.stringify(unitMsg));
check("a beat is read, also before anyone has changed the unit", JSON.stringify(R.readEvent(beatMsg)) === JSON.stringify(beatMsg) && R.readEvent({ ...beatMsg, rev: 0, by: "" }) !== null);
check("a unit message that is not well made is dropped", [{ ...unitMsg, n: 0 }, { ...unitMsg, u: 7 }, { ...unitMsg, u: "x".repeat(R.UNIT_MAX + 1) }, { ...unitMsg, unit: "AC" }, { ...unitMsg, call: 0 }].every((m) => R.readEvent(m) === null));
check("a beat that is not well made is dropped", [{ ...beatMsg, by: "ABC" }, { ...beatMsg, by: "<b>hi</b>!!" }, { ...beatMsg, time: NaN }, { ...beatMsg, time: -1 }, { ...beatMsg, rev: 1.5 }, { ...beatMsg, rev: -1 }, { ...beatMsg, n: "2" }].every((m) => R.readEvent(m) === null));
check("a packed unit that is no unit is dropped", ["", "nope", "[]", "7", R.pack({ rev: 1 }), R.pack({ rev: 1, by: "", s: {}, controls: {}, lift: {}, since: 0, hold: "no", speed: 4 }), R.pack({ rev: 1, by: "", s: [], controls: {}, lift: {}, since: 0, hold: false, speed: 4 })].every((p) => R.unpackUnit(p) === null));

// 2 to 6. two players on every unit
const A = "aaaaaaaaaa";
const Bb = "bbbbbbbbbb";
/** What the bench hook does when a player changes the unit: the change, then it counts as theirs. */
const flip = (r, me, fn) => { fn(r); r.rev += 1; r.revBy = me; B.recordBench(r, false); };
/** A switch flipped the way the tray does it (power coming back puts the wires back on). */
const setToggle = (r, me, t, on) => flip(r, me, (x) => { if (on && t.id !== "call") x.liftWires = false; x.controls = t.set(x.controls, on); });
/** The unit as it crosses between browsers. */
const wire = (r, me) => R.unpackUnit(R.pack(B.shareUnit(r, me)));
const same = (x, y) => R.pack(x.s) === R.pack(y.s) && JSON.stringify(x.controls) === JSON.stringify(y.controls) && x.hold === y.hold && x.speed === y.speed && x.rev === y.rev && x.revBy === y.revBy;
const snap = (r) => `${R.pack(r.s)}|${JSON.stringify(r.controls)}|${r.hold}|${r.speed}|${r.rev}|${r.revBy}|${r.log.length}`;
// (Grading works out every other problem the unit can have, which takes seconds: once on three units is enough here,
// and verify-hvac-lab-room.mjs grades after a mate's readings on every unit.)
const graded = new Set();
const runs = (r) => {
  B.advanceBench(r, 1);
  B.screenOfBench(r);
  if (["furnace", "bo", "ah"].includes(r.kit.id) && !graded.has(r.kit.id)) { graded.add(r.kit.id); B.gradeBench(r); B.adviceBench(r); }
};

let calls = 0, crossed = 0, toggles = 0, named = 0, lockstep = 0, olderOut = 0, caughtUp = 0, notAgain = 0, clash = 0, held = 0, lifts = 0, liftTried = 0, junkOut = 0, junkSafe = 0, fixedOut = 0, biggest = 0;
for (const kit of KITS) {
  for (const fault of kit.faults.slice(0, 3)) {
    calls += 1;
    const tag = `${kit.id}/${fault.id}`;
    const a = B.beginBench(kit, fault, 4);
    const b = B.beginBench(kit, fault, 4);
    B.advanceBench(a, 6);
    B.advanceBench(b, 5.2);

    // Every switch on the tray, off and back: it happens on the mate's unit, by name, and both run the same after.
    let ok = true, allNamed = true, inStep = true;
    for (const t of kit.toggles) {
      for (let i = 0; i < 2; i += 1) {
        toggles += 1;
        const was = t.on(a.controls);
        setToggle(a, A, t, !was);
        B.advanceBench(a, 0.7);
        const sent = wire(a, A);
        biggest = Math.max(biggest, R.pack(B.shareUnit(a, A)).length);
        const got = sent ? B.adoptUnit(b, sent, Bb) : null;
        if (!got || !got.newer || !same(a, b)) { ok = false; notes.push(`${tag}: ${t.id} did not cross`); continue; }
        crossed += 1;
        const moved = t.on(a.controls) !== was;
        if (moved && !got.changes.some((c) => c.kind === "toggle" && c.id === t.id && c.on === !was && typeof c.label === "string" && c.label.length > 0)) { allNamed = false; notes.push(`${tag}: ${t.id} crossed without its name`); }
        B.advanceBench(a, 2.5);
        B.advanceBench(b, 2.5);
        if (!same(a, b)) { inStep = false; notes.push(`${tag}: after ${t.id} the two units ran apart`); }
      }
    }
    if (ok && allNamed) named += 1;
    if (ok && inStep) lockstep += 1;

    // An older unit is never taken.
    const stale = wire(a, A);
    flip(a, A, (x) => { x.speed = 12; });
    const fresh = wire(a, A);
    const tookFresh = B.adoptUnit(b, fresh, Bb);
    const before = snap(b);
    if (tookFresh && tookFresh.changes.some((c) => c.kind === "speed" && c.speed === 12) && B.adoptUnit(b, stale, Bb) === null && snap(b) === before) olderOut += 1;
    else notes.push(`${tag}: an older unit was taken`);

    // The same unit, further along: a player who fell behind is brought up; the same moment is not taken twice.
    B.advanceBench(a, 30);
    const ahead = B.adoptUnit(b, wire(a, A), Bb);
    if (ahead && !ahead.newer && ahead.changes.length === 0 && same(a, b)) caughtUp += 1;
    else notes.push(`${tag}: a player behind was not brought up`);
    const again = snap(b);
    if (B.adoptUnit(b, wire(a, A), Bb) === null && B.adoptUnit(a, wire(b, Bb), A) === null && snap(b) === again) notAgain += 1;
    else notes.push(`${tag}: the same unit was taken twice`);

    // Two changes at the same moment: both browsers end the same, with both changes in.
    flip(a, A, (x) => { x.speed = 4; });
    B.adoptUnit(b, wire(a, A), Bb);
    const t0 = kit.toggles[0];
    const wantOn = !t0.on(a.controls);
    const mine = (x) => { x.controls = t0.set(x.controls, wantOn); };
    flip(a, A, mine);
    flip(b, Bb, (x) => { x.hold = true; });
    const fromA = wire(a, A);
    const fromB = wire(b, Bb);
    const bTookA = B.adoptUnit(b, fromA, Bb);
    const aTookB = B.adoptUnit(a, fromB, A);
    // (The bench hook then does this player's own switch again on top, and sends it on.)
    if (aTookB) flip(a, A, mine);
    const bTookRedo = B.adoptUnit(b, wire(a, A), Bb);
    if (bTookA === null && aTookB?.newer && bTookRedo?.newer && same(a, b) && a.hold === true && t0.on(a.controls) === wantOn) clash += 1;
    else notes.push(`${tag}: two changes at once did not settle`);

    // Pause crosses, and a paused unit stays where it is on both.
    const pausedAt = R.pack(b.s);
    B.advanceBench(b, 0); // (the hook does not step a paused unit)
    flip(b, Bb, (x) => { x.hold = false; });
    const unpaused = B.adoptUnit(a, wire(b, Bb), A);
    if (R.pack(a.s) === pausedAt && unpaused?.changes.some((c) => c.kind === "hold" && c.on === false) && same(a, b)) held += 1;
    else notes.push(`${tag}: pause did not cross`);

    // Lifted wires: each player's are kept, the unit has both off, and power coming back puts them all on.
    const deadTool = kit.tools.find((t) => t.deadOnly && t.twoLead);
    const terminals = kit.points.filter((p) => p.spot.kind === "terminal");
    let dead = null;
    for (const p of terminals) {
      for (const q of terminals) {
        if (dead || !deadTool || p === q || p.group !== q.group) continue;
        const t = kit.testFor(deadTool.mode, p, q);
        if (t && typeof t.a === "string" && typeof t.b === "string" && B.wiresAt(kit, t.a, t.b).length > 0) dead = { mode: deadTool.mode, red: p, black: q };
      }
    }
    const power = kit.toggles.filter((t) => t.id !== "call" && t.on(kit.controls));
    if (dead && power.length) {
      liftTried += 1;
      for (const t of power) setToggle(a, A, t, false);
      B.adoptUnit(b, wire(a, A), Bb);
      flip(a, A, (x) => { x.mode = dead.mode; x.red = dead.red; x.black = dead.black; x.liftWires = true; B.reliftBench(x); });
      const off = [...a.controls.lifted];
      const took = B.adoptUnit(b, wire(a, A), Bb);
      B.reliftBench(b); // the mate moves their own meter: the first player's wires stay off
      const kept = off.length > 0 && took?.changes.some((c) => c.kind === "lift" && c.on) && JSON.stringify(b.controls.lifted) === JSON.stringify(off) && JSON.stringify(b.mates[A]) === JSON.stringify(off) && took.again === false;
      // The mate turns the power back on: the first player's wires go back on, on both.
      for (const t of power) setToggle(b, Bb, t, true);
      const back = B.adoptUnit(a, wire(b, Bb), A);
      if (back?.again) { a.rev += 1; a.revBy = A; }
      B.adoptUnit(b, wire(a, A), Bb);
      if (kept && a.liftWires === false && a.controls.lifted.length === 0 && b.controls.lifted.length === 0 && same(a, b)) lifts += 1;
      else notes.push(`${tag}: lifted wires did not cross and come back (${off.length} off, kept ${Boolean(kept)}, a ${a.controls.lifted.length}, b ${b.controls.lifted.length})`);
    }

    // A unit that is not well made: never taken, and the bench runs on as it was.
    flip(a, A, (x) => { x.speed = 12; });
    const good = B.shareUnit(a, A);
    const numberKey = Object.keys(good.s).find((k) => typeof good.s[k] === "number");
    const objectKey = Object.keys(good.s).find((k) => good.s[k] && typeof good.s[k] === "object");
    const firstControl = Object.keys(good.controls).find((k) => k !== "lifted");
    const junk = [
      { ...good, s: null }, { ...good, s: [] }, { ...good, s: "state" }, { ...good, s: { ...good.s, ...(numberKey ? { [numberKey]: { not: "a number" } } : {}) }, ...(numberKey ? {} : { s: 7 }) },
      ...(objectKey ? [{ ...good, s: { ...good.s, [objectKey]: 7 } }] : []),
      { ...good, controls: Object.fromEntries(Object.entries(good.controls).filter(([k]) => k !== firstControl)) }, { ...good, controls: { ...good.controls, extra: true } },
      { ...good, controls: { ...good.controls, [firstControl]: { nested: 1 } } }, { ...good, controls: { ...good.controls, lifted: ["nope"] } }, { ...good, controls: { ...good.controls, lifted: "all" } },
      { ...good, speed: 7 }, { ...good, speed: "fast" }, { ...good, hold: "yes" }, { ...good, rev: -1 }, { ...good, rev: 1.5 }, { ...good, by: "<script>" }, { ...good, since: NaN },
      { ...good, lift: { "bad id": [] } }, { ...good, lift: { aaaaaaaaaa: ["nope"] } }, { ...good, lift: Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`aaaaaaaaa${i}`, []])) },
      { ...good, s: { ...good.s, deep: Array.from({ length: 30000 }, () => 1) } },
      // Words of their own, anywhere in the unit: a sentence, a rude word, a field with a sentence for a name.
      { ...good, s: { ...good.s, note: "hello there class" } }, { ...good, s: { ...good.s, note: "shithead" } }, { ...good, s: { ...good.s, note: "x".repeat(25) } }, { ...good, s: { ...good.s, note: "<b>hi</b>" } },
      { ...good, s: { ...good.s, "hello there class": 1 } }, { ...good, s: { ...good.s, list: ["ok", "not ok"] } },
      ...Object.keys(good.controls).filter((k) => typeof good.controls[k] === "string").map((k) => ({ ...good, controls: { ...good.controls, [k]: "sideways" } })),
    ].map((u) => ({ ...u, rev: typeof u.rev === "number" && Number.isInteger(u.rev) && u.rev >= 0 ? good.rev + 5 : u.rev }));
    const hostile = `{"rev":${good.rev + 5},"by":"${A}","s":{"__proto__":{"polluted":true}},"controls":${JSON.stringify(good.controls)},"lift":{},"since":0,"hold":false,"speed":4}`;
    let out = true, safe = true;
    const asWas = snap(b);
    for (const j of [...junk.map((u) => R.pack(u)), hostile]) {
      try {
        const sent = R.unpackUnit(j);
        if (sent && B.adoptUnit(b, sent, Bb) !== null) { out = false; notes.push(`${tag}: junk was taken: ${j.slice(0, 70)}`); }
        if (snap(b) !== asWas) { out = false; notes.push(`${tag}: junk changed the bench: ${j.slice(0, 70)}`); }
      } catch (err) { safe = false; notes.push(`${tag}: junk broke the bench: ${String(err).slice(0, 90)}`); }
    }
    if ({}.polluted !== undefined) { safe = false; notes.push(`${tag}: a hostile unit reached every object`); }
    // Well made but wild (huge numbers where numbers go): taken or not, the bench still runs.
    try {
      const wild = { ...good, rev: good.rev + 9, s: Object.fromEntries(Object.entries(good.s).map(([k, v]) => [k, typeof v === "number" ? 1e300 : v])) };
      const sent = R.unpackUnit(R.pack(wild));
      if (sent) B.adoptUnit(b, sent, Bb);
      runs(b);
    } catch (err) { safe = false; notes.push(`${tag}: a wild unit broke the bench: ${String(err).slice(0, 90)}`); }
    if (out) junkOut += 1;
    if (safe) junkSafe += 1;

    // A player who has made the repair is on their own unit: it takes nothing more from the crew.
    const done = { ...B.beginBench(kit, null, 4), fault, parts: kit.goodParts, fixed: true };
    flip(a, A, (x) => { x.speed = 1; });
    const sent = wire(a, A);
    if (sent && B.adoptUnit(done, { ...sent, rev: 999 }, Bb) === null) fixedOut += 1;
    else notes.push(`${tag}: a repaired bench took the crew's unit`);
  }
}
check("a switch one player flips happens on the other's unit, on every unit", crossed === toggles && toggles > 0, `${crossed}/${toggles}`);
check("the mate is told which switch, in its own words", named === calls, `${named}/${calls}`);
check("after a change, both units run the same", lockstep === calls, `${lockstep}/${calls}`);
check("an older unit is never taken", olderOut === calls, `${olderOut}/${calls}`);
check("a player who fell behind is brought up to the same unit", caughtUp === calls, `${caughtUp}/${calls}`);
check("the same unit at the same moment is not taken twice", notAgain === calls, `${notAgain}/${calls}`);
check("two changes at the same moment settle the same on both, with both kept", clash === calls, `${clash}/${calls}`);
check("pause crosses, and a paused unit stays put", held === calls, `${held}/${calls}`);
check("lifted wires are kept for each player and go back on with the power", lifts === liftTried && liftTried > 0, `${lifts}/${liftTried}`);
check("a unit that is not well made is never taken", junkOut === calls, `${junkOut}/${calls}`);
check("a unit that is not well made never breaks a bench", junkSafe === calls, `${junkSafe}/${calls}`);
check("a repaired bench takes nothing more from the crew", fixedOut === calls, `${fixedOut}/${calls}`);
check("a unit fits in a message with room to spare", biggest > 0 && biggest < R.UNIT_MAX / 4, biggest);

// 7. the words a real unit holds
const wordsOf = (v, out) => { if (typeof v === "string") out.add(v); else if (Array.isArray(v)) v.forEach((x) => wordsOf(x, out)); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.add("field " + k); wordsOf(x, out); } return out; };
let words = 0;
const badWords = [];
for (const kit of KITS) {
  const slow = ["furnace", "ac", "hp"].includes(kit.id);
  const seen = new Set();
  for (const fault of [null, ...kit.faults.slice(0, slow ? 3 : 24)]) {
    const r = B.beginBench(kit, fault, 4);
    for (let i = 0; i < (slow ? 4 : 8); i += 1) {
      B.advanceBench(r, slow ? 15 : 40);
      wordsOf(B.shareUnit(r, A).s, seen);
      if (i === 2) for (const t of kit.toggles) if (t.id !== "call") r.controls = t.set(r.controls, false);
      if (i === 4) for (const t of kit.toggles) if (t.id !== "call") r.controls = t.set(r.controls, true);
    }
  }
  for (const w of seen) { words += 1; if (!(w.startsWith("field ") ? /^[A-Za-z0-9_]{1,40}$/.test(w.slice(6)) : B.sharedWordOk(w))) badWords.push(`${kit.id}: "${w}"`); }
}
check("every word and field name a real unit holds is a short code that passes", badWords.length === 0 && words > 200, badWords.slice(0, 6).join(", ") || words);
check("a sentence, a rude word or markup is never a unit's word", ["hello there", "shithead", "<b>", "x".repeat(25), "it's", "a.b"].every((w) => !B.sharedWordOk(w)) && ["lockout", "E10", "FANFAIL", "3130", "", "prePurge"].every((w) => B.sharedWordOk(w)));

// The screen code keeps to the rules above.
const fs = await import("node:fs");
const crew = fs.readFileSync("shared/components/resources/hvac-lab/LabCrew.tsx", "utf8");
const hook = fs.readFileSync("shared/components/resources/hvac-lab/useBench.ts", "utf8");
check("a mate's unit is unpacked and checked before the bench sees it", /const u = unpackUnit\(e\.u\);\s*const got = u \? bench\.adoptUnit\(u\) : null;/.test(crew));
check("messages for another call, or another round of this one, are ignored", /e\.unit !== unit \|\| e\.call !== call \|\| e\.n !== n/.test(crew));
check("what a mate did is said in the Lab's own words, never theirs", /changeWords\(noun, playerName\(author\), change\)/.test(crew) && !/roomNote\([^)]*e\.u/.test(crew));
check("a repaired bench sends and takes no unit", /shared\.current && !run\.current\.fixed \? shareUnit/.test(hook) && /if \(!sh \|\| r\.fixed\) return;/.test(hook));

for (const n of notes.slice(0, 25)) console.log(`  note  ${n}`);
for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed (${calls} calls on ${KITS.length} units, ${toggles} switch flips; the largest unit is ${biggest} characters)`);
process.exitCode = failures.length ? 1 : 0;
