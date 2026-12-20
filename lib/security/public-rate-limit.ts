import "server-only";

import { createHash, createHmac } from "node:crypto";
import { headers } from "next/headers";
import { createServiceRoleClient } from "@/lib/supabase/service";
import { captureMonitoredEvent } from "@/lib/operations/monitoring";

/**
 * Durable rate limiting for surfaces with no session.
 *
 * ============================== WHY IT IS NOT IN MEMORY ==============================
 * The application runs serverless. A module-scope counter is per-instance, and
 * instances are created and discarded per request burst -- so an in-memory
 * limiter is defeated by ordinary concurrency, not by an attack. The counter
 * lives in Postgres and is advanced by one atomic statement (migration 173).
 *
 * ============================== WHY NOTHING IDENTIFYING IS STORED ==============================
 * The table holds a HASH of the subject. An address, an email or a token never
 * reaches it. A dump of the table says which buckets were busy and nothing at
 * all about who was in them, which is the right amount of information for a
 * control whose only job is to make brute force impractical.
 *
 * PUBLIC_RATE_LIMIT_HASH_SECRET turns the hash into an HMAC. Without it the
 * hash is a plain SHA-256, which still means the raw value is not stored, but
 * an attacker who already holds the database could confirm a GUESSED email by
 * hashing it. Set it in production; the absence is a weaker property, not a
 * broken one, so it does not fail the request.
 *
 * ============================== WHY IT FAILS OPEN ==============================
 * If the check itself errors -- the database is unreachable, the migration is
 * not applied -- the request proceeds and a monitored event is raised. Failing
 * closed would turn a database blip into "nobody can sign in", which is a
 * larger outage than the one the limiter prevents. That is a deliberate trade
 * and it is why the failure is reported rather than swallowed.
 */

const HASH_SECRET_ENV = "PUBLIC_RATE_LIMIT_HASH_SECRET";

export type PublicRateLimitScope =
  | "auth.login"
  | "auth.signup"
  | "auth.password_reset_request"
  | "auth.password_update"
  | "auth.invite_accept"
  | "public.estimate_approval"
  | "public.invoice_checkout"
  | "public.token_view"
  | "public.analytics_collect"
  | "public.analytics_new_visitor"
  | "public.resource_email"
  | "public.directory_submit"
  | "public.directory_manage_link"
  | "public.directory_report"
  | "public.directory_quote"
  | "public.affiliate_apply"
  | "public.contact_message"
  | "public.call_request"
  | "public.calendar_feed"
  | "public.website_form";

export type PublicRateLimitDimension = "ip" | "email" | "token";

export type PublicRateLimitRule = {
  dimension: PublicRateLimitDimension;
  windowSeconds: number;
  limit: number;
};

/**
 * The limits, per surface.
 *
 * Two dimensions where both matter: the identity dimension stops one target
 * being hammered from many addresses, and the address dimension stops one
 * address working through many targets. Either alone leaves the other open.
 *
 * The numbers are deliberately generous for a person and hostile to a script.
 * A customer approving an estimate does it once; ten attempts in an hour is
 * already a misbehaving client.
 */
export const PUBLIC_RATE_LIMITS: Record<
  PublicRateLimitScope,
  PublicRateLimitRule[]
