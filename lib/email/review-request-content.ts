import {
  escapeBillingEmailHtml,
  wrapBillingEmailHtml,
} from "@/lib/email/billing-email-layout";
import { REVIEW_EMAIL_COPY } from "@/shared/lib/review-requests";

/**
 * The words and layout of the Google review request email (migration 224).
 * Kept apart from the sender so scripts/verify-review-requests.mjs can build
 * the real email without loading the email provider.
 *
 * Google's review policy, which this email must keep to (see
 * shared/lib/review-requests.ts): never ask whether the customer was happy
 * before sending them to Google, never send only some customers, never offer
 * anything for a review. The words live in REVIEW_EMAIL_COPY.
 */

export type ReviewRequestEmailInput = {
  readonly companyName: string;
  readonly customerName: string | null;
  readonly googleReviewUrl: string;
  /** The signed "Don't send me review requests" link. */
  readonly stopUrl: string;
};

export function buildReviewRequestEmail(input: ReviewRequestEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const copy = REVIEW_EMAIL_COPY;
  const company = input.companyName.trim() || "Your service company";
  const subject = copy.subject(company);

  const text = [
    copy.greeting(input.customerName),
    "",
    copy.thanks(company),
    "",
    copy.ask,
    "",
    `${copy.button}: ${input.googleReviewUrl}`,
    "",
    copy.helps,
    "",
    copy.signoff(company),
    "",
    "--",
    `${copy.stopLead} ${copy.stopLink}: ${input.stopUrl}`,
  ].join("\n");

  const e = escapeBillingEmailHtml;
  const paragraph = (value: string, extra = "") =>
    `<p style="margin:0 0 12px;color:#3f3f46;font-size:15px;line-height:1.55;${extra}">${e(value)}</p>`;

  const htmlBody = `
    <p style="margin:0 0 14px;color:#18181b;font-size:18px;font-weight:700;line-height:1.3;">${e(company)}</p>
    ${paragraph(copy.greeting(input.customerName))}
    ${paragraph(copy.thanks(company))}
    ${paragraph(copy.ask)}
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;margin:4px 0 16px;">
      <tr>
        <td align="left" style="padding:0;">
          <a href="${e(input.googleReviewUrl)}" style="display:inline-block;background:#18181b;color:#ffffff;font-size:15px;font-weight:700;text-decoration:none;padding:12px 22px;border-radius:6px;">${e(copy.button)}</a>
        </td>
      </tr>
    </table>
    ${paragraph(copy.helps)}
    ${paragraph(copy.signoff(company), "margin-bottom:0;")}
    <p style="margin:20px 0 0;padding-top:12px;border-top:1px solid #e4e4e7;color:#a1a1aa;font-size:12px;line-height:1.5;">
      ${e(copy.stopLead)} <a href="${e(input.stopUrl)}" style="color:#71717a;text-decoration:underline;">${e(copy.stopLink)}</a>
    </p>
  `.trim();

  return { subject, text, html: wrapBillingEmailHtml(htmlBody) };
}
