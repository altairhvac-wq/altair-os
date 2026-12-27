/**
 * The trial wording follows the open founding offer everywhere a visitor or a search engine reads it
 * (owner, 2026-12-27: "Yes, match them"). Before this, the buttons said "Claim 6 Months Free" while the
 * search-result text, the question data and a few plain sentences on the same pages said "14-day free trial".
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-trial-wording.mjs
 *
 * Reads the code only. It opens no page and touches no database: the offer below is a sample in the
 * shape `signup_offer_status()` returns, not the live one.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { SAAS_TRIAL_CONFIG } from "@/lib/saas-billing/catalog.ts";
import { softwarePageMetadata } from "@/shared/components/marketing/software/software-page-metadata.ts";
import { PRICING_FAQ, PRICING_META, CONTRACT_TERMS } from "@/shared/lib/pricing/pricing-page.ts";
import { COMPARISON_PAGE_PATHS } from "@/shared/lib/site/comparison-paths.ts";
import { ALTAIR_COLUMN, buildComparisonFaqStructuredData, getComparisonPage } from "@/shared/lib/site/comparison-pages.ts";
import { CONTACT_FAQ } from "@/shared/lib/site/contact.ts";
import { SITE_FAQ } from "@/shared/lib/site/faq.ts";
import { TECH_FAQ } from "@/shared/lib/site/for-techs.ts";
import { offerLastDay, offerSearchWords, offerTrialNote, offerWords, parseFoundingOffer } from "@/shared/lib/site/founding-offer.ts";
import { LANDING_PAGES } from "@/shared/lib/site/landing-pages.ts";
import { SOFTWARE_PAGE_CONTENT } from "@/shared/lib/site/software-pages.ts";
import { buildFaqPageStructuredData, buildSoftwareApplicationStructuredData } from "@/shared/lib/site/structured-data.ts";
import { SWITCH_FAQ } from "@/shared/lib/site/switch-page.ts";

let passed = 0;
let failed = 0;
const ok = (name, good, detail = "") => {
  if (good) passed += 1;
  else {
    failed += 1;
    console.log(`  FAIL ${name}${detail ? `  ${detail}` : ""}`);
  }
};
const read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

const days = SAAS_TRIAL_CONFIG.durationDays;
// Midnight Mountain time at the start of April 1: the last day to sign up is March 31.
const offer = parseFoundingOffer({ offer_key: "sample", free_months: 6, seats_total: 25, seats_taken: 4, ends_at: "2027-04-01T06:00:00.000Z" });
ok("the sample offer parses and ends on March 31", offer !== null && offerLastDay(offer) === "March 31");

/** Any way of writing the standard trial's length. */
const standard = new RegExp(`\\b${days}[- ]days?\\b`, "i");

// ---- the swap itself
const cases = [
  [`${days}-day free trial, no card`, "6 months free, no card"],
  [`The free trial runs ${days} days with no card on file.`, "The free period runs 6 months with no card on file."],
  [`What happens when the ${days} days are up?`, "What happens when the 6 months are up?"],
  [`Run it during the ${days}-day trial, while your old account is still open.`, "Run it during the 6-month free period, while your old account is still open."],
  [`Plans from $39/month · ${days} days free, no credit card · Cancel anytime`, "Plans from $39/month · 6 months free, no credit card · Cancel anytime"],
  [`Yes. The trial is ${days} days with no credit card.`, "Yes. The trial is 6 months with no credit card."],
];
for (const [from, to] of cases) {
  ok(`open offer: "${from.slice(0, 40)}"`, offerWords(from, offer, days) === to, offerWords(from, offer, days));
  ok(`no offer: "${from.slice(0, 40)}" is left as written`, offerWords(from, null, days) === from);
}
ok("a sentence with no trial in it is never touched", offerWords("Cancel any time in Settings.", offer, days) === "Cancel any time in Settings.");
ok("one free month is singular", offerWords(`${days} days free`, { ...offer, freeMonths: 1 }, days) === "1 month free" && offerWords(`the ${days}-day trial`, { ...offer, freeMonths: 1 }, days) === "the 1-month free period");