> = {
  "auth.login": [
    { dimension: "email", windowSeconds: 900, limit: 10 },
    { dimension: "ip", windowSeconds: 900, limit: 50 },
  ],
  // The address limit is deliberately loose (launch audit M3): carrier NAT
  // and campus networks put thousands of people behind one address, and a
  // video spike is exactly when they all arrive within the hour. Five an hour
  // would have refused real customers while a script simply rotated
  // addresses. Thirty is still hostile to one client opening accounts in
  // bulk. The email dimension is what the address dimension cannot see: each
  // attempt sends a confirmation mail to the submitted address, so three an
  // hour per inbox stops the form being used to flood someone else's.
  "auth.signup": [
    { dimension: "ip", windowSeconds: 3600, limit: 30 },
    { dimension: "email", windowSeconds: 3600, limit: 3 },
  ],
  "auth.password_reset_request": [
    // Mail is sent to the address, so the address dimension is the one that
    // stops someone else's inbox being used as a weapon.
    { dimension: "email", windowSeconds: 3600, limit: 5 },
    { dimension: "ip", windowSeconds: 3600, limit: 20 },
  ],
  "auth.password_update": [{ dimension: "ip", windowSeconds: 3600, limit: 15 }],
  "auth.invite_accept": [{ dimension: "ip", windowSeconds: 3600, limit: 20 }],
  "public.estimate_approval": [
    { dimension: "token", windowSeconds: 3600, limit: 10 },
    { dimension: "ip", windowSeconds: 3600, limit: 40 },
  ],
  "public.invoice_checkout": [
    { dimension: "token", windowSeconds: 3600, limit: 10 },
    { dimension: "ip", windowSeconds: 3600, limit: 40 },
  ],
  // Enumeration guard on the token pages. High enough that a customer
  // refreshing, or a link opening in a preview fetcher, never notices.
  "public.token_view": [{ dimension: "ip", windowSeconds: 900, limit: 200 }],
  // First-party analytics beacon (migration 202). One per pageview; a real
  // visitor clicking through the site stays far below this, and a script
  // inflating counts from one address is cut off. Fails open (analytics is
  // not worth an outage), and a refusal is silent.
  "public.analytics_collect": [{ dimension: "ip", windowSeconds: 900, limit: 300 }],
  // First pageview of a browser that has never been seen. A link checker or
  // crawler that opens the site in a fresh profile per URL registered 52
  // "new visitors" in three minutes on 2026-10-27; people behind one
  // carrier address do not arrive at that rate. The hour tier (227) catches
  // the slower run of 2026-11-29: every tracked campaign link opened about
  // once a minute, each in a fresh browser, 93 "visitors" in under 2.5 hours.
  // Over either cap the browser is marked automated and left out of every
  // figure (lib/analytics/new-visitor-burst.ts).
  "public.analytics_new_visitor": [
    { dimension: "ip", windowSeconds: 600, limit: 30 },
    { dimension: "ip", windowSeconds: 3600, limit: 12 },
  ],
  // "Email me these results" on the free calculators (migration 209). It
  // sends mail to an address a stranger typed, so the inbox dimension is the
  // one that matters: six a day covers one result from each calculator and
  // stops the form being pointed at someone else's inbox. The address limit
  // stops one client working through a list of inboxes.
  "public.resource_email": [
    { dimension: "email", windowSeconds: 86400, limit: 6 },
    { dimension: "ip", windowSeconds: 3600, limit: 12 },
  ],
  // "List your business" on the public directory (migration 210). Each
  // submission sends one confirmation email to the address typed, so the
  // inbox dimension stops the form being aimed at someone else; the address
  // dimension stops one client filling the review queue. A contractor lists
  // one business, perhaps two.
  "public.directory_submit": [
    { dimension: "email", windowSeconds: 86400, limit: 3 },
    { dimension: "ip", windowSeconds: 3600, limit: 6 },
  ],
  // "Email me my manage link": mails the listing's own address, so the same
  // two dimensions for the same two reasons.
  "public.directory_manage_link": [
    { dimension: "email", windowSeconds: 86400, limit: 3 },
    { dimension: "ip", windowSeconds: 3600, limit: 10 },
  ],
  // "Report this listing": writes one row for the owner to read. No mail.
  "public.directory_report": [{ dimension: "ip", windowSeconds: 3600, limit: 10 }],
  // A quote or sub-work request to one listing (migration 216). Each one
  // emails that business, so: few per sender address (a person asks two or
  // three businesses, not twenty), few per typed inbox, and a daily ceiling
  // per listing ("token" = the listing id) so one business cannot be flooded.
  // "Write to us" on /contact (2026-11-24): one email to the support inbox per
  // message, nothing stored. The inbox dimension stops one address flooding
  // the founder's inbox; the address dimension stops one client cycling addresses.
  "public.contact_message": [
    { dimension: "ip", windowSeconds: 3600, limit: 5 },
    { dimension: "email", windowSeconds: 86400, limit: 5 },
  ],
  // "Request my 10-minute call" on the home page (2026-12-04): one email to
  // the support inbox per request, nothing stored. "token" is the phone
  // number's digits, so one number cannot be submitted over and over (by its
  // owner or by someone else), and the address dimension stops one client
  // cycling numbers.
  "public.call_request": [
    { dimension: "ip", windowSeconds: 3600, limit: 5 },
    { dimension: "token", windowSeconds: 86400, limit: 3 },
  ],
  "public.directory_quote": [
    { dimension: "ip", windowSeconds: 3600, limit: 5 },
    { dimension: "email", windowSeconds: 86400, limit: 8 },
    { dimension: "token", windowSeconds: 86400, limit: 25 },
  ],
  // The affiliate program application (migration 213). Each submission
  // stores one row for the owner to read and sends one "we have it" email to
  // the address typed, so the inbox dimension stops the form being aimed at
  // someone else and the address dimension stops one client filling the
  // owner's queue. A person applies once, perhaps again to correct something.
  // A private calendar link (migration 223), fetched by Google, Apple or
  // Outlook on their own schedule: Apple polls about every 5 to 15 minutes,
  // Google every 12 to 24 hours, so one link stays far below 60 an hour.
  // Google fetches every subscriber's link from a small pool of addresses,
  // so the address limit is generous; it is there to make walking tokens
  // from one client slow (a token is 32 random bytes regardless).
  // Website Form (migration 232): a shop's own website sends requests in as
  // leads. The key is public by design, so "token" (the form) caps what any
  // amount of rotating addresses can push into one shop's leads in an hour;
  // the address and inbox limits stop one client filling it. A family asking
  // for help sends once, perhaps twice.
  "public.website_form": [
    { dimension: "ip", windowSeconds: 3600, limit: 8 },
    { dimension: "email", windowSeconds: 86400, limit: 6 },
    { dimension: "token", windowSeconds: 3600, limit: 40 },
  ],
  "public.calendar_feed": [
    { dimension: "token", windowSeconds: 3600, limit: 60 },
    { dimension: "ip", windowSeconds: 900, limit: 600 },
  ],
  "public.affiliate_apply": [
    { dimension: "email", windowSeconds: 86400, limit: 3 },
    { dimension: "ip", windowSeconds: 3600, limit: 5 },
  ],
};

