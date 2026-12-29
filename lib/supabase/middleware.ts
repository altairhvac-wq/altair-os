import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import type { Database } from "@/lib/database/types";
import {
  resolvePostLoginRedirect,
  sanitizeNextPath,
} from "@/lib/auth/redirects";
import { syncSignupNetworkInviteCookieOnResponse } from "@/lib/auth/signup-invite-cookie";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { LANDING_PAGE_PATHS } from "@/shared/lib/site/landing-pages";
import { VIDEO_PAGE_PATH } from "@/shared/lib/site/commercial-video";
import { COMPETITOR_PAGE_PATHS } from "@/shared/lib/site/comparison-paths";
import { PUBLIC_SITE_ORIGIN } from "@/shared/lib/site/public-site";
import { COMPANY_PAGE_PATHS } from "@/shared/lib/site/about";
import { UTAH_PAGE_PATHS, UTAH_PRACTICE_EXAM_PATH } from "@/shared/lib/site/utah-pages";
import { SCHOOL_PATH } from "@/shared/lib/resources/school";
import { HVAC_LAB_APP_PATH, HVAC_LAB_MANIFEST_PATH, HVAC_LAB_PATH } from "@/shared/lib/site/hvac-lab-path";
import { PRICE_THE_CALL_PATH } from "@/shared/lib/site/price-the-call-path";
import { TOOLS_PATH } from "@/shared/lib/store/paths";
import { isHowToPath } from "@/shared/lib/help/paths";
import { getSupabaseEnv } from "./env";
import { INDEXNOW_KEY_PATH } from "@/shared/lib/site/indexnow";
import { SITE_SEARCH_INDEX_PATH } from "@/shared/lib/site/site-search-path";
import { isWebsiteFormKey, isWebsiteFormPagePath } from "@/shared/types/website-form";

const AUTH_ROUTES = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
];
const PRICING_ROUTE = "/pricing";
/** Public legal documents — linked from the marketing footer. */
const LEGAL_ROUTES = ["/privacy", "/terms"];
/**
 * Published website pages (migration 187) and the sitemap that advertises
 * them.
 *
 * ============ WHY THIS EXEMPTION EXISTS ============
 * These are the marketing site's own articles. A page that 307s an anonymous
 * visitor to /login is not published in any sense that matters: a reader sees
 * a login form, and a crawler indexes the redirect rather than the article.
 * The first live site canary hit exactly that — the page existed, was
 * `published`, had a canonical, and was unreachable.
 *
 * Being public here is not a hole. `marketing_site_pages` RLS exposes only
 * `page_state = 'published'` to anon, and the route reads through the
 * anon-key client, so a draft still 404s for a logged-out visitor. The
 * middleware decides who may KNOCK; the policy decides what they may see.
 */
const SITE_PAGE_ROUTE_PREFIX = "/insights";
/**
 * The free Contractor Business Resource Center: hub, calculators, template
 * downloads, guides and library. Constant content plus the same published
 * Insights pages (RLS-filtered) and public YouTube feeds; no account is
 * needed and nothing here reads or writes tenant data.
 */
const RESOURCES_ROUTE_PREFIX = "/resources";
/**
 * The embeddable calculators (shared/lib/resources/embeds.ts): one free
 * calculator per page, shown inside other websites. No account, no data.
 */
const EMBED_ROUTE_PREFIX = "/embed";
/**
 * The public contractor directory (migration 210): search, a page per
 * published listing, the "list your business" form and the manage page a
 * lister reaches from their email. Visitors have no account. The pages read
 * only published listings' public columns, and every change goes through a
 * Server Action that checks a signed link or the rate limit itself
 * (app/actions/directory.ts).
 */
