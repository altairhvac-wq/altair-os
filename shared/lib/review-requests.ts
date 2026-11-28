/**
 * Google review requests after a paid invoice (migration 224): the rules.
 *
 * When an invoice becomes fully paid, Altair emails the customer once, asking
 * for a Google review through the shop's own Google review link. This module
 * holds every decision that can be made without a database: which links are
 * accepted, whether a request is sent, skipped or not looked at, the words
 * of the email, and the plain-words summary on the settings card. The server
 * side (lib/review-requests/) gathers the facts and acts on the answer.
 *
 * ============ ASK EVERYONE THE SAME WAY. NO GATING, NO REWARDS. ============
 * Google's review policy forbids "review gating": asking customers whether
 * they were happy first and sending only the happy ones to Google, or
 * otherwise choosing who is asked by how they feel. It also forbids offering
 * anything (a discount, a gift, an entry in a draw) for a review. Breaking
 * either can get a business's reviews removed.
 *
 * So the rule here is deliberately blind to satisfaction: every paid
 * customer with an email who has not opted out and was not asked in the
 * last 180 days gets the same email. Do NOT add a "were you happy?" step, a
 * rating threshold, a filter on job outcome, complaints or refunds, a
 * "private feedback first" page, or any incentive wording. If a shop wants
 * to ask fewer people, the switch turns the whole thing off; it never picks
 * among customers. scripts/verify-review-requests.mjs fails if the email
 * grows gating or incentive words.
 *
 * Pure (no imports). Safe to import from client components and scripts.
 */

/** A customer is asked at most once in this many days, whichever invoice it was. */
export const REVIEW_REQUEST_WINDOW_DAYS = 180;

/** The card's counts cover this many days. */
export const REVIEW_REQUEST_SUMMARY_DAYS = 30;

export const GOOGLE_REVIEW_URL_MAX_LENGTH = 500;

/** The public page behind "Don't send me review requests". */
export const REVIEW_REQUEST_STOP_PATH = "/review-requests/stop";

export type ReviewRequestStatus = "sending" | "sent" | "skipped" | "failed";

/** Fixed words stored in review_requests.reason. Never provider text. */
export type ReviewRequestReason =
  | "no_email"
  | "opted_out"
  | "asked_recently"
  | "not_configured"
  | "email_unavailable"
  | "send_failed";

export const REVIEW_REQUEST_REASONS: readonly ReviewRequestReason[] = [
  "no_email",
  "opted_out",
  "asked_recently",
  "not_configured",
  "email_unavailable",
  "send_failed",
];

/** The reason, as the settings card says it. */
export const REVIEW_REQUEST_REASON_WORDS: Readonly<Record<ReviewRequestReason, string>> = {
  no_email: "no email on file",
  opted_out: "asked not to get these",
  asked_recently: "already asked in the last 6 months",
  not_configured: "no review link saved",
  email_unavailable: "email was not set up",
  send_failed: "the email did not go through",
};

/* ------------------------------------------------------------------ */
/* The Google review link                                              */
/* ------------------------------------------------------------------ */

/**
 * Hosts a Google review link can live on. Exact names, plus any subdomain of
 * google.com (search.google.com, www.google.com, maps.google.com). Nothing
 * else: a link here goes into email sent in the shop's name, so a look-alike
 * host must never get through.
 */
const EXACT_GOOGLE_HOSTS: ReadonlySet<string> = new Set([
  "g.page",
  "google.com",
  "goo.gl",
  "maps.app.goo.gl",
  "business.google.com",
]);

export function isGoogleReviewHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return EXACT_GOOGLE_HOSTS.has(host) || host.endsWith(".google.com");
}

export type GoogleReviewUrlResult =
  | { readonly ok: true; readonly url: string }
  | { readonly ok: false; readonly error: string };

export const GOOGLE_REVIEW_URL_ERRORS = {
  empty: "Paste your Google review link first.",
  tooLong: "That link is too long to be a Google review link. Copy it again from Google.",
  notALink: "That is not a web link. Copy the whole link from Google, starting with https://.",
  notHttps: "The link must start with https://. Copy it again from Google.",
  notGoogle:
    "That is not a Google link. Copy it from your Google Business Profile: Ask for reviews, then Copy link.",
} as const;