/**
 * Scopes that must be REFUSED when the limiter itself is unavailable.
 *
 * Failing open is the right default for most of this surface: if the counter is
 * unreachable, refusing every sign-in turns a database hiccup into a total
 * outage, and the same goes for password resets and for merely VIEWING a token
 * page. The protection lost is real but the cure is worse.
 *
 * It is the wrong default for an unauthenticated request that WRITES. Public
 * estimate approval records a signature and converts an estimate into a job;
 * public invoice checkout opens a Stripe session. Both authorize on a token in
 * a URL, so an open window is a window for guessing tokens against operations
 * that change customer records — and that window opens during exactly the
 * outage or misconfigured deployment most likely to have caused it. The cost of
 * failing closed here is that a customer approving an estimate sees "try again
 * shortly", which is recoverable in a way an unauthorized approval is not.
 *
 * Deliberately NOT listed: auth.login, auth.signup, auth.password_reset_request,
 * auth.password_update, auth.invite_accept and public.token_view. Whether
 * sign-in should fail closed is an availability decision for the business, not
 * one this module should make quietly — it is called out in the launch handoff.
 */
export const FAIL_CLOSED_SCOPES: ReadonlySet<PublicRateLimitScope> = new Set([
  "public.estimate_approval",
  "public.invoice_checkout",
]);

export type PublicRateLimitDecision = {
  allowed: boolean;
  retryAfterSeconds: number;
  /** True when the check could not run; the request was allowed regardless. */
  degraded: boolean;
};

/**
 * A hash of the subject, never the subject.
 *
 * Namespaced so the same string used as two different kinds of subject cannot
 * collide into one bucket.
 *
 * Exported so the security audit trail hashes the same way.
 *
 * Two subsystems that hash the same email differently could not be correlated
 * with each other, which is most of the value of having both — "this address
 * was refused eleven times and then signed in" is only a sentence if the two
 * records share a key.
 */
export function hashAuditSubject(namespace: string, value: string): string {
  return hashWithNamespace(namespace, value);
}

function hashWithNamespace(namespace: string, value: string): string {
  const normalized =
    namespace === "email" || namespace === "subject"
      ? value.trim().toLowerCase()
      : value.trim();
  const material = `${namespace}:${normalized}`;
  const secret = process.env[HASH_SECRET_ENV]?.trim();

  return secret
    ? createHmac("sha256", secret).update(material).digest("hex")
    : createHash("sha256").update(material).digest("hex");
}

function hashSubject(
  dimension: PublicRateLimitDimension,
  value: string,
): string {
  return hashWithNamespace(dimension, value);
}

/**
 * The caller's address, as far as it can be known.
 *
 * x-forwarded-for is a list; the left-most entry is the original client and the
 * rest are proxies. On Vercel the header is set by the platform. It is returned
 * as an opaque string and hashed before it goes anywhere.
 *
 * When there is no header at all -- a direct local request -- every caller
 * shares the "unknown" bucket. That is the safe direction: an unattributable
 * request is limited more, not less.
 */