const DIRECTORY_ROUTE_PREFIX = "/directory";
const SITEMAP_ROUTE = "/sitemap.xml";
const INSTALL_ROUTE = "/install";
const CONTACT_ROUTE = "/contact";
/** The About page and the page for technicians (shared/lib/site/about.ts). Static, no data. */
const COMPANY_PAGE_ROUTES: readonly string[] = COMPANY_PAGE_PATHS;
/** The Utah pages (shared/lib/site/utah-pages.ts): static, sourced figures, no data reads. */
const UTAH_PAGE_ROUTES: readonly string[] = UTAH_PAGE_PATHS;
/** The HVAC School (shared/lib/resources/school.ts): the course list and one static page per written lesson, no data reads. */
const SCHOOL_ROUTE = SCHOOL_PATH;
/** Search landing pages: static marketing, one per way an owner searches. */
const LANDING_ROUTES: readonly string[] = LANDING_PAGE_PATHS;
/** The commercial's watch page (shared/lib/site/commercial-video.ts). */
const VIDEO_PAGE_ROUTE = VIDEO_PAGE_PATH;
/** Internal rewrite target for the logged-out Mission Control homepage at `/`. */
const MARKETING_HOMEPAGE_ROUTE = "/welcome";
const AUTH_CALLBACK_ROUTE = "/auth/callback";
const ESTIMATE_APPROVAL_ROUTE_PREFIX = "/estimate-approval";
const INVOICE_PAYMENT_ROUTE_PREFIX = "/invoice-payment";
/**
 * "Don't send me review requests" from a Google review request email
 * (migration 224). The customer has no account. The page changes nothing on
 * its own; its button posts to a Server Action that checks the signed link
 * (app/actions/review-requests.ts). Exact path only.
 */
const REVIEW_REQUEST_STOP_ROUTE = "/review-requests/stop";
const PAYMENT_WEBHOOK_ROUTE = "/api/webhooks/payments";
const BILLING_WEBHOOK_ROUTE = "/api/webhooks/billing";
/**
 * All cron routes are public at the middleware layer; each handler enforces
 * its own CRON_SECRET bearer check (lib/automation/env.ts), which is the
 * real security boundary. Without this, Vercel cron invocations get 307'd
 * to /login and never execute.
 */
const CRON_ROUTE_PREFIX = "/api/cron/";
/** Dev-only fingerprint check for the Altair Demo Tool preflight guard. */
const DEMO_FINGERPRINT_ROUTE = "/api/demo/fingerprint";
/** Dev-only session-validity check for the Altair Demo Tool (capture contract). */
const DEMO_SESSION_ROUTE = "/api/demo/session";
/**
 * Machine-to-machine media ingest. Public at this layer for the same reason
 * the cron and agent routes are: the render pipeline posting here has no
 * browser session, so without the exemption an unauthenticated POST is 307'd
 * to /login and the handler never runs. The route enforces its own
 * ALTAIR_MEDIA_INGEST_SECRET bearer check, which is the real boundary.
 */
const MARKETING_MEDIA_INGEST_ROUTE = "/api/marketing/media/ingest";
/**
 * First-party analytics beacon (migration 202). Anonymous visitors send it, so
 * it must not redirect to /login. The handler refuses cross-site origins,
 * bots and non-production deployments itself, and writes nothing but a
 * sanitised event. Exact path only.
 */
const ANALYTICS_COLLECT_ROUTE = "/api/analytics/collect";
/**
 * "Email me these results" on the free calculators. Visitors have no account,
 * so it must not redirect to /login. The handler refuses cross-site posts,
 * recomputes the result itself and is rate limited per address and per inbox
 * (app/api/resources/email-results/route.ts). Exact path only.
 */
const RESOURCE_EMAIL_ROUTE = "/api/resources/email-results";
/**
 * The public directory's two endpoints (migration 214). Visitors and listers
 * have no account, so neither may redirect to /login:
 *   listing-event  counts a view or a tap on a published listing; refuses
 *                  bots, other sites and non-production deployments, is rate
 *                  limited, and stores counts only.
 *   media          a lister's logo or photo upload; requires the signed
 *                  manage link, stores into the PRIVATE bucket only.
 * Exact paths only.
 */
const DIRECTORY_EVENT_ROUTE = "/api/directory/listing-event";
const DIRECTORY_MEDIA_ROUTE = "/api/directory/media";
/**
 * Private calendar links (migration 223): /api/calendar/<token>.ics, fetched
 * by Google, Apple or Outlook, which cannot sign in. The random token in the
 * address is the key; the handler (app/api/calendar/[token]/route.ts) checks
 * it, rate limits, and answers 404 to anything else. One path segment under
 * the prefix, nothing deeper.
 */
const CALENDAR_FEED_ROUTE_PREFIX = "/api/calendar/";

