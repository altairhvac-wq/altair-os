import type { NextRequest } from "next/server";
import { shouldUseTechnicianHome } from "@/lib/auth/redirects";
import { resolveAuthRedirectOrigin } from "@/lib/auth/request-origin";
import {
  listCalendarFeedJobs,
  resolveCalendarFeedForToken,
  touchCalendarFeedFetched,
  type ResolvedCalendarFeed,
} from "@/lib/calendar/feeds";
import { buildCompanyPermissionMap } from "@/lib/database/types/roles";
import {
  enforcePublicRateLimit,
  resolveRequestAddress,
} from "@/lib/security/public-rate-limit";
import { buildIcsCalendar } from "@/shared/lib/calendar/ics";
import {
  buildJobCalendarEvents,
  calendarFeedWindow,
} from "@/shared/lib/calendar/job-events";
import { buildWorkJobHref } from "@/shared/lib/work/work-hub";
import { parseCalendarFeedTokenParam } from "@/shared/types/calendar-feed";

/**
 * GET /api/calendar/<token>.ics: a person's private calendar link.
 *
 * ============ A PUBLIC ENTRY POINT ============
 * Calendar apps cannot sign in, so the random token in the address is the
 * only key. The middleware lets /api/calendar/ through without a session;
 * this handler is the boundary:
 *   1. a token that cannot be one is refused before anything is read;
 *   2. the rate limit runs (per address and per token);
 *   3. the token is hashed and looked up; a reset or unknown token, an
 *      owner who left the company, and an owner whose role no longer allows
 *      what the link shows all answer the same bare 404;
 *   4. only then are that company's jobs read, through the service role,
 *      scoped by the company id the link belongs to.
 *
 * The token is never logged. A failure is a bare 503 with no detail.
 *
 * Read only: GET (and the HEAD Next derives from it). Nothing a calendar app
 * sends can change anything in Altair.
 */

const NOT_FOUND = () =>
  new Response("Not found", {
    status: 404,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });

function calendarName(feed: ResolvedCalendarFeed): string {
  switch (feed.scope) {
    case "mine":
      return `My jobs · ${feed.companyName}`;
    case "all":
      return `All jobs · ${feed.companyName}`;
    case "technician":
      return `${feed.technicianName ?? "Technician"}'s jobs · ${feed.companyName}`;
  }
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> },
) {
  const token = parseCalendarFeedTokenParam((await params).token);
  if (!token) return NOT_FOUND();

  const limit = await enforcePublicRateLimit("public.calendar_feed", {
    ip: await resolveRequestAddress(),
    token,
  });
  if (!limit.allowed) {
    return new Response("Too many requests", {
      status: 429,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": String(Math.max(60, limit.retryAfterSeconds)),
      },
    });
  }

  try {
    const feed = await resolveCalendarFeedForToken(token);
    if (!feed) return NOT_FOUND();

    const now = new Date();
    const window = calendarFeedWindow(now);
    const [rows, { origin }] = await Promise.all([
      listCalendarFeedJobs(feed, window),
      resolveAuthRedirectOrigin(),
    ]);

    // The job opens where its owner works: the technician view for people
    // whose home is the technician app, the Work hub for everyone else.
    const technicianHome = shouldUseTechnicianHome({
      role: feed.ownerRole,
      permissions: buildCompanyPermissionMap(feed.ownerRole),
    });
    const base = (origin ?? "https://app.altair-op.com").replace(/\/+$/, "");
    const jobUrl = (jobId: string) =>
      technicianHome
        ? `${base}/technician/schedule?jobId=${encodeURIComponent(jobId)}`
        : `${base}${buildWorkJobHref(encodeURIComponent(jobId))}`;

    const body = buildIcsCalendar({
      name: calendarName(feed),
      description: "Scheduled jobs from Altair. Read only: change jobs in Altair.",
      timeZone: feed.companyTimeZone,
      generatedAt: now,
      events: buildJobCalendarEvents(rows, {
        window,
        jobUrl,
        includeTechnician: feed.scope !== "mine",
      }),
    });

    await touchCalendarFeedFetched(feed, now);

    return new Response(body, {
      status: 200,
      headers: {
        "Content-Type": "text/calendar; charset=utf-8",
        "Content-Disposition": 'inline; filename="altair-jobs.ics"',
        "Cache-Control": "private, max-age=300",
        "X-Robots-Tag": "noindex",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return new Response("Try again later", {
      status: 503,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "300",
      },
    });
  }
}
