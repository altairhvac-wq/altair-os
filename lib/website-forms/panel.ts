import "server-only";

import { getWebsiteFormForCompany, isWebsiteForms232Installed } from "@/lib/website-forms/forms";
import { formatDateInTimeZone } from "@/shared/lib/datetime";
import type { WebsiteFormCardView } from "@/shared/components/settings/integrations/WebsiteFormCard";

/**
 * The Website Form card's data. The page calls this only for owners and
 * admins (the same gate as Google reviews); the company id is the signed-in
 * one.
 */
export async function loadWebsiteFormCard(companyId: string, timeZone: string): Promise<WebsiteFormCardView> {
  try {
    if (!(await isWebsiteForms232Installed())) return { kind: "not_ready" };
    const row = await getWebsiteFormForCompany(companyId);
    return {
      kind: "ready",
      form: row
        ? {
            enabled: row.enabled,
            publicKey: row.publicKey,
            allowedOrigins: row.allowedOrigins,
            lastReceivedAt: row.lastReceivedAt,
            receivedCount: row.receivedCount,
          }
        : null,
      lastReceivedLabel: row?.lastReceivedAt
        ? formatDateInTimeZone(row.lastReceivedAt, timeZone, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
        : null,
    };
  } catch {
    return { kind: "error" };
  }
}
