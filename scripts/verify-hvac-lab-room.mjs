/**
 * Checks playing a call together (shared/lib/hvac-lab/room.ts and the bench's adoptBench):
 *  1. The invite key: its letters, its length, and cleaning what someone typed.
 *  2. The crew: who counts, in what order, who hosts; a made-up player is cleaned or dropped.
 *  3. Messages from another browser: only well-made ones are read.
 *  4. A reading on the wire: packed and unpacked without losing anything (an open circuit's infinity too).
 *  5. On every unit: one player's readings, sent to a crew mate who took none, prove the call for the mate too; a
 *     crew that splits the work proves it between them; and readings that make no sense never break a bench.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-room.mjs
 */
const R = await import("@/shared/lib/hvac-lab/room");
const B = await import("@/shared/lib/hvac-lab/engine/bench");
const W = await import("@/shared/lib/hvac-lab/walkthrough");
const { callControls } = await import("@/shared/lib/hvac-lab/kit");
const KITS = [
  (await import("@/shared/lib/hvac-lab/kits/furnace")).FURNACE_KIT, (await import("@/shared/lib/hvac-lab/kits/ac")).AC_KIT, (await import("@/shared/lib/hvac-lab/kits/hp")).HP_KIT,
  (await import("@/shared/lib/hvac-lab/kits/ms")).MS_KIT, (await import("@/shared/lib/hvac-lab/kits/gp")).GP_KIT, (await import("@/shared/lib/hvac-lab/kits/bo")).BO_KIT,
  (await import("@/shared/lib/hvac-lab/kits/rt")).RT_KIT, (await import("@/shared/lib/hvac-lab/kits/wi")).WI_KIT, (await import("@/shared/lib/hvac-lab/kits/ch")).CH_KIT,
  (await import("@/shared/lib/hvac-lab/kits/ah")).AH_KIT,
];
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// 1. the key
const keys = Array.from({ length: 500 }, (_, i) => R.newRoomKey(seeded(i + 1)));
check("a key is five of the key's letters", keys.every((k) => k.length === 5 && R.isRoomKey(k) && [...k].every((c) => R.KEY_LETTERS.includes(c))));
check("no letters that read alike (I, L, O, 0, 1)", !/[ILO01]/.test(R.KEY_LETTERS) && R.KEY_LETTERS.length === 31);
check("keys differ", new Set(keys).size > 490, new Set(keys).size);
check("a typed key is cleaned", R.cleanRoomKey(" k7x-9q ") === "K7X9Q" && R.cleanRoomKey("abcdefgh") === "ABCDE" && R.cleanRoomKey("o0il1") === "");
check("only a whole key is a key", R.isRoomKey("K7X9Q") && !R.isRoomKey("K7X9") && !R.isRoomKey("k7x9q") && !R.isRoomKey("K7X9O") && !R.isRoomKey(""));
check("a key's channel carries nothing else", R.roomChannel("K7X9Q") === "altair-lab-room-K7X9Q");

// 2. the crew
const mate = (id, at, more = {}) => ({ id, name: "Sam", badge: "flame", color: "mint", at, ...more });
check("a player is read", JSON.stringify(R.readMate(mate("abcdefghij", 5))) === JSON.stringify({ id: "abcdefghij", name: "Sam", badge: "flame", color: "mint", at: 5 }));
check("a made-up player is cleaned", (() => { const m = R.readMate(mate("abcdefghij", 5, { name: "sh1thead", badge: "skull", color: "#f00" })); return m.name === "" && m.badge === "wrench" && m.color === "brass" && R.readMate(mate("abcdefghij", 5, { name: "<b>Sam</b>" })).name === "bSamb"; })());
check("a player with no proper id or time is dropped", [mate("ABC", 5), mate("abcdefghij", NaN), mate("abcdefghij", -1), mate("abcdefghi<", 1), null, "x", 7, { id: "abcdefghij" }].every((m) => R.readMate(m) === null));
check("ids are ten letters and digits", Array.from({ length: 50 }, (_, i) => R.newMateId(seeded(i + 9))).every((id) => /^[a-z0-9]{10}$/.test(id)));
const crew = R.crewOf([mate("cccccccccc", 30), mate("aaaaaaaaaa", 10), "junk", mate("bbbbbbbbbb", 20), mate("aaaaaaaaaa", 12), mate("dddddddddd", 40), mate("eeeeeeeeee", 50)]);
check("the crew is the first four to join, once each, in order", crew.map((m) => m.id[0]).join("") === "abcd" && crew.length === R.CREW_MAX);
check("the first to join hosts", R.hostOf(crew).id === "aaaaaaaaaa" && R.hostOf([]) === null);
check("two who joined at the same moment still have one host", R.hostOf(R.crewOf([mate("zzzzzzzzzz", 5), mate("mmmmmmmmmm", 5)])).id === "mmmmmmmmmm");

