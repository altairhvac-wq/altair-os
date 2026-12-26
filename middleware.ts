import { type NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { HVAC_LAB_APP_PATH, HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { isLabAppHost, labAppOriginFor, labAppOwnOrigin, labHostRoute, mainSiteOriginFor } from "@/shared/lib/site/lab-app-host";

/**
 * A fetch made by a page (the framework's own in-page fetch for a link, on a click or a prefetch), as opposed to the
 * browser loading a page. A fetch cannot follow a redirect to another address, so it gets an empty answer instead;
 * the framework then loads the page the ordinary way, and that request is the one that gets redirected.
 *
 * The framework hides its own fetch headers from this file (node_modules/next/dist/docs: "RSC requests and
 * rewrites"), so this reads what the browser itself says about the request: it is a browser (it sends
 * Sec-Fetch-Dest) and it is not asking for a page (Accept has no text/html). The destination label alone is not
 * enough: the site's service worker (public/sw.js) passes every page load through its own fetch, which arrives
 * labelled as a fetch but still asks for text/html. A client that sends no label at all (a search engine, a link
 * preview, a command line) is treated as loading a page.
 */
function isPageFetch(request: NextRequest): boolean {
  if (!request.headers.has("sec-fetch-dest")) return false;
  return !(request.headers.get("accept") ?? "").includes("text/html");
}

/** Sends the visitor to the same page on another of our addresses. Temporary on purpose: what each address serves may grow. */
function sendTo(request: NextRequest, origin: string, pathname: string): NextResponse {
  if (isPageFetch(request)) return new NextResponse(null, { status: 204 });
  const search = new URLSearchParams(request.nextUrl.searchParams);
  search.delete("_rsc");
  const query = search.toString();
  return NextResponse.redirect(`${origin}${pathname}${query ? `?${query}` : ""}`, 307);
}

export async function middleware(request: NextRequest) {
  // The address the browser asked for. In production the Host header and the request's own URL agree. On a local
  // server the URL always says localhost, so the header comes first; both are read so that neither arrangement can
  // leave the Lab app's address unrecognised, which would bounce its install page between the two addresses.
  const asked = [request.headers.get("host"), request.nextUrl.host].filter((name): name is string => Boolean(name));
  const host = asked.find(isLabAppHost) ?? asked[0] ?? "";
  const { pathname } = request.nextUrl;

  // The HVAC Lab app's own address serves the Lab and nothing else (shared/lib/site/lab-app-host.ts). It has no
  // sign-in, so the session work below is skipped there.
  if (isLabAppHost(host)) {
    const route = labHostRoute(pathname);
    if (route === "serve") return NextResponse.next();
    if (route === "lab-home") return sendTo(request, labAppOwnOrigin(host), HVAC_LAB_PATH);
    return sendTo(request, mainSiteOriginFor(host), pathname);
  }

  // The Lab app installs from its own address, so its install page lives there.
  if (pathname === HVAC_LAB_APP_PATH) {
    const labOrigin = labAppOriginFor(host);
    if (labOrigin) return sendTo(request, labOrigin, pathname);
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|hvac-lab-draco/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|mp4|webm|mp3|glb|hdr)$).*)",
  ],
};
