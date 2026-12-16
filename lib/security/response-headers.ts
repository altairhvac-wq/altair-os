/**
 * Production HTTP security headers.
 *
 * ==================== WHAT WAS MISSING ====================
 * The application shipped with no security response headers at all: no CSP, no
 * clickjacking protection, no HSTS, no nosniff, no referrer policy. The two
 * pages a customer's customer sees — public estimate approval and public
 * invoice payment, one of which leads to a card form — were equally
 * unprotected against being framed by a third party.
 *
 * ==================== BUILT FROM WHAT THE APP ACTUALLY LOADS ====================
 * A copy-pasted CSP that breaks Checkout is worse than none, because it will
 * be removed in a hurry and never come back. Every directive below is derived
 * from a real dependency in this codebase:
 *
 *   next/font/google        Fonts are self-hosted at build time. No external
 *                           font host is needed, so font-src stays 'self'.
 *   Meta Pixel              An inline bootstrap script that loads
 *                           connect.facebook.net, plus a www.facebook.com
 *                           tracking pixel image.
 *   mapbox-gl               Creates Workers from blob: URLs, fetches tiles and
 *                           geocoding from api.mapbox.com, and reports to
 *                           events.mapbox.com.
 *   Supabase                REST and Realtime — https and wss to the project
 *                           host; signed Storage URLs serve receipt and
 *                           attachment images from the same host.
 *   Stripe                  Checkout is a full-page REDIRECT, not an embed.
 *                           Nothing loads js.stripe.com and nothing frames
 *                           Stripe, so no allowance is required.
 *   Sentry (browser)        instrumentation-client.ts posts error envelopes
 *                           to the ingest host named in NEXT_PUBLIC_SENTRY_DSN.
 *                           Only that origin is allowed, and only when the
 *                           DSN is configured.
 *
 * ==================== THE KNOWN LIMITATION ====================
 * script-src includes 'unsafe-inline'. Next.js emits inline bootstrap and
 * Flight-payload scripts, and the Meta Pixel bootstrap is inline, so a strict
 * policy needs per-request nonces threaded through middleware. That is a
 * larger change than this hardening pass should make, and it is documented
 * rather than hidden.
 *
 * This is still worth shipping now. The directives that do NOT depend on
 * script-src are the ones that close the audit findings:
 *   frame-ancestors 'none'  no third party can frame the payment page
 *   object-src 'none'       no plugin content
 *   base-uri 'self'         an injected <base> cannot re-point relative URLs
 *   form-action             a form cannot be made to POST to an attacker
 * plus HSTS, nosniff, referrer policy and a restrictive permissions policy.
 *
 * UPGRADE PATH: emit a nonce in middleware, add it to script-src, drop
 * 'unsafe-inline', and move the Meta Pixel bootstrap onto the nonce.
 */

export type SecurityHeader = { key: string; value: string };

/** Hosts the Meta Pixel needs when NEXT_PUBLIC_META_PIXEL_ID is configured. */
const META_PIXEL_SCRIPT_HOST = "https://connect.facebook.net";
const META_PIXEL_IMAGE_HOST = "https://www.facebook.com";

/**
 * Cloudflare Turnstile on the public auth forms: the widget script and the
 * challenge iframe both load from this origin. Same value as
 * TURNSTILE_ORIGIN in shared/lib/auth/captcha.ts.
 */
const TURNSTILE_HOST = "https://challenges.cloudflare.com";
/** YouTube's privacy-enhanced player: the only YouTube address allowed in a frame. */
const YOUTUBE_PLAYER_ORIGIN = "https://www.youtube-nocookie.com";

/** Mapbox GL JS tile, style, geocoding and telemetry hosts. */
const MAPBOX_HOSTS = ["https://api.mapbox.com", "https://events.mapbox.com"];

