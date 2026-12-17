import {
  classifyChannel,
  deviceFromUserAgent,
  isBotUserAgent,
  isValidClientId,
  normalizeHost,
  type AnalyticsChannel,
} from "@/shared/lib/analytics/attribution";
import {
  isAnalyticsRecordingEnabled,
  markInternalVisitor,
  recordAnalyticsEvent,
} from "@/lib/analytics/server-events";
import {
  ENGAGEMENT_EVENT_NAMES,
  isValidEngagementLabel,
  type EngagementEventName,
} from "@/shared/lib/analytics/engagement";
import { enforceNewVisitorBurstLimit } from "@/lib/analytics/new-visitor-burst";
import { isTwinLinkArrival } from "@/lib/analytics/link-check-twins";
import { isInternalAnalyticsUser } from "@/lib/analytics/internal";
import { canAccessPlatformAdmin } from "@/lib/database/platform-admin-emails";
import {
  enforcePublicRateLimit,
  resolveRequestAddress,
} from "@/lib/security/public-rate-limit";
import { createClient } from "@/lib/supabase/server";

export const runtime = "nodejs";

/**
 * First-party analytics beacon (migration 202).
 *
 * Public at the middleware layer (exact path only) because anonymous visitors
 * send it. It always answers 204 with no body, whatever happens: a beacon has
 * no reader, and distinguishing outcomes would only tell a scraper what was
 * accepted.
 *
 * What is refused before anything is written:
 *   - recording disabled (any non-production deployment, unless explicitly
 *     enabled for a test project);
 *   - a cross-site Origin (the beacon is same-origin only);
 *   - bots and headless browsers;
 *   - oversized or malformed bodies, unknown event names, bad ids;
 *   - more than the per-address allowance (public.analytics_collect);
 *   - the owner: a signed-in platform admin (or a plus-alias of one) is never
 *     recorded, and the browser is marked internal (migration 206) so all of
 *     its visits - past and future, signed in or not - drop out of the
 *     figures. The response then carries `x-altair-analytics: internal`, which
 *     tells that browser to stop sending beacons at all;
 *   - `exclude_device` (sent once by `?altair_analytics=off`): marks the
 *     browser internal the same way, for devices the owner never signs in on;
 *   - too many never-seen browsers from one address (10 minutes or an hour):
 *     the browser is marked automated (227) and none of its events count.
 *
 * signup_completed is NOT accepted here: only the signup action records it.
 *
 * Engagement events (migration 209: a video played, a trial button pressed, a
 * calculator used, a template downloaded) arrive here too. Each carries at
 * most a label, which must be a slug our own code chose; anything else is
 * dropped. No value a visitor typed is ever accepted.
 */

const NO_CONTENT = () => new Response(null, { status: 204 });
const INTERNAL = () => new Response(null, { status: 204, headers: { "x-altair-analytics": "internal" } });
const CLIENT_EVENTS = new Set<string>(["pageview", "page_engaged", "signup_started", "exclude_device", ...ENGAGEMENT_EVENT_NAMES]);
/** page_engaged (217): visible milliseconds since the page's last report; the database refuses more than 30 minutes. */
const MAX_ENGAGED_MS = 30 * 60 * 1000;
const CHANNELS = new Set<AnalyticsChannel>([
  "direct", "search", "social", "email", "paid", "referral", "internal", "unknown",
]);
const MAX_BODY = 4096;

/**
 * Browsers always send Origin on a POST fetch. When it is present it must
 * name exactly the host (and port) this request was sent to; an unparseable
 * Origin, or an Origin with no Host to compare against, is refused. A request
 * with no Origin at all is not a browser beacon from another site (that is
 * what this check exists to stop), so it falls through to the other checks.
 */
function isSameOriginBeacon(request: Request): boolean {
  const originHeader = request.headers.get("origin");
  if (!originHeader) return true;
  let originHost: string;
  try {
    originHost = new URL(originHeader).host.toLowerCase();
  } catch {
    return false;
  }
  const hostHeader = (request.headers.get("x-forwarded-host") ?? request.headers.get("host"))
    ?.split(",")[0]
    ?.trim()
    .toLowerCase();
  return Boolean(hostHeader) && originHost === hostHeader;
}

function str(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : null;
}