export async function resolveRequestAddress(): Promise<string> {
  try {
    const headerList = await headers();
    const forwarded = headerList.get("x-forwarded-for");
    const first = forwarded?.split(",")[0]?.trim();
    if (first) return first;
    return headerList.get("x-real-ip")?.trim() || "unknown";
  } catch {
    return "unknown";
  }
}

async function checkOne(
  scope: PublicRateLimitScope,
  rule: PublicRateLimitRule,
  subject: string,
): Promise<PublicRateLimitDecision> {
  const supabase = createServiceRoleClient();

  const { data, error } = await supabase.rpc(
    "check_public_request_rate_limit",
    {
      p_scope: scope,
      p_dimension: rule.dimension,
      p_subject_hash: hashSubject(rule.dimension, subject),
      p_window_seconds: rule.windowSeconds,
      p_limit: rule.limit,
    },
  );

  if (error) {
    // Fails open, loudly. See the note at the top of the file.
    console.error("[publicRateLimit] check failed:", {
      scope,
      dimension: rule.dimension,
      code: error.code,
      message: error.message,
    });
    captureMonitoredEvent({
      event: "rate_limit.check_failed",
      meta: {
        scope,
        dimension: rule.dimension,
        code: error.code,
        likelyDeploymentFault:
          error.code === "42501" || error.code === "PGRST202",
      },
    });
    const failClosed = FAIL_CLOSED_SCOPES.has(scope);
    return {
      // A refusal here is not a rate-limit refusal — the caller has done
      // nothing wrong — but it is the only safe answer for a token-authorized
      // write while the guard is blind. retryAfterSeconds is short because the
      // condition is an outage, not a quota.
      allowed: !failClosed,
      retryAfterSeconds: failClosed ? 30 : 0,
      degraded: true,
    };
  }

  const result = data as unknown as {
    allowed?: boolean;
    retryAfterSeconds?: number;
  } | null;

  return {
    allowed: result?.allowed !== false,
    retryAfterSeconds: Number(result?.retryAfterSeconds ?? 0),
    degraded: false,
  };
}

/**
 * Applies every rule configured for a scope.
 *
 * All rules are evaluated even after one refuses, deliberately: each dimension
 * has its own counter, and skipping the rest would let an attacker keep one
 * dimension permanently at its limit while the others never advanced.
 */
export async function enforcePublicRateLimit(
  scope: PublicRateLimitScope,
  subjects: Partial<Record<PublicRateLimitDimension, string | null | undefined>>,
): Promise<PublicRateLimitDecision> {
  const rules = PUBLIC_RATE_LIMITS[scope];
  let refused: PublicRateLimitDecision | null = null;
  let degraded = false;

  for (const rule of rules) {
    const subject = subjects[rule.dimension];
    if (!subject) continue;

    const decision = await checkOne(scope, rule, subject);
    if (decision.degraded) degraded = true;
    if (!decision.allowed && !refused) refused = decision;
  }

  if (degraded) {
    // Recorded as its own fact rather than folded into the caller's result.
    // Every call site checks `allowed` and none checks `degraded`, so without
    // this a period with no rate limiting at all leaves no trace outside a
    // Sentry event that may not be configured.
    //
    // Imported lazily: lib/security/audit imports this module for its hashing,
    // and a top-level import would be a cycle.
    const { recordSecurityAuditEvent } = await import("@/lib/security/audit");
    await recordSecurityAuditEvent({
      event: "rate_limit.degraded",
      outcome: "failed",
      reason: "check_unavailable",
      metadata: { scope },
    });
  }

  if (refused) {
    captureMonitoredEvent({
      event: "rate_limit.refused",
      // Scope only. Which bucket refused is not recorded anywhere that could
      // reconstruct who it was.
      meta: { scope },
    });
    return { ...refused, degraded };
  }

  return { allowed: true, retryAfterSeconds: 0, degraded };
}

/** A user-facing message that leaks nothing about why. */
export function rateLimitMessage(decision: PublicRateLimitDecision): string {
  // A degraded refusal is not the caller doing anything too often — the guard
  // is unavailable and a fail-closed scope will not proceed without it. Telling
  // someone "too many attempts" when they have made one is a lie that sends
  // them looking for a mistake they did not make.
  if (decision.degraded) {
    return "This is temporarily unavailable. Please try again in a moment.";
  }

  const minutes = Math.max(1, Math.ceil(decision.retryAfterSeconds / 60));
  return `Too many attempts. Please try again in about ${minutes} minute${
    minutes === 1 ? "" : "s"
  }.`;
}
