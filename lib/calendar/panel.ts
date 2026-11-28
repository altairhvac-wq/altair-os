import "server-only";

import { resolveAuthRedirectOrigin } from "@/lib/auth/request-origin";
import { getCalendarFeed } from "@/lib/calendar/feeds";
import { getCalendarFeedScopeAccess } from "@/lib/database/access-control";
import { listTechnicians } from "@/lib/database/queries/technicians";
import type { ActiveCompanyContext } from "@/lib/database/types/core-tables";
import { isIntegrationEncryptionConfigured } from "@/lib/integrations/env";
import {
  buildCalendarFeedLinkView,
  defaultCalendarFeedScope,
  hasAnyCalendarFeedScope,
  type CalendarFeedPanelView,
} from "@/shared/types/calendar-feed";

/**
 * The calendar card's state for the signed-in person: their own link only.
 * The pages call this with the active company context; the link is read
 * through the service role for context.company.id and context.user.id, never
 * for an id from the browser.
 */
export async function loadCalendarFeedPanel(
  context: ActiveCompanyContext,
): Promise<CalendarFeedPanelView> {
  const access = getCalendarFeedScopeAccess(context);
  if (!hasAnyCalendarFeedScope(access)) return { kind: "not_allowed" };
  if (!isIntegrationEncryptionConfigured()) return { kind: "unavailable" };

  try {
    const [feed, technicians, { origin }] = await Promise.all([
      getCalendarFeed(context.company.id, context.user.id),
      access.technician
        ? listTechnicians(context.company.id, context)
        : Promise.resolve([]),
      resolveAuthRedirectOrigin(),
    ]);
    if (feed && !origin) return { kind: "error" };

    const fallbackScope = defaultCalendarFeedScope(access) ?? "all";
    return {
      kind: "ready",
      access,
      link: feed && origin ? buildCalendarFeedLinkView(origin, feed.token, feed.choice) : null,
      technicians: technicians.map((technician) => ({
        id: technician.id,
        name: technician.name,
      })),
      defaultChoice: { scope: fallbackScope, technicianId: null },
    };
  } catch {
    return { kind: "error" };
  }
}