/**
 * Files a browser or crawler fetches on its own initiative, before anyone has
 * signed in: the crawl policy, the PWA manifest and service worker, the link
 * preview image and the home-screen icon. Behind the login redirect each one
 * fails in its own way — the service worker is refused outright ("the script
 * resource is behind a redirect"), robots.txt is read as "no policy", and a
 * link preview shows nothing (launch audit H6, M1). Exact paths only; nothing
 * beneath them is implied.
 */
const PUBLIC_WEB_ASSET_ROUTES = [
  "/robots.txt",
  // The plain description of the company for AI assistants (app/llms.txt/route.ts): public facts only.
  "/llms.txt",
  // The IndexNow key file Bing fetches to confirm our URL submissions (shared/lib/site/indexnow.ts).
  INDEXNOW_KEY_PATH,
  "/manifest.webmanifest",
  // The HVAC Lab app's own manifest: a browser fetches it before anyone has signed in, like the one above.
  HVAC_LAB_MANIFEST_PATH,
  "/sw.js",
  "/opengraph-image",
  "/apple-touch-icon.png",
  "/og.png",
  // The header search's list of public pages (names and addresses only), fetched when a visitor opens the search.
  SITE_SEARCH_INDEX_PATH,
];

/**
 * Where a signed-out visitor is sent to log in, and where they are told the
 * page does not exist.
 *
 * ============ WHY UNKNOWN PATHS 404 INSTEAD OF REDIRECTING ============
 * Every path that is not public used to redirect to /login?next=<path>. For a
 * real product route that is right: the visitor wanted the dashboard, they
 * get it after signing in. For a typo in a video caption it is wrong: a
 * stranger who mistyped the address is shown a sign-in form, with no sign
 * that the page they wanted never existed (launch audit M6).
 *
 * So the redirect is kept for the prefixes that ARE the signed-in product,
 * and anything else is rewritten to a path no route serves, which renders
 * app/not-found.tsx with a 404. The rewrite — rather than letting the request
 * through to the router — is what keeps this change from opening anything:
 * a product route missing from this list 404s for a visitor; it is never
 * served. (Each product layout re-checks the session regardless.)
 *
 * The list is the set of top-level route segments under app/(admin), plus the
 * other authenticated roots. Keep it in step with the route tree; a new
 * signed-in top-level segment that is not added here answers 404 to a
 * signed-out visitor instead of sending them to log in, which is the safe
 * failure.
 */
const AUTHENTICATED_ROUTE_PREFIXES = [
  // app/(admin)
  "/alpha-tracker",
  "/community",
  "/customers",
  "/dispatch",
  "/estimates",
  "/expenses",
  // The guided setup. A new owner who follows a link to it while signed out
  // is asked to sign in, not shown a 404.
  "/get-started",
  // The welcome email links here; without this entry a new owner who opens
  // that link on a device where they are not signed in is shown a 404.
  "/help",
  "/invoices",
  "/jobs",
  "/leads",
  "/marketing",
  "/network",
  "/payments",
  "/payroll",
  "/platform",
  "/price-book",
  "/reports",
  "/sales",
  "/schedule",
  "/settings",
  "/team",
  "/technicians",
  "/time",
  "/time-clock",
  "/work",
  // other authenticated roots
  "/technician",
  "/tech",
  "/setup",
  "/activate-subscription",
  "/auth",
  "/api",
];

/** A path no route serves; the rewrite target that renders app/not-found.tsx. */
const NOT_FOUND_REWRITE_PATH = "/__not-found";