// ---- the question lists: every one that talks about our trial reads the offer's length, in the data too
const lists = { SITE_FAQ, PRICING_FAQ, CONTACT_FAQ, TECH_FAQ, SWITCH_FAQ };
for (const [path, content] of Object.entries(SOFTWARE_PAGE_CONTENT)) lists[`faq of ${path}`] = content.faq;
let trialAnswers = 0;
for (const [name, list] of Object.entries(lists)) {
  const closed = JSON.stringify(buildFaqPageStructuredData(list));
  const open = JSON.stringify(buildFaqPageStructuredData(list, offer));
  if (standard.test(closed)) trialAnswers += 1;
  ok(`${name}: with the offer open, the question data never says ${days} days`, !standard.test(open), standard.exec(open)?.[0]);
  ok(`${name}: with no offer, the question data is the list as written`, closed === JSON.stringify(buildFaqPageStructuredData(list, null)) && list.every((item) => closed.includes(JSON.stringify(item.answer).slice(1, -1))));
  ok(`${name}: the offer changes only the trial's length`, open.replaceAll("6 months free", "").replaceAll("6-month free period", "").replaceAll("free period runs 6 months", "").replaceAll("6 months", "").length <= closed.length);
}
ok("the /switch answer's typed trial length is the plan catalog's", SWITCH_FAQ.some((item) => item.answer.includes(`The trial is ${days} days with no credit card.`)));
ok("/switch's content file still imports nothing (its own guard loads it alone)", !/^import /m.test(read("shared/lib/site/switch-page.ts")));
ok("the lists really do talk about the trial (this check is looking at something)", trialAnswers >= 6, String(trialAnswers));
ok("the pricing terms read the offer's length", CONTRACT_TERMS.every((t) => !standard.test(offerWords(`${t.title} ${t.text}`, offer, days))));

// ---- the software pages' headings
for (const [path, content] of Object.entries(SOFTWARE_PAGE_CONTENT)) {
  ok(`${path}: the steps heading reads the offer's length`, !standard.test(offerWords(content.stepsHeading, offer, days)));
}

// ---- comparison pages: ours changes, a competitor's never does
for (const path of COMPARISON_PAGE_PATHS) {
  const page = getComparisonPage(path);
  const oursText = [...page.intro, page.priceNote, page.switching.intro, page.closing.text, ...page.faq.items.flatMap((i) => [i.question, i.answer]), ...page.table.rows.map((r) => r.cells[ALTAIR_COLUMN])];
  ok(`${path}: our own sentences read the offer's length`, oursText.every((t) => !standard.test(offerWords(t, offer, days))));
  ok(`${path}: our own sentences do talk about the trial`, oursText.some((t) => standard.test(t)));
  ok(`${path}: the question data reads the offer's length`, !standard.test(JSON.stringify(buildComparisonFaqStructuredData(page, offer))));
  ok(`${path}: with no offer the question data is as written`, JSON.stringify(buildComparisonFaqStructuredData(page)) === JSON.stringify(buildComparisonFaqStructuredData(page, null)));
  // A sentence of ours that goes through the swap must not be one that states a competitor's trial.
  const rivals = [...page.table.columns.slice(1), "Jobber", "Housecall Pro", "ServiceTitan", "FieldEdge", "Workiz", "Service Fusion"];
  // "Jobber's trial is 14 days" names the competitor first; "the trial runs 14 days ... keep Jobber open" is about ours.
  const mixed = oursText.flatMap((t) => t.split(/(?<=[.?!])\s+/)).filter((s) => standard.test(s) && rivals.some((r) => s.includes(r) && s.indexOf(r) < s.search(standard)));
  ok(`${path}: no sentence that names a competitor's trial length goes through the swap`, mixed.length === 0, mixed[0]);
}
const comparison = read("shared/components/marketing/ComparisonPage.tsx");
ok("the comparison table swaps only our column (desktop)", comparison.includes("{index === ALTAIR_COLUMN ? altairWords(cell) : cell}"));
ok("the comparison table swaps only our column (phone)", comparison.includes("{columnIndex === ALTAIR_COLUMN ? altairWords(row.cells[columnIndex]) : row.cells[columnIndex]}"));
ok("the invoicing page's small table swaps only our column", read("shared/components/marketing/software/SoftwareLandingPage.tsx").includes("{index === ALTAIR_COLUMN ? <OfferWords text={cell} days={trialDays} /> : cell}"));
ok("our column is the first one", ALTAIR_COLUMN === 0 && COMPARISON_PAGE_PATHS.every((p) => getComparisonPage(p).table.columns[0] === "Altair"));

