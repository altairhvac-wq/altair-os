/**
 * Builds public/site-search-index.json: what the search box in the site's header looks through.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-alias-loader-register.mjs scripts/generate-site-search.mjs
 *   (add --check to fail when the file on disk is out of date; scripts/verify-home-page.mjs runs that)
 *
 * ============ WHY A FILE ============
 * The header is on every public page. A search that carried the lessons and the tool catalog inside the header's own
 * code would make every page download them. So the list is written once, here, as a small static file, and the
 * search box fetches it the first time someone opens it.
 *
 * Everything in it comes from the lists the pages themselves are built from: the site menu, the School's open
 * lessons, the Lab's open units and the tool store's catalog. Nothing is typed here, so the search can only find
 * pages that exist. Re-run it after adding a lesson, a tool, a unit or a menu link.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { openLessons, schoolLessonPath } from "@/shared/lib/resources/school.ts";
import { HOME_LAB_UNITS } from "@/shared/lib/site/home-page.ts";
import { HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path.ts";
import { SITE_MENU, SITE_MENU_PRICING } from "@/shared/lib/site/site-menu.ts";
import { SITE_SEARCH_INDEX_PATH } from "@/shared/lib/site/site-search-path.ts";
import { TOOL_CATALOG, toolName } from "@/shared/lib/store/catalog.ts";
import { toolPath } from "@/shared/lib/store/paths.ts";

const FILE = `public${SITE_SEARCH_INDEX_PATH}`;

export function buildSiteSearchIndex() {
  /** [what it is called, where it is, which part of the site, one line about it] */
  const rows = [];
  const seen = new Set();
  const add = (label, href, group, text = "") => {
    if (seen.has(href)) return;
    seen.add(href);
    rows.push([label, href, group, text]);
  };
  for (const group of SITE_MENU) {
    for (const link of group.links) add(link.label, link.href, group.label, link.text);
    for (const link of group.more ?? []) add(link.label, link.href, group.label);
  }
  add(SITE_MENU_PRICING.label, SITE_MENU_PRICING.href, "Software", "Plans and prices for the business software.");
  for (const unit of HOME_LAB_UNITS) add(`${unit.name} simulator`, `${HVAC_LAB_PATH}?unit=${unit.id}`, "HVAC Lab", `Troubleshoot a ${unit.name.toLowerCase()} with a meter.`);
  for (const lesson of openLessons()) add(lesson.title, schoolLessonPath(lesson.slug), "HVAC School lesson");
  for (const tool of TOOL_CATALOG) add(toolName(tool), toolPath(tool.slug), "Tool store");
  return rows;
}

const json = `${JSON.stringify(buildSiteSearchIndex())}\n`;
if (process.argv.includes("--check")) {
  let onDisk = "";
  try {
    onDisk = readFileSync(FILE, "utf8").replace(/\r\n/g, "\n");
  } catch {
    // no file yet
  }
  if (onDisk !== json) {
    console.error(`${FILE} is out of date. Run scripts/generate-site-search.mjs and commit the file.`);
    process.exit(1);
  }
  console.log(`${FILE}: up to date (${JSON.parse(json).length} pages)`);
} else {
  writeFileSync(FILE, json);
  console.log(`${FILE}: ${JSON.parse(json).length} pages, ${json.length} bytes`);
}
