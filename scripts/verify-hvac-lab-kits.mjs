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
};
let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };
for (const [id, kit] of Object.entries(KITS)) {
  for (const t of kit.tools) check(`${id}: the ${t.name} tool (${t.mode}) has a lead colour`, Boolean(LEAD_COLOUR[t.mode]));
  check(`${id}: tool modes are unique`, new Set(kit.tools.map((t) => t.mode)).size === kit.tools.length);
  for (const t of kit.tools.filter((x) => x.twoLead)) check(`${id}: two-lead tool ${t.mode} reads terminals`, t.spot === "terminal");
  for (const t of kit.hintTests) check(`${id}: the bench can place "${kit.describeTest(t)}"`, B.pointsOfTest(kit, t).length > 0);
  check(`${id}: every point is on one of its pictures`, kit.points.every((p) => kit.views.some((v) => v.id === p.view)));
  check(`${id}: every tool has at least one point it can use`, kit.tools.every((t) => kit.points.some((p) => p.spot.kind === t.spot)), kit.tools.filter((t) => !kit.points.some((p) => p.spot.kind === t.spot)).map((t) => t.mode).join(","));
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
for (const f of failures) console.log(`  FAIL  ${f}`);
console.log(`${passed}/${passed + failures.length} checks passed`);
process.exitCode = failures.length ? 1 : 0;