// ---- search-result text
const descriptions = [{ path: "/pricing", text: PRICING_META.description }, ...LANDING_PAGES.map((p) => ({ path: p.path, text: p.description }))];
for (const { path, text } of descriptions) {
  const open = offerSearchWords(text, offer, days);
  ok(`${path}: the description reads the offer's length while it is open`, !standard.test(open), open);
  ok(`${path}: with no offer the description is as written`, offerSearchWords(text, null, days) === text);
  if (standard.test(text)) ok(`${path}: the open description names the last day`, open.includes("6 months free by March 31"), open);
  ok(`${path}: the open description is ${open.length} characters, 160 at most`, open.length <= 160, open);
}
for (const page of LANDING_PAGES) {
  const meta = softwarePageMetadata(page.path, offer);
  ok(`${page.path}: the link preview carries the same description`, meta.description === meta.openGraph?.description && meta.description === offerSearchWords(page.description, offer, days));
}
ok("at least three descriptions name the trial (this check is looking at something)", descriptions.filter((d) => standard.test(d.text)).length >= 3);

// ---- the product's structured data
const closedNote = offerTrialNote(null, days);
const openNote = offerTrialNote(offer, days);
ok("no offer: the standard trial", closedNote === `${days}-day free trial. No credit card required to start.`);
ok("open offer: who, how long, by when, and what comes after", openNote === `6 months free for the first 25 companies that sign up by March 31; after that, a ${days}-day free trial. No credit card required to start.`, openNote);
const app = JSON.stringify(buildSoftwareApplicationStructuredData(offer));
ok("every plan in the product data carries the open offer", (app.match(/6 months free for the first 25 companies/g) ?? []).length >= 3);
ok("with no offer the product data is unchanged", JSON.stringify(buildSoftwareApplicationStructuredData()) === JSON.stringify(buildSoftwareApplicationStructuredData(null)) && !JSON.stringify(buildSoftwareApplicationStructuredData()).includes("6 months"));

// ---- every page that prints trial words in its data or its search text reads the offer
const pages = {
  "app/(marketing)/pricing/page.tsx": ["generateMetadata", "buildSoftwareApplicationStructuredData(offer)", "buildFaqPageStructuredData(PRICING_FAQ, offer)"],
  "app/(marketing)/hvac-software/page.tsx": ["generateMetadata", "buildSoftwareApplicationStructuredData(offer)", "buildFaqPageStructuredData(CONTENT.faq, offer)"],
  "app/(marketing)/hvac-dispatch-software/page.tsx": ["generateMetadata", "buildSoftwareApplicationStructuredData(offer)", "buildFaqPageStructuredData(CONTENT.faq, offer)"],
  "app/(marketing)/hvac-estimating-software/page.tsx": ["generateMetadata", "buildSoftwareApplicationStructuredData(offer)", "buildFaqPageStructuredData(CONTENT.faq, offer)"],
  "app/(marketing)/hvac-invoicing-software/page.tsx": ["generateMetadata", "buildSoftwareApplicationStructuredData(offer)", "buildFaqPageStructuredData(CONTENT.faq, offer)"],
  "app/(marketing)/hvac-quickbooks-integration/page.tsx": ["generateMetadata", "buildSoftwareApplicationStructuredData(offer)", "buildFaqPageStructuredData(CONTENT.faq, offer)"],
  "app/(marketing)/software/page.tsx": ["buildSoftwareApplicationStructuredData(offer)"],
  "app/(marketing)/how-it-works/page.tsx": ["buildSoftwareApplicationStructuredData(offer)"],
  "app/(marketing)/switch/page.tsx": ["buildFaqPageStructuredData(SWITCH_FAQ, offer)"],
  "app/(marketing)/servicetitan-alternative/page.tsx": ["buildComparisonFaqStructuredData(PAGE, offer)", "<ComparisonPage page={PAGE} offer={offer} />"],
  "app/(marketing)/jobber-housecall-pro-alternatives/page.tsx": ["buildComparisonFaqStructuredData(PAGE, offer)", "<ComparisonPage page={PAGE} offer={offer} />"],
  "app/(marketing)/for-techs/page.tsx": ["buildFaqPageStructuredData(TECH_FAQ, offer)", "<FoundingOfferProvider offer={offer}>", "offer, trialDays);"],
  "app/(marketing)/contact/page.tsx": ["buildFaqPageStructuredData(CONTACT_FAQ, offer)", "<FoundingOfferProvider offer={offer}>"],
  "app/(auth)/signup/page.tsx": ["generateMetadata", "offerLastDay(offer)"],
  "app/llms.txt/route.ts": ["getFoundingOffer()", "offerLastDay(offer)"],
};
for (const [file, needs] of Object.entries(pages)) {
  const source = read(file);
  ok(`${file} reads the offer`, source.includes("getFoundingOffer"));
  for (const need of needs) ok(`${file}: ${need}`, source.includes(need));
  // A page that reads the database's offer has to be rebuilt, or it would keep the day it was built.
  if (file !== "app/(auth)/signup/page.tsx") ok(`${file} is rebuilt every five minutes`, /export const revalidate = 300;/.test(source));
}
ok("no page prints the product data or these lists without the offer", ![...Object.keys(pages)].some((f) => /buildSoftwareApplicationStructuredData\(\)|StructuredData\((PRICING_FAQ|CONTENT\.faq|SWITCH_FAQ|TECH_FAQ|CONTACT_FAQ|PAGE)\)/.test(read(f))));

