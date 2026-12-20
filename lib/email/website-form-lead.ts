import "server-only";

import { sendViaResend, type ResendSendResult } from "@/lib/email/resend";

/**
 * "New request from your website" (migration 232), to a shop's owners and
 * admins. The lead already exists when this is sent; a failed send loses
 * nothing.
 *
 * Everything shown came from a stranger's form: it is escaped in the HTML
 * part, and the subject carries only the visitor's first name and the
 * shop's own name.
 */

export type WebsiteFormLeadEmailInput = {
  to: string;
  recipientName: string | null;
  companyName: string;
  visitorName: string;
  /** Plain lines, already built from the submission (the lead's notes). */
  details: string;
  leadUrl: string | null;
  /** The visitor's email, when they gave one: replies go straight to them. */
  visitorEmail?: string | null;
};

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function firstName(name: string): string {
  return (name.trim().split(/\s+/)[0] ?? "Someone").slice(0, 40);
}

export function buildWebsiteFormLeadEmail(input: WebsiteFormLeadEmailInput): { subject: string; text: string; html: string } {
  const greeting = input.recipientName?.trim() ? input.recipientName.trim().split(/\s+/)[0] : "there";
  const subject = `New request from your website: ${firstName(input.visitorName)}`;
  const link = input.leadUrl ? `\n\nOpen it in Altair: ${input.leadUrl}` : "";
  const text = `Hi ${greeting},\n\n${input.visitorName} sent a request from ${input.companyName}'s website. It's in your leads now.\n\n${input.details}${link}\n\nReply quickly: people who ask on a website often ask more than one company.${input.visitorEmail ? " Replying to this email goes straight to them." : ""}\n\nAltair Operating System`;
  const detailsHtml = escapeHtml(input.details).replace(/\n/g, "<br>");
  const button = input.leadUrl
    ? `<p style="margin:20px 0;"><a href="${escapeHtml(input.leadUrl)}" style="background:#17130E;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600;">Open the lead</a></p>`
    : "";
  const html = `
    <p>Hi ${escapeHtml(greeting)},</p>
    <p><strong>${escapeHtml(input.visitorName)}</strong> sent a request from <strong>${escapeHtml(input.companyName)}</strong>'s website. It's in your leads now.</p>
    <div style="margin:12px 0;padding:12px 14px;border:1px solid #E7E1D6;border-radius:10px;background:#FBF9F5;font-size:14px;line-height:1.55;color:#17130E;">${detailsHtml}</div>
    ${button}
    <p style="color:#6B6255;font-size:13px;">Reply quickly: people who ask on a website often ask more than one company.${input.visitorEmail ? " Replying to this email goes straight to them." : ""}</p>
  `.trim();
  return { subject, text, html };
}

export async function sendWebsiteFormLeadEmail(input: WebsiteFormLeadEmailInput): Promise<ResendSendResult> {
  const message = buildWebsiteFormLeadEmail(input);
  return sendViaResend({
    to: input.to,
    subject: message.subject,
    text: message.text,
    html: message.html,
    logContext: "website-form-lead-email",
    // Its own mailbox, not the billing sender every other Altair email uses:
    // a new customer should not arrive looking like an invoice.
    fromDisplayName: `${input.companyName.replace(/[\r\n\t]+/g, " ")} website`.slice(0, 60),
    fromLocalPart: "leads",
    ...(input.visitorEmail ? { replyTo: input.visitorEmail } : {}),
  });
}