function isAuthRoute(pathname: string) {
  return AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

/** Recovery session must stay on this route to set a new password. */
function isResetPasswordRoute(pathname: string) {
  return (
    pathname === "/reset-password" || pathname.startsWith("/reset-password/")
  );
}

function isEstimateApprovalRoute(pathname: string) {
  return (
    pathname === ESTIMATE_APPROVAL_ROUTE_PREFIX ||
    pathname.startsWith(`${ESTIMATE_APPROVAL_ROUTE_PREFIX}/`)
  );
}

function isInvoicePaymentRoute(pathname: string) {
  return (
    pathname === INVOICE_PAYMENT_ROUTE_PREFIX ||
    pathname.startsWith(`${INVOICE_PAYMENT_ROUTE_PREFIX}/`)
  );
}

function isPaymentWebhookRoute(pathname: string) {
  return (
    pathname === PAYMENT_WEBHOOK_ROUTE ||
    pathname === `${PAYMENT_WEBHOOK_ROUTE}/`
  );
}

function isBillingWebhookRoute(pathname: string) {
  return (
    pathname === BILLING_WEBHOOK_ROUTE ||
    pathname === `${BILLING_WEBHOOK_ROUTE}/`
  );
}

function isCronRoute(pathname: string) {
  return pathname.startsWith(CRON_ROUTE_PREFIX);
}

function isMarketingMediaIngestRoute(pathname: string) {
  return (
    pathname === MARKETING_MEDIA_INGEST_ROUTE ||
    pathname === `${MARKETING_MEDIA_INGEST_ROUTE}/`
  );
}

function isDemoFingerprintRoute(pathname: string) {
  return (
    pathname === DEMO_FINGERPRINT_ROUTE ||
    pathname === `${DEMO_FINGERPRINT_ROUTE}/` ||
    // /api/demo/session (capture contract): answers "is this saved session
    // signed in" and must therefore be reachable WITHOUT one — a redirect
    // to /login is precisely the signed-out case it exists to report. The
    // route is dev-only (404 elsewhere) and discloses validity only.
    pathname === DEMO_SESSION_ROUTE ||
    pathname === `${DEMO_SESSION_ROUTE}/`
  );
}

function isCalendarFeedRoute(pathname: string) {
  if (!pathname.startsWith(CALENDAR_FEED_ROUTE_PREFIX)) return false;
  const rest = pathname.slice(CALENDAR_FEED_ROUTE_PREFIX.length);
  return rest.length > 0 && !rest.includes("/");
}

/**
 * Website Form (migration 232): POST /api/forms/<key> (a shop's own website
 * sends a request in) and the hosted request page /request/<key>. Nobody
 * signs in; the key is public by design and only creates leads in its own
 * company. The route and page check the key, the on/off switch, the shop's
 * website list and the rate limits themselves.
 */
function isWebsiteFormRoute(pathname: string) {
  return isWebsiteFormKey(pathname.startsWith("/api/forms/") ? pathname.slice("/api/forms/".length) : "") || isWebsiteFormPagePath(pathname);
}

function isPricingRoute(pathname: string) {
  return pathname === PRICING_ROUTE;
}

function isLegalRoute(pathname: string) {
  return LEGAL_ROUTES.includes(pathname);
}

/** A published article, or the index of them. Never a draft — RLS decides. */
function isSitePageRoute(pathname: string) {
  return (
    pathname === SITE_PAGE_ROUTE_PREFIX ||
    pathname.startsWith(`${SITE_PAGE_ROUTE_PREFIX}/`)
  );
}

function isResourcesRoute(pathname: string) {
  return (
    pathname === RESOURCES_ROUTE_PREFIX ||
    pathname.startsWith(`${RESOURCES_ROUTE_PREFIX}/`)
  );
}

function isEmbedRoute(pathname: string) {
  return pathname.startsWith(`${EMBED_ROUTE_PREFIX}/`);
}

function isDirectoryRoute(pathname: string) {
  return (
    pathname === DIRECTORY_ROUTE_PREFIX ||
    pathname.startsWith(`${DIRECTORY_ROUTE_PREFIX}/`)
  );
}

function isSitemapRoute(pathname: string) {
  return pathname === SITEMAP_ROUTE;
}

function isInstallRoute(pathname: string) {
  return pathname === INSTALL_ROUTE;
}

function isContactRoute(pathname: string) {
  return pathname === CONTACT_ROUTE;
}

function isCompanyPageRoute(pathname: string) {
  return COMPANY_PAGE_ROUTES.includes(pathname);
}

function isUtahPageRoute(pathname: string) {
  // The practice exam's topic pages (/utah/practice-exam/<exam>/<topic>) are static; unknown ones 404 in the page.
  return UTAH_PAGE_ROUTES.includes(pathname) || pathname.startsWith(`${UTAH_PRACTICE_EXAM_PATH}/`);
}

function isSchoolRoute(pathname: string) {
  // The written lesson pages (/school/<lesson>) are static; unknown ones 404 in the page.
  // The HVAC Lab (shared/lib/hvac-lab) is one static page; the furnace runs in the visitor's browser.
  // Price the Call (shared/lib/resources/price-the-call.ts) is one static page; the game runs in the visitor's browser.
  // The tool store (shared/lib/store): the shelf, one page per tool and the buying guides; unknown ones 404 in the page.
  if (pathname === TOOLS_PATH || pathname.startsWith(`${TOOLS_PATH}/`)) return true;
  return pathname === SCHOOL_ROUTE || pathname.startsWith(`${SCHOOL_ROUTE}/`) || pathname === HVAC_LAB_PATH || pathname === HVAC_LAB_APP_PATH || pathname === PRICE_THE_CALL_PATH;
}

function isLandingRoute(pathname: string) {
  return LANDING_ROUTES.includes(pathname);
}

function isVideoPageRoute(pathname: string) {
  return pathname === VIDEO_PAGE_ROUTE;
}

/** Competitor comparison pages and /switch (shared/lib/site/comparison-paths.ts). */
function isComparisonRoute(pathname: string) {
  return COMPETITOR_PAGE_PATHS.includes(pathname);
}

function isMarketingHomepageRoute(pathname: string) {
  return (
    pathname === "/" ||
    pathname === MARKETING_HOMEPAGE_ROUTE ||
    pathname.startsWith(`${MARKETING_HOMEPAGE_ROUTE}/`)
  );
}

/**
 * Agent Platform bridge routes are public at the middleware layer by design,
 * exactly like the cron routes above: each handler enforces its own
 * `AGENT_INGEST_SECRET` bearer check. Without this they would be 307'd to
 * /login and the laptop-side platform could never deliver a snapshot.
 */
function isAgentBridgeRoute(pathname: string) {
  return pathname === "/api/agent" || pathname.startsWith("/api/agent/");
}

function isPublicWebAssetRoute(pathname: string) {
  return PUBLIC_WEB_ASSET_ROUTES.includes(pathname);
}

function isAuthenticatedAppRoute(pathname: string) {
  return AUTHENTICATED_ROUTE_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/** The public marketing site: what the canonical host alone should serve. */
function isMarketingRoute(pathname: string) {
  return (
    isMarketingHomepageRoute(pathname) ||
    isPricingRoute(pathname) ||
    isLegalRoute(pathname) ||
    isSitePageRoute(pathname) ||
    isResourcesRoute(pathname) ||
    isEmbedRoute(pathname) ||
    isDirectoryRoute(pathname) ||
    isInstallRoute(pathname) ||
    isContactRoute(pathname) ||
    isCompanyPageRoute(pathname) ||
    isLandingRoute(pathname) ||
    isUtahPageRoute(pathname) ||
    isSchoolRoute(pathname) ||
    isVideoPageRoute(pathname) ||
    isComparisonRoute(pathname) ||
    // The public how-to pages (shared/lib/help): static copy, no tenant data.
    isHowToPath(pathname)
  );
}

function isPublicRoute(pathname: string) {
  return (
    isAuthRoute(pathname) ||
    isPublicWebAssetRoute(pathname) ||
    isPricingRoute(pathname) ||
    isLegalRoute(pathname) ||
    isSitePageRoute(pathname) ||
    isResourcesRoute(pathname) ||
    isEmbedRoute(pathname) ||
    isDirectoryRoute(pathname) ||
    isSitemapRoute(pathname) ||
    isInstallRoute(pathname) ||
    isContactRoute(pathname) ||
    isCompanyPageRoute(pathname) ||
    isLandingRoute(pathname) ||
    isUtahPageRoute(pathname) ||
    isSchoolRoute(pathname) ||
    isVideoPageRoute(pathname) ||
    isComparisonRoute(pathname) ||
    isHowToPath(pathname) ||
    isMarketingHomepageRoute(pathname) ||
    pathname === AUTH_CALLBACK_ROUTE ||
    isEstimateApprovalRoute(pathname) ||
    isInvoicePaymentRoute(pathname) ||
    pathname === REVIEW_REQUEST_STOP_ROUTE ||
    isPaymentWebhookRoute(pathname) ||
    isBillingWebhookRoute(pathname) ||
    isCronRoute(pathname) ||
    isAgentBridgeRoute(pathname) ||
    isMarketingMediaIngestRoute(pathname) ||
    pathname === ANALYTICS_COLLECT_ROUTE ||
    pathname === RESOURCE_EMAIL_ROUTE ||
    pathname === DIRECTORY_EVENT_ROUTE ||
    pathname === DIRECTORY_MEDIA_ROUTE ||
    isCalendarFeedRoute(pathname) ||
    isWebsiteFormRoute(pathname) ||
    isDemoFingerprintRoute(pathname)
  );
}

function withSupabaseCookies(
  target: NextResponse,
  source: NextResponse,
): NextResponse {
  source.cookies.getAll().forEach(({ name, value, ...options }) => {
    target.cookies.set(name, value, options);
  });

  return target;
}

function isSignupRoute(pathname: string) {
  return pathname === "/signup" || pathname.startsWith("/signup/");
}

function applySignupInviteCookieSync(
  request: NextRequest,
  response: NextResponse,
  pathname: string,
): NextResponse {
  if (!isSignupRoute(pathname)) {
    return response;
  }

  syncSignupNetworkInviteCookieOnResponse(
    response,
    request.nextUrl.searchParams.get("invite"),
  );

  return response;
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const { url, anonKey } = getSupabaseEnv();

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });

        supabaseResponse = NextResponse.next({ request });

        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options);
        });
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // The marketing pages have one public address. The app host serves the
  // same routes (it has to: /login and the auth callback live there), so a
  // logged-out visitor who lands on app.<domain>/pricing is sent to the
  // canonical host rather than seeing a second copy of the site.
  if (!user && isMarketingRoute(pathname)) {
    const canonicalHost = new URL(PUBLIC_SITE_ORIGIN).host;
    const requestHost = request.nextUrl.host;
    const apex = canonicalHost.replace(/^www\./, "");
    if (
      requestHost !== canonicalHost &&
      requestHost !== apex &&
      requestHost.endsWith(`.${apex}`)
    ) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.host = canonicalHost;
      // `/welcome` is an internal rewrite target; its public address is `/`.
      if (isMarketingHomepageRoute(pathname)) redirectUrl.pathname = "/";
      return withSupabaseCookies(
        NextResponse.redirect(redirectUrl, 308),
        supabaseResponse,
      );
    }
  }

  // Logged-out visitors see the Mission Control homepage at `/`.
  // Authenticated users keep the existing dashboard at `/`.
  if (!user && pathname === "/") {
    const rewriteUrl = request.nextUrl.clone();
    rewriteUrl.pathname = MARKETING_HOMEPAGE_ROUTE;
    return withSupabaseCookies(
      NextResponse.rewrite(rewriteUrl),
      supabaseResponse,
    );
  }

  // The homepage route reads no session of its own (so it can be served as
  // static HTML); a signed-in user who types /welcome belongs on the dashboard.
  if (user && pathname !== "/" && isMarketingHomepageRoute(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/";
    redirectUrl.search = "";
    return withSupabaseCookies(
      NextResponse.redirect(redirectUrl),
      supabaseResponse,
    );
  }

  if (!user && !isPublicRoute(pathname)) {
    if (isAuthenticatedAppRoute(pathname)) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/login";
      redirectUrl.searchParams.set("next", pathname);
      return withSupabaseCookies(
        NextResponse.redirect(redirectUrl),
        supabaseResponse,
      );
    }

    // Not public, not a product route: nothing lives here for anyone. Say so
    // (404 via app/not-found.tsx) rather than asking a stranger to sign in.
    const notFoundUrl = request.nextUrl.clone();
    notFoundUrl.pathname = NOT_FOUND_REWRITE_PATH;
    notFoundUrl.search = "";
    return withSupabaseCookies(
      NextResponse.rewrite(notFoundUrl),
      supabaseResponse,
    );
  }

  // Logged-in users leave login/signup/forgot-password, but must stay on
  // /reset-password after the recovery callback creates a session.
  if (user && isAuthRoute(pathname) && !isResetPasswordRoute(pathname)) {
    const redirectUrl = request.nextUrl.clone();
    const companyContext = await getActiveCompanyContext();
    const nextParam = request.nextUrl.searchParams.get("next");

    if (!companyContext) {
      redirectUrl.pathname = "/setup";
      const safeNext = sanitizeNextPath(nextParam);
      redirectUrl.search = safeNext ? `next=${encodeURIComponent(safeNext)}` : "";
    } else {
      redirectUrl.pathname = resolvePostLoginRedirect(
        companyContext,
        nextParam,
      );
      redirectUrl.search = "";
    }

    return withSupabaseCookies(
      NextResponse.redirect(redirectUrl),
      supabaseResponse,
    );
  }

  return applySignupInviteCookieSync(request, supabaseResponse, pathname);
}
