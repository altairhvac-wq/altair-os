"use server";

import { sendExamUpdatesConfirmEmail } from "@/lib/resources/exam-updates-email";
import { buildSubscriberLinks, requestListSubscription } from "@/lib/resources/subscribers";
import { enforcePublicRateLimit, rateLimitMessage, resolveRequestAddress } from "@/lib/security/public-rate-limit";
import { EXAM_UPDATES_CONSENT_TEXT, EXAM_UPDATES_SOURCE, normalizeListEmail } from "@/shared/lib/resources/email-list";

/**
 * "Email me when new questions are added" on /utah/practice-exam.
 *
 * Public: the visitor has no account, so this action is the whole boundary.
 * Like the calculators' "email me" route it sends mail to an address a
 * stranger typed, so: the hidden field catches scripts (answered as success,
 * nothing sent); the per-inbox and per-address limit (public.resource_email)
 * stops it being used to flood someone else's inbox, and is treated as
 * closed when the limiter cannot run; the address is stored as pending until
 * the link in the email is pressed. The reply is the same whether or not the
 * address is already on the list, so it reveals nothing.
 */

export type ExamUpdatesResult = { ok: true } | { ok: false; error: string };

export async function requestExamUpdatesAction(input: { email: unknown; website: unknown }): Promise<ExamUpdatesResult> {
  try {
    const email = normalizeListEmail(input.email);
    if (!email) return { ok: false, error: "Enter a valid email address." };
    if (typeof input.website === "string" && input.website.trim() !== "") return { ok: true };

    const limit = await enforcePublicRateLimit("public.resource_email", { ip: await resolveRequestAddress(), email });
    if (!limit.allowed) return { ok: false, error: rateLimitMessage(limit) };
    if (limit.degraded) return { ok: false, error: "Email is temporarily unavailable. Please try again in a moment." };

    const outcome = await requestListSubscription(email, EXAM_UPDATES_SOURCE, EXAM_UPDATES_CONSENT_TEXT);
    if (outcome.status === "unavailable") return { ok: false, error: "Email is temporarily unavailable. Please try again in a moment." };
    // Already confirmed: nothing to send, and the reply does not say so.
    if (outcome.status === "already_confirmed") return { ok: true };

    const sent = await sendExamUpdatesConfirmEmail(email, buildSubscriberLinks(outcome.id).confirmUrl);
    if (!sent.ok) return { ok: false, error: "We could not send the email just now. Please try again in a moment." };
    return { ok: true };
  } catch {
    return { ok: false, error: "Something went wrong. Please try again in a moment." };
  }
}