function originOf(rawUrl: string | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

/**
 * Builds the Content-Security-Policy value.
 *
 * `isDevelopment` adds 'unsafe-eval' and the dev websocket, both of which the
 * Next.js dev server requires and neither of which should ever be present in a
 * production response.
 */
export function buildContentSecurityPolicy(options: {
  supabaseUrl?: string;
  /** NEXT_PUBLIC_SENTRY_DSN; only its origin is used. */
  sentryDsn?: string;
  isDevelopment: boolean;
  /**
   * Who may show the page in a frame. "none" (the default) for everything;
   * "any" only for the embeddable calculators under /embed/, through
   * `buildEmbedHeaderOverrides` below. Nothing else may pass "any".
   */
  frameAncestors?: "none" | "any";
}): string {
  const supabaseOrigin = originOf(options.supabaseUrl);
  const sentryIngestOrigin = originOf(options.sentryDsn);
  const supabaseWs = supabaseOrigin
    ? supabaseOrigin.replace(/^https:/, "wss:").replace(/^http:/, "ws:")
    : null;

  const scriptSrc = [
    "'self'",
    // See "THE KNOWN LIMITATION" above.
    "'unsafe-inline'",
    META_PIXEL_SCRIPT_HOST,
    TURNSTILE_HOST,
    ...(options.isDevelopment ? ["'unsafe-eval'"] : []),
  ];

  const connectSrc = [
    "'self'",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
    ...(supabaseWs ? [supabaseWs] : []),
    ...MAPBOX_HOSTS,
    META_PIXEL_IMAGE_HOST,
    ...(sentryIngestOrigin ? [sentryIngestOrigin] : []),
    ...(options.isDevelopment ? ["ws:", "http://localhost:*"] : []),
  ];

  const imgSrc = [
    "'self'",
    "data:",
    "blob:",
    ...(supabaseOrigin ? [supabaseOrigin] : []),
    "https://api.mapbox.com",
    META_PIXEL_IMAGE_HOST,
    // YouTube lesson covers on /school and the library.
    "https://i.ytimg.com",
  ];

  const directives: [string, string[]][] = [
    ["default-src", ["'self'"]],
    ["script-src", scriptSrc],
    // Tailwind and mapbox-gl both inject style elements at runtime.
    ["style-src", ["'self'", "'unsafe-inline'"]],
    ["img-src", imgSrc],
    // Fonts are self-hosted by next/font. data: covers inlined subsets.
    ["font-src", ["'self'", "data:"]],
    ["connect-src", connectSrc],
    // mapbox-gl instantiates its worker from a blob: URL.
    ["worker-src", ["'self'", "blob:"]],
    ["child-src", ["'self'", "blob:"]],
    // Signed Storage URLs serve receipt PDFs and marketing video.
    ["media-src", ["'self'", "blob:", ...(supabaseOrigin ? [supabaseOrigin] : [])]],
    ["object-src", ["'none'"]],
    ["base-uri", ["'self'"]],
    ["form-action", ["'self'"]],
    // The clickjacking control. Nothing in this application is meant to be
    // embedded, least of all the public invoice payment page. The one
    // exception is the embeddable calculators (see buildEmbedHeaderOverrides).
    ["frame-ancestors", [options.frameAncestors === "any" ? "*" : "'none'"]],
    // Turnstile renders its challenge in an iframe. School lessons play in YouTube's
    // no-cookie player, which loads only after a visitor presses play (LessonVideo.tsx).
    ["frame-src", ["'self'", TURNSTILE_HOST, YOUTUBE_PLAYER_ORIGIN]],
    ["manifest-src", ["'self'"]],
    ["upgrade-insecure-requests", []],
  ];

  return directives
    .map(([name, values]) => (values.length ? `${name} ${values.join(" ")}` : name))
    .join("; ");
}

/**
 * The full header set applied to every response.
 *
 * HSTS is omitted outside production on purpose: pinning HTTPS for localhost
 * makes local development over http impossible and is remembered by the
 * browser long after the header is removed.
 */
export function buildSecurityHeaders(options: {
  supabaseUrl?: string;
  sentryDsn?: string;
  isDevelopment: boolean;
}): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    {
      key: "Content-Security-Policy",
      value: buildContentSecurityPolicy(options),
    },
    // Redundant with frame-ancestors for modern browsers; retained for older
    // ones that honour only this.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    // Send the origin cross-site, the full path same-origin. A public
    // estimate-approval URL contains a bearer-equivalent token in its path, so
    // a full-URL referrer would leak it to any host the page links out to.
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      // Geolocation is allowed for the technician dispatch map; autoplay is allowed
      // for the site's own media (the muted homepage commercial preview) and for the
      // School's YouTube player, so one press on play is enough; the rest
      // are capabilities this application never uses.
      value: [
        "accelerometer=()",
        `autoplay=(self "${YOUTUBE_PLAYER_ORIGIN}")`,
        "camera=()",
        "display-capture=()",
        "encrypted-media=()",
        "geolocation=(self)",
        "gyroscope=()",
        "magnetometer=()",
        "microphone=()",
        "payment=()",
        "usb=()",
        "xr-spatial-tracking=()",
      ].join(", "),
    },
    { key: "X-DNS-Prefetch-Control", value: "on" },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];

  if (!options.isDevelopment) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}

