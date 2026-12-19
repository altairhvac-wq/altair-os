/**
 * Price the Call (/price-the-call), the owners' pricing game, checked three ways:
 *
 *  1. THE MATH. The starting shop is worked by hand below; the module must
 *     reproduce it to the cent, and impossible inputs are clamped, not NaN.
 *  2. THE PRICE BOOK FILE. The CSV the scorecard hands over is read by the
 *     real price book import (shared/lib/price-book-import.ts) and every row
 *     comes out ready, with the right price and cost.
 *  3. THE WIRING AND THE RULES. The page is public in middleware, allowed in
 *     robots, in the sitemap, the menu, the footer and llms.txt, and nothing
 *     on it talks about other shops' prices (methods, not prices).
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-price-the-call.mjs
 */
import { readFileSync } from "node:fs";
import * as P from "@/shared/lib/resources/price-the-call";
import { buildPriceBookImportPreview, parsePriceBookCsv, suggestPriceBookImportMapping } from "@/shared/lib/price-book-import";

let failures = 0;
let checks = 0;
function check(name, condition, detail) {
  checks += 1;
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.error(`  FAIL  ${name}`, detail === undefined ? "" : detail);
  }
}
const near = (a, b, eps = 0.005) => typeof a === "number" && Math.abs(a - b) < eps;
const read = (p) => readFileSync(p, "utf8");
const byId = (id) => P.CALLS.find((c) => c.id === id);

console.log("\n1. The math, against a hand-worked shop");
// 2 techs at $28, 6 of 8 hours on calls, $9,000 shop costs and $6,000 owner pay a month.
// Call hours a week: 6 x 5 = 30.
//   tech pay   28 x 40 / 30               = 37.3333
//   burden     28 x 0.25 x 40 / 30        =  9.3333
//   shop       9000 x 12 / 52 / 2 / 30    = 34.6154
//   owner      6000 x 12 / 52 / 2 / 30    = 23.0769
//   total                                  = 104.3590
const shop = P.SHOP_DEFAULTS;
const rate = P.callHourCost(shop);
check("tech pay per call hour is $37.33", near(rate.parts[0].perHour, 37.3333, 0.001), rate.parts[0].perHour);
check("payroll taxes and insurance per call hour are $9.33", near(rate.parts[1].perHour, 9.3333, 0.001), rate.parts[1].perHour);
check("shop costs per call hour are $34.62", near(rate.parts[2].perHour, 34.6154, 0.001), rate.parts[2].perHour);
check("owner pay per call hour is $23.08", near(rate.parts[3].perHour, 23.0769, 0.001), rate.parts[3].perHour);
check("true cost per call hour is $104.36", near(rate.total, 104.359, 0.001), rate.total);
check("8 paid hours over 6 on calls is 1.33 paid hours per call hour", near(rate.paidHoursPerCallHour, 8 / 6, 1e-9));