/** Accepts only an https link on a Google host; returns it tidied. */
export function validateGoogleReviewUrl(raw: unknown): GoogleReviewUrlResult {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return { ok: false, error: GOOGLE_REVIEW_URL_ERRORS.empty };
  if (value.length > GOOGLE_REVIEW_URL_MAX_LENGTH) return { ok: false, error: GOOGLE_REVIEW_URL_ERRORS.tooLong };
  if (/\s/.test(value)) return { ok: false, error: GOOGLE_REVIEW_URL_ERRORS.notALink };

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: /^[a-z][a-z0-9+.-]*:/i.test(value) ? GOOGLE_REVIEW_URL_ERRORS.notHttps : GOOGLE_REVIEW_URL_ERRORS.notALink };
  }
  if (url.protocol !== "https:") return { ok: false, error: GOOGLE_REVIEW_URL_ERRORS.notHttps };
  if (url.username || url.password || url.port) return { ok: false, error: GOOGLE_REVIEW_URL_ERRORS.notGoogle };
  if (!isGoogleReviewHost(url.hostname)) return { ok: false, error: GOOGLE_REVIEW_URL_ERRORS.notGoogle };

  const tidy = url.toString();
  if (tidy.length > GOOGLE_REVIEW_URL_MAX_LENGTH) return { ok: false, error: GOOGLE_REVIEW_URL_ERRORS.tooLong };
  return { ok: true, url: tidy };
}

/* ------------------------------------------------------------------ */
/* The decision                                                        */
/* ------------------------------------------------------------------ */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ReviewRequestFacts = {
  /** The company's settings row, or null when it has none. */
  readonly settings: { readonly enabled: boolean; readonly googleReviewUrl: string | null } | null;
  readonly invoice: {
    readonly status: string;
    readonly balanceDue: number;
    readonly isDemo: boolean;
  };
  /** Null when the customer row is gone. */
  readonly customer: {
    readonly email: string | null;
    readonly isDemo: boolean;
    readonly deleted: boolean;
  } | null;
  /** A row for this invoice already exists (any status). */
  readonly alreadyLoggedForInvoice: boolean;
  readonly optedOut: boolean;
  /** When this customer was last asked (a sent or in-flight request), if ever. */
  readonly lastAskedAt: string | null;
  readonly now: Date;
};

export type ReviewRequestDecision =
  /** Not a review-request moment at all: nothing is written. */
  | { readonly kind: "ignore"; readonly why: "switched_off" | "not_paid" | "demo" | "already_logged" | "no_customer" }
  | { readonly kind: "skip"; readonly reason: Exclude<ReviewRequestReason, "email_unavailable" | "send_failed"> }
  | { readonly kind: "send"; readonly googleReviewUrl: string; readonly email: string };

/**
 * Whether a paid invoice's customer is asked for a review.
 *
 * Read the policy note at the top of this file before changing anything
 * here: nothing about the job, the amount, or how the customer felt may
 * ever decide who is asked.
 *
 * A company that never set this up, or turned it off, is "ignore": the log
 * stays empty rather than filling with a skip for every paid invoice.
 * "not_configured" is for the rare row that says on but has no usable link.
 */
export function decideReviewRequest(facts: ReviewRequestFacts): ReviewRequestDecision {
  if (!facts.settings || !facts.settings.enabled) return { kind: "ignore", why: "switched_off" };
  if (facts.alreadyLoggedForInvoice) return { kind: "ignore", why: "already_logged" };
  if (facts.invoice.isDemo) return { kind: "ignore", why: "demo" };
  if (facts.invoice.status !== "paid" || Number(facts.invoice.balanceDue) > 0) return { kind: "ignore", why: "not_paid" };
  if (!facts.customer || facts.customer.deleted) return { kind: "ignore", why: "no_customer" };
  if (facts.customer.isDemo) return { kind: "ignore", why: "demo" };

  const link = validateGoogleReviewUrl(facts.settings.googleReviewUrl);
  if (!link.ok) return { kind: "skip", reason: "not_configured" };

  const email = facts.customer.email?.trim() ?? "";
  if (!email || !EMAIL_PATTERN.test(email)) return { kind: "skip", reason: "no_email" };

  if (facts.optedOut) return { kind: "skip", reason: "opted_out" };

  if (facts.lastAskedAt && isWithinWindow(facts.lastAskedAt, facts.now)) {
    return { kind: "skip", reason: "asked_recently" };
  }

  return { kind: "send", googleReviewUrl: link.url, email };
}

