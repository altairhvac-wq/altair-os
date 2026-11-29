/**
 * Platform analytics verification (migration 202).
 *
 * Executes the SHIPPED pure rules (via the alias loader: typescript: true in
 * verify-all) and statically checks the privacy and safety guarantees the
 * feature promises:
 *
 *   - tokens never leave the browser in a beacon (path sanitising);
 *   - a "social" visit is social, a search visit is search (classification);
 *   - unknown is never shown as zero, a 0-denominator rate is null;
 *   - MRR normalises intervals and quantities and skips unpriced items;
 *   - the ingest route refuses cross-site, bots, non-production and platform
 *     admins, and cannot be used to forge signup_completed;
 *   - the tracker honours Global Privacy Control / Do Not Track;
 *   - the middleware exempts exactly one path;
 *   - the analytics table is service-role only;
 *   - rows older than 25 months are swept in small batches by the daily
 *     billing-maintenance cron and the count lands in the run record
 *     (migration 203). The batching loop runs against a fake client.
 *
 * Offline and side-effect free.
 */
import { readFileSync } from "node:fs";

const attribution = await import("@/shared/lib/analytics/attribution");
const metrics = await import("@/shared/lib/analytics/platform-metrics");
const retention = await import("@/lib/database/services/retention-sweeps");

let checks = 0;
let failures = 0;
function check(name, condition, detail = "") {
  checks += 1;
  if (condition) console.log(`  PASS  ${name}`);
  else {
    failures += 1;
    console.error(`  FAIL  ${name}${detail ? `\n        ${detail}` : ""}`);
  }
}
const read = (path) => readFileSync(path, "utf8");

// ------------------------------------------------------------------ paths
console.log("\nPaths are sanitised before they are stored");
const { sanitizePath } = attribution;
check("query and fragment dropped", sanitizePath("/pricing?utm_source=x#top") === "/pricing");
check("estimate approval token removed", sanitizePath("/estimate-approval/abc123secret") === "/estimate-approval");
check("invoice payment token removed", sanitizePath("/invoice-payment/tok_live_secret/pay") === "/invoice-payment");
check("auth callback code removed", sanitizePath("/auth/callback?code=xyz") === "/auth/callback");
check("record uuid collapsed", sanitizePath("/jobs/3f2b9c1e-1111-4222-8333-444455556666") === "/jobs/[id]");
check("garbage becomes /", sanitizePath("javascript:alert(1)") === "/" && sanitizePath(null) === "/");
check("length capped at 512", sanitizePath(`/${"a".repeat(900)}`).length <= 512);

// ------------------------------------------------------------------ channels
console.log("\nChannels are classified from UTM first, then the referrer");
const ch = (referrerHost, utmSource = null, utmMedium = null) =>
  attribution.classifyChannel({ referrerHost, utmSource, utmMedium });
check("YouTube referrer → social", ch("www.youtube.com") === "social");
check("youtu.be → social", ch("youtu.be") === "social");
check("Facebook link shim → social", ch("l.facebook.com") === "social");
check("Instagram → social", ch("l.instagram.com") === "social");
check("TikTok → social", ch("www.tiktok.com") === "social");
check("Google → search", ch("www.google.com") === "search");
check("Google ccTLD → search", ch("www.google.co.uk") === "search");
check("Bing → search", ch("www.bing.com") === "search");
check("no referrer, no utm → direct", ch(null) === "direct");
check("own host → internal", ch("app.altair-op.com") === "internal");
check("other site → referral", ch("hvac-talk.com") === "referral");
check("utm_source=youtube with no referrer → social", ch(null, "youtube", "video") === "social");
check("utm_medium=cpc wins → paid", ch("www.google.com", "google", "cpc") === "paid");
check("utm_medium=email → email", ch(null, "newsletter", "email") === "email");
check("look-alike google.evil.io is not search", ch("google.evil.io") === "referral");
check("notgoogle.com is not search", ch("notgoogle.com") === "referral");
check("google.com.au is search", ch("www.google.com.au") === "search");
check("Google sign-in return is internal, not search", ch("accounts.google.com") === "internal");
check("Microsoft / Apple sign-in returns are internal", ch("login.microsoftonline.com") === "internal" && ch("appleid.apple.com") === "internal");
check("Stripe checkout return is internal", ch("checkout.stripe.com") === "internal");

