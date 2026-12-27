import os from "os";
import type { NextConfig } from "next";
// Relative import on purpose: next.config.ts is evaluated by the config loader
// before the tsconfig path alias is available.
import { buildEmbedHeaderOverrides, buildEmbedHeaderSource, buildSecurityHeaders } from "./lib/security/response-headers";
import { EMBED_TOOLS } from "./shared/lib/resources/embeds";

function getLocalDevOrigins(): string[] {
  const origins = new Set<string>();

  for (const interfaces of Object.values(os.networkInterfaces())) {
    for (const net of interfaces ?? []) {
      if (net.family === "IPv4" && !net.internal) {
        origins.add(net.address);
      }
    }
  }

  for (const origin of process.env.DEV_ALLOWED_ORIGINS?.split(",") ?? []) {
    const trimmed = origin.trim();
    if (trimmed) {
      origins.add(trimmed);
    }
  }

  return [...origins];
}

const nextConfig: NextConfig = {
  allowedDevOrigins: getLocalDevOrigins(),
  // Dev-only capture affordance for the Altair Demo Tool: the development
  // indicator badge ("Compiling…", the N overlay) would otherwise be filmed
  // into product videos. Off only when the capture server asks for it.
  ...(process.env.DEMO_TOOL_HIDE_DEV_INDICATOR?.trim() === "1"
    ? { devIndicators: false as const }
    : {}),
  // Nothing gains from announcing the framework and version to a scanner.
  poweredByHeader: false,
  /**
   * Title, description, canonical and link-preview tags always in <head>.
   *
   * Next streams metadata for dynamic pages: an ordinary browser, and
   * Googlebot, received the Insights articles with those tags inside <body>.
   * Search Console showed Google coping with it, but Lighthouse reported
   * "no meta description" and tags in <body> are outside what the HTML spec
   * and most crawlers expect. Matching every user agent turns streaming
   * metadata off; the cost is one metadata lookup before the first byte on
   * the few dynamic public pages.
   */
  htmlLimitedBots: /.*/,
  images: {
    qualities: [70, 75, 90],
    // Marketing screenshots change a few times a year, not a few times a
    // day: keep optimized variants for a day instead of the 4-hour default.
    minimumCacheTTL: 86400,
  },
  /**
   * Security headers on every response.
   *
   * Applied at the config layer rather than in middleware so they also cover
   * responses middleware does not see, and so a matcher change cannot silently
   * drop them. The policy is derived from what the application actually loads;
   * see lib/security/response-headers.ts for each directive's justification.
   */
  async headers() {
    const headerOptions = {
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      sentryDsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
      isDevelopment: process.env.NODE_ENV !== "production",
    };
    const securityHeaders = buildSecurityHeaders(headerOptions);
    // Files under /public ship with `max-age=0, must-revalidate`, so every
    // repeat visit re-checks each screenshot, icon and the link-preview
    // image. A day in the browser (a week stale-while-revalidate) is safe:
    // a recaptured screenshot keeps its name and shows within a day.
    const marketingAssetCache = {
      key: "Cache-Control",
      value: "public, max-age=86400, stale-while-revalidate=604800",
    };
    return [
      { source: "/:path*", headers: securityHeaders },
      // The embeddable calculators: the full set above still applies; these two
      // keys replace theirs so another website may frame the listed embed
      // pages and nothing else, not even an unknown address under /embed
      // (a later entry wins for the same key on the same path).
      { source: buildEmbedHeaderSource(EMBED_TOOLS.map((tool) => tool.id)), headers: buildEmbedHeaderOverrides(headerOptions) },
      // Website Form (migration 232): a shop may show its own request page
      // inside its website. Only /request/<key of the right shape>; the page
      // holds one request form and nothing signed in.
      { source: "/request/:key(wf_[A-Za-z0-9]{24})", headers: buildEmbedHeaderOverrides(headerOptions) },
      { source: "/marketing/:path*", headers: [marketingAssetCache] },
      { source: "/icons/:path*", headers: [marketingAssetCache] },
      { source: "/og.png", headers: [marketingAssetCache] },
      { source: "/favicon.svg", headers: [marketingAssetCache] },
    ];
  },

  async redirects() {
    return [
      {
        // The sidebar item is labeled "Dashboard" but the route is "/";
        // people type /dashboard and hit a 404 without this.
        source: "/dashboard",
        destination: "/",
        permanent: false,
      },
      {
        source: "/tech",
        destination: "/technician",
        permanent: false,
      },
      {
        // The tool store: NAVAC replaced the NEF6LM flaring tool with the NEF6L2 (2026-12-27). The old page keeps its links.
        source: "/tools/navac-nef6lm",
        destination: "/tools/navac-nef6l2",
        permanent: true,
      },
      // Retired design experiments (removed 2026-11-12). Old bookmarks land on
      // the dashboard instead of a 404, as their stub pages used to do.
      ...[
        "/command-center-v1",
        "/workspace-v1",
        "/dashboard-north-star-v1",
        "/dashboard-north-star-v2",
        "/altair-shell-color-lab-v1",
        "/altair-shell-north-star-v1",
        "/altair-shell-north-star-v2",
        "/altair-shell-north-star-v3",
      ].map((source) => ({ source, destination: "/", permanent: false })),
      {
        source: "/tech/jobs",
        destination: "/technician",
        permanent: false,
      },
      {
        source: "/tech/profile",
        destination: "/technician",
        permanent: false,
      },
      {
        source: "/sign-up",
        destination: "/signup",
        permanent: true,
      },
      {
        // "ZGlyZWN0b3J5" is "directory" written in base64. A visit landed on
        // /ZGlyZWN0b3 (the first ten characters) in November 2026: some shared
        // link carried an encoded, cut-off copy of the address. Nothing in this
        // repository writes it; this sends any such visit where it meant to go.
        source: "/:encoded(ZGlyZWN0b3[A-Za-z0-9_=-]*)",
        destination: "/directory",
        permanent: false,
      },
    ];
  },
};

export default nextConfig;