// 2b. joining after whoever is there, and the seat a tab keeps (2027-01-02)
const there = [mate("aaaaaaaaaa", 1000), mate("bbbbbbbbbb", 1200)];
check("a player joins after everyone already there, whatever their own clock says", R.joinAt(500, there) === 1201 && R.joinAt(1200, there) === 1201 && R.joinAt(5000, there) === 5000 && R.joinAt(77, []) === 77);
check("a guest whose clock runs behind does not take the host's seat", (() => { const late = mate("cccccccccc", R.joinAt(10, there)); return R.hostOf(R.crewOf([late, ...there])).id === "aaaaaaaaaa" && R.crewOf([late, ...there])[2].id === "cccccccccc"; })());
check("everyone in line is counted past the crew's four", R.everyoneOf([mate("a".repeat(10), 1), mate("b".repeat(10), 2), mate("c".repeat(10), 3), mate("d".repeat(10), 4), mate("e".repeat(10), 5), "junk"]).length === 5 && R.crewOf([mate("a".repeat(10), 1), mate("b".repeat(10), 2), mate("c".repeat(10), 3), mate("d".repeat(10), 4), mate("e".repeat(10), 5)]).length === 4);
const NOW = 1800000000000;
const kept = { key: "K7X9Q", id: "abcdefghij", at: 5, made: true, call: { unit: "hp", call: 12, hints: true, n: 3 }, savedAt: NOW - 60000 };
check("a kept seat is read back whole", JSON.stringify(R.readSavedRoom(JSON.parse(JSON.stringify(kept)), NOW)) === JSON.stringify(kept));
check("a kept seat with no call, or a call that isn't well made, is kept without one", R.readSavedRoom({ ...kept, call: null }, NOW)?.call === null && R.readSavedRoom({ ...kept, call: { unit: "../x", call: 1, hints: true, n: 1 } }, NOW)?.call === null && R.readSavedRoom({ ...kept, made: "yes" }, NOW)?.made === false);
check("a seat left too long ago, or from the future, is not kept", R.readSavedRoom({ ...kept, savedAt: NOW - R.SAVED_ROOM_MS - 1 }, NOW) === null && R.readSavedRoom({ ...kept, savedAt: NOW + 120000 }, NOW) === null && R.readSavedRoom({ ...kept, savedAt: NOW - R.SAVED_ROOM_MS + 1000 }, NOW) !== null);
check("a seat that isn't well made is not kept", [null, "x", 5, {}, { ...kept, key: "k7x9q" }, { ...kept, key: "K7X9" }, { ...kept, id: "ABC" }, { ...kept, at: -1 }, { ...kept, at: "5" }, { ...kept, savedAt: "now" }].every((x) => R.readSavedRoom(x, NOW) === null));

// 3. messages
check("the host's call is read", JSON.stringify(R.readEvent({ t: "call", unit: "hp", call: 12, hints: true, n: 3, extra: "x" })) === JSON.stringify({ t: "call", unit: "hp", call: 12, hints: true, n: 3 }));
check("a call that isn't well made is not", [{ t: "call", unit: "HP", call: 12, hints: true, n: 1 }, { t: "call", unit: "hp", call: 0, hints: true, n: 1 }, { t: "call", unit: "hp", call: 1.5, hints: true, n: 1 }, { t: "call", unit: "hp", call: 12, hints: "yes", n: 1 }, { t: "call", unit: "hp", call: 12, hints: true }, { t: "call", unit: "../x", call: 1, hints: true, n: 1 }].every((e) => R.readEvent(e) === null));
check("what is said is a number from the list, never words", R.readEvent({ t: "said", i: 2 })?.i === 2 && R.readEvent({ t: "said", i: R.SAYINGS.length }) === null && R.readEvent({ t: "said", i: -1 }) === null && R.readEvent({ t: "said", i: 0, words: "hello" })?.words === undefined && R.readEvent({ t: "said", words: "hello" }) === null);
check("an answer is right or wrong, proven or not", JSON.stringify(R.readEvent({ t: "picked", right: true, proven: false, answer: "igniter" })) === JSON.stringify({ t: "picked", right: true, proven: false }) && R.readEvent({ t: "picked", right: 1, proven: 0 }) === null);
check("readings come a few at a time and never huge", R.readEvent({ t: "readings", unit: "ac", call: 3, list: ["{}"] }) !== null && R.readEvent({ t: "readings", unit: "ac", call: 3, list: [] }) === null && R.readEvent({ t: "readings", unit: "ac", call: 3, list: Array(R.READINGS_MAX + 1).fill("{}") }) === null && R.readEvent({ t: "readings", unit: "ac", call: 3, list: ["x".repeat(R.ENTRY_MAX + 1)] }) === null && R.readEvent({ t: "readings", unit: "ac", call: 3, list: [{}] }) === null);
check("anything else is ignored", [null, undefined, 5, "call", [], {}, { t: "kick" }, { t: "__proto__" }].every((e) => R.readEvent(e) === null));
check("the sayings are short lines with no markup", R.SAYINGS.length >= 6 && R.SAYINGS.every((s) => s.length <= 40 && !/[<>]/.test(s)));

