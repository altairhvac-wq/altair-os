/**
 * The status bar on an installed iPhone app (clock, signal, battery).
 *
 * Until 2026-12-14 each screen padded its own header, and every new screen
 * that forgot had a blurred top row that could not be tapped. The rule now
 * lives once, in app/globals.css ("The status bar ..."). This fails if
 * someone goes back to doing it screen by screen, or adds a full-screen
 * surface in plain CSS that the rule cannot reach.
 *
 * Offline and side-effect free. Run: node scripts/verify-status-bar.mjs
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let failures = 0;
const check = (name, ok, detail = "") => {
  if (ok) return console.log(`  PASS  ${name}`);
  failures += 1;
  console.error(`  FAIL  ${name}${detail ? `\n        ${detail}` : ""}`);
};
const read = (file) => readFileSync(path.join(ROOT, file), "utf8").replace(/\r\n/g, "\n");
const walk = (dir) =>
  readdirSync(path.join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : /\.(tsx?|css)$/.test(e.name) ? [`${dir}/${e.name}`] : []));

const layout = read("app/layout.tsx");
check("the page does not run under the clock", /statusBarStyle:\s*"(black|default)"/.test(layout));
check("the solid strip is on every page", layout.includes('className="status-bar-guard'));

const css = read("app/globals.css");
check("the page starts below the strip", /\nbody \{\n\s+padding-top: var\(--safe-area-top\);/.test(css));
check("fixed overlays start below the strip", /\.fixed\.inset-0,\n\.fixed\.top-0,\n\.fixed\.inset-y-0,\ndialog:modal \{\n\s+top: var\(--safe-area-top\);/.test(css));

// Things pinned under another bar add the inset to that bar's height. Nobody else needs it.
const PINNED = new Set([
  "app/globals.css",
  "app/(marketing)/directory/page.tsx",
  "shared/components/marketing/phone/PhoneLayout.tsx",
  "shared/components/notifications/NotificationBell.tsx",
]);
const files = [...walk("app"), ...walk("shared")];
const own = files.filter((f) => !PINNED.has(f) && read(f).includes("safe-area-inset-top"));
check("no screen pads for the status bar itself", own.length === 0, own.join(", "));

const bare = files.filter((f) => f.endsWith(".css") && /position:\s*(?:fixed|sticky);[^}]*\b(inset|top):\s*0(px)?\b[^}]*\}/.test(read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/\.status-bar-guard \{[^}]*\}/, "")));
check("no stylesheet pins something to the very top", bare.length === 0, `${bare.join(", ")}: use inset: var(--safe-area-top) 0 0`);

console.log(failures ? `\n${failures} failed` : "\nAll status bar checks passed");
process.exit(failures ? 1 : 0);