/**
 * The header source for the embeddable calculators: the ONLY paths another
 * website may show in a frame.
 *
 * It names each page (/embed/labor-rate, ...), never the folder. A source of
 * "/embed/:path*" would also relax the headers on /embed itself and on every
 * unknown address under it, which answer with the page-not-found screen and
 * its links to the rest of the site. Ids are checked so a typo or a pattern
 * character can never widen the match.
 *
 * Next.js matches sources without regard to case, so /EMBED/labor-rate also
 * gets these headers. That address is a page-not-found screen; FrameGuard
 * blanks it inside a frame without relying on the headers.
 */
export function buildEmbedHeaderSource(ids: readonly string[]): string {
  if (ids.length === 0) throw new Error("No embeddable pages listed.");
  for (const id of ids) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) throw new Error(`Not a plain embed id: ${id}`);
  }
  return `/embed/:tool(${ids.join("|")})`;
}

/**
 * The two headers that differ on the embed pages, applied in next.config.ts AFTER
 * the full set, so they replace the same two keys there and nothing else.
 *
 * ============ WHY THIS EXCEPTION EXISTS ============
 * Other websites (a supplier, a trade school, an affiliate) can put a free
 * calculator on their own page, with a link back. That needs a page a third
 * party may frame; every other response keeps frame-ancestors 'none' and
 * X-Frame-Options DENY.
 *
 * ============ WHAT KEEPS IT HARMLESS ============
 * An embed page holds one calculator: no sign-in, no account data, no form
 * that posts anywhere, no payment. There is nothing on it for a hostile
 * frame to trick a visitor into pressing. Links inside it open a new tab
 * (shared/components/resources/embed/EmbedFrame.tsx), and any other page
 * that finds itself in a frame blanks itself
 * (shared/components/security/FrameGuard.tsx).
 *
 * X-Frame-Options has no "allow" value and a header set for "/:path*" cannot
 * be removed for a sub-path, only replaced. Browsers that support
 * frame-ancestors ignore X-Frame-Options when both are present; "ALLOWALL" is
 * the long-standing value older browsers treat as "no restriction".
 */
export function buildEmbedHeaderOverrides(options: {
  supabaseUrl?: string;
  sentryDsn?: string;
  isDevelopment: boolean;
}): SecurityHeader[] {
  return [
    { key: "Content-Security-Policy", value: buildContentSecurityPolicy({ ...options, frameAncestors: "any" }) },
    { key: "X-Frame-Options", value: "ALLOWALL" },
  ];
}