// Capacitor: 30 + 25 minutes = 0.91667 h x 104.359 = 95.6624, + $14 part = 109.6624.
const cap = P.costOfCall(byId("capacitor"), shop);
check("capacitor call costs $109.66", near(cap.total, 109.6624, 0.001), cap.total);
check("capacitor price for 20% after the 3% card fee is $143", P.priceForTarget(cap.total, 0.2) === 143);
const cap129 = P.judgePrice(byId("capacitor"), shop, 129, 0.2);
check("$129 capacitor: $15.47 profit, 12%, two stars", near(cap129.profit, 15.4676, 0.001) && cap129.stars === 2 && cap129.verdict === "short", cap129);
// Contactor: 1 h = 104.359, + $24, + callbacks 104.359 / 12 = 8.6966 -> 137.0556.
const con = P.costOfCall(byId("contactor"), shop);
check("contactor call with the callback share costs $137.06", near(con.total, 137.0556, 0.001), con.total);
check("contactor price for 20% is $178", P.priceForTarget(con.total, 0.2) === 178);
// Blower motor: 3 h = 313.077, + $285 -> 598.077.
const blw = P.costOfCall(byId("blower-motor"), shop);
check("blower motor call with the supply-house run costs $598.08", near(blw.total, 598.077, 0.001) && P.priceForTarget(blw.total, 0.2) === 777, blw.total);
// 2 AM: 1.35 h = 140.8846, + overtime 0.5 x 28 x 1.25 x 1.35 = 23.625, + $50 on call -> 214.5096.
const night = P.costOfCall(byId("night-no-heat"), shop);
check("2 AM call with overtime and on-call pay costs $214.51", near(night.total, 214.5096, 0.001) && P.priceForTarget(night.total, 0.2) === 279, night.total);
// Tune-up: 1.75 h = 182.628, + $9 -> 191.628. At $89: 89 - 2.67 - 191.628 = -105.298, x 100 calls a year.
const tune = P.judgePrice(byId("tune-up"), shop, 89, 0.2);
check("$89 tune-up loses $105.30, no stars", near(tune.profit, -105.298, 0.001) && tune.stars === 0 && tune.verdict === "loss", tune);
check("...and about $10,530 a year with two techs running one a week", near(tune.perYear, -10529.8, 0.1), tune.perYear);
check("...and $15,350 a year short of the $249 target price", tune.targetPrice === 249 && near(tune.shortPerYear, (249 * 0.97 - 191.628 + 105.298) * 100, 0.1), tune);
const hit = P.judgePrice(byId("tune-up"), shop, 249, 0.2);
check("the target price itself earns three stars", hit.stars === 3 && hit.shortPerYear === 0, hit);
check("a price exactly at break-even is one star", P.judgePrice(byId("tune-up"), shop, Math.ceil(191.628 / 0.97), 0.2).stars === 1);

console.log("\n2. Bad input is clamped, never NaN");
const wild = P.sanitizeShop({ techs: 0, wage: "abc", callHoursPerDay: 12, shopCostsPerMonth: -5, ownerPayPerMonth: Infinity });
check("zero techs becomes one, junk wage the default, 12 call hours becomes 8, negatives zero", wild.techs === 1 && wild.wage === 28 && wild.callHoursPerDay === 8 && wild.shopCostsPerMonth === 0 && wild.ownerPayPerMonth === 6000, wild);
check("call hours keep to half hours", P.sanitizeShop({ callHoursPerDay: 5.3 }).callHoursPerDay === 5.5);
check("a saved shop from nothing is the starting shop", JSON.stringify(P.sanitizeShop(null)) === JSON.stringify(P.SHOP_DEFAULTS));
check("an unknown target falls back to 20%", P.sanitizeTarget(0.99) === 0.2 && P.sanitizeTarget(0.25) === 0.25);
check("no price, zero or a negative price is not judged", P.judgePrice(byId("capacitor"), shop, 0, 0.2) === null && P.judgePrice(byId("capacitor"), shop, -40, 0.2) === null);
check("prices are capped", P.sanitizePrice(9e9) === P.MAX_PRICE);
for (const call of [...P.CALLS, ...P.DAILY_CALLS]) {
  const c = P.costOfCall(call, shop);
  const t = P.priceForTarget(c.total, 0.3);
  if (!(Number.isFinite(c.total) && c.total > 0 && t > c.total)) check(`${call.id} has a finite cost and target`, false, c);
  if (!c.lines.some((l) => l.key === call.forgot) && call.forgot !== "part") check(`${call.id}'s forgotten cost is one of its lines`, false, call.forgot);
}
check("every call has a finite cost, and every forgotten cost is shown as a line", true);
check("call ids are unique", new Set([...P.CALLS, ...P.DAILY_CALLS].map((c) => c.id)).size === P.CALLS.length + P.DAILY_CALLS.length);
check("five calls to play, seven daily calls", P.CALLS.length === 5 && P.DAILY_CALLS.length === 7);
const days = new Set(Array.from({ length: 7 }, (_, i) => P.dailyCall(new Date(2026, 11, 18 + i)).id));
check("the daily call changes every day for a week", days.size === 7, [...days]);
check("the daily call is the same all day", P.dailyCall(new Date(2026, 11, 18, 0, 5)).id === P.dailyCall(new Date(2026, 11, 18, 23, 55)).id);

