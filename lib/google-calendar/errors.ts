/**
 * What can go wrong talking to Google, as a small set of kinds the sender
 * acts on. Google's own words are never stored or shown: the reason string
 * kept here is Google's machine code ("rateLimitExceeded"), used only to
 * decide, and the message is fixed prose.
 *
 * No server-only import: scripts/verify-google-calendar.mjs runs this.
 */

export type GoogleCalendarErrorKind =
  /** The keys no longer work (401 after a fresh token, invalid_grant, permission removed). Connect again. */
  | "auth"
  /** Google refused this one request (403 that is not a rate limit). */
  | "forbidden"
  | "not_found"
  /** 410: Google deleted it. */
  | "gone"
  /** 409: an event with that id already exists (Altair's own, from a lost answer). */
  | "conflict"
  | "rate_limit"
  /** 400: Google would not take the body. */
  | "rejected"
  | "server"
  | "network";

export class GoogleCalendarError extends Error {
  readonly kind: GoogleCalendarErrorKind;
  readonly status: number | null;
  readonly reason: string | null;

  constructor(input: { kind: GoogleCalendarErrorKind; status?: number | null; reason?: string | null }) {
    super(`Google Calendar request failed (${input.kind}).`);
    this.name = "GoogleCalendarError";
    this.kind = input.kind;
    this.status = input.status ?? null;
    this.reason = input.reason ?? null;
  }
}

export function isGoogleCalendarError(error: unknown): error is GoogleCalendarError {
  return error instanceof GoogleCalendarError;
}

const RATE_LIMIT_REASONS = new Set(["rateLimitExceeded", "userRateLimitExceeded", "quotaExceeded", "dailyLimitExceeded", "RATE_LIMIT_EXCEEDED"]);
const PERMISSION_REASONS = new Set(["insufficientPermissions", "ACCESS_TOKEN_SCOPE_INSUFFICIENT", "authError"]);

/** Google's machine reason from an API or OAuth error body; never its message. */
export function readGoogleErrorReason(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const error = (body as { error?: unknown }).error;
  if (typeof error === "string") return error.slice(0, 64);
  if (error && typeof error === "object") {
    const errors = (error as { errors?: unknown }).errors;
    if (Array.isArray(errors) && errors[0] && typeof errors[0] === "object") {
      const reason = (errors[0] as { reason?: unknown }).reason;
      if (typeof reason === "string") return reason.slice(0, 64);
    }
    const status = (error as { status?: unknown }).status;
    if (typeof status === "string") return status.slice(0, 64);
  }
  return null;
}

/** A Calendar API answer that was not a success, as a kind. */
export function classifyGoogleFailure(status: number, body: unknown): GoogleCalendarError {
  const reason = readGoogleErrorReason(body);
  if (status === 401) return new GoogleCalendarError({ kind: "auth", status, reason });
  if (status === 429) return new GoogleCalendarError({ kind: "rate_limit", status, reason });
  if (status === 403) {
    if (reason && RATE_LIMIT_REASONS.has(reason)) return new GoogleCalendarError({ kind: "rate_limit", status, reason });
    if (reason && PERMISSION_REASONS.has(reason)) return new GoogleCalendarError({ kind: "auth", status, reason });
    return new GoogleCalendarError({ kind: "forbidden", status, reason });
  }
  if (status === 404) return new GoogleCalendarError({ kind: "not_found", status, reason });
  if (status === 410) return new GoogleCalendarError({ kind: "gone", status, reason });
  if (status === 409) return new GoogleCalendarError({ kind: "conflict", status, reason });
  if (status === 400) return new GoogleCalendarError({ kind: "rejected", status, reason });
  return new GoogleCalendarError({ kind: "server", status, reason });
}

/** True for a 403/429 Google means as "slow down" and that is worth waiting out. */
export function isRetryableRateLimit(error: GoogleCalendarError): boolean {
  return error.kind === "rate_limit" && error.reason !== "dailyLimitExceeded" && error.reason !== "quotaExceeded";
}
