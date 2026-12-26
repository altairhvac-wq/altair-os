/**
 * Checks the rules for the HVAC Lab app's own address (shared/lib/site/lab-app-host.ts).
 *
 * ===================== WHY THIS IS ASSERTED =====================
 * The business software's app reaches the whole main site, and a browser that has it installed will not offer a
 * second app from inside it. So the Lab app installs from lab.altair-op.com. That only holds while three things stay
 * true, and each one is easy to undo by accident:
 *   1. The Lab app's address serves the Lab and nothing else. If it served the rest of the site it would also offer
 *      the software's app there, and the two apps would collide again, on the new address.
 *   2. The Lab's install page is reached on the Lab app's address from every host of ours.
 *   3. A preview deployment, which has no Lab address, keeps working in one place.
 *
 * Offline and side-effect free.
 *
 *   node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-lab-app-host.mjs
 */
import { readFileSync } from "node:fs";
import { HVAC_LAB_APP_PATH, HVAC_LAB_MANIFEST_PATH, HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { LAB_APP_HOST, LAB_APP_INSTALL_URL, LAB_APP_ORIGIN, isLabAppHost, labAppOriginFor, labAppOwnOrigin, labHostRoute, mainSiteOriginFor } from "@/shared/lib/site/lab-app-host";
import { PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";

let passed = 0;
const failures = [];
const check = (name, ok, detail = "") => { if (ok) passed += 1; else failures.push(`${name}${detail === "" ? "" : ` (${detail})`}`); };

// The address itself.
check("the Lab app's address is a host of its own under the main domain", LAB_APP_HOST === "lab.altair-op.com" && LAB_APP_ORIGIN === "https://lab.altair-op.com");
check("the install page's address is on it", LAB_APP_INSTALL_URL === `https://lab.altair-op.com${HVAC_LAB_APP_PATH}`);
check("it is not the main site's address", new URL(LAB_APP_ORIGIN).host !== new URL(PUBLIC_SITE_ORIGIN).host);

// Which hosts are the Lab app's.
for (const host of ["lab.altair-op.com", "LAB.altair-op.com", "lab.altair-op.com:443", "lab.localhost", "lab.localhost:3000"]) check(`${host} is the Lab app's address`, isLabAppHost(host));
for (const host of ["www.altair-op.com", "altair-op.com", "app.altair-op.com", "localhost:3000", "lab.evil.com", "lab.altair-op.com.evil.com", "evil-lab.altair-op.com", "altair-os-git-x.vercel.app", ""]) check(`${host || "(empty)"} is not the Lab app's address`, !isLabAppHost(host));

// From each of our hosts, where the Lab app installs.
for (const host of ["www.altair-op.com", "altair-op.com", "app.altair-op.com", "WWW.ALTAIR-OP.COM"]) check(`${host} sends the Lab's install page to the Lab app's address`, labAppOriginFor(host) === LAB_APP_ORIGIN);
check("a local main site pairs with the local Lab address, keeping the port", labAppOriginFor("localhost:3000") === "http://lab.localhost:3000" && labAppOriginFor("www.localhost:3000") === "http://lab.localhost:3000");
for (const host of ["altair-os-git-x.vercel.app", "lab.altair-op.com", "example.com", "notaltair-op.com"]) check(`${host} has no other Lab address to send to`, labAppOriginFor(host) === null);

// Leaving the Lab app's address.
check("the Lab app's address sends other pages to the main site", mainSiteOriginFor("lab.altair-op.com") === PUBLIC_SITE_ORIGIN);
check("locally it sends them to a name the local server does not take for itself", mainSiteOriginFor("lab.localhost:3000") === "http://www.localhost:3000" && labAppOriginFor("www.localhost:3000") !== null);
check("the Lab app's own origin, from itself", labAppOwnOrigin("lab.altair-op.com") === LAB_APP_ORIGIN && labAppOwnOrigin("lab.localhost:3000") === "http://lab.localhost:3000");

// What the Lab app's address serves.
check("the bare address opens the Lab", labHostRoute("/") === "lab-home");
for (const path of [HVAC_LAB_PATH, HVAC_LAB_APP_PATH, `${HVAC_LAB_PATH}/anything/below`, HVAC_LAB_MANIFEST_PATH, "/_next/static/chunks/x.js", "/api/analytics/collect", "/sw.js", "/icons/lab-icon-192.png", "/robots.txt", "/favicon.ico"]) check(`the Lab app's address serves ${path}`, labHostRoute(path) === "serve");
// The software's pages, the sign-in, and the rest of the public site never show on the Lab app's address.
for (const path of ["/login", "/signup", "/customers", "/jobs", "/dispatch", "/platform", "/technician", "/app", "/install", "/school", "/school/lessons/x", "/tools", "/pricing", "/welcome", "/setup", "/hvac-labs", "/hvac-lab-other"]) check(`the Lab app's address sends ${path} to the main site`, labHostRoute(path) === "main-site");
// The software's manifest is a file, so it is reachable there, but no page served there links it: only Lab pages are served, and they link the Lab's.
const labMeta = readFileSync("shared/lib/site/lab-app.ts", "utf8");
check("Lab pages link the Lab's manifest", /manifest:\s*HVAC_LAB_MANIFEST_PATH/.test(labMeta));
for (const page of ["app/(marketing)/hvac-lab/page.tsx", "app/(marketing)/hvac-lab/app/page.tsx"]) check(`${page} uses the Lab's manifest`, readFileSync(page, "utf8").includes("...LAB_APP_METADATA"));

// The request boundary applies the rules before any session work, and the install page names its own address.
const boundary = readFileSync("middleware.ts", "utf8");
check("the request boundary handles the Lab app's address first", boundary.indexOf("isLabAppHost(host)") > 0 && boundary.indexOf("isLabAppHost(host)") < boundary.indexOf("return updateSession(request)"));
check("the request boundary reads the asked-for address from the header and from the request's own URL", boundary.includes('request.headers.get("host")') && boundary.includes("request.nextUrl.host") && boundary.includes("asked.find(isLabAppHost)"));
check("the request boundary forwards the install page", boundary.includes("pathname === HVAC_LAB_APP_PATH") && boundary.includes("labAppOriginFor(host)"));
const installPage = readFileSync("app/(marketing)/hvac-lab/app/page.tsx", "utf8");
check("the install page's canonical address is the Lab app's", /alternates:\s*\{\s*canonical:\s*LAB_APP_INSTALL_URL\s*\}/.test(installPage));
check("the main site's sitemap does not list the install page", !readFileSync("app/sitemap.ts", "utf8").includes("HVAC_LAB_APP_PATH}"));
// On the main site the Lab's button is a link to the Lab app's address; it must not install the main site's copy in place.
const button = readFileSync("shared/components/pwa/InstallAppButton.tsx", "utf8");
check("the Lab's button is a plain link away from the Lab app's address", /app === "lab" && !lab\.here/.test(button));

const total = passed + failures.length;
if (failures.length > 0) {
  console.error(`${failures.length} of ${total} Lab app address checks failed:`);
  for (const failure of failures) console.error(`  FAIL  ${failure}`);
  process.exit(1);
}
console.log(`All ${total} Lab app address checks passed.`);