console.log("\n3. The price book file goes through the real import");
const prices = { capacitor: 129, contactor: 189, "blower-motor": 650, "night-no-heat": 225, "tune-up": 89 };
const csv = P.priceBookCsv(P.CALLS, shop, prices);
const parsed = parsePriceBookCsv(csv);
check("the CSV parses", !parsed.error && parsed.headers?.length === 5, parsed.error);
const mapping = suggestPriceBookImportMapping(parsed.headers, "other");
check("the import finds name, description, price, cost and category on its own", mapping.name === "Name" && mapping.description === "Description" && mapping.unit_price === "Price" && mapping.unit_cost === "Cost" && mapping.category === "Category", mapping);
const preview = buildPriceBookImportPreview(parsed.headers, parsed.records, mapping, []);
check("all five rows are ready to import", preview.length === 5 && preview.every((r) => r.status === "ready"), preview.map((r) => r.message));
const capRow = preview.find((r) => r.row?.name === "Replace dual run capacitor")?.row;
check("the capacitor row carries $129 and its $109.66 cost", capRow?.unitPrice === 129 && capRow?.unitCost === 109.66, capRow);
check("no description names its part twice", preview.every((r) => { const d = r.row?.description ?? ""; return [...P.CALLS].every((c) => !c.part || d.split(c.part.name).length <= 2); }), preview.map((r) => r.row?.description));
check("the capacitor description reads cleanly", capRow?.description === "Weak 45/5 µF dual run capacitor. Replaced, amps checked. About 55 minutes on the call.", capRow?.description);
check("unpriced calls are left out of the file", P.priceBookCsv(P.CALLS, shop, { capacitor: 129 }).trim().split(/\r\n/).length === 2);

console.log("\n4. Wiring and rules");
const page = read("app/(marketing)/price-the-call/page.tsx");
const game = read("shared/components/resources/price-the-call/PriceTheCallGame.tsx");
const lib = read("shared/lib/resources/price-the-call.ts");
const path = read("shared/lib/site/price-the-call-path.ts");
check("the path is /price-the-call", /PRICE_THE_CALL_PATH = "\/price-the-call"/.test(path));
check("middleware lets signed-out visitors in", /PRICE_THE_CALL_PATH/.test(read("lib/supabase/middleware.ts")));
check("robots allows it", /PRICE_THE_CALL_PATH/.test(read("app/robots.ts")));
check("the sitemap lists it", /PRICE_THE_CALL_PATH/.test(read("app/sitemap.ts")));
check("the site menu links it", read("shared/lib/site/site-menu.ts").includes('"/price-the-call"'));
check("the footer links it", read("shared/components/marketing/MarketingFooter.tsx").includes('"/price-the-call"'));
check("llms.txt describes it", read("app/llms.txt/route.ts").includes("/price-the-call"));
check("the page's updated date follows the game's files", read("scripts/generate-page-dates.mjs").includes('["/price-the-call"'));
check("the page says Altair Operating System, never Altair OS", !/Altair OS\b/.test(page + game));
const noMarket = /going rate|average price|other shops charge|market rate|what others charge|typical price/i;
check("nothing compares the visitor to other shops' prices", !noMarket.test(page + game + lib));
check("the game counts setup, each call, the finish and the file", ["ptc-setup-start", "ptc-setup-done", "ptc-finished", "ptc-csv", "ptc-share"].every((l) => game.includes(l)));
check("the trial button is labelled for the funnel", /data-cta="ptc-trial"/.test(game));
check("nothing renders raw HTML", !/dangerouslySetInnerHTML/.test(game) && !/dangerouslySetInnerHTML(?!=\{\{ __html: JSON)/.test(page.replace(/JsonLdScript/g, "")));

console.log(`\n${checks - failures}/${checks} checks passed`);
if (failures) {
  console.error(`${failures} failed`);
  process.exit(1);
}