export async function POST(request: Request): Promise<Response> {
  try {
    if (!isAnalyticsRecordingEnabled()) return NO_CONTENT();

    const userAgent = request.headers.get("user-agent");
    if (isBotUserAgent(userAgent)) return NO_CONTENT();

    if (!isSameOriginBeacon(request)) return NO_CONTENT();

    const text = await request.text();
    if (!text || text.length > MAX_BODY) return NO_CONTENT();

    let body: Record<string, unknown>;
    try {
      body = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return NO_CONTENT();
    }

    const event = body.event;
    if (typeof event !== "string" || !CLIENT_EVENTS.has(event)) return NO_CONTENT();
    if (!isValidClientId(body.visitorId) || !isValidClientId(body.eventId)) return NO_CONTENT();
    const path = typeof body.path === "string" ? body.path : null;
    if (!path || !path.startsWith("/")) return NO_CONTENT();
    // A label is optional, but a malformed one refuses the whole event rather
    // than being stored blank: it means the sender is not our code.
    const label = body.label === undefined || body.label === null ? null : body.label;
    if (label !== null && !isValidEngagementLabel(label)) return NO_CONTENT();

    const address = await resolveRequestAddress();
    const limit = await enforcePublicRateLimit("public.analytics_collect", { ip: address });
    if (!limit.allowed) return NO_CONTENT();

    // page_engaged carries a whole number of visible milliseconds and nothing else.
    let engagedMs: number | null = null;
    if (event === "page_engaged") {
      if (typeof body.engagedMs !== "number" || !Number.isInteger(body.engagedMs)) return NO_CONTENT();
      if (body.engagedMs < 1 || body.engagedMs > MAX_ENGAGED_MS) return NO_CONTENT();
      engagedMs = body.engagedMs;
    }

    // Signed-in visitors: product usage is attributed to the user; the owner's
    // own sessions are not recorded at all.
    let userId: string | null = null;
    try {
      const supabase = await createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        if (isInternalAnalyticsUser(user)) {
          await markInternalVisitor(
            body.visitorId as string,
            canAccessPlatformAdmin(user) ? "platform_admin" : "internal_account",
          );
          return INTERNAL();
        }
        userId = user.id;
      }
    } catch {
      // No session readable: treat as anonymous.
    }

    if (event === "exclude_device") {
      await markInternalVisitor(body.visitorId as string, "manual");
      return INTERNAL();
    }

    // A burst of never-seen browsers from one address is a tool, not a crowd
    // (lib/analytics/new-visitor-burst.ts). Only a browser's very first
    // pageview counts (217: it used to be every pageview of its first day, so
    // a few real readers on one office or phone-carrier address used the
    // allowance up and lost pages), and only after the owner checks above.
    // Over the cap the browser is marked automated (227), so its later pages
    // and time reports leave the figures too. Before 227 only this first
    // pageview was dropped and the rest of the visit was still counted.
    if (event === "pageview" && body.firstVisit === true) {
      if (!(await enforceNewVisitorBurstLimit(address))) {
        await markInternalVisitor(body.visitorId as string, "automated");
        return NO_CONTENT();
      }
    }

    const referrerHost = normalizeHost(str(body.referrerHost, 255));
    const utm = {
      source: str(body.utmSource, 100)?.toLowerCase() ?? null,
      medium: str(body.utmMedium, 100)?.toLowerCase() ?? null,
      campaign: str(body.utmCampaign, 150),
      content: str(body.utmContent, 150),
      term: str(body.utmTerm, 150),
    };
    // Two fresh browsers on the same tagged link within seconds are a link
    // checker, not two people (lib/analytics/link-check-twins.ts, 2026-12-17).
    if (event === "pageview" && body.firstVisit === true && utm.source) {
      if (await isTwinLinkArrival({ visitorId: body.visitorId as string, path, utm })) {
        await markInternalVisitor(body.visitorId as string, "automated");
        return NO_CONTENT();
      }
    }

    // Recomputed server-side; the client's label is only a hint.
    const clientChannel = typeof body.channel === "string" ? (body.channel as AnalyticsChannel) : null;
    const channel = classifyChannel({
      referrerHost,
      utmSource: utm.source,
      utmMedium: utm.medium,
    });

    await recordAnalyticsEvent({
      event: event as "pageview" | "page_engaged" | "signup_started" | EngagementEventName,
      label: label as string | null,
      engagedMs,
      path,
      visitorId: body.visitorId as string,
      sessionId: typeof body.sessionId === "string" ? body.sessionId : null,
      eventId: body.eventId as string,
      isReturning: typeof body.isReturning === "boolean" ? body.isReturning : null,
      device: deviceFromUserAgent(userAgent),
      referrerHost,
      utm,
      channel: CHANNELS.has(channel) ? channel : (clientChannel && CHANNELS.has(clientChannel) ? clientChannel : "unknown"),
      userId,
    });
  } catch {
    // Swallowed by design: see the note above.
  }
  return NO_CONTENT();
}
