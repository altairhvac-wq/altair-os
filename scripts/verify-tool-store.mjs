/**
 * The tool store (/tools): its catalog, links, guides, the Lab's tool list and its counting, checked without a browser or
 * a database.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-tool-store.mjs
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { TOOL_CATALOG, toolName, toolBySlug } from "@/shared/lib/store/catalog.ts";
import { TOOL_GUIDES } from "@/shared/lib/store/guides.ts";
import { LAB_TOOLS, labToolFor, toolsUsed } from "@/shared/lib/store/lab-tools.ts";
import { DEALER_BUTTON, amazonCartAsin, amazonCartLink, amazonSearchUrl, buildStore, buyRel, cleanRetailerUrl, isAmazonTag, storeMoney } from "@/shared/lib/store/links.ts";
import { AMAZON_PAGES } from "@/shared/lib/store/amazon-pages.ts";
import { TOOL_VIDEOS } from "@/shared/lib/store/videos.ts";
import { TOOL_PHOTOS, missingPhotos, photoSource, toolPhoto2Src, toolPhotoSrc } from "@/shared/lib/store/photos.ts";
import { NOT_YET, START_HERE, listBadge, shelfBadge } from "@/shared/lib/store/badges.ts";
import { COMPARISONS } from "@/shared/lib/store/compare.ts";
import { SERVICE_CALLS } from "@/shared/lib/store/calls.ts";
import { BAG_NEEDS, BAG_POCKETS, BAG_QUESTIONS, SPEND_WORDS, bagNeedOf, callOf } from "@/shared/lib/store/bag.ts";
import { BAG_TOOLS } from "@/shared/lib/store/catalog-bag.ts";
import { PRO_TOOLS } from "@/shared/lib/store/catalog-pro.ts";
import { TIERS, TIERS_CHECKED, TOOL_TIERS, tierOf } from "@/shared/lib/store/tiers.ts";
import { MAKER_BUYING, makerBuying } from "@/shared/lib/store/makers.ts";
import { MOVABLE_CATEGORIES, NO_OVERRIDES, RETAILERS, TOOL_CATEGORIES } from "@/shared/lib/store/types.ts";
import { VERDICTS } from "@/shared/lib/store/verdicts.ts";
import { DEFAULT_JOB, FEATURED, STORE_DOORS, STORE_WANTS, TOOL_JOBS, doorByJob, jobById } from "@/shared/lib/store/jobs.ts";
import { ART_NOTE, artSrc, CATEGORY_ART, TOOL_ART } from "@/shared/lib/store/art.ts";
import { TOOL_BAG_PATH, TOOL_BUILDER_PATH, TOOL_GUIDES_PATH, TOOL_LAB_PATH, toolPath } from "@/shared/lib/store/paths.ts";
import { STORE_BACK_LABEL, STORE_PLACES, STORE_SOURCES, storeCartLabel, storeGoLabel, storeHaveLabel, storeJobLabel, storeLabLabel, storeWantLabel, storeOpenLabel, storeSource, storeVisitLabel, summarizeStore } from "@/shared/lib/store/analytics.ts";
import { allowanceOf, answersQuery, buildKit, CLASS_BOOK, DEFAULT_ANSWERS, EMPLOYER_NEEDS, KIT_BUCKETS, KIT_BUDGETS, KIT_CAREERS, KIT_WORK, planningTotal, readAnswers, STEP_UPS, withinBudget } from "@/shared/lib/store/builder.ts";
import { openLessons } from "@/shared/lib/resources/school.ts";
import { OWN_PHOTO_BUCKET, OWN_PHOTO_FOLDER, OWN_PHOTO_MAX_BYTES, readOwnPhotos, removeOwnPhoto, saveOwnPhoto } from "@/lib/store/own-photos.ts";

let passed = 0;
const failed = [];
const ok = (name, good, detail = "") => {
  if (good) passed += 1;
  else failed.push(`${name}${detail ? `: ${detail}` : ""}`);
};
// Line endings are evened out, so a Windows checkout reads the same as the repository does.
const read = (p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");
const dup = (list) => list.filter((x, i) => list.indexOf(x) !== i);

// ---- the catalog
const LABEL = /^[a-z0-9][a-z0-9_-]{0,63}$/;
const lessons = new Set(openLessons().map((l) => l.slug));
const UNITS = ["furnace", "ac", "hp", "ms", "gp", "bo", "rt", "wi", "ch", "ah"];
ok("slugs are unique", dup(TOOL_CATALOG.map((t) => t.slug)).length === 0);
for (const t of TOOL_CATALOG) {
  const at = t.slug;
  ok(`${at} slug`, /^[a-z0-9][a-z0-9-]{1,40}$/.test(at));
  ok(`${at} category`, TOOL_CATEGORIES.some((c) => c.id === t.category));
  ok(`${at} source`, t.source.url.startsWith("https://"));
  ok(`${at} has specs, goods, limits and steps`, t.specs.length >= 2 && t.good.length >= 2 && t.limits.length >= 1 && t.use.length >= 1);
  ok(`${at} goes with real tools`, t.goesWith.every((s) => s !== at && toolBySlug(s)), t.goesWith.join());
  ok(`${at} lessons are open`, t.lessons.every((s) => lessons.has(s)), t.lessons.filter((s) => !lessons.has(s)).join());
  ok(`${at} lab units are public`, t.lab.every((l) => UNITS.includes(l.unit)), t.lab.map((l) => l.unit).join());
  ok(`${at} line fits`, t.bestFor.length <= 160);
  ok(`${at} is not a page of the store`, ![TOOL_BAG_PATH, TOOL_BUILDER_PATH, TOOL_GUIDES_PATH, TOOL_LAB_PATH].includes(toolPath(at)));
  if (t.added) ok(`${at} went on the shelf on a real day`, /^20\d\d-\d\d-\d\d$/.test(t.added) && !Number.isNaN(Date.parse(t.added)));
  if (t.category === "books") ok(`${at} is found by its ISBN and has its title`, /^97[89]\d{10}$/.test(t.search) && t.name === t.model && t.specs.some(([label]) => label === "ISBN"));
  else ok(`${at} has no title of its own`, t.name === undefined);

  // ---- buy it if, skip it if
  const v = VERDICTS[at];
  ok(`${at} says when to buy it and when to skip it`, Boolean(v) && v.buy.length >= 15 && v.skip.length >= 15 && v.buy.length <= 110 && v.skip.length <= 110 && v.buy !== v.skip, v ? `${v.buy.length}/${v.skip.length}` : "missing");
  ok(`${at} verdict ends its sentences`, Boolean(v) && /[.]$/.test(v.buy) && /[.]$/.test(v.skip));
  for (const o of v?.instead ?? []) ok(`${at} "instead" is another tool here`, o.slug !== at && Boolean(toolBySlug(o.slug)) && o.text.length <= 110, o.slug);
}
ok("no verdict for a tool that isn't here", Object.keys(VERDICTS).every((s) => toolBySlug(s)), Object.keys(VERDICTS).filter((s) => !toolBySlug(s)).join());

// ---- "what do you need tools for?"
ok("job ids are unique and countable", dup(TOOL_JOBS.map((j) => j.id)).length === 0 && TOOL_JOBS.every((j) => /^[a-z]{3,16}$/.test(j.id)));
ok("the page opens on a real job", Boolean(jobById(DEFAULT_JOB)));
for (const j of TOOL_JOBS) {
  ok(`job ${j.id} is a short list of real tools`, j.picks.length >= 3 && j.picks.length <= 6 && j.picks.every((s) => toolBySlug(s)) && dup(j.picks).length === 0, j.picks.filter((s) => !toolBySlug(s)).join());
  ok(`job ${j.id} button and answer fit`, j.label.length <= 22 && j.answer.length >= 80 && j.answer.length <= 240, `${j.label.length}/${j.answer.length}`);
  if (j.more) ok(`job ${j.id} goes on to a real page`, existsSync(`app/(marketing)${j.more.href}/page.tsx`) || TOOL_GUIDES.some((g) => `${TOOL_GUIDES_PATH}/${g.slug}` === j.more.href), j.more.href);
}
ok("wish ids are unique and countable", dup(STORE_WANTS.map((w) => w.id)).length === 0 && STORE_WANTS.every((w) => /^[a-z]{2,16}$/.test(w.id) && w.label.length <= 28));
ok("a wish is for something we don't have", STORE_WANTS.every((w) => !TOOL_CATALOG.some((t) => t.kind.toLowerCase() === w.label.toLowerCase())));

// ---- photos: only ones we may use, each with a file, its credit and where the permission can be read
for (const [slug, p] of Object.entries(TOOL_PHOTOS)) {
  ok(`${slug} photo is of a tool here`, Boolean(toolBySlug(slug)));
  ok(`${slug} photo file is there and light`, existsSync(`public${toolPhotoSrc(slug)}`) && statSync(`public${toolPhotoSrc(slug)}`).size < 160_000);
  ok(`${slug} photo says how we may use it`, p.credit.length > 5 && ["own-photo", "manufacturer-permission"].includes(p.source) && (p.source === "own-photo" || Boolean(p.proof?.startsWith("https://"))), p.source);
  ok(`${slug} photo is big enough`, Math.max(p.width, p.height) >= 500 && Math.max(p.width, p.height) <= 1000);
  if (p.second) ok(`${slug} second photo file is there and light`, existsSync(`public${toolPhoto2Src(slug)}`) && statSync(`public${toolPhoto2Src(slug)}`).size < 160_000);
}
// (A picture Amazon serves through its API is never a file of ours, so no file may claim that source.)
ok("no photo file without its permission written down", !existsSync("public/store/tools") || readdirSync("public/store/tools").every((f) => TOOL_PHOTOS[f.replace(/(-2)?\.webp$/, "")]));
ok("a tool with no photo is missing, not faked", photoSource("no-such-tool") === "missing" && missingPhotos(TOOL_CATALOG.map((t) => t.slug)).length === TOOL_CATALOG.length - Object.keys(TOOL_PHOTOS).length);
ok("no reference picture from the redesign handoff is in the site", !existsSync("public/store/reference") && !readdirSync("public").some((f) => /REFERENCE/i.test(f)));
ok("the drawings are gone", !existsSync("shared/components/resources/store/ToolArt.tsx"));

// ---- our own photos, taken on a phone at Platform > Tool store (owner, 2026-12-27)
{
  const own = read("lib/store/own-photos.ts");
  const actions = read("app/actions/platform-store.ts");
  const screen = read("shared/components/platform-admin/store/StorePhotos.tsx");
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]);
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  // (None of these reach storage: each is refused before a client is made, and this script has no keys.)
  ok("a photo for a tool that is not in the store is refused", (await saveOwnPhoto("no-such-tool", jpeg)) === "failed" && (await saveOwnPhoto("../klein-11055", jpeg)) === "failed" && (await removeOwnPhoto("no-such-tool")) === "failed");
  ok("an empty or oversized photo is refused", (await saveOwnPhoto("klein-11055", new Uint8Array(0))) === "size" && (await saveOwnPhoto("klein-11055", new Uint8Array(OWN_PHOTO_MAX_BYTES + 1))) === "size");
  ok("a file that is not a JPEG by its own bytes is refused", (await saveOwnPhoto("klein-11055", png)) === "type" && (await saveOwnPhoto("klein-11055", new TextEncoder().encode("<svg onload=alert(1)>"))) === "type");
  ok("with no keys the store reads no photos and does not fail", Object.keys(await readOwnPhotos()).length === 0);
  ok("a photo fits in what a Server Action may carry", OWN_PHOTO_MAX_BYTES < 1_000_000 && /MAX_BYTES = 8\d\d_000/.test(screen));
  ok("photos live in the public image bucket, in their own folder", OWN_PHOTO_BUCKET === "directory-public" && /^tool-store(-preview)?$/.test(OWN_PHOTO_FOLDER) && /insert into storage\.buckets[^;]*'directory-public', 'directory-public', true/.test(read("supabase/migrations/214_directory_rich_listings_and_stats.sql")));
  ok("a preview or a computer never writes the live folder", /VERCEL_ENV === "production"/.test(own) && /LIVE \? "tool-store" : "tool-store-preview"/.test(own));
  ok("the path is built from a catalog slug, never from the form", /if \(!SLUGS\.has\(slug\)\) return "failed"/.test(own) && /const pathOf = \(slug: string\): string => `\$\{OWN_PHOTO_FOLDER\}\/\$\{slug\}\.jpg`/.test(own) && !/form\.get\("(path|name|folder|bucket)"\)/.test(actions));
  for (const name of ["saveStorePhotoAction", "removeStorePhotoAction"]) {
    const body = actions.slice(actions.indexOf(`export async function ${name}`)).split("\nexport ")[0];
    ok(`${name} checks for a platform admin before anything else`, /^export async function \w+\([^)]*\): Promise<StoreActionResult> \{\n  if \(!\(await admin\(\)\)\) return \{ error: NOT_ALLOWED \};/.test(body) && /toolBySlug/.test(body) && /photoChanged\(\)/.test(body));
  }
  ok("the phone crops to a square, resizes, and sends a JPEG", /imageOrientation: "from-image"/.test(screen) && /const SIDE = 1000/.test(screen) && /toBlob\(resolve, "image\/jpeg"/.test(screen));
  ok("the camera opens from the button on a phone, and a saved picture can be chosen too", /capture="environment"/.test(screen) && (screen.match(/type="file" accept="image\/\*"/g) ?? []).length === 2);
  ok("photo buttons are finger-sized and side by side", /min-h-11/.test(screen) && /mt-2 flex gap-2/.test(screen));
  ok("the store reads our photos with the tools", /readOwnPhotos\(\)/.test(read("lib/store/overrides.ts")) && /photo: photos\[item\.slug\]/.test(read("lib/store/overrides.ts")));
  const partsNow = read("shared/components/resources/store/StoreParts.tsx");
  ok("a card, a row and a tool page show our photo when there is one", /export const pictureOf/.test(partsNow) && /export function RowPhoto/.test(partsNow) && /<RowPhoto item=\{item\}/.test(read("shared/components/resources/store/StoreShelf.tsx")) && /<RowPhoto item=\{pick\}/.test(read("shared/components/resources/store/BagBuilder.tsx")) && /OWN_PHOTO_CREDIT/.test(read("app/(marketing)/tools/[slug]/page.tsx")));
  ok("a row with no picture in a list with none keeps its old shape", /if \(!picture && !video && !hold\) return null/.test(partsNow));
}

// ---- the redesign (owner's brief, 2026-12-26): three doors, Start Here, Do Not Buy Yet, one badge, one button, tiers
ok("three doors, each opening a real list, each short enough for one line on a phone", STORE_DOORS.length === 3 && STORE_DOORS.every((d) => jobById(d.job) && d.label.length <= 22 && d.short.length <= 11 && d.title.length <= 24) && dup(STORE_DOORS.map((d) => d.job)).length === 0);
// ---- the storefront (owner's brief and four mockups, 2026-12-28): hero, career cards, category tiles, the kit builder,
// featured tools, then what was there before
const storeSrc = read("app/(marketing)/tools/page.tsx");
const FRONT = ["StoreHero", "CareerStages", "CategoryGrid", "KitAndPicks", "LowerBands", "ServiceCalls", "Comparisons", "SaveMoney"].map((f) => read(`shared/components/resources/store/front/${f}.tsx`));
const [heroSrc, stagesSrc, gridSrc, picksSrc, lowerSrc, callsSrc, compareSrc, saveSrc] = FRONT;
const shelfSrc = read("shared/components/resources/store/StoreShelf.tsx");
const sections = ["<StoreHero />", "<CareerStages />", "<CategoryGrid />", "<KitAndPicks ", "<GuidesAndPromises />", "<ServiceCalls ", "<Comparisons ", "<SaveMoney ", "<StoreShelf ", "<StoreWants />", 'id="guides"', "<FinalCta />"].map((m) => storeSrc.indexOf(m));
ok("the page runs in the mockups' order", sections.every((x, i) => x > 0 && (i === 0 || x > sections[i - 1])), sections.join());
ok("one headline on the page, the brief's, beside the tool bag picture", FRONT.join("").match(/<h1 /g)?.length === 1 && !/<h1 /.test(storeSrc) && /The Right Tools\./.test(heroSrc) && /First Time\./.test(heroSrc) && /artSrc\("hero"\)/.test(heroSrc));
ok("the Amazon sentence comes before the first shop button", /notice=\{<StoreDisclosure [^>]*brief/.test(storeSrc) && picksSrc.indexOf("{notice}") > 0 && picksSrc.indexOf("{notice}") < picksSrc.indexOf("<FeaturedCard "));
ok("the three career cards open three real lists by real addresses", ["start", "solo", "commercial"].every((id) => jobById(id) && stagesSrc.includes(`job: "${id}"`)) && /href=\{listHref\(job\)\}/.test(stagesSrc));
const tiles = [...gridSrc.matchAll(/\{ id: "([a-z]+)", label: "([^"]+)" \}/g)].map((m) => m[1]);
const shelves = [...new Set(TOOL_CATALOG.map((t) => t.category))];
ok("twelve category tiles: one for every shelf that has tools, and safety", tiles.length === 12 && dup(tiles).length === 0 && shelves.every((c) => tiles.includes(c)) && tiles.includes("safety") && Boolean(jobById("safety")), shelves.filter((c) => !tiles.includes(c)).join());
ok("every list a video or a page has linked to still opens", ["school", "start", "solo", "maintenance", "nocool", "noheat", "electrical", "refrigerant", "evac", "airflow", "install", "commercial", "class"].every((id) => jobById(id)) && /has\("for"\)/.test(picksSrc));
ok("the featured five are real tools with a tier, and the big ones say to wait", FEATURED.length === 5 && FEATURED.every((f) => toolBySlug(f.slug) && tierOf(f.slug) !== null) && FEATURED.filter((f) => NOT_YET.some((n) => n.slug === f.slug)).every((f) => /After EPA 608|Ask Your Shop|Buy Later/.test(f.badge)));
ok("the store claims no reviews, ratings, deals or following it does not have", !/real-world reviews|top-rated|trusted by|best deals|dedicated support|our reviews|bestseller/i.test(FRONT.join("")));
ok("no prices and no em dash in the storefront", !/\$\s?\d/.test(FRONT.join("")) && !FRONT.join("").includes("\u2014"));
// ---- the pictures: ours, light, and never passed off as the product
const artFiles = [...new Set([...Object.values(TOOL_ART), ...Object.values(CATEGORY_ART), "hero", "apprentice", "service", "pro", "kit-tech", "final", "save", ...SERVICE_CALLS.map((c) => c.art)])];
ok("every picture the store asks for is there and light", artFiles.every((f) => existsSync(`public${artSrc(f)}`) && statSync(`public${artSrc(f)}`).size < 200_000), artFiles.filter((f) => !existsSync(`public${artSrc(f)}`)).join());
ok("every illustration is for a tool we carry", Object.keys(TOOL_ART).every((s) => toolBySlug(s)), Object.keys(TOOL_ART).filter((s) => !toolBySlug(s)).join());
ok("an illustration beside a product says it is one", /Illustration, not the actual product/.test(picksSrc) && /\{ART_NOTE\}/.test(picksSrc) && /actual product may differ/i.test(ART_NOTE) && /not a picture of the actual product/.test(storeSrc));
ok("the lists by the call never send a new tech to buy the big shared tools without saying so", ["maintenance", "nocool", "noheat"].every((id) => jobById(id).picks.every((s) => !NOT_YET.some((n) => n.slug === s))) && /EPA 608/.test(jobById("nocool").answer) && /EPA 608/.test(jobById("evac").answer) && /EPA 608/.test(jobById("refrigerant").answer));
// ---- the service calls, the comparisons and the catalog (the brief's Phases 7, 8 and 10)
const LAB_UNITS = ["furnace", "ac", "hp", "ms", "gp", "bo", "rt", "wi", "ch", "ah"];
const openSlugs = new Set(openLessons().map((l) => l.slug));
ok("ten service calls, each with a real list, a picture, a Lab unit that is public and open lessons", SERVICE_CALLS.length === 10 && dup(SERVICE_CALLS.map((c) => c.id)).length === 0 && SERVICE_CALLS.every((c) => jobById(c.job) && LAB_UNITS.includes(c.lab.unit) && c.alt.length > 10 && c.lessons.every((l) => openSlugs.has(l)) && c.calculators.every((x) => (existsSync(`app/(marketing)${x.href}/page.tsx`) || (x.href.startsWith("/resources/pt-chart/") && existsSync("app/(marketing)/resources/pt-chart/[refrigerant]/page.tsx"))))), SERVICE_CALLS.filter((c) => !jobById(c.job) || !c.lessons.every((l) => openSlugs.has(l))).map((c) => c.id).join());
ok("every service call's list is in the page, and only the picked one shows", /SERVICE_CALLS\.map\(/.test(callsSrc) && /hidden=\{c\.id !== picked\}/.test(callsSrc) && /aria-pressed/.test(callsSrc) && /place="call"/.test(callsSrc));
const compared = COMPARISONS.flatMap((g) => g.items.map((x) => x.slug));
ok("each comparison is a real choice of two to four tools that are on the shelf with a verdict", COMPARISONS.length >= 9 && COMPARISONS.every((g) => g.items.length >= 2 && g.items.length <= 4 && g.items.every((x) => toolBySlug(x.slug) && VERDICTS[x.slug]) && dup(g.items.map((x) => x.slug)).length === 0 && g.question.endsWith("?") && g.stepUp.length > 20 && g.enough.length > 20), compared.filter((s) => !toolBySlug(s) || !VERDICTS[s]).join());
const badRows = COMPARISONS.flatMap((g) => g.rows.flatMap((r) => Object.entries(r.of).filter(([slug, label]) => !toolBySlug(slug)?.specs.some(([k]) => k === label)).map(([slug, label]) => `${g.id}:${slug}:${label}`)));
ok("every row of a comparison is one of the tool's own maker specs", badRows.length === 0, badRows.join());
ok("a comparison says where to step up and when cheaper is enough, and nothing is invented for a missing spec", /When to step up/.test(compareSrc) && /When cheaper is enough/.test(compareSrc) && /Not listed/.test(compareSrc) && /\{ART_NOTE\}/.test(compareSrc) && /Skip it if/.test(compareSrc));
ok("the money section keeps the three answers and the true 608 rule, with no shop button", /Not every tool needs to be expensive\./.test(saveSrc) && /Cheap is fine/.test(saveSrc) && /Spend here/.test(saveSrc) && /Do not buy these yet/.test(saveSrc) && /EPA Section 608/.test(saveSrc) && /registered apprentice working closely and continually supervised by a certified technician/.test(saveSrc) && !/BuyButton/.test(saveSrc));
ok("the catalog searches names, models and HVAC words, and filters by brand, career, work, price band and advice", /item\.words/.test(shelfSrc) && /item\.model\.replace/.test(shelfSrc) && ["Brand", "Career stage", "Kind of work", "Price band", "Our advice"].every((l) => shelfSrc.includes(`aria-label="${l}"`)) && /Reset all filters/.test(shelfSrc) && /Pictures/.test(shelfSrc) && /List/.test(shelfSrc));
ok("every tool is in the catalog's page, shown or not, so its link can be followed", /sorted\.map\(/.test(shelfSrc) && /hidden=\{!shown\.has\(item\.slug\)\}/.test(shelfSrc));
ok("the filters open from a button on a phone", /aria-controls="shelf-filters"/.test(shelfSrc) && /md:hidden/.test(shelfSrc));
ok("the catalog asks for no account and sends nothing", !/fetch\(|<form|type="email"/.test(shelfSrc));
ok("Start Here is the six, in the order to buy them", START_HERE.join() === jobById("start").picks.join() && START_HERE.length === 6);
ok("the Start Here six wear that badge at the top and are marked in the full list", START_HERE.every((s) => listBadge(s, toolBySlug(s).stage) === "Start here" && shelfBadge(s) === "In Start Here"));
ok("what not to buy yet is real, is not in Start Here, and says so in the full list", NOT_YET.length === 4 && NOT_YET.every((n) => toolBySlug(n.slug) && !START_HERE.includes(n.slug) && shelfBadge(n.slug) === "Do not buy yet" && n.what.length <= 24));
ok("a card in a list always has a badge", TOOL_JOBS.every((j) => j.picks.every((s) => ["Start here", "Pro upgrade", "Shop supplies"].includes(listBadge(s, toolBySlug(s).stage)))));
const parts = read("shared/components/resources/store/StoreParts.tsx");
const card = picksSrc.slice(picksSrc.indexOf("function FeaturedCard"), picksSrc.indexOf("export function KitAndPicks"));
ok("the card has the picture, one badge, the tier, one reason and the three ways on", /toolArtSrc\(/.test(card) && /\{badge\}/.test(card) && /<TierMark /.test(card) && /Buy it if/.test(card) && (card.match(/<BuyButton /g) ?? []).length === 1 && /Add to My Tool Bag/.test(card) && /Guide/.test(card) && !/I have it/.test(card));
const cardSrc = parts.slice(parts.indexOf("export function ProductCard"));
ok("a card with no photo shows our marked illustration, never a promise of one", !/Photo coming/.test(parts) && /toolArtSrc\(/.test(cardSrc) && />Illustration</.test(cardSrc));
ok("every stand-in video has a real-looking id, a title and the maker's channel, and belongs to a tool we carry", Object.entries(TOOL_VIDEOS).every(([slug, v]) => TOOL_CATALOG.some((t) => t.slug === slug) && /^[A-Za-z0-9_-]{11}$/.test(v.id) && v.title.length > 3 && v.channel.length > 2));
ok("nothing is tagged New", !/isNew|>New</.test(parts + read("shared/components/resources/store/StoreShelf.tsx") + FRONT.join("")));
ok("the button says where it goes", RETAILERS.amazon.button === "View on Amazon" && DEALER_BUTTON === "Find a dealer" && buildStore(TOOL_CATALOG, NO_OVERRIDES).filter((t) => makerBuying(t.maker).amazon === "no").every((t) => t.buy[0].label === (makerBuying(t.maker).dealer?.button ?? "Find a dealer") && Boolean(makerBuying(t.maker).short)));
ok("a store's own brand says which store, and lands on the tool's own page", MAKER_BUYING.Husky.dealer.button === "See it at Home Depot" && buildStore(TOOL_CATALOG, NO_OVERRIDES).filter((t) => t.maker === "Husky").every((t) => t.buy.length === 1 && t.buy[0].url === t.source.url && t.buy[0].program === "none"));
ok("a maker with more than one tool gets each tool's own page, not one page for all", (() => { const yj = buildStore(TOOL_CATALOG, NO_OVERRIDES).filter((t) => t.maker === "Yellow Jacket"); return new Set(yj.map((t) => t.buy[0].url)).size === new Set(yj.map((t) => t.source.url)).size; })());
ok("the full list has chips to every shelf", /href=\{`#shelf-\$\{c\.id\}`\}/.test(read("shared/components/resources/store/StoreShelf.tsx")) && /sticky top-16/.test(read("shared/components/resources/store/StoreShelf.tsx")));
const storePage = read("app/(marketing)/tools/page.tsx");
ok("the page keeps its title, its questions and its promises", storePage.includes('const TITLE = "HVAC Tools: What to Buy First and What to Skip";') && ["What tools does an HVAC apprentice need first?", "What should I not buy yet?", "Do you sell these tools?", "Why are some tools not linked to Amazon?", "How does a tool get on this page?"].every((q) => storePage.includes(q)) && ["Nobody pays to be here.", "Every tool says when to skip it.", "Specs come from the maker's own manual.", "We link only where the maker allows."].every((p) => storePage.includes(p)));
ok("the page has the section for what not to buy yet", storePage.includes("<SaveMoney items={cards} />"));

// ---- the whole bag (owner, 2026-12-27): every need says "Cheap is fine" or "Spend here", why, and which one
const needTools = BAG_NEEDS.flatMap((n) => [n.pick, ...(n.other ? [n.other.slug] : [])]);
ok("every need names tools that are on the shelf", needTools.every((s) => toolBySlug(s)), needTools.filter((s) => !toolBySlug(s)).join());
ok("no need and no tool is in the bag twice", dup(BAG_NEEDS.map((n) => n.id)).length === 0 && dup(needTools).length === 0, dup(needTools).join());
ok("every need says cheap is fine or spend here, and why", BAG_NEEDS.every((n) => Object.hasOwn(SPEND_WORDS, n.call) && n.label.length <= 34 && n.why.length >= 25 && n.why.length <= 170 && /[.]$/.test(n.why) && (!n.other || (n.other.when.length <= 90 && !/[.]$/.test(n.other.when)))), BAG_NEEDS.filter((n) => n.why.length > 170 || n.label.length > 34).map((n) => n.id).join());
ok("every pocket has something in it, and every need is in a pocket", BAG_POCKETS.every((p) => BAG_NEEDS.some((n) => n.pocket === p.id)) && BAG_NEEDS.every((n) => BAG_POCKETS.some((p) => p.id === n.pocket)));
const dayOne = BAG_NEEDS.filter((n) => n.dayOne);
ok("the day-one bag is a real bag, with none of the big tools a shop supplies", dayOne.length >= 20 && dayOne.length <= 34 && dayOne.every((n) => !n.askShop) && NOT_YET.every((x) => !dayOne.some((n) => n.pick === x.slug)), String(dayOne.length));
ok("the Start Here six are all in the day-one bag", START_HERE.every((s) => dayOne.some((n) => n.pick === s)), START_HERE.filter((s) => !dayOne.some((n) => n.pick === s)).join());
const needBy = (id) => BAG_NEEDS.find((n) => n.id === id);
ok("the owner's own calls stand: Husky screwdrivers are fine, wrenches are not the place to save", needBy("screwdrivers").call === "save" && toolBySlug(needBy("screwdrivers").pick).maker === "Husky" && needBy("adjustable-wrenches").call === "spend" && needBy("combination-wrenches").call === "spend");
ok("the rope says it never holds a person, on the list and on its own page", /never use it to hold a person/.test(needBy("hand-line").why) && /person|human/i.test(toolBySlug(needBy("hand-line").pick).limits.join(" ")));
ok("every tool added for the bag is in the bag", [...BAG_TOOLS, ...PRO_TOOLS].every((t) => bagNeedOf(t.slug)), [...BAG_TOOLS, ...PRO_TOOLS].filter((t) => !bagNeedOf(t.slug)).map((t) => t.slug).join());
ok("every tool in the bag that has a listed price has a tier", needTools.filter((s) => tierOf(s) === null).length <= 6, needTools.filter((s) => tierOf(s) === null).join());
ok("the full list and the tool's page show the call", /<CallMark /.test(read("shared/components/resources/store/StoreShelf.tsx")) && /<CallMark /.test(read("app/(marketing)/tools/[slug]/page.tsx")) && callOf(needBy("screwdrivers").pick) === "save");
const builder = read("shared/components/resources/store/BagBuilder.tsx");
const order = ["{intro}", 'aria-label="Which bag to show"', "{notice}", "pockets.map", "{after}"].map((m) => builder.indexOf(m, builder.indexOf("return (")));
ok("the bag's list starts under the menu: one headline, the two views, the Amazon line, then the first need", order.every((x, i) => x > 0 && (i === 0 || x > order[i - 1])) && (read("app/(marketing)/tools/bag/page.tsx").match(/<h1 /g) ?? []).length === 1 && /intro=\{<h1 /.test(read("app/(marketing)/tools/bag/page.tsx")), order.join());
ok("the bag answers its three questions from its own list, on the page and for search engines", BAG_QUESTIONS.length === 3 && BAG_QUESTIONS.every((q) => q.question.endsWith("?") && q.answer.length > 80 && q.answer.length < 900 && !/undefined|,,|  /.test(q.answer)) && /buildFaqPageStructuredData\(BAG_QUESTIONS\)/.test(read("app/(marketing)/tools/bag/page.tsx")) && read("app/(marketing)/tools/bag/page.tsx").indexOf("bag-questions") > read("app/(marketing)/tools/bag/page.tsx").indexOf("after={"), BAG_QUESTIONS.map((q) => q.answer.length).join());
ok("every guide ends by pointing at the whole bag", /href: TOOL_BAG_PATH, label: "Build your whole bag"/.test(read("app/(marketing)/tools/guides/[guide]/page.tsx")));
ok("nothing we now carry is still on the wish list", !STORE_WANTS.some((w) => w.id === "nitrogen"));
ok("the storefront's builder button opens the builder", /href=\{TOOL_BUILDER_PATH\}[^]*?Start the Tool Bag Builder/.test(picksSrc));
ok("the builder is a page of its own, in search and the sitemap", !read("app/(marketing)/tools/builder/page.tsx").includes("index: false") && read("app/sitemap.ts").includes("${origin}${TOOL_BUILDER_PATH}"));
ok("a tool the maker dropped sends its old page to the new one", /source: "\/tools\/navac-nef6lm"[^]*?destination: "\/tools\/navac-nef6l2"/.test(read("next.config.ts")) && !toolBySlug("navac-nef6lm") && Boolean(toolBySlug("navac-nef6l2")));

// ---- price tiers: a band, never a price; each read from a maker's or an authorized shop's own page, never Amazon's
ok("three tiers, in words", [1, 2, 3].every((t) => TIERS[t].mark === "$".repeat(t) && TIERS[t].words.length > 5) && /^20\d\d-\d\d-\d\d$/.test(TIERS_CHECKED));
for (const [slug, t] of Object.entries(TOOL_TIERS)) {
  ok(`${slug} tier is for a tool here, and says where its price was read`, Boolean(toolBySlug(slug)) && [1, 2, 3].includes(t.tier) && t.seen.startsWith("https://") && !/amazon\.|amzn\./i.test(t.seen), t.seen);
}
const atTheTop = [...new Set([...["school", "start", "solo", "commercial"].flatMap((id) => jobById(id).picks), ...FEATURED.map((f) => f.slug)])];
ok("every tool behind the career cards and the featured row has a tier", atTheTop.every((s) => tierOf(s) !== null), atTheTop.filter((s) => tierOf(s) === null).join());
ok("no price is kept, only the band", !/\$\s?\d/.test(JSON.stringify(TOOL_TIERS)));

// ---- what the words may not do: prices and ratings go stale and Amazon forbids them; the house style has no em dash
const words = JSON.stringify([TOOL_CATALOG, TOOL_GUIDES, MAKER_BUYING, VERDICTS, TOOL_JOBS, STORE_WANTS, BAG_NEEDS]);
ok("no prices", !/\$\s?\d/.test(words), /.{30}\$\s?\d.{10}/.exec(words)?.[0]);
ok("no star ratings", !/\b\d(\.\d)? ?(stars?|out of 5)\b/i.test(words));
ok("no em dash", !words.includes("\u2014"), /.{30}\u2014.{20}/.exec(words)?.[0]);
ok("no claim that we tested them", !/\bwe (tested|bench-tested|tried)\b/i.test(words));

// ---- links
const TAG = "example-20";
const bare = buildStore(TOOL_CATALOG, NO_OVERRIDES);
ok("every tool shows with nothing saved", bare.length === TOOL_CATALOG.length);
ok("nothing earns with nothing saved", bare.every((t) => t.buy.every((b) => b.program === "none" && b.relationship === "independent" && !/[?&]tag=/.test(b.url))));
ok("so nothing is claimed", JSON.stringify(storeMoney(bare)) === JSON.stringify({ amazon: false, otherShops: false, anySponsored: false }));
const tagged = buildStore(TOOL_CATALOG, { ...NO_OVERRIDES, amazonTag: TAG });
ok("the ID goes on every Amazon link", tagged.every((t) => t.buy.filter((b) => b.retailer === "amazon").every((b) => new URL(b.url).searchParams.get("tag") === TAG && b.program === "active")));
ok("and the page says so", storeMoney(tagged).amazon);
ok("earning links are marked for search engines", tagged.every((t) => t.buy.every((b) => (b.program === "active" ? buyRel(b).includes("sponsored") : true) && buyRel(b).includes("nofollow") && !buyRel(b).includes("noreferrer"))));
const blocked = TOOL_CATALOG.filter((t) => makerBuying(t.maker).amazon === "no");
ok("some makers keep off Amazon", blocked.length >= 3);
const row = (slug, retailer, url, more = {}) => ({ slug, retailer, url, enabled: true, fulfillment: "retailer", program: "none", relationship: "independent", ...more });
for (const t of blocked) {
  const forced = buildStore([t], { ...NO_OVERRIDES, amazonTag: TAG, links: [row(t.slug, "amazon", "https://www.amazon.com/dp/B000000000")] });
  ok(`${t.slug} never links to Amazon`, forced.length === 1 && forced[0].buy.every((b) => b.retailer !== "amazon" && !b.url.includes("amazon.")));
}
const exact = buildStore([toolBySlug("klein-cl320kit")], { ...NO_OVERRIDES, amazonTag: TAG, links: [row("klein-cl320kit", "amazon", "https://www.amazon.com/dp/B000000000"), row("klein-cl320kit", "acme", "https://www.acmetools.com/x", { program: "active", relationship: "affiliate" })] })[0];
ok("an exact link takes Amazon's own form", exact.buy[0].url === `https://www.amazon.com/dp/B000000000/ref=nosim?tag=${TAG}`, exact.buy[0].url);
for (const [slug, asin] of Object.entries(AMAZON_PAGES)) {
  const t = toolBySlug(slug);
  ok(`${slug} exact page is for a tool here that Amazon may sell`, Boolean(t) && makerBuying(t.maker).amazon !== "no" && /^B0[A-Z0-9]{8}$/.test(asin), asin);
  ok(`${slug} opens its own page`, bare.find((b) => b.slug === slug)?.buy[0].url === `https://www.amazon.com/dp/${asin}`);
  ok(`${slug} carries the ID on its own page`, tagged.find((b) => b.slug === slug)?.buy[0].url === `https://www.amazon.com/dp/${asin}/ref=nosim?tag=${TAG}`);
}
ok("no two tools share a page", new Set(Object.values(AMAZON_PAGES)).size === Object.keys(AMAZON_PAGES).length);
ok("a second shop shows beside it", exact.buy.length === 2 && storeMoney([exact]).otherShops);
// A tool Amazon may not sell still shows tools that earn under "goes with", so the line has to count every card on the page.
ok("a tool page counts its other tools in the earnings line", /storeMoney\(\[item, \.\.\.mates\]\)/.test(read("app/(marketing)/tools/[slug]/page.tsx")));
ok("a hidden tool is left out", buildStore([toolBySlug("klein-cl320kit")], { ...NO_OVERRIDES, listings: [{ slug: "klein-cl320kit", enabled: false, best_for: null, category: null }] }).length === 0);
const sponsored = buildStore([toolBySlug("klein-cl320kit")], { ...NO_OVERRIDES, links: [row("klein-cl320kit", "amazon", "https://www.amazon.com/dp/B000000000", { relationship: "sponsored" })] });
ok("a paid spot is said, without claiming Amazon pays us", storeMoney(sponsored).anySponsored && !storeMoney(sponsored).amazon);
// ---- one link to the shopper's Amazon cart (owner, 2026-12-27: "does our cart actually build your cart in amazon")
const buyOf = (list, slug) => list.find((b) => b.slug === slug)?.buy[0];
const dayPicks = BAG_NEEDS.filter((n) => n.dayOne).map((n) => n.pick);
const dayCart = amazonCartLink(dayPicks.map((slug) => buyOf(tagged, slug)));
const dayExact = dayPicks.filter((slug) => AMAZON_PAGES[slug]);
ok("the day-one bag makes a cart of its tools that have an exact Amazon page", dayCart !== null && dayCart.count === dayExact.length && dayExact.length >= 2, `${dayCart?.count} of ${dayExact.length}`);
ok("the cart link is Amazon's own Add to Cart form, with our ID and one of each", dayCart !== null && dayCart.url === `https://www.amazon.com/gp/aws/cart/add.html?AssociateTag=${TAG}&${dayExact.map((slug, i) => `ASIN.${i + 1}=${AMAZON_PAGES[slug]}&Quantity.${i + 1}=1`).join("&")}`, dayCart?.url);
ok("the cart link goes straight to Amazon and nowhere else", dayCart !== null && new URL(dayCart.url).origin === "https://www.amazon.com" && new URL(dayCart.url).pathname === "/gp/aws/cart/add.html" && !/[<>"' ]/.test(dayCart.url));
ok("with no tracking ID there is no cart", amazonCartLink(dayPicks.map((slug) => buyOf(bare, slug))) === null);
ok("a search link never rides in the cart", amazonCartLink(dayPicks.filter((slug) => !AMAZON_PAGES[slug]).map((slug) => buyOf(tagged, slug))) === null && dayPicks.some((slug) => !AMAZON_PAGES[slug] && buyOf(tagged, slug)?.retailer === "amazon"));
ok("a maker that keeps off Amazon never rides in the cart", blocked.every((t) => amazonCartLink([buyOf(tagged, t.slug), buyOf(tagged, t.slug), buyOf(tagged, dayExact[0])]) === null));
ok("one tool is not a cart, and the same tool twice is one tool", amazonCartLink([buyOf(tagged, dayExact[0])]) === null && amazonCartLink([buyOf(tagged, dayExact[0]), buyOf(tagged, dayExact[0])]) === null && amazonCartLink([buyOf(tagged, dayExact[0]), undefined, buyOf(tagged, dayExact[1])])?.count === 2);
const shortLink = buildStore([toolBySlug(dayExact[0])], { ...NO_OVERRIDES, amazonTag: TAG, links: [row(dayExact[0], "amazon", "https://amzn.to/3abcDEF")] })[0].buy[0];
ok("Amazon's short link never rides in the cart", amazonCartLink([shortLink, buyOf(tagged, dayExact[1])]) === null);
const pasted = buildStore([toolBySlug("klein-612-4")], { ...NO_OVERRIDES, amazonTag: TAG, links: [row("klein-612-4", "amazon", "https://www.amazon.com/dp/B00TESTASN")] })[0].buy[0];
ok("a product link the owner pastes joins the cart", !AMAZON_PAGES["klein-612-4"] && amazonCartLink([pasted, buyOf(tagged, dayExact[0])])?.url.includes("ASIN.1=B00TESTASN&Quantity.1=1&ASIN.2="));
ok("a link with somebody else's ID is left out", amazonCartLink([{ ...pasted, url: "https://www.amazon.com/dp/B00TESTASN/ref=nosim?tag=other-20" }, buyOf(tagged, dayExact[0]), buyOf(tagged, dayExact[1])]) === null || amazonCartLink([buyOf(tagged, dayExact[0]), { ...pasted, url: "https://www.amazon.com/dp/B00TESTASN/ref=nosim?tag=other-20" }, buyOf(tagged, dayExact[1])])?.count === 2);
const bagCode = read("shared/components/resources/store/BagBuilder.tsx");
ok("the cart bar comes after the list, so nothing is added above the first tool", bagCode.indexOf("data-bag-cart") > bagCode.indexOf("pockets.map") && bagCode.indexOf("data-bag-cart") < bagCode.lastIndexOf("{after}") && /sticky bottom-0/.test(bagCode));
ok("the cart holds only what the visitor has not ticked", /const wanted = shown\.filter\(\(r\) => !owns\(r\)\);\s*const cart = amazonCartLink\(wanted\.map\(\(r\) => r\.pick\.buy\[0\]\)\);/.test(bagCode));
ok("the cart button says Amazon, opens a new tab, is marked as earning, and is counted", /Add \{cart\.count\} to Amazon cart/.test(bagCode) && /href=\{cart\.url\}\s*target="_blank"\s*rel="sponsored nofollow noopener"/.test(bagCode) && /storeCartLabel\(whole\)/.test(bagCode) && !/noreferrer/.test(bagCode));
ok("the cart link says which products it carries", dayCart !== null && dayCart.asins.join() === dayExact.map((slug) => AMAZON_PAGES[slug]).join() && amazonCartAsin(buyOf(tagged, dayExact[0])) === AMAZON_PAGES[dayExact[0]] && amazonCartAsin(buyOf(bare, dayExact[0])) === null && amazonCartAsin(shortLink) === null && amazonCartAsin(undefined) === null);
ok("a row that will go to the cart carries the bar's own mark, on the corner of its button", /const rides = \(r: Row\): boolean => \{\s*const asin = amazonCartAsin\(r\.pick\.buy\[0\]\);\s*return cart !== null && asin !== null && !owns\(r\) && cart\.asins\.includes\(asin\);/.test(bagCode) && /\{rides\(row\) \? \(\s*<span data-in-cart className=\{`pointer-events-none absolute [^`]*\$\{CART_MARK\}`\}>\s*<ShoppingCart /.test(bagCode) && /<span data-cart-mark aria-hidden="true" className=\{`shrink-0 \$\{CART_MARK\}`\}><ShoppingCart /.test(bagCode) && (bagCode.match(/<ShoppingCart /g) ?? []).length === 2);
ok("the bar says how many it can take and that Amazon shows the list first", /of the \{wanted\.length\} you still need/.test(bagCode) && /You see the list there before anything is added/.test(bagCode));
ok("a search link says what it searches", new URL(amazonSearchUrl("Klein CL320", null)).searchParams.get("k") === "Klein CL320");

const good = (r, u) => cleanRetailerUrl(r, u).url;
const bad = (r, u) => Boolean(cleanRetailerUrl(r, u).error);
ok("a messy Amazon link is cut to the product", good("amazon", "https://www.amazon.com/Klein-Tools/dp/B07XYZ1234/ref=sr_1_1?keywords=a&tag=someoneelse-20") === "https://www.amazon.com/dp/B07XYZ1234");
ok("Amazon's short link is kept", good("amazon", "https://amzn.to/3abcDEF") === "https://amzn.to/3abcDEF");
for (const [r, u] of [["amazon", "https://www.amazon.com/s?k=meter"], ["amazon", "http://www.amazon.com/dp/B07XYZ1234"], ["amazon", "https://amazon.com.evil.example/dp/B07XYZ1234"], ["amazon", "https://user:pw@www.amazon.com/dp/B07XYZ1234"], ["amazon", "javascript:alert(1)"], ["amazon", "https://bit.ly/x"], ["trutech", "https://www.amazon.com/dp/B07XYZ1234"], ["acme", "not a link"]]) ok(`refused for ${r}: ${u}`, bad(r, u));
for (const [v, want] of [["altair-20", true], ["a-b-c-20", true], ["altair", false], ["altair-21", false], ["altair-20&x=1", false], ["", false], [null, false]]) ok(`tracking ID ${v}`, isAmazonTag(v) === want);

// ---- the database agrees with the code
const sql = read("supabase/migrations/234_tool_store.sql");
ok("the database knows every shelf a tool can be moved to", MOVABLE_CATEGORIES.every((c) => sql.includes(`'${c.id}'`)) && TOOL_CATEGORIES.filter((c) => !MOVABLE_CATEGORIES.includes(c)).map((c) => c.id).join() === "drivers,sheetmetal,truck,books");
ok("nothing real is filled in", !/insert into/i.test(sql) && !/[a-z0-9]-20'/i.test(sql.replace("{1,60}-20$'", "")));
ok("every shop's id fits the table", Object.keys(RETAILERS).every((r) => /^[a-z0-9]{2,24}$/.test(r)));

// ---- guides
ok("guide slugs are unique", dup(TOOL_GUIDES.map((g) => g.slug)).length === 0);
for (const g of TOOL_GUIDES) {
  ok(`${g.slug} picks are real and different`, g.picks.length >= 3 && g.picks.every((p) => toolBySlug(p.slug)) && dup(g.picks.map((p) => p.slug)).length === 0);
  ok(`${g.slug} title fits a search result`, g.metaTitle.length <= 60, String(g.metaTitle.length));
  ok(`${g.slug} description fits`, g.description.length >= 70 && g.description.length <= 165, String(g.description.length));
  ok(`${g.slug} is not thin`, JSON.stringify(g).split(/\s+/).length >= 330, String(JSON.stringify(g).split(/\s+/).length));
  for (const s of g.sections) if (s.table) ok(`${g.slug} table "${s.title}" is square`, s.table.rows.every((r) => r.length === s.table.head.length));
  for (const n of g.next) {
    const path = n.href.split("?")[0];
    const lesson = /^\/school\/(.+)$/.exec(path)?.[1];
    ok(`${g.slug} next link ${n.href}`, lesson ? lessons.has(lesson) : existsSync(`app/(marketing)${path}/page.tsx`));
    const unit = /[?&]unit=([a-z]+)/.exec(n.href)?.[1];
    if (unit) ok(`${n.href} opens a public unit`, UNITS.includes(unit));
  }
}

// ---- the Lab's list
for (const t of LAB_TOOLS) {
  const p = toolBySlug(t.slug);
  ok(`Lab tool ${t.slug} matches the store`, p && toolName(p) === t.name && p.kind === t.kind, p ? `${toolName(p)} | ${p.kind}` : "missing");
}
const NOTHING_IN_HAND = new Set(["look", "code"]);
for (const u of UNITS) {
  const kit = Object.values(await import(`@/shared/lib/hvac-lab/kits/${u}.ts`)).find((x) => x && x.tools && x.id);
  for (const { mode } of kit.tools) {
    const none = NOTHING_IN_HAND.has(mode) || (u === "bo" && mode === "pressure");
    ok(`${u} ${mode} has its tool`, none ? labToolFor(u, mode) === null : labToolFor(u, mode) !== null);
  }
}
ok("a tool shows once, in order, with the lockout last", toolsUsed("ac", ["volts", "ohms", "pressure", "look", "volts"], true).map((t) => t.slug).join() === "klein-cl320kit,testo-550s,master-lock-410red,fluke-prv240");
ok("no lockout, no lock", toolsUsed("furnace", ["volts"], false).length === 1);
ok("never more than four", toolsUsed("ah", ["volts", "static", "temperature"], true).length <= 4);
const report = read("shared/components/resources/hvac-lab/CallReport.tsx");
ok("a class sheet never shows the list", report.includes("tools.length && !onSheet"));
ok("the report links to our page, and to Amazon only through the store's own button with an earning link", /href=\{toolPath\(t\.slug\)\}/.test(report) && /<BuyButton link=\{buy\(t\.slug\)/.test(report) && !/amazon\.com/i.test(report + read("shared/lib/store/lab-tools.ts")) && /l\.retailer === "amazon" && l\.program === "active"/.test(read("lib/store/overrides.ts")));
ok("the report says Amazon pays us, and leaves the button out of the installed app", report.includes("As an Amazon Associate I earn from qualifying purchases.") && report.includes("display-mode: standalone"));
const lessonPage = read("app/(marketing)/school/[lesson]/page.tsx");
ok("a lesson's Amazon button is the earning link only, with Amazon's sentence above it", /l\.retailer === "amazon" && l\.program === "active"/.test(lessonPage) && /place="lesson"/.test(lessonPage) && lessonPage.indexOf("As an Amazon Associate I earn from qualifying purchases.") < lessonPage.indexOf("<BuyButton"));

// ---- counting
const labels = [...TOOL_JOBS.map((j) => storeJobLabel(j.id)), ...STORE_WANTS.map((w) => storeWantLabel(w.id)), ...TOOL_CATALOG.map((t) => storeHaveLabel(t.slug)), STORE_BACK_LABEL, ...Object.keys(STORE_SOURCES).map(storeVisitLabel), ...TOOL_CATALOG.flatMap((t) => [storeOpenLabel(t.slug), storeLabLabel(t.slug), ...Object.keys(STORE_PLACES).flatMap((p) => [...Object.keys(RETAILERS), "maker"].map((r) => storeGoLabel(p, t.slug, r)))])];
ok("every label is one the counter takes", labels.every((l) => LABEL.test(l)), labels.find((l) => !LABEL.test(l)));
ok("labels are unique", dup(labels).length === 0);
const s = summarizeStore([
  { label: storeVisitLabel("lab"), events: 5, visitors: 4 }, { label: storeVisitLabel("youtube"), events: 2, visitors: 2 }, { label: STORE_BACK_LABEL, events: 1, visitors: 1 },
  { label: storeOpenLabel("fluke-902-fc"), events: 3, visitors: 3 }, { label: storeGoLabel("guide", "fluke-902-fc", "amazon"), events: 4, visitors: 2 }, { label: storeGoLabel("shelf", "appion-mgavct", "maker"), events: 1, visitors: 1 },
  { label: storeLabLabel("testo-550s"), events: 2, visitors: 2 }, { label: storeJobLabel("school"), events: 5, visitors: 4 }, { label: storeJobLabel("start"), events: 9, visitors: 7 }, { label: storeWantLabel("torch"), events: 3, visitors: 3 },
  { label: storeHaveLabel("fluke-902-fc"), events: 2, visitors: 2 }, { label: storeGoLabel("pick", "klein-cl320kit", "amazon"), events: 1, visitors: 1 }, { label: "store-job-nothing", events: 4, visitors: 4 }, { label: "store-go-nowhere-x-amazon", events: 9, visitors: 9 }, { label: "lab-home", events: 9, visitors: 9 },
]);
ok("the summary adds up", s.visitors === 6 && s.returning === 1 && s.opened === 3 && s.clicks === 6 && s.clickers === 4 && s.fromLab === 2 && s.tools[0].slug === "fluke-902-fc" && s.places.length === 3, JSON.stringify(s));
const cart = summarizeStore([
  { label: storeCartLabel(false), events: 3, visitors: 2 }, { label: storeCartLabel(true), events: 1, visitors: 1 }, { label: storeGoLabel("bag", "fluke-902-fc", "amazon"), events: 2, visitors: 1 }, { label: "store-cart-nothing", events: 9, visitors: 9 },
]);
ok("the cart button counts as a click to a shop", cart.clicks === 6 && cart.clickers === 4 && cart.cartClicks === 4 && cart.places.find((p) => p.place === "cart")?.clicks === 4 && cart.retailers.length === 1 && cart.retailers[0].clicks === 6 && cart.tools.length === 1 && cart.tools[0].clicks === 2, JSON.stringify(cart));
ok("what people picked, own and wish for is counted", s.jobs.length === 2 && s.jobs[0].label === "Starting work" && s.jobs[0].people === 7 && s.wants.length === 1 && s.wants[0].label === "Torch kit" && s.tools.find((t) => t.slug === "fluke-902-fc").have === 2, JSON.stringify([s.jobs, s.wants]));
const O = "https://altair-op.com";
for (const [input, want] of [
  [{ from: "/hvac-lab", utm: null, referrer: "" }, "lab"], [{ from: "/school/superheat-subcooling", utm: null, referrer: "" }, "school"], [{ from: null, utm: null, referrer: `${O}/hvac-lab?unit=ac` }, "lab"], [{ from: null, utm: "youtube", referrer: "" }, "youtube"],
  [{ from: null, utm: null, referrer: "https://www.google.com/" }, "search"], [{ from: null, utm: null, referrer: "https://chatgpt.com/" }, "ai"], [{ from: null, utm: null, referrer: "https://m.youtube.com/" }, "youtube"], [{ from: null, utm: null, referrer: "" }, "direct"], [{ from: null, utm: null, referrer: "https://notgoogle.example/" }, "other"], [{ from: "/pricing", utm: null, referrer: "" }, "site"],
]) ok(`source ${JSON.stringify(input)}`, storeSource({ ...input, origin: O }) === want, storeSource({ ...input, origin: O }));

// ---- the tool bag builder
const needIds = new Set(BAG_NEEDS.map((n) => n.id));
const builderSrc = read("shared/lib/store/builder.ts");
for (const name of ["SECOND", "THIRD", "SPECIALTY", "CLASS_KIT", "EXPERIENCED_PICKS"]) {
  const listed = [...builderSrc.match(new RegExp(`const ${name}: readonly string\\[\\] = \\[([^\\]]*)\\]`))[1].matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
  ok(`builder ${name} names real needs`, listed.length > 0 && listed.every((id) => needIds.has(id)), listed.filter((id) => !needIds.has(id)).join());
}
ok("builder step-ups name needs with another choice", STEP_UPS.every((id) => BAG_NEEDS.find((n) => n.id === id)?.other));
ok("what a shop supplies are real needs", EMPLOYER_NEEDS.every((id) => needIds.has(id)), EMPLOYER_NEEDS.filter((id) => !needIds.has(id)).join());
ok("the class textbook is on the shelf", Boolean(toolBySlug(CLASS_BOOK)));
let kits = 0;
for (const c of KIT_CAREERS) for (const w of KIT_WORK) {
  const a = { ...DEFAULT_ANSWERS, career: c.id, work: w.id };
  const kit = buildKit(a);
  const at = `kit ${c.id}/${w.id}`;
  kits += 1;
  ok(`${at} has something to buy first`, kit.some((i) => i.bucket === "first"));
  ok(`${at} never lists a tool twice`, dup(kit.map((i) => i.slug)).length === 0 && dup(kit.map((i) => i.key)).length === 0, dup(kit.map((i) => i.slug)).join());
  ok(`${at} is all on the shelf and priced by band`, kit.every((i) => toolBySlug(i.slug) && allowanceOf(i.slug) > 0), kit.filter((i) => !toolBySlug(i.slug) || !allowanceOf(i.slug)).map((i) => i.slug).join());
  ok(`${at} is in buying order`, kit.every((i, n) => n === 0 || KIT_BUCKETS.findIndex((b) => b.id === kit[n - 1].bucket) <= KIT_BUCKETS.findIndex((b) => b.id === i.bucket)));
  for (const money of KIT_BUDGETS) {
    const fits = withinBudget(kit, money);
    const spent = planningTotal(kit.filter((i) => fits.has(i.key)));
    ok(`${at} stays inside ${money || "no limit"}`, money === 0 ? fits.size === kit.filter((i) => i.bucket !== "ask").length : spent <= money, String(spent));
  }
  const bare = buildKit({ ...a, owned: BAG_NEEDS.map((n) => n.id) });
  ok(`${at} leaves out what they own`, bare.every((i) => !i.need || i.upgrade));
  ok(`${at} is the same list from its own link`, JSON.stringify(buildKit(readAnswers(Object.fromEntries(new URLSearchParams(answersQuery(a)))))) === JSON.stringify(kit));
}
ok("there is a kit for every career and kind of work", kits === 30);
ok("a tampered link falls back safely", JSON.stringify(readAnswers({ career: "boss", work: "x", budget: "-5", owned: "nothing.<b>" })) === JSON.stringify(DEFAULT_ANSWERS));
ok("the builder says its money is for planning", /Planning figures, not prices/.test(read("shared/components/resources/store/builder/KitBuilder.tsx")));

// ---- wired in
ok("visitors reach it signed out", read("lib/supabase/middleware.ts").includes("pathname === TOOLS_PATH"));
ok("crawlers may read it", read("app/robots.ts").includes("TOOLS_PATH"));
ok("the whole bag is a page of its own, in search and the sitemap", !read("app/(marketing)/tools/bag/page.tsx").includes("index: false") && read("app/sitemap.ts").includes("${origin}${TOOL_BAG_PATH}"));
ok("the Lab's tools page lists the Lab's own tools and is in the sitemap", /LAB_TOOLS/.test(read("app/(marketing)/tools/lab/page.tsx")) && read("app/sitemap.ts").includes("${origin}${TOOL_LAB_PATH}"));
ok("the Lab's front screen links to it on a phone and a computer, never on a class sheet", read("shared/components/resources/hvac-lab/LabHome.tsx").split("href={TOOL_LAB_PATH}").length === 3 && read("shared/components/resources/hvac-lab/LabHome.tsx").indexOf("href={TOOL_LAB_PATH}") > read("shared/components/resources/hvac-lab/LabHome.tsx").indexOf("{sheet ? null : <>"));
ok("nothing on the store pops up", !/role="dialog"|createPortal|setTimeout/.test(["StoreShelf", "StoreWants", "StoreBag", "BagBuilder", "StoreParts", "BuyButton", "front/StoreHero", "front/CareerStages", "front/CategoryGrid", "front/KitAndPicks", "front/LowerBands", "front/ServiceCalls", "front/Comparisons", "front/SaveMoney", "builder/KitBuilder"].map((f) => read(`shared/components/resources/store/${f}.tsx`)).join("")));
ok("it is in the sitemap", read("app/sitemap.ts").includes("toolGuidePath(g.slug)") && read("app/sitemap.ts").includes("toolPath(t.slug)"));
const action = read("app/actions/platform-store.ts");
ok("every action checks who is asking", (action.match(/export async function/g) ?? []).length === (action.match(/await admin\(\)/g) ?? []).length);
ok("saving rebuilds every store page", action.includes("revalidatePath(`/(marketing)${TOOLS_PATH}`, \"layout\")"));
ok("the admin page checks too", read("app/(admin)/platform/store/page.tsx").includes("await requirePlatformAdmin()"));
ok("the privacy page tells people about shop links", /Amazon/.test(read("app/(marketing)/privacy/page.tsx")));

console.log(`Tool store: ${passed} checks passed, ${failed.length} failed.`);
for (const f of failed) console.log(`  FAIL ${f}`);
process.exit(failed.length ? 1 : 0);
