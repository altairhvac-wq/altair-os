import "server-only";

import { sendViaResend, type ResendSendResult } from "@/lib/email/resend";
import {
  buildReviewRequestEmail,
  type ReviewRequestEmailInput,
} from "@/lib/email/review-request-content";
import { getBillingCompanyReplyTo } from "@/shared/lib/billing-company-contact";

/**
 * The Google review request email (migration 224).
 *
 * Short and the same for every customer: thanks, one question, one button,
 * and a way to stop. Sent the way estimates and invoices are: from
 * "<Company> via Altair", with replies going to the company's own email.
 *
 * Google's review policy, which this email must keep to (see
 * shared/lib/review-requests.ts): never ask whether the customer was happy
 * before sending them to Google, never send only some customers, never offer
 * anything for a review. The words live in REVIEW_EMAIL_COPY and
 * scripts/verify-review-requests.mjs checks them.
 */

export async function sendReviewRequestEmail(input: ReviewRequestEmailInput & {
  readonly to: string;
  readonly companyEmail: string | null;
  readonly logContext: string;
}): Promise<ResendSendResult> {
  const message = buildReviewRequestEmail(input);
  const company = input.companyName.trim() || "Your service company";
  return sendViaResend({
    to: input.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
    logContext: input.logContext,
    fromDisplayName: `${company} via Altair`,
    replyTo: getBillingCompanyReplyTo({ email: input.companyEmail }),
    // Mail apps show their own "Unsubscribe" for this. It opens the same
    // page as the link in the footer.
    headers: { "List-Unsubscribe": `<${input.stopUrl}>` },
  });
}
