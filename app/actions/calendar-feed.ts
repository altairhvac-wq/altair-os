"use server";

import { revalidatePath } from "next/cache";
import { resolveAuthRedirectOrigin } from "@/lib/auth/request-origin";
import { resetCalendarFeed, saveCalendarFeedChoice } from "@/lib/calendar/feeds";
import { getCalendarFeedScopeAccess } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { NO_ACTIVE_COMPANY_MESSAGE } from "@/lib/database/errors";
import { listTechnicians } from "@/lib/database/queries/technicians";
import { isIntegrationEncryptionConfigured } from "@/lib/integrations/env";
import {
  buildCalendarFeedLinkView,
  hasAnyCalendarFeedScope,
  isCalendarFeedScopeAllowed,
  normalizeCalendarFeedChoice,
  type CalendarFeedChoice,
  type CalendarFeedLinkView,
} from "@/shared/types/calendar-feed";

/**
 * Calendar links: make my link (or change what it shows), and reset it.
 *
 * Each action is a public endpoint whether or not its button is on screen,
 * so each one resolves the signed-in company itself, checks which jobs this
 * person may put on a calendar (getCalendarFeedScopeAccess, the same rule the
 * public route applies on every fetch), and validates the choice before
 * anything is written. A person only ever acts on their own link: the
 * company and user ids come from the session, never from the browser.
 */

export type CalendarFeedActionResult = {
  error?: string;
  notice?: string;
  link?: CalendarFeedLinkView;
};

const NOT_AVAILABLE = "Calendar links are not available yet.";
const TRY_AGAIN = "Your calendar link could not be saved. Try again in a minute.";

type Authorized = {
  companyId: string;
  userId: string;
  choice: CalendarFeedChoice;
  origin: string;
};

async function authorize(input: unknown): Promise<{ error: string } | Authorized> {
  const context = await getActiveCompanyContext();
  if (!context) return { error: NO_ACTIVE_COMPANY_MESSAGE };

  const access = getCalendarFeedScopeAccess(context);
  if (!hasAnyCalendarFeedScope(access)) {
    return { error: "Your role has no jobs to put on a calendar." };
  }
  if (!isIntegrationEncryptionConfigured()) return { error: NOT_AVAILABLE };

  const choice = normalizeCalendarFeedChoice(input);
  if (!choice) return { error: "Choose which jobs the link shows." };
  if (!isCalendarFeedScopeAllowed(access, choice.scope)) {
    return { error: "Your role can't put those jobs on a calendar." };
  }

  if (choice.scope === "technician") {
    const roster = await listTechnicians(context.company.id, context);
    if (!roster.some((technician) => technician.id === choice.technicianId)) {
      return { error: "Choose a technician from the list." };
    }
  }

  const { origin } = await resolveAuthRedirectOrigin();
  if (!origin) return { error: NOT_AVAILABLE };

  return { companyId: context.company.id, userId: context.user.id, choice, origin };
}

function revalidateCalendarPages() {
  revalidatePath("/settings/integrations");
  revalidatePath("/schedule/calendar");
  revalidatePath("/technician/calendar");
}

/** Makes the person's link, or changes which jobs an existing one shows. */
export async function saveCalendarFeedAction(input: unknown): Promise<CalendarFeedActionResult> {
  const auth = await authorize(input);
  if ("error" in auth) return { error: auth.error };

  try {
    const { feed, created } = await saveCalendarFeedChoice(auth.companyId, auth.userId, auth.choice);
    revalidateCalendarPages();
    return {
      link: buildCalendarFeedLinkView(auth.origin, feed.token, feed.choice),
      notice: created
        ? "Your calendar link is ready. Add it to your calendar below."
        : "Saved. Your calendar shows the new choice the next time it checks the link.",
    };
  } catch {
    return { error: TRY_AGAIN };
  }
}

/** Stops the old address and makes a new one with the same choice. */
export async function resetCalendarFeedAction(input: unknown): Promise<CalendarFeedActionResult> {
  const auth = await authorize(input);
  if ("error" in auth) return { error: auth.error };

  try {
    const feed = await resetCalendarFeed(auth.companyId, auth.userId, auth.choice);
    revalidateCalendarPages();
    return {
      link: buildCalendarFeedLinkView(auth.origin, feed.token, feed.choice),
      notice: "Done. The old link no longer works. Add this new link to your calendar.",
    };
  } catch {
    return { error: TRY_AGAIN };
  }
}