/** True when `askedAt` is less than REVIEW_REQUEST_WINDOW_DAYS before `now`. */
export function isWithinWindow(askedAt: string, now: Date): boolean {
  const asked = Date.parse(askedAt);
  if (!Number.isFinite(asked)) return false;
  return now.getTime() - asked < REVIEW_REQUEST_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}

/** The earliest moment a request still counts as "recent" at `now`. */
export function reviewWindowStart(now: Date): string {
  return new Date(now.getTime() - REVIEW_REQUEST_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
}

/* ------------------------------------------------------------------ */
/* The email's words                                                   */
/* ------------------------------------------------------------------ */

/**
 * Every sentence of the email, in one place, so the settings card's preview
 * and the email itself cannot drift apart. Same words for every customer.
 * No question about how the job went, no reward. See the note at the top.
 */
export const REVIEW_EMAIL_COPY = {
  subject: (companyName: string) => `Thank you from ${companyName}`,
  greeting: (customerName: string | null) => (customerName?.trim() ? `Hi ${customerName.trim()},` : "Hi,"),
  thanks: (companyName: string) => `Thanks for choosing ${companyName}.`,
  ask: "If we did a good job, would you take a minute to leave a review on Google?",
  helps: "It helps people nearby find us.",
  button: "Leave a Google review",
  signoff: (companyName: string) => `${companyName}`,
  stopLink: "Don't send me review requests",
  stopLead: "Rather not get these?",
} as const;

/* ------------------------------------------------------------------ */
/* The card's summary                                                  */
/* ------------------------------------------------------------------ */

export type ReviewRequestSummary = {
  readonly sent: number;
  readonly skipped: number;
  readonly failed: number;
  /** Skipped and failed reasons, most common first. */
  readonly reasons: readonly { readonly reason: ReviewRequestReason; readonly count: number }[];
};

export function summarizeReviewRequests(
  rows: readonly { readonly status: string; readonly reason: string | null }[],
): ReviewRequestSummary {
  let sent = 0;
  let skipped = 0;
  let failed = 0;
  const counts = new Map<ReviewRequestReason, number>();
  for (const row of rows) {
    if (row.status === "sent") sent += 1;
    else if (row.status === "skipped") skipped += 1;
    else if (row.status === "failed") failed += 1;
    else continue;
    const reason = row.reason as ReviewRequestReason | null;
    if ((row.status === "skipped" || row.status === "failed") && reason && REVIEW_REQUEST_REASONS.includes(reason)) {
      counts.set(reason, (counts.get(reason) ?? 0) + 1);
    }
  }
  const reasons = [...counts.entries()]
    .map(([reason, count]) => ({ reason, count }))
    .sort((a, b) => b.count - a.count || REVIEW_REQUEST_REASONS.indexOf(a.reason) - REVIEW_REQUEST_REASONS.indexOf(b.reason));
  return { sent, skipped, failed, reasons };
}

/** "3 requests sent in the last 30 days · 2 skipped" */
export function formatReviewRequestSummaryLine(summary: ReviewRequestSummary): string {
  const sent = `${summary.sent} ${summary.sent === 1 ? "request" : "requests"} sent in the last ${REVIEW_REQUEST_SUMMARY_DAYS} days`;
  const parts = [sent, `${summary.skipped} skipped`];
  if (summary.failed > 0) parts.push(`${summary.failed} not sent`);
  return parts.join(" · ");
}

/** "Skipped or not sent: 2 already asked in the last 6 months, 1 no email on file." */
export function formatReviewRequestReasonsLine(summary: ReviewRequestSummary): string | null {
  if (summary.reasons.length === 0) return null;
  const label = summary.failed > 0 && summary.skipped > 0 ? "Skipped or not sent" : summary.failed > 0 ? "Not sent" : "Skipped";
  return `${label}: ${summary.reasons.map((item) => `${item.count} ${REVIEW_REQUEST_REASON_WORDS[item.reason]}`).join(", ")}.`;
}
