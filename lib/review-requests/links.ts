import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { resolveAppBaseUrl } from "@/lib/email/env";
import { REVIEW_REQUEST_STOP_PATH } from "@/shared/lib/review-requests";

/**
 * The "Don't send me review requests" link in a review request email.
 *
 * The same shape as the directory's stop link (lib/directory/links.ts) and
 * the Resource Center's unsubscribe link: no token is stored. The link
 * carries the customer's id and an HMAC of "<purpose>:<id>" made with a
 * server secret, so there is nothing in the database to steal and a link in
 * any email we ever sent keeps working.
 *
 * Unlike those two, this one never falls back to an unkeyed hash. The secret
 * is PUBLIC_RATE_LIMIT_HASH_SECRET (the one those links use) when it is set,
 * otherwise INTEGRATIONS_ENCRYPTION_KEY (always set where QuickBooks runs),
 * each under its own purpose string. With neither, no link can be made and no
 * review request is sent: an email without a working way to stop it is not
 * sent at all.
 *
 * The link does one thing: it lets that customer stop review requests from
 * that company. Opening it changes nothing (mail scanners open links); the
 * button on the page posts to a Server Action that checks the signature
 * again (app/actions/review-requests.ts).
 */

const PURPOSE = "review-request.stop.v1";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const TOKEN = /^[0-9a-f]{64}$/;

function signingSecret(): string | null {
  const primary = process.env.PUBLIC_RATE_LIMIT_HASH_SECRET?.trim();
  if (primary) return `rate-limit:${primary}`;
  const fallback = process.env.INTEGRATIONS_ENCRYPTION_KEY?.trim();
  if (fallback) return `integrations:${fallback}`;
  return null;
}

function sign(customerId: string, secret: string): string {
  return createHmac("sha256", secret).update(`${PURPOSE}:${customerId.toLowerCase()}`).digest("hex");
}

/** True when a stop link can be made on this deployment. */
export function canSignReviewStopLinks(): boolean {
  return signingSecret() !== null;
}

/** The signature for this customer's stop link, or null when no secret is set. */
export function reviewStopToken(customerId: string): string | null {
  const secret = signingSecret();
  if (!secret || !UUID.test(customerId.toLowerCase())) return null;
  return sign(customerId, secret);
}

/** True only for a well-formed customer id carrying the signature this server would make for it. */
export function verifyReviewStopLink(customerId: unknown, token: unknown): customerId is string {
  if (typeof customerId !== "string" || typeof token !== "string") return false;
  const id = customerId.toLowerCase();
  if (!UUID.test(id) || !TOKEN.test(token)) return false;
  const secret = signingSecret();
  if (!secret) return false;
  const expected = Buffer.from(sign(id, secret), "hex");
  const given = Buffer.from(token, "hex");
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** The app's own address for the stop page. Never built from the request's Host. */
function stopPageBase(): string | null {
  const base = resolveAppBaseUrl();
  return base.ok ? `${base.url.replace(/\/+$/, "")}${REVIEW_REQUEST_STOP_PATH}` : null;
}

/** The full stop link for this customer, or null when it cannot be made. */
export function buildReviewStopUrl(customerId: string): string | null {
  const token = reviewStopToken(customerId);
  const base = stopPageBase();
  if (!token || !base) return null;
  return `${base}?c=${customerId.toLowerCase()}&t=${token}`;
}

/** Where the stop link in a "Send a test to me" email points: a page that says it was a test. */
export function buildReviewStopTestUrl(): string | null {
  const base = stopPageBase();
  return base ? `${base}?test=1` : null;
}
