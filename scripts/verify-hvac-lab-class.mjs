/**
 * Checks the HVAC Lab's class sheets (shared/lib/hvac-lab/classSheet.ts):
 *  1. a link carries the whole sheet, never names a problem, and junk in it is dropped;
 *  2. a pass needs the mark AND proof: a lucky guess or a looked-up answer never passes;
 *  3. a student's work is kept, and damaged storage never breaks the page;
 *  4. every public unit has its published topics or is knowingly without one;
 *  5. the lead tech's path the replay shows solves the call, on a sample of every unit;
 *  6. picking the good way to tell the customer passes the customer's own check, on every call.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-class.mjs
 */
const C = await import("@/shared/lib/hvac-lab/classSheet");
const W = await import("@/shared/lib/hvac-lab/walkthrough");
const { ALL_CALLS } = await import("@/shared/lib/hvac-lab/game");
const KITS = {};
for (const [id, name] of Object.entries({ furnace: "FURNACE", ac: "AC", hp: "HP", ms: "MS", gp: "GP", bo: "BO", rt: "RT", wi: "WI", ch: "CH", ah: "AH" })) KITS[id] = (await import(`@/shared/lib/hvac-lab/kits/${id}`))[`${name}_KIT`];
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };
const exists = (u, n) => KITS[u] !== undefined && KITS[u].faultForCall(n) !== undefined;

// 1. the link
const sheet = { title: "Week 4: no heat & no cool", calls: [{ unit: "furnace", call: 3 }, { unit: "ac", call: 12 }], hints: false, pass: 80 };
const back = C.readSheet(new URLSearchParams(C.sheetQuery(sheet)), exists);
check("a sheet survives its own link", JSON.stringify(back) === JSON.stringify(sheet), JSON.stringify(back));
const ids = new Set(ALL_CALLS.map((c) => c.id));
check("the link never carries a problem's id", !C.sheetQuery(sheet).split(/[^a-z0-9-]+/i).some((w) => ids.has(w)));
const read = (q) => C.readSheet(new URLSearchParams(q), exists);
check("junk, repeats and calls that don't exist are dropped", read("class=1&c=furnace-3.furnace-3.furnace-999.nope-1.<b>.ac-1")?.calls.length === 2);
check("no real calls: no sheet", read("class=1&c=nope-1") === null && read("class=1") === null && read("c=furnace-3") === null);
check("at most 12 calls", read(`class=1&c=${Array.from({ length: 30 }, (_, i) => `furnace-${i + 1}`).join(".")}`)?.calls.length === C.MAX_CALLS);
check("a wild pass mark falls back to 80, a long title is cut", read("class=1&c=ac-1&p=900")?.pass === 80 && read(`class=1&c=ac-1&t=${"x".repeat(300)}`)?.title.length === C.MAX_TITLE);
for (const [u, kit] of Object.entries(KITS)) check(`${u}: every call can go on a sheet`, kit.faults.every((f) => kit.faultForCall(kit.callNumber(f.id))?.id === f.id));

// 2. passing
const t = (points, proven) => ({ at: 1, points, proven, seconds: 60, hints: 0, unsafe: 0, wrong: [], found: "x", path: [] });
const work = (...tries) => ({ name: "", tries: { "furnace-3": tries } });
const c3 = sheet.calls[0];
check("80 and proven passes", C.passed(sheet, work(t(80, true)), c3));
check("95 but not proven doesn't pass", !C.passed(sheet, work(t(95, false)), c3));
check("a looked-up answer doesn't pass", !C.passed(sheet, work(t(null, true)), c3));
check("79 doesn't pass", !C.passed(sheet, work(t(79, true)), c3));
check("a later good try passes", C.passed(sheet, work(t(null, false), t(60, true), t(85, true)), c3));
check("best try is the highest scored one", C.bestTry([t(null, true), t(60, true), t(85, false)])?.points === 85 && C.bestTry([t(null, true)]) === null);
check("no average until every call is scored", C.sheetResult(sheet, work(t(90, true))).average === null && C.sheetResult(sheet, { name: "", tries: { "furnace-3": [t(90, true)], "ac-12": [t(80, true)] } }).average === 85);

// 3. storage
const store = {};
globalThis.window = { localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, addEventListener() {}, removeEventListener() {} };
check("nothing saved reads as nothing", Object.keys(C.readWork(sheet).tries).length === 0);
C.saveName(sheet, "Sam Student"); C.saveTry(sheet, c3, t(85, true));
check("a name and a try are kept", C.readWork(sheet).name === "Sam Student" && C.readWork(sheet).tries["furnace-3"].length === 1);
check("another sheet starts clean", C.readWork({ ...sheet, title: "Week 5" }).name === "");
const key = Object.keys(store)[0];
for (const junk of ["not json", "[]", "7", JSON.stringify({ [C.sheetQuery(sheet)]: { name: 4, tries: { "furnace-3": [{ points: "a" }, null, t(70, true)], "ac-12": "x" } } })]) {
  store[key] = junk;
  let ok = true;
  try { const w = C.readWork(sheet); C.sheetResult(sheet, w); ok = typeof w.name === "string"; } catch { ok = false; }
  check(`damaged storage is survived: ${junk.slice(0, 24)}`, ok);
}

// 4. topics
for (const u of Object.keys(KITS)) check(`${u}: has a published topic`, (C.TOPICS[u] ?? []).length > 0);
check("a sheet lists each topic once", new Set(C.topicsFor({ ...sheet, calls: [{ unit: "furnace", call: 1 }, { unit: "gp", call: 1 }] }).map((x) => x.code)).size === C.topicsFor({ ...sheet, calls: [{ unit: "furnace", call: 1 }, { unit: "gp", call: 1 }] }).length);

// 5. the replay's lead tech path, and the names behind "ruled out N"
for (const [u, kit] of Object.entries(KITS)) {
  const f = kit.faultForCall(3);
  const plan = W.planWalkthrough(f, kit);
  check(`${u}: the lead tech's path for call 3 solves it`, plan.solved && plan.steps.length > 0, plan.steps.length);
}

// 6. telling the customer
for (const [u, kit] of Object.entries(KITS)) {
  const bad = kit.faults.filter((f) => { const s = kit.customer.say(f); const r = kit.customer.readBack(s, f); return !s || !r.named || !r.did || !r.next || r.shop.length; });
  check(`${u}: the good way to tell the customer passes every time`, bad.length === 0, bad.slice(0, 4).map((f) => f.id).join(", "));
  const vague = kit.faults.filter((f) => { const r = kit.customer.readBack("You\u2019re all set. It\u2019s running now.", f); return r.named && r.did && r.next; });
  check(`${u}: saying nothing never passes`, vague.length === 0, vague.length);
}
for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