// ---- no plain "14 days" left where a visitor reads it
const allowed = [
  // Written for the standard trial on purpose: shown only while no offer is open, or swapped where it is printed.
  [/shared\/lib\/site\/landing-pages\.ts$/, /-day free trial/], // descriptions; softwarePageMetadata swaps them
  [/app\/\(auth\)\/signup\/page\.tsx$/, /^const DESCRIPTION|Start your free 14-day trial/], // the description with no offer open
  [/shared\/components\/auth\/LoginMarketingPanel\.tsx$/, /TRIAL_TRUST_TITLE = /], // printed through FreeLength
  [/shared\/components\/marketing\/MarketingFooter\.tsx$/, /label: "Start Your 14-Day Free Trial"/], // printed through TrialButtonLabel
  [/shared\/components\/site\/SitePageArticle\.tsx$/, /Free for 14 days, no credit card\."/], // handed to ProductBand, which prints it through OfferWords
  [/shared\/lib\/site\/switch-page\.ts$/, /"Yes\. The trial is 14 days with no credit card\./], // printed through OfferWords; checked against the catalog above
  // Not our trial.
  [/shared\/lib\/site\/comparison-pages\.ts$/, /cells: \[ALTAIR_TRIAL, "14 days with full access to the Plus plan/], // Jobber's and Housecall Pro's own trials
  [/app\/\(marketing\)\/terms\/page\.tsx$/, /at least 14 days before/], // notice of a terms change
  // What the film says out loud; the transcript has to match the film.
  [/shared\/lib\/site\/commercial-video\.ts$/, /Try it free for 14 days at altair-op\.com/],
];
const wrapped = /<FreeLength>[^<]*<\/FreeLength>|<TrialButtonLabel[^>]*>[^<]*<\/TrialButtonLabel>|<OfferSwitch when="closed">[^<]*<\/OfferSwitch>/g;
const walk = (dir) => readdirSync(dir).flatMap((name) => {
  const p = join(dir, name).replace(/\\/g, "/");
  return statSync(p).isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(p) ? [p] : [];
});
const roots = ["app/(marketing)", "app/(auth)", "app/(articles)", "app/llms.txt", "shared/components/auth", "shared/components/directory", "shared/components/homepage", "shared/components/marketing", "shared/components/pricing", "shared/components/resources", "shared/components/site", "shared/lib/site", "shared/lib/pricing"];
const literal = /\b14[- ]days?\b/i;
const stray = [];
for (const file of roots.flatMap(walk)) {
  // The practice exam and the lesson transcripts are full of other people's "14 days".
  if (/exam-prep|school-transcripts|\/hvac-lab\//.test(file)) continue;
  const source = read(file).replace(/\/\*[\s\S]*?\*\//g, "");
  source.split("\n").forEach((line, i) => {
    if (/^\s*(\/\/|\*)/.test(line)) return;
    const bare = line.replace(wrapped, "").replace(/\/\/.*$/, "");
    if (!literal.test(bare)) return;
    if (allowed.some(([f, l]) => f.test(file) && l.test(line))) return;
    stray.push(`${file}:${i + 1}  ${line.trim().slice(0, 110)}`);
  });
}
ok("no plain \"14 days\" is printed outside the offer's wrappers", stray.length === 0, `\n    ${stray.join("\n    ")}`);

console.log(`Trial wording: ${passed} checks passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