// ------------------------------------------------------------------ devices + bots
console.log("\nDevices and bots");
check("iPhone → mobile", attribution.deviceFromUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148") === "mobile");
check("Android phone → mobile", attribution.deviceFromUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile Safari") === "mobile");
check("iPad → tablet", attribution.deviceFromUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X)") === "tablet");
check("Windows → desktop", attribution.deviceFromUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/130") === "desktop");
check("Googlebot is a bot", attribution.isBotUserAgent("Mozilla/5.0 (compatible; Googlebot/2.1)"));
check("facebookexternalhit is a bot", attribution.isBotUserAgent("facebookexternalhit/1.1"));
check("HeadlessChrome is a bot", attribution.isBotUserAgent("Mozilla/5.0 HeadlessChrome/130"));
check("missing user agent is treated as a bot", attribution.isBotUserAgent(null));
check("real Chrome is not a bot", !attribution.isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36"));
check("Search Console inspection renderer is a bot", attribution.isBotUserAgent("Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 (compatible; Google-InspectionTool/1.0;)"));
check("GoogleOther is a bot", attribution.isBotUserAgent("Mozilla/5.0 (compatible; GoogleOther)"));
check("Google-Site-Verification is a bot", attribution.isBotUserAgent("Mozilla/5.0 (compatible; Google-Site-Verification/1.0)"));
check("Electron app browser panes are not visitors", attribution.isBotUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Electron/33.0.0 Safari/537.36"));
check("AI fetchers are bots", attribution.isBotUserAgent("Mozilla/5.0 (compatible; GPTBot/1.2)") && attribution.isBotUserAgent("Claude-User/1.0") && attribution.isBotUserAgent("Mozilla/5.0 PerplexityBot/1.0"));
check("Selenium / webdriver are bots", attribution.isBotUserAgent("Mozilla/5.0 Selenium WebDriver"));
check("real iPhone Safari is not a bot", !attribution.isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1"));
check("Facebook in-app browser is not a bot", !attribution.isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [FBAN/FBIOS;FBAV/480.0;FBBV/1;FBDV/iPhone16,2;FBMD/iPhone;FBSN/iOS;FBSV/18.0]"));
check("Instagram in-app browser is not a bot", !attribution.isBotUserAgent("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36 Instagram 350.0.0"));
check("LinkedIn in-app browser is not a bot", !attribution.isBotUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 [LinkedInApp]/9.30"));

// ------------------------------------------------------------------ attribution
console.log("\nAttribution from the browser is validated");
const a = attribution.sanitizeAttribution({
  source: " YouTube ",
  medium: "Video",
  campaign: "hvac-capacitor",
  referrerHost: "https://m.youtube.com/watch?v=x",
  landingPath: "/estimate-approval/secret",
  firstSeenAt: "2026-10-18T10:00:00Z",
  injected: "<script>",
});
check("source lower-cased and trimmed", a?.source === "youtube" && a?.medium === "video");
check("referrer reduced to a host", a?.referrerHost === "m.youtube.com");
check("landing path sanitised", a?.landingPath === "/estimate-approval");
check("unknown keys dropped", a && !("injected" in a));
check("empty object → null", attribution.sanitizeAttribution({}) === null);
check("oversized JSON refused", attribution.parseAttributionJson(`{"source":"${"x".repeat(3000)}"}`) === null);
check("client ids must look random", attribution.isValidClientId("abcDEF123_-abcdef12") && !attribution.isValidClientId("short") && !attribution.isValidClientId("has space in it 12345"));

// ------------------------------------------------------------------ metrics
console.log("\nUnknown is not zero");
check("rate with zero denominator is null", metrics.rate(5, 0) === null);
check("rate with unknown numerator is null", metrics.rate(null, 10) === null);
check("rate computes", metrics.rate(1, 4) === 0.25);
check("percentChange with no previous is null", metrics.percentChange(5, 0) === null);

console.log("\nFunnel");
const funnel = metrics.buildFunnel([
  { key: "visit", label: "Visit", count: null, source: "tracking" },
  { key: "signup", label: "Signup", count: 20, source: "accounts" },
  { key: "trial", label: "Trial", count: 10, source: "companies" },
  { key: "active", label: "Active", count: 2, source: "records" },
  { key: "paid", label: "Paid", count: 1, source: "subscriptions" },
]);
check("unmeasured step stays null", funnel.steps[0].count === null && funnel.steps[0].fromPrevious === null);
check("first measured step has no previous rate", funnel.steps[1].fromPrevious === null);
check("step conversion computed from the previous measured step", funnel.steps[2].fromPrevious === 0.5);
check("bottleneck is the biggest drop (trial → active, 20%)", funnel.bottleneck?.key === "active");
const tiny = metrics.buildFunnel([
  { key: "a", label: "A", count: 2, source: "x" },
  { key: "b", label: "B", count: 0, source: "x" },
]);
check("no bottleneck from a step of fewer than 3 people", tiny.bottleneck === null);

console.log("\nMRR normalisation");
const monthly = metrics.monthlyAmountFromStripeItems({
  data: [{ quantity: 1, price: { unit_amount: 3900, recurring: { interval: "month", interval_count: 1 } } }],
});
check("monthly $39 → 3900", monthly.cents === 3900 && monthly.unpriced === 0);
const annual = metrics.monthlyAmountFromStripeItems([
  { quantity: 1, price: { unit_amount: 39000, recurring: { interval: "year", interval_count: 1 } } },
]);
check("annual $390 → 3250 a month", annual.cents === 3250);
const seats = metrics.monthlyAmountFromStripeItems([
  { quantity: 3, price: { unit_amount: 1000, recurring: { interval: "month" } } },
]);
check("quantity multiplies", seats.cents === 3000);
const legacy = metrics.monthlyAmountFromStripeItems([{ plan: { amount: 7900, interval: "month" } }]);
check("legacy plan object understood", legacy.cents === 7900);
const unpriced = metrics.monthlyAmountFromStripeItems([{ quantity: 1, price: { unit_amount: null } }]);
check("unpriced item reported, not guessed", unpriced.cents === 0 && unpriced.unpriced === 1);
check("churn rate null with nobody paying", metrics.churnRate(0, 0) === null);

console.log("\nRanges and days");
const range = metrics.resolveAnalyticsRange("7d", Date.parse("2026-10-19T12:00:00Z"));
check("7d range spans 7 days", Date.parse(range.toIso) - Date.parse(range.fromIso) === 7 * 86400000);
check("unknown range key falls back to 30d", metrics.resolveAnalyticsRange("bogus", Date.now()).key === "30d");
const days = metrics.utcDayKeys("2026-10-10T15:00:00Z", "2026-10-12T01:00:00Z");
check("utc day keys inclusive", JSON.stringify(days) === JSON.stringify(["2026-10-10", "2026-10-11", "2026-10-12"]));
check(
  "countByUtcDay fills missing days with 0",
  JSON.stringify(metrics.countByUtcDay(["2026-10-11T09:00:00Z", "2026-10-11T23:00:00Z", null], days).map((d) => d.value)) === "[0,2,0]",
);

// ------------------------------------------------------------------ static guarantees
console.log("\nIngest route");
const route = read("app/api/analytics/collect/route.ts");
check("browsers may send pageview, page_engaged, signup_started, exclude_device and the named engagement events, nothing else", /CLIENT_EVENTS = new Set<string>\(\["pageview", "page_engaged", "signup_started", "exclude_device", \.\.\.ENGAGEMENT_EVENT_NAMES\]\)/.test(route));
{
  // Migration 217: visible time, visits, returning, days, website pages only.
  check("217: page_engaged carries a whole number of milliseconds, 1 ms to 30 minutes", /Number\.isInteger\(body\.engagedMs\)/.test(route) && /MAX_ENGAGED_MS = 30 \* 60 \* 1000/.test(route));
  check("217: the new-visitor limit counts only a browser's first pageview, after the owner checks", /body\.firstVisit === true/.test(route) && route.indexOf("body.firstVisit === true") > route.indexOf('event === "exclude_device"'));
  const m217 = read("supabase/migrations/217_web_analytics_accuracy.sql").replace(/--[^\n]*/g, "").toLowerCase();
  check("217: only page_engaged rows carry a time, at most 30 minutes", /engaged_ms between 1 and 1800000/.test(m217) && /event_name <> 'page_engaged' and engaged_ms is null/.test(m217));
  check("217: every website figure goes through web_analytics_is_site_path", (m217.match(/public\.web_analytics_is_site_path\(path\)/g) ?? []).length >= 4);
  check("217: customer estimate and invoice links are not website pages", /'\/estimate-approval\/%'/.test(m217) && /'\/invoice-payment\/%'/.test(m217));
  check("217: days use p_tz, not UTC", !/'utc'\)/.test(m217.split("as $$")[1] ?? "") && /at time zone p_tz\)::date/.test(m217));
  check("217: every summary read still leaves out internal browsers", (m217.match(/not exists \(select 1 from internal i/g) ?? []).length >= 4);
  check("217: the engagement table leaves out the time beacon", /not in \('pageview', 'page_engaged', 'signup_started', 'signup_completed'\)/.test(m217));
  check(
    "217: functions executable by service_role only",
    /grant execute on function public\.platform_web_analytics_summary\(timestamptz, timestamptz, text\) to service_role/.test(m217) &&
      /grant execute on function public\.platform_web_analytics_engagement\(timestamptz, timestamptz\) to service_role/.test(m217) &&
      /grant execute on function public\.web_analytics_is_site_path\(text\) to service_role/.test(m217) &&
      !/to authenticated/.test(m217) && !/to anon/.test(m217) && !/security definer/.test(m217),
  );
  const client217 = read("shared/lib/analytics/client.ts");
  check("217: a visit is shared across tabs and ends after 30 idle minutes", /VISIT_IDLE_MS = 30 \* 60 \* 1000/.test(client217) && /localStorage|storage\("local"\)/.test(client217) && !/storage\("session"\)/.test(client217));
  check("217: a pageview is sent when the path changes, not the query string", /export function trackPageview\(pathname: string\)/.test(client217) && !/useSearchParams/.test(read("shared/components/analytics/FirstPartyAnalytics.tsx")));
}
{
  // Migration 227: automated browsers left out, honest time on site (2026-11-29).
  const m227 = read("supabase/migrations/227_web_analytics_honest_counts.sql").replace(/--[^\n]*/g, "").toLowerCase();
  const route = read("app/api/analytics/collect/route.ts");
  check("227: 'automated' is an allowed left-out reason", /check \(reason in \('platform_admin', 'internal_account', 'manual', 'automated'\)\)/.test(m227));
  check("227: both aggregations read web_analytics_left_out", (m227.match(/public\.web_analytics_left_out\(/g) ?? []).length >= 2);
  check("227: pairs = two never-seen browsers, same page, within 2 seconds", /interval '2 seconds'/.test(m227) && /b\.path = a\.path/.test(m227));
  check("227: time on site counts only visits that reported a time", /case when s\.engaged_seconds > 0 then s\.engaged_seconds end as timed_seconds/.test(m227) && /order by timed_seconds/.test(m227));
  check("227: every website figure still goes through web_analytics_is_site_path", /public\.web_analytics_is_site_path\(path\)/.test(m227));
  check("227: days use p_tz", /at time zone p_tz\)::date/.test(m227));
  check("227: the one-time mark only inserts automated rows and never overwrites", /insert into public\.web_analytics_internal_visitors \(visitor_hash, reason\)/.test(m227) && /on conflict \(visitor_hash\) do nothing/.test(m227) && !/\bdelete\b|\bupdate\s+public/.test(m227));
  check(
    "227: functions executable by service_role only",
    /grant execute on function public\.web_analytics_left_out\(timestamptz, timestamptz\) to service_role/.test(m227) &&
      /grant execute on function public\.platform_web_analytics_summary\(timestamptz, timestamptz, text\) to service_role/.test(m227) &&
      !/to authenticated/.test(m227) && !/to anon/.test(m227) && !/security definer/.test(m227),
  );
  check("227: a new-browser burst marks the browser automated", /markInternalVisitor\(body\.visitorId as string, "automated"\)/.test(route));
}
{
  // Migration 209: the engagement events and their one label.
  const engagementSource = read("shared/lib/analytics/engagement.ts");
  const names = [...engagementSource.matchAll(/^\s*"([a-z_]+)",$/gm)].map((m) => m[1]);
  check("six engagement events are declared", names.length === 6, names);
  check("signup_completed is not an engagement event", !names.includes("signup_completed") && !names.includes("pageview"));
  const migration209 = read("supabase/migrations/209_site_engagement_events_and_resource_subscribers.sql");
  check("every engagement event is allowed by the 209 check constraint", names.every((name) => migration209.includes(`'${name}'`)), names);
  check("a label must be a slug in the database too", migration209.includes("event_label ~ '^[a-z0-9][a-z0-9_-]{0,63}$'") && engagementSource.includes("/^[a-z0-9][a-z0-9_-]{0,63}$/"));
  check("a malformed label drops the whole event", /if \(label !== null && !isValidEngagementLabel\(label\)\) return NO_CONTENT\(\)/.test(route));
  check("the engagement summary leaves out the owner's browsers and signed-in use", /web_analytics_internal_visitors/.test(migration209) && /e\.user_id is null/.test(migration209));
  const fields = read("shared/components/resources/calc/useCalculatorTool.ts");
  check("calculator use records the calculator's name only", /trackEngagement\("calculator_used", slug\)/.test(fields));
}
check("signup_completed cannot be posted by a browser", !/CLIENT_EVENTS[^\n]*signup_completed/.test(route));
check("cross-site origins refused", /if \(!isSameOriginBeacon\(request\)\) return NO_CONTENT\(\)/.test(route));
check("origin check fails closed (exact host:port, no Host means refuse)", /originHost === hostHeader/.test(route) && /Boolean\(hostHeader\)/.test(route) && /catch \{\s*return false;/.test(route));
check("bots refused", /isBotUserAgent\(userAgent\)/.test(route));
check("recording gated to production (or an explicit test flag)", /isAnalyticsRecordingEnabled\(\)/.test(route));
check(
  "the owner (platform admin or plus-alias) is never recorded and the browser is marked internal",
  /if \(isInternalAnalyticsUser\(user\)\) \{\s*await markInternalVisitor\(/.test(route) && /return INTERNAL\(\);/.test(route),
);
check(
  "exclude_device only marks the browser, never records a visit",
  /if \(event === "exclude_device"\) \{\s*await markInternalVisitor\(body\.visitorId as string, "manual"\);\s*return INTERNAL\(\);/.test(route),
);
const authActions = read("app/actions/auth.ts");
check(
  "owner test signups are marked internal instead of counted",
  /isInternalAnalyticsEmail\(email\)\) \{[\s\S]{0,300}?await markInternalVisitor\(analyticsVisitorId, "internal_account"\);\s*\} else if/.test(authActions),
);
check("rate limited per address", /enforcePublicRateLimit\("public\.analytics_collect"/.test(route));
check("body size capped", /text\.length > MAX_BODY/.test(route));
const events = read("lib/analytics/server-events.ts");
check("visitor ids are hashed before storage", /visitor_hash: hashAuditSubject\("analytics_visitor"/.test(events));
check("paths sanitised server-side too", /path: sanitizePath\(input\.path\)/.test(events));
check("retries cannot double-count (dedupe key upsert)", /onConflict: "dedupe_key", ignoreDuplicates: true/.test(events));
check("production-only by default", /VERCEL_ENV === "production"/.test(events));

console.log("\nBrowser tracker");
const client = read("shared/lib/analytics/client.ts");
check("Global Privacy Control honoured", /globalPrivacyControl === true\) return false/.test(client));
check("Do Not Track honoured", /doNotTrack === "1"/.test(client));
check("device opt-out supported", /altair_analytics/.test(client) && /OPT_OUT_KEY/.test(client));
check("no cookies are set by the tracker", !/document\.cookie/.test(client));
check("automated browsers never send", /navigator\.webdriver === true\) return false/.test(client));
check("prerendered pages count only once opened", /prerenderingchange/.test(client));
check("a browser the server marks internal stops sending", /x-altair-analytics"\) === "internal"/.test(client));
const layout = read("app/layout.tsx");
check("tracker mounted once in the root layout", (layout.match(/<FirstPartyAnalytics \/>/g) ?? []).length === 1);

console.log("\nPerimeter and data access");
const middleware = read("lib/supabase/middleware.ts");
check("exactly the collect path is public", /pathname === ANALYTICS_COLLECT_ROUTE/.test(middleware) && /ANALYTICS_COLLECT_ROUTE = "\/api\/analytics\/collect"/.test(middleware));
check("no /api/analytics prefix exemption", !/startsWith\(["'`]\/api\/analytics/.test(middleware));
const migration = read("supabase/migrations/202_first_party_web_analytics.sql").replace(/--[^\n]*/g, "").toLowerCase();
check("no IP or user-agent column", !/\b(ip_address|ip|user_agent)\s+(text|inet)/.test(migration));
check("anon and authenticated get nothing", /revoke all on table public\.web_analytics_events from anon/.test(migration) && /revoke all on table public\.web_analytics_events from authenticated/.test(migration));
check("summary function executable by service_role only", /grant execute on function public\.platform_web_analytics_summary\(timestamptz, timestamptz\) to service_role/.test(migration) && !/to authenticated/.test(migration.split("platform_web_analytics_summary").slice(-1)[0]));
const m206 = read("supabase/migrations/206_web_analytics_internal_visitors.sql").replace(/--[^\n]*/g, "").toLowerCase();
check(
  "206: internal-browser table is service-role only",
  /revoke all on table public\.web_analytics_internal_visitors from anon/.test(m206) &&
    /revoke all on table public\.web_analytics_internal_visitors from authenticated/.test(m206) &&
    /enable row level security/.test(m206),
);
check("206: every summary read leaves out internal browsers", (m206.match(/not exists \(select 1 from internal i/g) ?? []).length >= 4);
check(
  "206: summary executable by service_role only",
  /grant execute on function public\.platform_web_analytics_summary\(timestamptz, timestamptz, text\) to service_role/.test(m206) && !/to authenticated/.test(m206),
);
check("206: nothing is deleted", !/\bdelete from\b|\btruncate\b/.test(m206));
const page = read("app/(admin)/platform/analytics/page.tsx");
check("analytics page re-checks platform admin", /await requirePlatformAdmin\(\)/.test(page));
const service = read("lib/database/services/platform-analytics.ts");
check("multi-row reads page past PostgREST's 1,000-row cap", /\.range\(from, to\)/.test(service) && /PAGE_SIZE = 1000/.test(service));
check("internal and demo companies excluded", /internalCompanyIds/.test(service) && /parseCompanyDemoDataSettings/.test(service));
check("expiring-trial list only includes trials with time left", /return left > 0 && left <= EXPIRING_WITHIN_DAYS \* DAY_MS;/.test(service));
check("past-end Stripe trials surface as a sync warning", /label: "Trial status sync"/.test(service));
check("active trials use the app's effective trial status", /resolveEffectiveSubscriptionStatus/.test(service));

console.log("\nRetention: 25 months, swept in batches by billing-maintenance");
check("retention period is 25 months", retention.WEB_ANALYTICS_RETENTION_MONTHS === 25);
check(
  "batches are small and the sweep is bounded",
  retention.WEB_ANALYTICS_SWEEP_BATCH_SIZE > 0 &&
    retention.WEB_ANALYTICS_SWEEP_BATCH_SIZE <= 10_000 &&
    retention.WEB_ANALYTICS_SWEEP_MAX_BATCHES > 0 &&
    retention.WEB_ANALYTICS_SWEEP_TIME_BUDGET_MS <= 10_000,
);
/** A fake service client holding `backlog` expired rows; each rpc deletes one batch. */
function fakeSweepClient(backlog, { failOn = null, errorCode = null } = {}) {
  const calls = [];
  return {
    calls,
    rpc: async (name, args) => {
      calls.push({ name, args });
      if (errorCode && (failOn === null || calls.length === failOn)) {
        return { data: null, error: { code: errorCode, message: "simulated" } };
      }
      const deleted = Math.min(backlog, args.p_batch_size);
      backlog -= deleted;
      return { data: deleted, error: null };
    },
  };
}
{
  const client = fakeSweepClient(4_500);
  const r = await retention.sweepWebAnalyticsEvents(client, { batchSize: 2_000 });
  check("a backlog is deleted batch by batch until a short batch", r.deleted === 4_500 && r.batches === 3 && r.complete && r.installed && r.error === null, JSON.stringify(r));
  check("every call asks for the 25-month cutoff and the batch size", client.calls.every((c) => c.name === "sweep_web_analytics_events" && c.args.p_retain_months === 25 && c.args.p_batch_size === 2_000));
}
{
  const r = await retention.sweepWebAnalyticsEvents(fakeSweepClient(0));
  check("nothing expired: one call, complete, zero deleted", r.deleted === 0 && r.batches === 1 && r.complete, JSON.stringify(r));
}
{
  const r = await retention.sweepWebAnalyticsEvents(fakeSweepClient(1_000_000), { batchSize: 1_000, maxBatches: 3 });
  check("a backlog larger than the cap stops and reports incomplete", r.deleted === 3_000 && r.batches === 3 && !r.complete && r.error === null, JSON.stringify(r));
}
{
  const r = await retention.sweepWebAnalyticsEvents(fakeSweepClient(10_000, { failOn: 2, errorCode: "57014" }), { batchSize: 1_000 });
  check("a failing batch stops the loop, keeps the count so far, and reports an error", r.deleted === 1_000 && !r.complete && r.error === "web analytics sweep failed", JSON.stringify(r));
}
{
  const r = await retention.sweepWebAnalyticsEvents(fakeSweepClient(0, { errorCode: "PGRST202" }));
  check("migration not applied yet is reported as not installed, not as a failure", !r.installed && r.complete && r.error === null && r.deleted === 0, JSON.stringify(r));
}
const sweepSql = read("supabase/migrations/203_web_analytics_retention_sweep.sql").replace(/--[^\n]*/g, "").toLowerCase();
check("sweep deletes the oldest expired rows, one bounded batch per call", /make_interval\(months => p_retain_months\)/.test(sweepSql) && /order by e\.occurred_at\s+limit p_batch_size/.test(sweepSql));
check("sweep refuses a missing retention or an oversized batch", /p_retain_months is null or p_retain_months < 1/.test(sweepSql) && /p_batch_size > 10000/.test(sweepSql));
check("sweep is not security definer", !/security\s+definer/.test(sweepSql));
const sweepFn = "public\\.sweep_web_analytics_events\\(integer, integer\\)";
check(
  "sweep is executable by service_role only",
  ["public", "anon", "authenticated"].every((role) => new RegExp(`revoke all on function ${sweepFn} from ${role};`).test(sweepSql)) &&
    new RegExp(`grant execute on function ${sweepFn} to service_role;`).test(sweepSql) &&
    !/to (anon|authenticated)\b/.test(sweepSql),
);
const sweeps = read("lib/database/services/retention-sweeps.ts");
check("runRetentionSweeps runs the analytics sweep", /await sweepWebAnalyticsEvents\(client\)/.test(sweeps));
const cron = read("app/api/cron/billing-maintenance/route.ts");
const runRecord = cron.split("recordPlatformAutomationRunFinished(runId")[1] ?? "";
check("billing-maintenance records the deleted count in platform_automation_runs", /webAnalyticsEventsSwept: retention\.webAnalyticsEventsDeleted/.test(runRecord));
check("an unfinished analytics backlog makes the run partial, not succeeded", /result\.cycleComplete && retention\.webAnalyticsSweepComplete/.test(cron));
const vercel = JSON.parse(read("vercel.json"));
check("no extra cron entry: the sweep rides billing-maintenance", vercel.crons.filter((c) => c.path === "/api/cron/billing-maintenance").length === 1 && !vercel.crons.some((c) => /analytics|retention/.test(c.path)));

console.log(`\n${checks} checks, ${failures} failures`);
process.exit(failures ? 1 : 0);
