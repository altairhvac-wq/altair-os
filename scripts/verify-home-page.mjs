/**
 * The home page (owner's brief, 2026-12-27): "Every number on homepage must match its landing page", "Real screens
 * only", "No footer-only major offer", one trial ask per place it belongs.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-home-page.mjs
 *
 * Reads the code and the files only. It opens no page and touches no database.
 */
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { HOME_JOB_STOPS, HOME_LAB_UNITS, HOME_PICTURES, homeOwnerGroups } from "@/shared/lib/site/home-page.ts";
import { SITE_MENU, SITE_MENU_PRICING } from "@/shared/lib/site/site-menu.ts";
import { FIRST_TIME_PATH, hubTool } from "@/shared/lib/resources/tool-hub.ts";

const sharp = createRequire(import.meta.url)("sharp");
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
const page = read("shared/components/homepage/FrontDoor.tsx");
const route = read("app/(marketing)/welcome/page.tsx");
// What a visitor can read: the code with its comments taken out.
const code = page.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// ---- the Lab's units are the Lab's own
const lab = read("shared/components/resources/hvac-lab/LabHome.tsx");
const testing = [...(/const TESTING[^=]*= \[([^\]]*)\]/.exec(lab)?.[1] ?? "").matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
const labUnits = [...lab.matchAll(/\{ id: "([a-z]+)", name: "([^"]+)", detail: "[^"]*", image: "([^"]+)", ready: (true|false) \}/g)].map((m) => ({ id: m[1], name: m[2], image: m[3], ready: m[4] === "true" }));
const open = labUnits.filter((u) => u.ready && !testing.includes(u.id));
ok("the Lab's unit list was found", labUnits.length >= 10 && open.length >= 6, `${labUnits.length} units, ${open.length} open`);
ok("the home page names exactly the units the Lab has open, in the Lab's order", HOME_LAB_UNITS.map((u) => u.id).join() === open.map((u) => u.id).join(), `${HOME_LAB_UNITS.map((u) => u.id).join()} vs ${open.map((u) => u.id).join()}`);
ok("each unit shows the Lab's own picture of it", HOME_LAB_UNITS.every((u) => open.find((o) => o.id === u.id)?.image === u.image));
ok("no unit still in testing is on the home page", HOME_LAB_UNITS.every((u) => !testing.includes(u.id)));

