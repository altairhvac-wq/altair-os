import "server-only";

import { escapeBillingEmailHtml, wrapBillingEmailHtml } from "@/lib/email/billing-email-layout";
import { sendViaResend, type ResendSendResult } from "@/lib/email/resend";
import { SUPPORT_EMAIL } from "@/shared/lib/site/support";

/**
 * The one email the Utah practice exam signup sends: "confirm you want
 * updates". Nothing else goes to the address unless its button is pressed
 * (the same double opt-in as the calculators' list, lib/resources/subscribers.ts).
 * Every word is a constant here; the only variable is the signed confirm link.
 */

export function buildExamUpdatesConfirmEmail(confirmUrl: string): { subject: string; text: string; html: string } {
  const subject = "Confirm: new Utah practice exam questions";
  const text = [
    "You asked to hear when new practice questions are added to the free Utah practice exam at altair-op.com.",
    "",
    "Confirm here:",
    confirmUrl,
    "",
    "If you do not confirm, you will not be added and will not hear from us again.",
    "",
    "You are getting this because this address was entered on altair-op.com/utah/practice-exam. If that was not you, ignore this email.",
    "",
    `Altair Operating System. Questions: ${SUPPORT_EMAIL}`,
  ].join("\n");

  const esc = escapeBillingEmailHtml;
  const html = wrapBillingEmailHtml(`
    <p style="margin:0 0 12px;color:#18181b;font-size:15px;font-weight:700;">One step to get new practice questions</p>
    <p style="margin:0 0 16px;color:#3f3f46;font-size:14px;line-height:1.5;">You asked to hear when new practice questions are added to the free Utah practice exam. Press the button to confirm. If you do not, you will not be added and will not hear from us again.</p>
    <p style="margin:0;"><a href="${esc(confirmUrl)}" style="display:inline-block;padding:10px 18px;border-radius:8px;background:#0A0A0A;color:#FFFFFF;text-decoration:none;font-weight:600;font-size:14px;">Yes, email me new questions</a></p>
    <p style="margin:20px 0 0;color:#71717a;font-size:12px;line-height:1.5;">You are getting this because this address was entered on altair-op.com/utah/practice-exam. If that was not you, ignore this email; nothing else will be sent.</p>
    <p style="margin:12px 0 0;color:#71717a;font-size:12px;line-height:1.5;">Altair Operating System. Questions: <a href="mailto:${esc(SUPPORT_EMAIL)}" style="color:#71717a;">${esc(SUPPORT_EMAIL)}</a></p>
  `);
  return { subject, text, html };
}

export async function sendExamUpdatesConfirmEmail(to: string, confirmUrl: string): Promise<ResendSendResult> {
  return sendViaResend({
    to,
    ...buildExamUpdatesConfirmEmail(confirmUrl),
    logContext: "resources/exam-updates-confirm",
    fromDisplayName: "Altair Operating System",
    replyTo: SUPPORT_EMAIL,
  });
}
