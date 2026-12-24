#!/usr/bin/env node
/**
 * Writes shared/lib/site/page-dates.json: for each public page that is built
 * from code, the date of the last commit that touched it. app/sitemap.ts
 * reads the file and sends that date as the page's <lastmod>.
 *
 * WHY A COMMITTED FILE AND NOT THE BUILD: the deploy clones the repository
 * without its history, so the date cannot be worked out there. And a sitemap
 * that stamps every page with the deploy time teaches search engines to
 * ignore its dates.
 *
 * WHEN TO RUN IT: after committing a change to a public page, then commit
 * the JSON (`node scripts/generate-page-dates.mjs`). A date that was not
 * refreshed is older than the truth, never newer, so forgetting is harmless:
 * the page simply is not re-sent to Bing (scripts/indexnow-submit.mjs sends
 * pages whose date changed).
 *
 * A page's date is the newest commit among its route folder and the content
 * files listed for it below.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";

const OUT = "shared/lib/site/page-dates.json";
const ROUTE_GROUPS = ["app/(marketing)", "app/(articles)", "app/(auth)", "app"];

/** Content that lives outside a page's own folder. Prefix match on the path. */
const EXTRA = [
  ["/", ["shared/components/homepage", "shared/lib/site/public-site.ts"]],
  ["/resources/calculators/", ["shared/components/resources/CalculatorFrame.tsx", "shared/components/resources/calc", "shared/lib/site/reference-sources.ts"]],
  ["/resources/estimate-builder", ["shared/lib/site/reference-sources.ts"]],
  ["/resources/flat-rate-price-list", ["shared/lib/site/reference-sources.ts"]],
  ["/school", ["shared/lib/resources/school.ts"]],
  ["/tools", ["shared/lib/store", "shared/components/resources/store"]],
  ["/hvac-lab", ["shared/lib/hvac-lab", "shared/components/resources/hvac-lab"]],
  ["/price-the-call", ["shared/lib/resources/price-the-call.ts", "shared/components/resources/price-the-call"]],
  ["/pricing", ["shared/lib/site/comparison-pages.ts", "shared/lib/site/faq.ts"]],
  ["/servicetitan-alternative", ["shared/lib/site/comparison-pages.ts"]],
  ["/jobber-housecall-pro-alternatives", ["shared/lib/site/comparison-pages.ts"]],
  ["/switch", ["shared/lib/site/switch-page.ts"]],
  ["/about", ["shared/lib/site/about.ts"]],
  ["/utah/hvac-labor-rates", ["shared/lib/site/utah-wages.ts"]],
  ["/utah/practice-exam", ["shared/lib/resources/exam-prep"]],
  ["/hvac-", ["shared/lib/site/landing-pages.ts"]],
];

function lastCommitDate(paths) {
  const existing = paths.filter((path) => existsSync(path));
  if (existing.length === 0) return null;
  const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", ...existing], { encoding: "utf8" }).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(out) ? out : null;
}

/** Every static route (no [param] folder) under the public route groups. */
function staticRoutes() {
  const routes = new Map();
  const walk = (dir, urlPath) => {
    for (const name of readdirSync(dir)) {
      const full = `${dir}/${name}`;
      if (!statSync(full).isDirectory()) continue;
      if (name.startsWith("[") || name.startsWith("_")) continue;
      // A nested route group adds nothing to the address.
      const next = name.startsWith("(") ? urlPath : `${urlPath}/${name}`;
      if (existsSync(`${full}/page.tsx`) && !routes.has(next)) routes.set(next, full);
      walk(full, next);
    }
  };
  for (const group of ROUTE_GROUPS.slice(0, 3)) walk(group, "");
  if (existsSync("app/install/page.tsx")) routes.set("/install", "app/install");
  return routes;
}

const dates = {};
for (const [path, dir] of staticRoutes()) {
  const extra = EXTRA.filter(([prefix]) => (prefix === "/" ? path === "/" : path.startsWith(prefix))).flatMap(([, files]) => files);
  const date = lastCommitDate([dir, ...extra]);
  if (date) dates[path] = date;
}
// The home page is not a folder of its own name.
const home = lastCommitDate(EXTRA[0][1]);
if (home) dates["/"] = home;

// The how-to library: each note is dated by the catalog file that holds it.
const NOTES_DIR = "shared/lib/help/notes";
for (const file of readdirSync(NOTES_DIR).filter((name) => name.endsWith(".ts"))) {
  const full = `${NOTES_DIR}/${file}`;
  const date = lastCommitDate([full, "app/(articles)/how-to/[slug]"]);
  if (!date) continue;
  for (const match of readFileSync(full, "utf8").matchAll(/^\s*slug:\s*"([a-z0-9-]+)"/gm)) dates[`/how-to/${match[1]}`] = date;
}

// Practice exam topic pages share the question bank and one template.
const topics = lastCommitDate(["shared/lib/resources/exam-prep", "app/(marketing)/utah/practice-exam"]);
if (topics) dates["/utah/practice-exam/*"] = topics;

// The written School lessons share one data file and one template.
const lessons = lastCommitDate(["shared/lib/resources/school-lesson-pages.ts", "shared/lib/resources/school-written.ts", "shared/lib/resources/school-transcripts.ts", "shared/lib/resources/school-checks.ts", "app/(marketing)/school/[lesson]"]);
if (lessons) dates["/school/*"] = lessons;

const sorted = Object.fromEntries(Object.entries(dates).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(OUT, `${JSON.stringify(sorted, null, 2)}\n`);
console.log(`${OUT}: ${Object.keys(sorted).length} pages dated`);
