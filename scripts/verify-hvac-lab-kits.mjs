/**
 * Checks what every HVAC Lab unit's kit offers the bench, across all units at once:
 *  - every tool has a meter-lead colour (a missing one crashed the page, 2026-12-21);
 *  - tool modes are unique per kit and two-lead tools are terminal tools;
 *  - every hint test can be placed, every point is on a picture the kit has.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-hvac-lab-kits.mjs
 */
const { LEAD_COLOUR } = await import("@/shared/components/resources/hvac-lab/leadColours");
const B = await import("@/shared/lib/hvac-lab/engine/bench");
const KITS = {
  furnace: (await import("@/shared/lib/hvac-lab/kits/furnace")).FURNACE_KIT,
  ac: (await import("@/shared/lib/hvac-lab/kits/ac")).AC_KIT,
  hp: (await import("@/shared/lib/hvac-lab/kits/hp")).HP_KIT,
  ms: (await import("@/shared/lib/hvac-lab/kits/ms")).MS_KIT,
  gp: (await import("@/shared/lib/hvac-lab/kits/gp")).GP_KIT,
  bo: (await import("@/shared/lib/hvac-lab/kits/bo")).BO_KIT,
  rt: (await import("@/shared/lib/hvac-lab/kits/rt")).RT_KIT,
  wi: (await import("@/shared/lib/hvac-lab/kits/wi")).WI_KIT,
  ip: (await import("@/shared/lib/hvac-lab/kits/ip")).IP_KIT,
  ch: (await import("@/shared/lib/hvac-lab/kits/ch")).CH_KIT,
  ah: (await import("@/shared/lib/hvac-lab/kits/ah")).AH_KIT,
};
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };
// The order a tech works the call, left to right on the tab row (owner 2026-12-26). A new section goes where it is worked.
const TAB_ORDER = {
  furnace: "system wall power board burner blower",
  ac: "outside thermostat board disconnect control compressor fan valves indoor",
  hp: "unit tstat subbase board disconnect box compressor fan valve sensor valves ah heat",
  ms: "unit remote head disconnect terminals terminalsIn box inside board compressor valves",
  gp: "unit tstat disconnect controls board inducer burners blower compressor fan",
  bo: "room tstat switch control piping side top burners",
  rt: "roof controls power drive fan filters economizer compressors condenser",
  wi: "box panel electrical condensing evaporator",
  ip: "unit td7 controls intake rhpx return",
  ch: "plant panel drive terminals chwPump cwPump oil comp evap tower mcc",
  ah: "unit panel disc drive fan intake mixing coils duct",
};
for (const [id, kit] of Object.entries(KITS)) {
  for (const t of kit.tools) check(`${id}: the ${t.name} tool (${t.mode}) has a lead colour`, Boolean(LEAD_COLOUR[t.mode]));
  check(`${id}: tool modes are unique`, new Set(kit.tools.map((t) => t.mode)).size === kit.tools.length);
  for (const t of kit.tools.filter((x) => x.twoLead)) check(`${id}: two-lead tool ${t.mode} reads terminals`, t.spot === "terminal");
  for (const t of kit.hintTests) check(`${id}: the bench can place "${kit.describeTest(t)}"`, B.pointsOfTest(kit, t).length > 0);
  check(`${id}: its tabs are in working order (whole unit, the call, power, controls, parts as they come on)`, kit.views.map((v) => v.id).join(" ") === TAB_ORDER[id], kit.views.map((v) => v.id).join(" "));
  check(`${id}: every point is on one of its pictures`, kit.points.every((p) => kit.views.some((v) => v.id === p.view)));
  check(`${id}: every tool has at least one point it can use`, kit.tools.every((t) => kit.points.some((p) => p.spot.kind === t.spot)), kit.tools.filter((t) => !kit.points.some((p) => p.spot.kind === t.spot)).map((t) => t.mode).join(","));
}
// A hint puts its own test's tool in hand (2026-12-22: a DC hint left the meter on AC volts, where 24 V DC reads about
// zero), but never an ohmmeter or a capacitance meter; and the lead directions follow each unit's own tool list.
{
  const fs = await import("node:fs");
  for (const [id, kit] of Object.entries(KITS)) {
    const tool = (m) => kit.tools.find((t) => t.mode === m);
    const wrong = [];
    for (const t of [...kit.hintTests, ...(kit.unit.deadTests ?? [])]) for (const now of kit.tools) {
      const got = B.hintMode(kit, t, now.mode);
      if (tool(t.tool).deadOnly ? got !== (now.spot === "terminal" ? now.mode : "volts") : got !== t.tool) wrong.push(`${t.tool} from ${now.mode}: ${got}`);
    }
    check(`${id}: a hint puts the right tool in hand from any setting`, wrong.length === 0, [...new Set(wrong)].slice(0, 4).join("; "));
    check(`${id}: every two-lead tool gets red and black lead directions`, kit.tools.every((t) => B.twoLead(kit, t.mode) === t.twoLead));
  }
  const bench = fs.readFileSync("shared/components/resources/hvac-lab/LabBench.tsx", "utf8");
  check("the bench asks the unit's tools which take two leads", /const two = twoLead\(kit, screen\.mode\)/.test(bench) && /hintMode\(kit, next\.test, screen\.mode\)/.test(bench));
}
// The score report names each unit's own wrong answers (2026-12-22: it looked them up in the furnace's list and
// crashed on every other unit, so See your score did nothing after a wrong pick).
{
  const { scoreCall } = await import("@/shared/lib/hvac-lab/score");
  for (const [id, kit] of Object.entries(KITS)) {
    const wrong = Object.keys(kit.diagnoses).slice(0, 2);
    let text = "";
    try {
      text = scoreCall({ wrong, labelOf: (d) => kit.diagnoses[d]?.label, hints: 0, proven: true, unsafe: 0, shown: false, seconds: 90 }).lines[0].text;
    } catch (e) {
      text = `threw: ${e.message}`;
    }
    const first = kit.diagnoses[wrong[0]].label.toLowerCase();
    check(`${id}: the score report names its own wrong answers`, text.toLowerCase().includes(first), text.slice(0, 120));
  }
}
// Words (2026-12-24): hints said "the rhpx's terminals", "boiler line wire wire" and "pull the disconnect" on units with
// none; the IntelliPak's solved calls were thrown away on reload; asking the instructor twice cost points twice.
{
  const fs = await import("node:fs");
  const ACRONYM = /\b(txv|rhpx|llid|chw|hw|cw|td7|vfd|led|dip|rib|6kf20|6xp100|t1|t2|t3|l1|l2|c wire|u lead)\b/;
  for (const [id, kit] of Object.entries(KITS)) {
    const words = [...kit.hintTests, ...(kit.unit.deadTests ?? [])].map((t) => kit.describeTest(t));
    const bad = words.filter((w) => ACRONYM.test(w) || /\b([a-z]+) \1\b/i.test(w) || /undefined|NaN|the (compressor|condenser fan) \d/.test(w));
    check(`${id}: hints keep names like TXV and CHW, and repeat no word`, bad.length === 0, bad.slice(0, 3).join("; "));
    const off = B.powerOffWords(kit);
    const has = (n) => kit.toggles.some((t) => t.id === n);
    check(`${id}: "kill the power" names a switch this unit has`, (!/disconnect/.test(off) || has("disconnect")) && (!/thermostat/.test(off) || /call|thermostat/i.test(kit.call.short)), off);
  }
  const progress = fs.readFileSync("shared/lib/hvac-lab/progress.ts", "utf8");
  for (const id of Object.keys(KITS)) check(`${id}: its solved calls survive a reload`, progress.includes(id === "furnace" ? "[...FAULTS" : `...${id.toUpperCase()}_FAULTS`));
  const bench = fs.readFileSync("shared/components/resources/hvac-lab/LabBench.tsx", "utf8");
  check("a hint costs points once, and only when it gives something away", /if \(!next\.free && !hinted\.current\.has\(key\)\)/.test(bench) && (bench.match(/hintsUsed\.current \+= 1/g) ?? []).length === 1);
  for (const id of Object.keys(KITS)) check(`${id}: the schematic key names its line voltage`, new RegExp(`LINE_VOLTS[^;]*\\b${id}: `).test(bench));
}
for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
