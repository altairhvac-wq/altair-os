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

/**
 * Written to read like a note from a coworker, not a newsletter: no button,
 * no colored boxes, no fine print. Gmail files styled, button-led mail under
 * Promotions or Updates; a plain note has the best chance of landing in
 * Primary, where a new customer belongs. (The first live test, styled, went
 * to Promotions.)
 */
export function buildWebsiteFormLeadEmail(input: WebsiteFormLeadEmailInput): { subject: string; text: string; html: string } {
  const greeting = input.recipientName?.trim() ? input.recipientName.trim().split(/\s+/)[0] : "there";
  const subject = `${firstName(input.visitorName)} sent a request from your website`;
  // The lead's notes open with a line naming the form; the sentence above says it already.
  const details = input.details.replace(/^Request from your website form\.\s*/, "").trim();
  const replyLine = input.visitorEmail
    ? `Reply to this email to answer ${firstName(input.visitorName)} directly.`
    : "Call them back soon: people who ask on a website often ask more than one company.";
  const lines = [
    `Hi ${greeting},`,
    "",
    `${input.visitorName} sent a request from your website:`,
    "",
    details,
    ...(input.leadUrl ? ["", `Open it in Altair: ${input.leadUrl}`] : []),
    "",
    replyLine,
  ];
  const text = lines.join("\n");
  const linkHtml = input.leadUrl
    ? `<p>Open it in Altair: <a href="${escapeHtml(input.leadUrl)}">${escapeHtml(input.leadUrl)}</a></p>`
    : "";
  const html = [
    `<p>Hi ${escapeHtml(greeting)},</p>`,
    `<p>${escapeHtml(input.visitorName)} sent a request from your website:</p>`,
    `<p>${escapeHtml(details).replace(/\n/g, "<br>")}</p>`,
    linkHtml,
    `<p>${escapeHtml(replyLine)}</p>`,
  ]
    .filter(Boolean)
    .join("\n");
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