// 4. on the wire
const odd = { a: Infinity, b: -Infinity, c: [1, Infinity, { d: Infinity }], e: "Infinity", f: { $n: "Infinity", g: 1 }, h: null, i: 0.1 };
const back = R.unpack(R.pack(odd));
check("infinity survives the trip, and nothing else changes", back.a === Infinity && back.b === -Infinity && back.c[1] === Infinity && back.c[2].d === Infinity && back.e === "Infinity" && back.f.g === 1 && back.h === null && back.i === 0.1);
check("what isn't a packed reading is refused, without an error", ["", "{", "null", "5", "[]", "{}", R.pack({ eid: 1 }), "x".repeat(R.ENTRY_MAX + 1)].every((s) => R.unpackEntry(s, ["volts"]) === null));

// 5. every unit
const solve = (kit, fault, upTo = Infinity) => {
  const w = W.planWalkthrough(fault, kit);
  const r = B.beginBench(kit, fault, 1);
  W.runFor(r, kit.arrive ?? W.ARRIVE);
  let held = null, heldBySet = false, n = 0;
  for (const step of w.steps) {
    if (n >= upTo) break;
    if (held && !(heldBySet && step.kind === "set" && JSON.stringify(held) === JSON.stringify(step.controls))) { B.setControlsBench(r, callControls(kit, fault)); W.runFor(r, W.RUN_FOR.restore); }
    if (step.controls) B.setControlsBench(r, step.controls);
    B.placeTestBench(r, step.test);
    if (step.toggle) { const t = kit.toggles.find((x) => x.id === step.toggle) ?? kit.restartToggle(r.s); B.setControlsBench(r, t.set(r.controls, false)); W.runFor(r, W.RUN_FOR.restartOff); B.setControlsBench(r, t.set(r.controls, true)); }
    held = step.controls ?? null; heldBySet = step.kind === "set";
    W.runFor(r, step.run);
    n += 1;
  }
  return { r, steps: w.steps.length, solved: w.solved };
};
/** The same thing whatever order its fields are in. */
const sorted = (v) => (Array.isArray(v) ? v.map(sorted) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => [k, sorted(v[k])])) : typeof v === "number" && !Number.isFinite(v) ? String(v) : v);
const same = (v) => JSON.stringify(sorted(v));
const wire = (r, tools) => [...r.log].reverse().map((e) => R.unpackEntry(R.pack(B.shareEntry(e)), tools));
let biggest = 0, calls = 0, provenAlone = 0, provenShared = 0, provenSplit = 0, intact = 0, ownKept = 0, junkSafe = 0;
const notes = [];
for (const kit of KITS) {
  const tools = kit.tools.map((t) => t.mode);
  for (const fault of [kit.faults[0], kit.faults[Math.floor(kit.faults.length / 2)], kit.faults[kit.faults.length - 1]]) {
    calls += 1;
    const a = solve(kit, fault);
    if (!B.gradeBench(a.r).proven) { notes.push(`${kit.id}/${fault.id}: the walkthrough itself doesn't prove it`); continue; }
    provenAlone += 1;
    const packed = [...a.r.log].map((e) => R.pack(B.shareEntry(e)));
    biggest = Math.max(biggest, ...packed.map((s) => s.length));
    const list = wire(a.r, tools);
    if (list.every(Boolean) && JSON.stringify(list.map(same)) === JSON.stringify([...a.r.log].reverse().map((e) => same(B.shareEntry(e))))) intact += 1;
    else notes.push(`${kit.id}/${fault.id}: a reading changed on the wire`);

    // A mate who took no readings gets the whole notebook, a few at a time.
    const b = B.beginBench(kit, fault, 1);
    W.runFor(b, kit.arrive ?? W.ARRIVE);
    let kept = true;
    for (let i = 0; i < list.length; i += R.READINGS_MAX) kept = B.adoptBench(b, list.slice(i, i + R.READINGS_MAX), "matematea1") && kept;
    if (kept && B.gradeBench(b).proven) provenShared += 1;
    else notes.push(`${kit.id}/${fault.id}: shared readings didn't prove it for the mate (kept ${kept})`);
    // The same readings sent again replace their lines; they don't pile up.
    const before = b.log.length;
    B.adoptBench(b, list.slice(0, R.READINGS_MAX), "matematea1");
    if (b.log.length !== before) notes.push(`${kit.id}/${fault.id}: a resent reading was added twice`);
    // The mate's own next reading is theirs: it never lands on a mate's line.
    B.placeTestBench(b, a.r.log[a.r.log.length - 1].test);
    W.runFor(b, 2);
    if (b.log.filter((e) => e.from).length === list.length && b.log.some((e) => !e.from)) ownKept += 1;
    else notes.push(`${kit.id}/${fault.id}: own reading mixed with a mate's`);

    // A crew that splits the work: one took the first steps, the other the rest (sent across).
    if (a.steps >= 2) {
      const half = Math.ceil(a.steps / 2);
      const first = solve(kit, fault, half);
      const rest = wire(a.r, tools).filter((e) => !first.r.log.some((mine) => JSON.stringify(mine.test) === JSON.stringify(e.test) && JSON.stringify(mine.controls) === JSON.stringify(e.controls)));
      const ok = rest.length === 0 || B.adoptBench(first.r, rest.slice(0, 40), "matemateb2");
      if (ok && B.gradeBench(first.r).proven) provenSplit += 1;
      else notes.push(`${kit.id}/${fault.id}: a split crew didn't prove it`);
    } else provenSplit += 1;

    // Readings that make no sense: shaped right, wrong inside. The bench keeps them or drops them, and never breaks.
    const c = B.beginBench(kit, fault, 1);
    W.runFor(c, 5);
    const real = list[list.length - 1];
    const junk = [{ ...real, eid: 901, scene: { age: 3 } }, { ...real, eid: 902, value: "nonsense" }, { ...real, eid: 903, test: { tool: real.test.tool } }, { ...real, eid: 904, controls: { lifted: ["nope"] } }, { ...real, eid: 905, value: -1e9, span: { from: 0, to: 99, min: -1e9, max: 1e9 } }];
    let safe = true;
    for (const j of junk) {
      try {
        const sent = R.unpackEntry(R.pack(j), tools);
        if (sent) B.adoptBench(c, [sent], "matematec3");
        B.gradeBench(c);
        B.placeTestBench(c, real.test);
        W.runFor(c, 1);
        B.screenOfBench(c);
      } catch (err) { safe = false; notes.push(`${kit.id}/${fault.id}: junk ${j.eid} broke the bench: ${String(err).slice(0, 90)}`); }
    }
    if (safe) junkSafe += 1;
  }
}
check("every tried call is proven by its own walkthrough", provenAlone === calls, `${provenAlone}/${calls}`);
check("a reading crosses the wire unchanged, on every unit", intact === provenAlone, `${intact}/${provenAlone}`);
check("a mate who took no readings has the call proven by the crew's", provenShared === provenAlone, `${provenShared}/${provenAlone}`);
check("a mate's own readings stay their own", ownKept === provenAlone, `${ownKept}/${provenAlone}`);
check("a crew that splits the work proves it between them", provenSplit === provenAlone, `${provenSplit}/${provenAlone}`);
check("readings that make no sense never break a bench", junkSafe === provenAlone, `${junkSafe}/${provenAlone}`);
check("a reading fits in a message with room to spare", biggest > 0 && biggest < R.ENTRY_MAX / 2, biggest);

for (const n of notes.slice(0, 25)) console.log(`  note  ${n}`);
for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed (${calls} calls on ${KITS.length} units; the largest reading is ${biggest} characters)`);
process.exitCode = failures.length ? 1 : 0;
