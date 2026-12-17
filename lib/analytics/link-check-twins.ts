import "server-only";

import { createServiceRoleClient } from "@/lib/supabase/service";
import { hashAuditSubject } from "@/lib/security/public-rate-limit";
import { sanitizePath } from "@/shared/lib/analytics/attribution";

/**
 * Link checkers that look like people (2026-12-17). When a tagged link goes
 * up (a YouTube description or pinned comment), YouTube and the apps that
 * scan it open it in two or three fresh browsers within about a second. They
 * run our script, so the user-agent and webdriver checks miss them, and they
 * are too few for the new-visitor burst cap. Measured Nov 29 - Dec 17: 426
 * visits tagged utm_source=youtube, 417 of them on "desktop", only 16 ever
 * reported time on screen, arriving in pairs per link within one second.
 *
 * The rule: a browser's very first pageview on a tagged link, when a
 * different browser opened the same page with the same tags in the last
 * three seconds, is a twin. Both browsers are marked automated (227) so
 * none of their events count. Two real people clicking the same post in the
 * same three seconds is far rarer than this at our traffic; if it ever
 * happens, two visits are lost, which is better than hundreds invented.
 */
const WINDOW_MS = 3_000;

export type TaggedArrival = {
  readonly visitorId: string;
  readonly path: string;
  readonly utm: { readonly source: string | null; readonly medium: string | null; readonly campaign: string | null; readonly content: string | null };
};

/** True when this arrival is a twin; the earlier twin is marked automated here, the caller marks this one. */
export async function isTwinLinkArrival(input: TaggedArrival): Promise<boolean> {
  if (!input.utm.source) return false;
  try {
    const supabase = createServiceRoleClient();
    const mine = hashAuditSubject("analytics_visitor", input.visitorId);
    let query = supabase
      .from("web_analytics_events")
      .select("visitor_hash")
      .eq("event_name", "pageview")
      .eq("path", sanitizePath(input.path))
      .eq("utm_source", input.utm.source)
      .neq("visitor_hash", mine)
      .gte("occurred_at", new Date(Date.now() - WINDOW_MS).toISOString())
      .limit(5);
    for (const [column, value] of [["utm_medium", input.utm.medium], ["utm_campaign", input.utm.campaign], ["utm_content", input.utm.content]] as const) {
      query = value ? query.eq(column, value) : query.is(column, null);
    }
    const { data, error } = await query;
    if (error || !data?.length) return false;
    const now = new Date().toISOString();
    await supabase
      .from("web_analytics_internal_visitors")
      .upsert(
        [...new Set(data.map((row) => row.visitor_hash as string))].map((visitor_hash) => ({ visitor_hash, reason: "automated", last_marked_at: now })),
        { onConflict: "visitor_hash" },
      );
    return true;
  } catch {
    return false; // never lose a real visit because this check failed
  }
}
