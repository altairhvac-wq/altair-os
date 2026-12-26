import { HVAC_LAB_APP_PATH, HVAC_LAB_PATH } from "./hvac-lab-path";

/**
 * The HVAC Lab app's own address.
 *
 * ============ WHY (owner, 2026-12-26) ============
 * The business software's app reaches the whole site ("/"; its pages sit at about 30 top-level addresses, so it
 * cannot be narrower). A browser that already has it installed treats every page on that address as part of it and
 * never offers a second app from inside it, so on the owner's own PC Chrome would not install the Lab. Their words:
 * "I would prefer google chrome as my browser choice". Google's guide for two apps on one site says the same and
 * recommends one address per app.
 *
 * So the installed Lab lives on its own address, lab.altair-op.com. It is the same deployment; only the host differs,
 * and to a browser a different host is a different site, so the two apps install side by side in either order.
 *
 *   - The Lab web page people find in search stays at www.altair-op.com/hvac-lab. Nothing about search changes.
 *   - The Lab's install page lives here: /hvac-lab/app on any other host of ours is sent to this one.
 *   - This host serves the Lab and nothing else. Any other page asked for here is sent back to the main site, so
 *     there is never a second copy of the site, a sign-in, or the software's own app on this address.
 *
 * Each address keeps its own browser storage, so a rank earned in the Lab on the website does not show inside the
 * app. The install page says so.
 *
 * No imports beyond the Lab's paths, so the request boundary (middleware.ts) and client code can both read it.
 */
export const LAB_APP_HOST = "lab.altair-op.com";
export const LAB_APP_ORIGIN = `https://${LAB_APP_HOST}`;
/** The one page the Lab app installs from. */
export const LAB_APP_INSTALL_URL = `${LAB_APP_ORIGIN}${HVAC_LAB_APP_PATH}`;

/**
 * The same pair on a developer's machine. Browsers send any name ending in .localhost to this computer.
 *
 * Leaving the Lab's address locally goes to www.localhost, not localhost: the local server believes its own name is
 * localhost whatever the browser asked for (127.0.0.1 too), and it shortens a redirect to "its own" address into a
 * bare path, which on lab.localhost would land back on lab.localhost and loop. In production each address knows its
 * own name.
 */
const LOCAL_LAB_NAME = "lab.localhost";
const LOCAL_MAIN_NAMES: readonly string[] = ["localhost", "www.localhost", "127.0.0.1"];
const LOCAL_MAIN_RETURN_NAME = "www.localhost";
const MAIN_HOST = "www.altair-op.com";
/** Our hosts that pair with the Lab's. A preview deployment's host is not here: it has no Lab address, so it keeps everything in one place. */
const MAIN_NAMES: readonly string[] = [MAIN_HOST, "altair-op.com", "app.altair-op.com"];

const nameOf = (host: string): string => host.trim().toLowerCase().replace(/:\d+$/, "");
const portOf = (host: string): string => /:\d+$/.exec(host.trim())?.[0] ?? "";

/** True when the request, or the page, is on the Lab app's own address. `host` may carry a port. */
export function isLabAppHost(host: string): boolean {
  const name = nameOf(host);
  return name === LAB_APP_HOST || name === LOCAL_LAB_NAME;
}

/** The Lab app's address for a visitor on `host`, as an origin, or null when that host has none (a preview deployment). */
export function labAppOriginFor(host: string): string | null {
  const name = nameOf(host);
  if (MAIN_NAMES.includes(name)) return LAB_APP_ORIGIN;
  if (LOCAL_MAIN_NAMES.includes(name)) return `http://${LOCAL_LAB_NAME}${portOf(host)}`;
  return null;
}

/** The main site's origin, seen from the Lab app's address. */
export function mainSiteOriginFor(labHost: string): string {
  return nameOf(labHost) === LOCAL_LAB_NAME ? `http://${LOCAL_MAIN_RETURN_NAME}${portOf(labHost)}` : `https://${MAIN_HOST}`;
}

/** The Lab app's own origin, seen from itself. */
export function labAppOwnOrigin(labHost: string): string {
  return nameOf(labHost) === LOCAL_LAB_NAME ? `http://${LOCAL_LAB_NAME}${portOf(labHost)}` : LAB_APP_ORIGIN;
}

/**
 * What the Lab app's address does with a request.
 *   "serve": the Lab, its files, and the calls it makes.
 *   "lab-home": the bare address opens the Lab.
 *   "main-site": everything else belongs to the main site.
 */
export type LabHostRoute = "serve" | "lab-home" | "main-site";

export function labHostRoute(pathname: string): LabHostRoute {
  if (pathname === "/") return "lab-home";
  // The Lab, its pages, and its manifest (/hvac-lab.webmanifest).
  if (pathname === HVAC_LAB_PATH || pathname.startsWith(`${HVAC_LAB_PATH}/`) || pathname.startsWith(`${HVAC_LAB_PATH}.`)) return "serve";
  // The framework's own files, the calls a page makes (the visit count among them), and plain files (icons, the service worker, robots.txt).
  if (pathname.startsWith("/_next/") || pathname.startsWith("/api/") || /\.[a-z0-9]{2,11}$/i.test(pathname)) return "serve";
  return "main-site";
}
