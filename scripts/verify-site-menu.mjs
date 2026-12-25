#!/usr/bin/env node
/**
 * Every link in the site menu (shared/lib/site/site-menu.ts) must point at a
 * real page: a page.tsx under app/(marketing), app/(articles) or app/, or an
 * Insights article served by app/(articles)/insights/[slug]. Run:
 *   node scripts/verify-site-menu.mjs
 * Exits 1 and names the link when one has no page.
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = new URL("..", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
const source = readFileSync(join(root, "shared/lib/site/site-menu.ts"), "utf8");
const hrefs = [...source.matchAll(/href: "([^"]+)"/g)].map((match) => match[1]);

const groups = ["(marketing)", "(articles)", ""];
function hasPage(pathname) {
  if (pathname === "/") return true;
  const parts = pathname.split("/").filter(Boolean);
  for (const group of groups) {
    if (existsSync(join(root, "app", group, ...parts, "page.tsx"))) return true;
  }
  // /resources/pt-chart/<id> is one page per charted refrigerant; the id has to be one the catalog lists.
  if (parts[0] === "resources" && parts[1] === "pt-chart" && parts.length === 3) {
    const catalog = readFileSync(join(root, "shared/lib/resources/catalog.ts"), "utf8");
    const ids = [...(catalog.match(/RESOURCE_PT_CHART_IDS[^=]*= \[([^\]]*)\]/)?.[1] ?? "").matchAll(/"([^"]+)"/g)].map((match) => match[1]);
    return ids.includes(parts[2]) && existsSync(join(root, "app/(marketing)/resources/pt-chart/[refrigerant]/page.tsx"));
  }
  // /tools/guides/<id> is one page per buying guide; the slug has to be one shared/lib/store/guides.ts lists.
  if (parts[0] === "tools" && parts[1] === "guides" && parts.length === 3) {
    const guides = readFileSync(join(root, "shared/lib/store/guides.ts"), "utf8");
    return guides.includes(`slug: "${parts[2]}"`) && existsSync(join(root, "app/(marketing)/tools/guides/[guide]/page.tsx"));
  }
  // (no special case needed for /resources/epa-608-practice-test: it has its own page.tsx)
  // /insights/<slug> without its own route is a database article.
  return parts[0] === "insights" && parts.length === 2 && existsSync(join(root, "app/(articles)/insights/[slug]/page.tsx"));
}

let failed = 0;
for (const href of new Set(hrefs)) {
  const pathname = href.split("#")[0].split("?")[0] || "/";
  if (!href.startsWith("/")) {
    console.error(`FAIL ${href}: menu links must be site paths`);
    failed += 1;
  } else if (!hasPage(pathname)) {
    console.error(`FAIL ${href}: no page for ${pathname}`);
    failed += 1;
  }
}
console.log(`${new Set(hrefs).size} menu links checked, ${failed} without a page`);
process.exit(failed ? 1 : 0);
