/**
 * The tool store's photo list: every tool that still needs a real photo, in the order to shoot them.
 *
 * The store never shows a drawing, an AI image or a picture copied from a shop. A tool with no photo we may use shows
 * a tile that says "Photo coming" (shared/lib/store/photos.ts). This prints what is missing so the owner can shoot
 * them in batches: the tools behind the three doors at the top first, then the rest by shelf.
 *
 *   node --experimental-strip-types --no-warnings --import ./scripts/lib/ts-alias-loader-register.mjs scripts/store-missing-photos.mjs
 *
 * Add a photo: save it as public/store/tools/<slug>.webp (square, 1000 px or less, plain light background, the tool
 * filling most of the frame), then add its entry to TOOL_PHOTOS with its source.
 */
import { TOOL_CATALOG, toolName } from "@/shared/lib/store/catalog.ts";
import { DEFAULT_JOB, STORE_DOORS, jobById } from "@/shared/lib/store/jobs.ts";
import { TOOL_PHOTOS, photoSource, toolPhotoSrc } from "@/shared/lib/store/photos.ts";
import { TOOL_CATEGORIES } from "@/shared/lib/store/types.ts";

const bySlug = new Map(TOOL_CATALOG.map((t) => [t.slug, t]));
const line = (slug) => {
  const t = bySlug.get(slug);
  return `  [ ] ${toolName(t)}  (${t.kind})\n        save as public${toolPhotoSrc(slug)}`;
};
const missing = (slugs) => slugs.filter((s) => photoSource(s) === "missing");

const have = Object.keys(TOOL_PHOTOS).length;
console.log(`TOOL STORE PHOTOS: ${have} of ${TOOL_CATALOG.length} tools have a real photo. ${TOOL_CATALOG.length - have} to go.\n`);

const first = new Set();
// (The door the page opens on comes first: those six are what every visitor sees.)
for (const door of [...STORE_DOORS].sort((a, b) => Number(b.job === DEFAULT_JOB) - Number(a.job === DEFAULT_JOB))) {
  const need = missing(jobById(door.job).picks).filter((s) => !first.has(s));
  if (need.length === 0) continue;
  console.log(`SHOOT FIRST: the "${door.label}" door (${need.length})`);
  for (const s of need) {
    first.add(s);
    console.log(line(s));
  }
  console.log("");
}

for (const c of TOOL_CATEGORIES) {
  const need = missing(TOOL_CATALOG.filter((t) => t.category === c.id).map((t) => t.slug)).filter((s) => !first.has(s));
  if (need.length === 0) continue;
  console.log(`THEN: ${c.label} (${need.length})`);
  for (const s of need) console.log(line(s));
  console.log("");
}
