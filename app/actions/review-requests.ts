"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { assertIntegrationsManagementAccess } from "@/lib/database/access-control";
import { getActiveCompanyContext } from "@/lib/database/company-context";
import { NO_ACTIVE_COMPANY_MESSAGE } from "@/lib/database/errors";
import { verifyReviewStopLink } from "@/lib/review-requests/links";
import { sendReviewRequestTest } from "@/lib/review-requests/send";
import { optOutCustomer, saveReviewSettings } from "@/lib/review-requests/settings";
import { enforcePublicRateLimit, resolveRequestAddress } from "@/lib/security/public-rate-limit";
import { REVIEW_REQUEST_STOP_PATH } from "@/shared/lib/review-requests";

/**
 * Google review requests (migration 224): the owner's settings, the test
 * email, and a customer's "stop" button.
 *
 * The first two are for owners and admins: each resolves the signed-in
 * company and checks the role itself (assertIntegrationsManagementAccess)
 * before anything is read or written. A Server Action is a public endpoint
 * whether or not its button is on screen; a technician who calls one is
 * refused here. The company is the signed-in one, never taken from input;
 * the id the page was loaded for is only compared with it.
 *
 * The third runs for a customer with no account: the signed link is the
 * whole authorization, checked again here (never trusted because the page
 * rendered), behind the same address rate limit as the other token pages.
 */

export type ReviewSettingsActionResult = {
  error?: string;
  notice?: string;
  googleReviewUrl?: string | null;
  enabled?: boolean;
};

async function authorize(expectedCompanyId: unknown): Promise<
  { error: string } | { companyId: string; userId: string; email: string | undefined }
> {
  const context = await getActiveCompanyContext();
  if (!context) return { error: NO_ACTIVE_COMPANY_MESSAGE };
  const accessError = assertIntegrationsManagementAccess(context, context.company.id);
  if (accessError) return { error: accessError };
  if (typeof expectedCompanyId !== "string" || expectedCompanyId.trim().toLowerCase() !== context.company.id.toLowerCase()) {
    return { error: "This page was opened for another company. Reload it and try again." };
  }
  return { companyId: context.company.id, userId: context.user.id, email: context.user.email };
}

/** Saves the Google review link and the on/off switch together. */
export async function saveGoogleReviewSettingsAction(
  input: { googleReviewUrl?: unknown; enabled?: unknown },
  expectedCompanyId: string,
): Promise<ReviewSettingsActionResult> {
  const auth = await authorize(expectedCompanyId);
  if ("error" in auth) return { error: auth.error };

  const result = await saveReviewSettings({
    companyId: auth.companyId,
    userId: auth.userId,
    googleReviewUrl: input?.googleReviewUrl,
    enabled: input?.enabled,
  });
  if (!result.ok) return { error: result.error };

  revalidatePath("/settings/integrations");
  return {
    googleReviewUrl: result.googleReviewUrl,
    enabled: result.enabled,
    notice: result.enabled
      ? "Saved. Review requests are on: the next fully paid invoice sends one."
      : result.googleReviewUrl
        ? "Saved. Review requests are off until you turn them on."
        : "Saved. Review requests are off.",
  };
}

/** Sends the email to the signed-in person's own address. Not logged as a customer request. */
export async function sendGoogleReviewTestAction(expectedCompanyId: string): Promise<ReviewSettingsActionResult> {
  const auth = await authorize(expectedCompanyId);
  if ("error" in auth) return { error: auth.error };
  const result = await sendReviewRequestTest({ companyId: auth.companyId, toEmail: auth.email });
  if (result.error) return { error: result.error };
  return { notice: `Test sent to ${result.sentTo}. Check that inbox.` };
}

/** The button on /review-requests/stop. Ends in a redirect with a plain state word. */
export async function stopReviewRequestsAction(formData: FormData): Promise<void> {
  const customerId = formData.get("c");
  const token = formData.get("t");

  const limit = await enforcePublicRateLimit("public.token_view", { ip: await resolveRequestAddress() });
  if (!limit.allowed) redirect(`${REVIEW_REQUEST_STOP_PATH}?state=busy`);

  if (!verifyReviewStopLink(customerId, token)) redirect(`${REVIEW_REQUEST_STOP_PATH}?state=invalid`);

  const outcome = await optOutCustomer(customerId.toLowerCase());
  const back = `${REVIEW_REQUEST_STOP_PATH}?c=${encodeURIComponent(customerId.toLowerCase())}&t=${encodeURIComponent(String(token))}`;
  redirect(`${back}&state=${outcome === "done" ? "done" : outcome === "not_found" ? "invalid" : "busy"}`);
}