// ---- real screens: every picture is a file, and its size is the size the page says
const pictures = [...Object.values(HOME_PICTURES), ...HOME_JOB_STOPS.map((s) => s.picture)];
for (const p of pictures) {
  const file = `public${p.src}`;
  const there = existsSync(file);
  const meta = there ? await sharp(file).metadata() : null;
  ok(`${p.src} is a file of the size the page gives`, there && meta.width === p.width && meta.height === p.height, there ? `${meta.width}x${meta.height}` : "missing");
  ok(`${p.src} says what it shows`, p.alt.length >= 30 && !/screenshot of|image of|picture of/i.test(p.alt));
}
for (const u of HOME_LAB_UNITS) ok(`${u.image} is a file`, existsSync(`public${u.image}`));
ok("a screen is wide enough to stay sharp at the size it is shown", Object.values(HOME_PICTURES).every((p) => p.width >= 1100));
ok("no stock or generated picture: every picture is under the site's own marketing folders", pictures.every((p) => /^\/marketing\/(home|hvac-lab|screenshots\/(tour|technician))\//.test(p.src)));

// ---- every number is counted, none typed
ok("no count is typed into the page", !/\b(52|91|418|201|619|22|17|10|39)\b(?!\s*(px|rem|%|vw|ms))/.test(code.replace(/className=\{?`[^`]*`\}?|className="[^"]*"|sizes="[^"]*"/g, "").replace(/\$121/g, "")), /.{30}\b(52|91|418|201|619|22|17|10|39)\b.{20}/.exec(code.replace(/className=\{?`[^`]*`\}?|className="[^"]*"|sizes="[^"]*"/g, "").replace(/\$121/g, ""))?.[0]);
for (const source of ["openLessons().length", "SCHOOL_LEVELS.length", "TOOL_CATALOG.length", "PRACTICE_QUESTIONS.length", "EPA608_QUESTIONS.length", "INTERACTIVE_TOOL_COUNT", "HOME_LAB_UNITS.length", "pricedPlans()", "PRICING_FACTS.trialDays"]) ok(`the page counts from ${source}`, page.includes(source));
ok("the start-here path is the tool hub's own, with its own minutes", FIRST_TIME_PATH.length === 3 && FIRST_TIME_PATH.every((s) => Number.isInteger(hubTool(s.toolId).minutes) && hubTool(s.toolId).minutes > 0) && /firstPath\.reduce\(\(sum, step\) => sum \+ step\.tool\.minutes, 0\)/.test(page));
ok("the directory's size comes from the directory, and is left out when it cannot be read", /searchPublicListings\(/.test(route) && /directoryCount=\{directory\.available \? directory\.total : null\}/.test(route) && /\{directoryCount \? \(/.test(page));
ok("the sign-up offer's seats and date come from the offer, and only while it is open", /offerSeatsLeft\(offer\)/.test(page) && /offerLastDay\(offer\)/.test(page) && /offerShowsSeatCount\(offer\)/.test(page) && /\{offer \? \(/.test(page));
ok("the trial's length is the offer's or the standard trial's, never both", /offer \? `\$\{offerLength\(offer\)\} free, no credit card` : `\$\{PRICING_FACTS\.trialDays\} days free, no credit card`/.test(page) && !/14[- ]day|6 months/i.test(code));

// ---- the page's ten parts, in the brief's order
const marks = ['<PremiumHero', '<HomeEcosystem', 'id="home-techs"', 'id="home-school"', 'id="home-software"', 'id="home-field"', 'id="home-owners"', 'id="home-directory"', 'id="home-who"', 'aria-label="Where to start"'];
const at = marks.map((m) => page.indexOf(m, page.indexOf("return (\n    <div")));
ok("the ten parts are there, in order", at.every((x, i) => x > 0 && (i === 0 || x > at[i - 1])), at.join());
const hero = read("shared/components/homepage/premium/PremiumHero.tsx");
const pathsFile = read("shared/components/homepage/premium/HomeEcosystem.tsx");
const showcase = read("shared/components/homepage/premium/LabShowcase.tsx");
ok("one headline", (code.match(/<h1 /g) ?? []).length === 0 && (hero.match(/<h1 /g) ?? []).length === 1 && /Learn it\. Practice it\.[\s\S]{0,80}Run the shop\./.test(hero));
const pathIds = [...code.matchAll(/id: "(students|technicians|owners)",/g)].map((m) => m[1]);
ok("three cards: students, technicians, business owners, in that order", pathIds.join() === "students,technicians,owners" && [...code.matchAll(/who: "(Students|Technicians|Business Owners)",/g)].length === 3);
ok("each card has a sentence, a shorter one for a phone, a picture and one button", (code.match(/\n      text: "/g) ?? []).length === 3 && (code.match(/shortText: "/g) ?? []).length === 3 && (code.match(/cta: \{ href: [A-Z_]+, label: "/g) ?? []).length === 3 && (pathsFile.match(/card\.cta\.label/g) ?? []).length === 1);
// The student and technician pictures hold generated people. The owner approved them for the live site (2026-12-28).
ok("the people pictures the owner approved are on, and each card keeps our own picture to fall back to", /const CARD_PHOTOS_APPROVED: boolean = true;/.test(code) && /const drawn = CARD_PHOTOS_APPROVED \|\| process\.env\.VERCEL_ENV !== "production";/.test(code) && (code.match(/picture: drawn \? \{[^}]*\} : HOME_PICTURES\./g) ?? []).length === 2 && ["profit", "profit-wide"].every((cut) => code.includes(`"/marketing/home/audience-owner-${cut}.webp"`) && existsSync(`public/marketing/home/audience-owner-${cut}.webp`)) && ["apprentice", "apprentice-wide", "meter", "meter-wide"].every((cut) => code.includes(`"/marketing/home/audience-${cut}.webp"`) && existsSync(`public/marketing/home/audience-${cut}.webp`)));
for (const name of ["apprentice", "meter"]) ok(`the ${name} card's picture is a file`, existsSync(`public/marketing/home/audience-${name}.webp`));
// ---- the rooms under the first screen (owner's redesign brief, section 10): each shows the real thing
ok("every unit the Lab has open is on the wall, each opening that unit", /const wall = HOME_LAB_UNITS\.map\(/.test(code) && /\{wall\.map\(\(unit\) => \(/.test(code) && /href=\{`\$\{HVAC_LAB_PATH\}\?unit=\$\{unit\.id\}`\}/.test(code));
{
  const { openLessons, SCHOOL_LEVELS } = await import("@/shared/lib/resources/school.ts");
  const stills = [...(/const stills = \[([^\]]+)\]/.exec(code)?.[1] ?? "").matchAll(/"([a-z0-9-]+)"/g)].map((m) => m[1]);
  ok("five stills from the School's own lessons, each an open lesson with its picture", stills.length === 5 && stills.every((slug) => openLessons().some((l) => l.slug === slug) && existsSync(`public/images/school/${slug}/1.webp`)), stills.join());
  ok("the levels are the School's own, with their open lessons counted", /const ladder = SCHOOL_LEVELS\.map\(/.test(code) && /level\.lessons\.filter\(isOpen\)\.length/.test(code) && SCHOOL_LEVELS.length >= 5 && /level\.count === 0 \? "being made"/.test(code));
  const school = read("app/(marketing)/school/page.tsx");
  ok("a level's line lands on that level", /id=\{level\.id\}/.test(school) && /href=\{`\$\{SCHOOL_PATH\}#\$\{level\.id\}`\}/.test(code));
}
ok("the store's shelves and their counts come from the store's own list, and each lands on its shelf", /TOOL_CATEGORIES\.map\(/.test(code) && /TOOL_CATALOG\.filter\(\(t\) => t\.category === c\.id\)\.length/.test(code) && /#shelf-\$\{shelf\.id\}/.test(code) && /id=\{`shelf-\$\{c\.id\}`\}/.test(read("shared/components/resources/store/StoreShelf.tsx")));
ok("the software band shows the job in five stops", HOME_JOB_STOPS.length === 5 && HOME_JOB_STOPS.map((s) => s.step).join() === "Lead,Estimate,Dispatch,Work,Paid" && /One job\. Five stops\. One record\./.test(code));
ok("the software's price, trial and setup call are in the page, not only the menu", /Plans from \{formatUsd\(fromPrice\)\}\/month/.test(code) && /Every feature on every plan\./.test(code) && /One-on-one setup call included\./.test(code));
ok("the honest list is linked", /#not-yet/.test(code) && /what it does not do yet/.test(code));
ok("the trial is asked for in the software band and the closing band only", (code.match(/href="\/signup"/g) ?? []).length === 2 && code.indexOf('href="/signup"') > code.indexOf('id="home-software"'));
ok("the first screen's two buttons are the Lab and the software", /href=\{labHref\} data-track="home-hero-lab"/.test(hero) && /href=\{secondary\.href\} data-track="home-hero-software"/.test(hero) && /labHref=\{HVAC_LAB_PATH\}/.test(code) && /secondary=\{\{ href: SOFTWARE_HOME_PATH,/.test(code));
ok("the owners' tools are grouped by job, three to a group", homeOwnerGroups(["Price your work", "Pay your team", "Get paid", "Plan the business"]).every((g) => g.links.length === 3));
{
  // The footer is the page's index of everything: nothing in the menu may be missing from it.
  const footer = new Set([...read("shared/components/marketing/MarketingFooter.tsx").matchAll(/href: "([^"]+)"/g)].map((m) => m[1]));
  const missing = SITE_MENU.flatMap((g) => [...g.links, ...(g.more ?? [])]).filter((l) => !footer.has(l.href)).map((l) => l.href);
  ok("the footer under the page lists every page the menu does", missing.length === 0 && /<MarketingFooter/.test(code), missing.join());
}
ok("both channels are on the page", /YOUTUBE_CHANNELS\.map/.test(code));
ok("the owner's picture is the small file /about shows, never larger", /FOUNDER_PHOTO\.src/.test(code) && /sizes="200px"/.test(page) && /w-\[200px\]/.test(page));

// ---- links
const menu = new Set([...SITE_MENU.flatMap((g) => [...g.links, ...(g.more ?? [])].map((l) => l.href)), SITE_MENU_PRICING.href]);
const linked = [...code.matchAll(/menuLink\("([^"]+)"/g)].map((m) => m[1]);
ok("every menu link the page asks for is in the menu", linked.length >= 10 && linked.every((h) => menu.has(h)), linked.filter((h) => !menu.has(h)).join());
ok("the old two-door picker is gone", !existsSync("shared/components/homepage/FrontDoorPicker.tsx") && !existsSync("shared/hooks/useFrontDoor.ts") && !/FrontDoorPicker|useFrontDoor/.test(page));

// ---- the words
const words = [...code.matchAll(/>([^<>{}]{12,})</g)].map((m) => m[1]).join(" ") + [...code.matchAll(/"([A-Z][^"]{20,})"/g)].map((m) => m[1]).join(" ");
ok("the product is called by its name", !/Altair OS\b/.test(code));
ok("no em dash", !code.includes("\u2014"));
ok("no price or rating beyond the plan price and the example's own rate", !/\$\s?\d/.test(words.replace(/\$121/g, "")), /.{20}\$\s?\d.{10}/.exec(words.replace(/\$121/g, ""))?.[0]);
ok("the example's rate in the words is the one in the picture", /\$121 an hour/.test(code) && HOME_PICTURES.labor.alt.includes("121 dollars an hour"));

// ---- the premium first screen (owner's redesign brief, 2026-12-27): everything on the Lab showcase is the Lab's own
{
  const { homeLabShowcase } = await import("@/shared/lib/site/home-lab-showcase-build.ts");
  const { FURNACE_KIT } = await import("@/shared/lib/hvac-lab/kits/furnace.ts");
  const units = homeLabShowcase();
  ok("the showcase carries the owner's two units, furnace first: furnace and chiller", units.map((u) => u.id).join() === "furnace,ch");
  ok("every showcase unit is one the Lab has open", units.every((u) => HOME_LAB_UNITS.some((h) => h.id === u.id)));
  for (const u of units) {
    {
      const file = `public${u.overview.src}`;
      const there = existsSync(file) && u.overview.alt.length > 20;
      ok(`${u.id}: the approved overview picture is a file with words for it`, there, file);
      if (there) {
        const meta = await sharp(file).metadata();
        ok(`${u.id}: the overview picture is the frame's own shape, so none of it is cut off`, Math.abs(meta.width / meta.height - 120 / 53) < 0.005 && meta.width >= 2000, `${meta.width}x${meta.height}`);
      }
    }
    ok(`${u.id}: the healthy unit is doing its job`, u.doing.length > 0 && u.signs.some((sg) => sg.on));
    ok(`${u.id}: five readings, each with a value`, u.readings.length === 5 && u.readings.every((r) => r.label && r.value !== "" && r.value !== "NaN"));
    ok(`${u.id}: the counts are real and not small`, u.counts.views >= 5 && u.counts.points >= 40 && u.counts.faults >= 20);
    ok(`${u.id}: every ring is on the picture`, u.views.every((v) => v.spots.every((sp) => sp.x > 0 && sp.x < 1 && sp.y > 0 && sp.y < 1 && sp.reads.length > 0)));
    ok(`${u.id}: there is something to look at and somewhere to test`, u.views.some((v) => v.spots.some((sp) => sp.kind === "look")) && u.views.some((v) => v.spots.some((sp) => sp.kind === "test")));
    for (const v of u.views) {
      const file = `public${v.src}`;
      const there = existsSync(file);
      ok(`${u.id}/${v.id}: the picture is a file`, there, file);
      if (there) {
        const meta = await sharp(file).metadata();
        // The rings are placed as fractions of this shape; a picture of another shape would put them in the wrong place.
        ok(`${u.id}/${v.id}: the picture is 11 by 10`, Math.abs(meta.width / meta.height - 1.1) < 0.005, `${meta.width}x${meta.height}`);
      }
    }
  }
  // One reading taken again here, straight from the furnace, to prove the showcase is not carrying a typed number.
  let f = FURNACE_KIT.unit.start(FURNACE_KIT.goodParts, FURNACE_KIT.controls);
  for (let i = 0; i < 9000; i += 1) f = FURNACE_KIT.unit.step(f, FURNACE_KIT.goodParts, FURNACE_KIT.controls, 0.1);
  const flamePoint = FURNACE_KIT.points.find((p) => p.id === "flame");
  const flame = FURNACE_KIT.read(f, FURNACE_KIT.goodParts, FURNACE_KIT.testFor("microamps", flamePoint, null));
  ok("the furnace's flame reading on the page is the furnace's own", units[0].readings[0].value === Number(flame).toFixed(1), `${units[0].readings[0].value} vs ${flame}`);
}
const builder = read("shared/lib/site/home-lab-showcase-build.ts");
const windowCss = read("shared/components/homepage/premium/lab-window.module.css");
ok("the window has the design's six places, Overview first and chosen", [...showcase.matchAll(/\{ id: "(?:overview|wiring|schematic|test|trouble|calls)", label: "([^"]+)", Icon:/g)].map((m) => m[1]).join() === "Overview,Wiring,Schematic,Test Points,Troubleshoot,Scenarios" && /useState<PartId>\("overview"\)/.test(showcase));
ok("the four steps of a call, in order", [...showcase.matchAll(/\{ id: "(?:inspect|test|diagnose|repair)", label: "([^"]+)" \}/g)].map((m) => m[1]).join() === "Inspect,Test,Diagnose,Repair");
ok("the picture frame has the overview pictures' shape at the design's size", /\.picture \{[^}]*left: calc\(171 \* var\(--s\)\);[^}]*height: calc\(300 \* var\(--s\)\);/.test(windowCss) && Math.abs((850 - 171) / 300 - 120 / 53) < 0.01);
ok("no reading, count or coordinate is typed in the showcase's data file", !/value: "|reads: "|x: 0\.|faults: \d/.test(builder));
ok("the simulator stays on the server: the page reaches it through a server-only file", /^import "server-only";/.test(read("shared/lib/site/home-lab-showcase.ts")) && /from "@\/shared\/lib\/site\/home-lab-showcase";/.test(page));
ok("no simulator code in the browser: the client pieces import only types from it", [showcase, hero, pathsFile].every((src) => !/from "@\/shared\/lib\/hvac-lab\//.test(src)) && /import type \{[^}]*\bShowcaseUnit\b[^}]*\} from "@\/shared\/lib\/site\/home-lab-showcase-build"/.test(showcase) && !/^import \{[^}]*\} from "@\/shared\/lib\/site\/home-lab-showcase/m.test(showcase));
ok("every window control does something: unit, place, ring, step, play, pause, full screen, help and settings", /onChange=\{\(event\) => chooseUnit/.test(showcase) && /onClick=\{\(\) => openPart\(item\.id\)\}/.test(showcase) && /onClick=\{\(\) => setSpotId/.test(showcase) && /onClick=\{\(\) => chooseStep\(s\.id\)\}/.test(showcase) && /onClick=\{play\}/.test(showcase) && /onClick=\{\(\) => setPlaying\(false\)\}/.test(showcase) && /onClick=\{fullScreen\}/.test(showcase) && /setPopover\(popover === "help"/.test(showcase) && /setPopover\(popover === "settings"/.test(showcase));
ok("the window leads into the Lab: the unit, a call to take, and the named calls", (showcase.match(/href=\{unit\.href\}/g) ?? []).length === 1 && (showcase.match(/href=\{`\$\{unit\.href\}&start=help`\}/g) ?? []).length === 2 && /href=\{`\$\{unit\.href\}&call=\$\{call\.n\}`\}/.test(showcase));
ok("the ribbon's numbers are counted, not typed", /detail: `\$\{lessons\} Lessons`/.test(code) && /\$\{HOME_LAB_UNITS\.length\} Equipment Types/.test(code) && /\$\{utahQuestions \+ epaQuestions\} Practice Questions/.test(code) && /\$\{tools\} Tools/.test(code) && /formatUsd\(fromPrice\)/.test(code) && !/detail: "\d/.test(code));
ok("\"Veteran-Owned\" cannot reach production until the owner confirms it", /const showVeteran = FOUNDER\.veteranOwned \?\? process\.env\.VERCEL_ENV !== "production";/.test(code) && /veteranOwned: (undefined|true|false) as boolean \| undefined,/.test(read("shared/lib/site/about.ts")));
ok("the product keeps its name on the new pieces", [hero, pathsFile, showcase, read("shared/components/homepage/HomepageNav.tsx"), read("shared/components/site/SiteSearch.tsx")].every((src) => !/Altair OS\b/.test(src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""))));
ok("no em dash on the new pieces", [hero, pathsFile, showcase].every((src) => !src.includes("\u2014")));
{
  // Every unit's wiring pictures and calls are the Lab's own, and the calls never give the answer away.
  const { homeLabShowcase } = await import("@/shared/lib/site/home-lab-showcase-build.ts");
  for (const u of homeLabShowcase()) {
    ok(`${u.id}: the wiring and live wiring pictures are files`, existsSync(`public${u.wiring.plain}`) && existsSync(`public${u.wiring.live}`), u.wiring.plain);
    ok(`${u.id}: four different calls, in the customer's words`, u.calls.length === 4 && new Set(u.calls.map((c) => c.words)).size === 4 && u.calls.every((c) => Number.isInteger(c.n) && c.n > 0 && c.words.length > 20));
  }
}
{
  const { spawnSync } = await import("node:child_process");
  const run = spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "--import", "./scripts/lib/ts-alias-loader-register.mjs", "scripts/generate-site-search.mjs", "--check"], { encoding: "utf8" });
  ok("the header search's list is up to date with the menu, the lessons and the tools", run.status === 0, (run.stderr || run.stdout).trim().slice(0, 200));
}
ok("the request boundary serves the search list to signed-out visitors, by its exact path", /^\s*SITE_SEARCH_INDEX_PATH,$/m.test(read("lib/supabase/middleware.ts")) && /SITE_SEARCH_INDEX_PATH = "\/site-search-index\.json"/.test(read("shared/lib/site/site-search-path.ts")));
ok("the header search fetches its list only when opened", /if \(!open\) return;[\s\S]{0,120}fetch\(INDEX_URL\)/.test(read("shared/components/site/SiteSearch.tsx").replace(/inputRef\.current\?\.focus\(\);\s*if \(!cached\) \{\s*let gone = false;/, "")) || /if \(!cached\) \{[\s\S]{0,60}fetch\(INDEX_URL\)/.test(read("shared/components/site/SiteSearch.tsx")));

// ---- motion on the job line (owner, 2026-12-27): plain CSS that ends as the page is written, and nothing for reduced motion
const css = read("app/globals.css");
const motion = read("shared/components/homepage/HomeJobFlowMotion.tsx");
ok("the job line, its five dots and labels carry the motion classes", /className="home-job-line /.test(page) && /className="home-job-dot /.test(page) && /home-job-label /.test(page) && /style=\{\{ "--i": i \} as CSSProperties\}/.test(page));
ok("the line is not a list item (five stops stay five)", !/<li[^>]*home-job-line/.test(page) && /<span aria-hidden="true" className="home-job-line /.test(page));
for (const name of ["home-job-draw", "home-job-dot"]) {
  const frames = new RegExp(`@keyframes ${name} \\{([\\s\\S]*?)\\n\\}\\n`).exec(css)?.[1] ?? "";
  ok(`${name} ends in the state the page already has`, /to \{[^}]*(transform: scaleX\(1\)|opacity: 1)/.test(frames), frames.slice(-80));
}
ok("the label animation has no end frame of its own (it ends at the label's own colour) and never fades text with opacity", /@keyframes home-job-label \{\s*from \{\s*color: [^;]+;\s*\}\s*\}/.test(css));
ok("every job-line animation holds its start during the wait and lets go when it ends (fill backwards)", (css.match(/animation: home-job-(draw|dot|label) [^;]*\bbackwards;/g) ?? []).length === 3 && !/animation: home-job-[^;]*\b(both|forwards);/.test(css));
ok("reduced motion turns all three off and shows the finished line", /@media \(prefers-reduced-motion: reduce\) \{\s*\.home-job-line,\s*\.home-job-dot,\s*\.home-job-label \{\s*animation: none !important;\s*opacity: 1 !important;\s*transform: none !important;/.test(css));
ok("the helper only arms the line while it is off screen", /if \(onScreen\) return;\s*\n\s*flow\.setAttribute\("data-motion", "armed"\)/.test(motion) && /prefers-reduced-motion: reduce/.test(motion) && /removeAttribute\("data-motion"\)/.test(motion));
ok("the helper is on the page and points at the line", /<HomeJobFlowMotion flowId=\{JOB_FLOW_ID\} \/>/.test(page) && /<div id=\{JOB_FLOW_ID\}[^>]*data-job-flow>/.test(page));
ok("the whole job line moves for under five seconds", 0.35 + 4 * 0.36 + 0.55 < 5 && /animation-delay: calc\(0\.35s \+ var\(--i, 0\) \* 0\.36s\)/.test(css));

// ---- sticky phone button in the software band (brief: "sticky bottom CTA only in software section")
const sticky = read("shared/components/homepage/HomeSoftwareStickyBar.tsx");
ok("the sticky bar is on the page once, tied to the software band and its own button", (page.match(/<HomeSoftwareStickyBar /g) ?? []).length === 1 && /sectionId=\{SOFTWARE_BAND_ID\} buttonId=\{SOFTWARE_TRIAL_ID\} label=\{trialButton\}/.test(page));
ok("the band and its trial button carry those ids", /<section id=\{SOFTWARE_BAND_ID\}/.test(page) && /<Link id=\{SOFTWARE_TRIAL_ID\} href="\/signup" data-track="home-software-trial"/.test(page) && /const SOFTWARE_BAND_ID = "software";/.test(page));
ok("phones only", /\bsm:hidden\b/.test(sticky) && /fixed inset-x-0 bottom-0/.test(sticky));
ok("hidden while the band's own button is on screen, and outside the band", /setShow\(inBand && !buttonSeen\)/.test(sticky));
ok("when hidden it cannot be tapped or tabbed to", /pointer-events-none translate-y-full/.test(sticky) && /tabIndex=\{show \? 0 : -1\}/.test(sticky) && /aria-hidden=\{!show\}/.test(sticky));
ok("it clears the iPhone's home bar and is a full-size tap target", /env\(safe-area-inset-bottom\)/.test(sticky) && /min-h-11/.test(sticky));
ok("it says what the band's button says", /\{label\}/.test(sticky) && !/14|months/i.test(sticky.replace(/\/\*[\s\S]*?\*\//g, "")));

console.log(`Home page: ${passed} checks passed, ${failed} failed.`);
process.exit(failed ? 1 : 0);
