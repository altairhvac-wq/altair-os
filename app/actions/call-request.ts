"use server";

import { sendViaResend } from "@/lib/email/resend";
import { enforcePublicRateLimit, resolveRequestAddress } from "@/lib/security/public-rate-limit";
import { CALL_SOURCES, CALL_TIMES, callPhoneDigits, formatCallPhone, type CallSource, type CallTime } from "@/shared/lib/site/call-request";
import { SUPPORT_EMAIL } from "@/shared/lib/site/support";

/**
 * "Request my 10-minute call" on the home page (owner, 2026-12-04: "a form of
 * some sort on the left side ... schedule a 10 minute phone call"). The same
 * form is on the pricing and how-it-works pages; `from` says which.
 *
 * Why it exists: in the 30 days before it, 191 people reached the site and
 * the only steps on offer were "sign up for software" or leave. A short call
 * with the owner is the step in between.
 *
 * Public and unauthenticated, so it follows app/actions/contact.ts:
 *   - a hidden field people never fill in (a bot that fills it is told "sent"
 *     and nothing is sent);
 *   - a limit per address and per phone number (public.call_request);
 *   - nothing is stored: the request is emailed to the support inbox and the
 *     name and number are never logged.
 */

export type CallRequestState = {
  status: "idle" | "error" | "sent";
  message?: string;
  errors?: Partial<Record<"name" | "phone", string>>;
  values?: { name: string; phone: string; time: string };
  /** For the "sent" screen: who we will ask for, and where. */
  sent?: { firstName: string; phone: string; when: string };
};

/** The hidden field people never see; the same one the contact and directory forms use. */
const TRAP_FIELD = "website";
const UNAVAILABLE = `This could not be sent just now. Please try again in a few minutes, or email ${SUPPORT_EMAIL}.`;

function text(formData: FormData, name: string, max: number): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** "America/Chicago" and the like, from the visitor's browser. Anything else is dropped. */
function safeTimeZone(value: string): string {
  return /^[A-Za-z]+(?:\/[A-Za-z0-9_+-]+){1,2}$/.test(value) ? value : "";
}

export async function requestCallAction(_previous: CallRequestState, formData: FormData): Promise<CallRequestState> {
  const rawTime = text(formData, "time", 20);
  const time: CallTime = CALL_TIMES.find((entry) => entry.value === rawTime) ?? CALL_TIMES[0];
  const values = { name: text(formData, "name", 80), phone: text(formData, "phone", 40), time: time.value };
  const timeZone = safeTimeZone(text(formData, "tz", 64));
  const rawSource = text(formData, "from", 20);
  const source: CallSource = rawSource in CALL_SOURCES ? (rawSource as CallSource) : "home";
  const page = CALL_SOURCES[source];
  const firstName = values.name.split(/\s+/)[0] ?? "";

  const trap = formData.get(TRAP_FIELD);
  if (typeof trap === "string" && trap.trim() !== "") {
    return { status: "sent", sent: { firstName, phone: values.phone, when: time.sentence } };
  }

  const digits = callPhoneDigits(values.phone);
  const errors: CallRequestState["errors"] = {};
  if (values.name.length < 2) errors.name = "Enter your name, so Jeremiah knows who to ask for.";
  if (!digits) errors.phone = "Enter a phone number with its area code.";
  if (!digits || Object.keys(errors).length > 0) {
    return { status: "error", message: "Two details need another look. They are marked below.", errors, values };
  }

  const limit = await enforcePublicRateLimit("public.call_request", { ip: await resolveRequestAddress(), token: digits });
  if (!limit.allowed) {
    return { status: "error", message: `That is a lot of requests in a short time. Please wait a while, or email ${SUPPORT_EMAIL}.`, values };
  }
  if (limit.degraded) return { status: "error", message: UNAVAILABLE, values };

  const phone = formatCallPhone(digits);
  const when = `${time.label}${timeZone ? ` (their time zone: ${timeZone})` : ""}`;
  const lines = [
    `Someone asked for a 10-minute call from ${page}.`,
    "",
    `Name: ${values.name}`,
    `Phone: ${phone}`,
    `Best time: ${when}`,
    "",
    "They were told: free, 10 minutes, no pitch, and that you would call the number they gave.",
    "Nothing was saved on the website. This email is the only copy.",
  ];
  const html = `<p>Someone asked for a 10-minute call from ${escapeHtml(page)}.</p><p><strong>Name:</strong> ${escapeHtml(values.name)}<br><strong>Phone:</strong> <a href="tel:${escapeHtml(digits)}">${escapeHtml(phone)}</a><br><strong>Best time:</strong> ${escapeHtml(when)}</p><p style="color:#777;font-size:12px">They were told: free, 10 minutes, no pitch, and that you would call the number they gave. Nothing was saved on the website. This email is the only copy.</p>`;

  const result = await sendViaResend({
    to: SUPPORT_EMAIL,
    subject: `Call request: ${values.name} (${time.label.toLowerCase()})`.slice(0, 160),
    text: lines.join("\n"),
    html,
    logContext: "site/call-request",
    fromDisplayName: "Altair website",
  });
  if (!result.ok) return { status: "error", message: UNAVAILABLE, values };
  return { status: "sent", sent: { firstName, phone, when: time.sentence } };
}
