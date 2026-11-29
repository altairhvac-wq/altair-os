import { createHash, randomBytes } from "node:crypto";
import {
  GOOGLE_CALENDAR_API_BASE,
  GOOGLE_CALENDAR_SCOPE,
  GOOGLE_REVOKE_URL,
  GOOGLE_TOKEN_URL,
} from "@/lib/google-calendar/env-constants";

/**
 * The practice Google: an in-memory stand-in for Google's OAuth and Calendar
 * API that answers the same addresses with the same shapes and enforces the
 * rules that break real syncs:
 *
 *   OAuth    a code is single use, bound to its client, redirect address and
 *            PKCE challenge (S256 checked); refresh tokens may be rotated, and
 *            a rotated-out one is refused with invalid_grant (so two refreshes
 *            racing on one token fail, the way Intuit's do); revoke kills the
 *            refresh token and every access token made from it; an expired or
 *            unknown access token gets 401; a token without
 *            calendar.app.created gets 403 insufficientPermissions.
 *   Calendar only calendars this client made are reachable; a deleted
 *            calendar answers 404 to everything under it; an event id must be
 *            base32hex, 5 to 1024 characters; inserting an id that exists
 *            (even one deleted, which Google keeps as "cancelled") is 409;
 *            patching a missing event is 404, deleting an already deleted
 *            one is 410; an event must end after it starts.
 *   Failure  any call can be told to fail next: 403 rateLimitExceeded, 429,
 *            500, 401, or a network error.
 *
 * Used by scripts/verify-google-calendar.mjs (with the real engine and the
 * real HTTP client) and, only when isGoogleCalendarFakeEnabled() says so, by
 * the app on a developer machine (lib/google-calendar/transport.ts and the
 * stand-in consent page under app/api/dev/). It holds no real data and
 * talks to nothing.
 */

type FailureKind = "rate_limit_403" | "rate_limit_429" | "server" | "unauthorized" | "network";

type FakeEvent = Record<string, unknown> & { id: string; status: string };

type FakeCalendar = {
  id: string;
  owner: string;
  clientId: string;
  summary: string;
  timeZone: string;
  deleted: boolean;
  events: Map<string, FakeEvent>;
};

type AccessToken = { email: string; clientId: string; scopes: string[]; expiresAt: number; family: string; revoked: boolean };
type RefreshToken = { email: string; clientId: string; scopes: string[]; family: string; revoked: boolean; used: boolean };
type Code = { email: string; clientId: string; redirectUri: string; challenge: string; scopes: string[]; used: boolean };

export type PracticeGoogleOptions = {
  /** Hand out a new refresh token on every refresh (and refuse the old one). Default true. */
  rotateRefreshTokens?: boolean;
  accessTokenSeconds?: number;
  /** A clock for the verifier. */
  now?: () => number;
};

function json(status: number, body: unknown): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function apiError(status: number, reason: string): Response {
  return json(status, {
    error: { code: status, message: `practice google: ${reason}`, errors: [{ domain: "global", reason, message: reason }], status: reason },
  });
}

function oauthError(status: number, error: string): Response {
  return json(status, { error, error_description: `practice google: ${error}` });
}

function newId(bytes = 18): string {
  return randomBytes(bytes).toString("base64url");
}

export class PracticeGoogle {
  readonly calendars = new Map<string, FakeCalendar>();
  private readonly accessTokens = new Map<string, AccessToken>();
  private readonly refreshTokens = new Map<string, RefreshToken>();
  private readonly codes = new Map<string, Code>();
  private failures: { op: string | null; kind: FailureKind }[] = [];
  readonly calls: { method: string; path: string; status: number }[] = [];
  refreshCount = 0;
  readonly options: Required<Omit<PracticeGoogleOptions, "now">> & { now: () => number };

  constructor(options: PracticeGoogleOptions = {}) {
    this.options = {
      rotateRefreshTokens: options.rotateRefreshTokens ?? true,
      accessTokenSeconds: options.accessTokenSeconds ?? 3600,
      now: options.now ?? (() => Date.now()),
    };
  }

  /* ------------------------------------------------------------ controls */

  /** The consent screen: what Google hands back after the person says yes. */
  issueCode(input: { email: string; clientId: string; redirectUri: string; codeChallenge: string; grantCalendar?: boolean }): string {
    const code = `pg-code-${newId()}`;
    this.codes.set(code, {
      email: input.email,
      clientId: input.clientId,
      redirectUri: input.redirectUri,
      challenge: input.codeChallenge,
      scopes: input.grantCalendar === false ? [] : [GOOGLE_CALENDAR_SCOPE],
      used: false,
    });
    return code;
  }

  /** `op` is "METHOD kind", e.g. "POST events", "PATCH events", "POST token"; null for the next call of any kind. */
  failNext(kind: FailureKind, op: string | null = null, times = 1): void {
    for (let i = 0; i < times; i += 1) this.failures.push({ op, kind });
  }

  clearFailures(): void {
    this.failures = [];
  }

  /** The person deletes the Altair jobs calendar in Google Calendar. */
  deleteCalendarAsUser(calendarId: string): void {
    const calendar = this.calendars.get(calendarId);
    if (calendar) calendar.deleted = true;
  }

  /** The person drags an event in Google Calendar. */
  editEventAsUser(calendarId: string, eventId: string, patch: Record<string, unknown>): void {
    const event = this.calendars.get(calendarId)?.events.get(eventId);
    if (event) Object.assign(event, patch);
  }

  deleteEventAsUser(calendarId: string, eventId: string): void {
    const event = this.calendars.get(calendarId)?.events.get(eventId);
    if (event) event.status = "cancelled";
  }

  /** The person removes Altair under "Third-party access" in their Google account. */
  removeAccessAsUser(email: string): void {
    for (const token of this.refreshTokens.values()) if (token.email === email) token.revoked = true;
    for (const token of this.accessTokens.values()) if (token.email === email) token.revoked = true;
  }

  /** Every access token runs out now (the next call gets 401, the client refreshes). */
  expireAccessTokens(): void {
    for (const token of this.accessTokens.values()) token.expiresAt = 0;
  }

  liveEvents(calendarId: string): FakeEvent[] {
    const calendar = this.calendars.get(calendarId);
    if (!calendar || calendar.deleted) return [];
    return [...calendar.events.values()].filter((event) => event.status !== "cancelled");
  }

  calendarsOf(email: string): FakeCalendar[] {
    return [...this.calendars.values()].filter((calendar) => calendar.owner === email && !calendar.deleted);
  }

  liveRefreshTokens(email: string): number {
    return [...this.refreshTokens.values()].filter((token) => token.email === email && !token.revoked).length;
  }

  /** Event writes Google accepted. */
  writes(): number {
    return this.calls.filter((call) => call.method !== "GET" && call.path.includes("/events") && call.status < 300).length;
  }

  /** A plain summary for the developer page; no token values. */
  snapshot() {
    return [...this.calendars.values()].map((calendar) => ({
      id: calendar.id,
      owner: calendar.owner,
      summary: calendar.summary,
      deleted: calendar.deleted,
      events: [...calendar.events.values()]
        .filter((event) => event.status !== "cancelled")
        .map((event) => ({
          id: event.id,
          summary: event.summary,
          location: event.location,
          start: (event.start as { dateTime?: string } | undefined)?.dateTime ?? null,
          end: (event.end as { dateTime?: string } | undefined)?.dateTime ?? null,
          description: event.description,
        }))
        .sort((left, right) => String(left.start).localeCompare(String(right.start))),
    }));
  }

  /* ------------------------------------------------------------ the wire */

  private takeFailure(op: string): FailureKind | null {
    const index = this.failures.findIndex((failure) => failure.op === null || failure.op === op);
    if (index < 0) return null;
    return this.failures.splice(index, 1)[0]!.kind;
  }

  private failureResponse(kind: FailureKind): Response {
    if (kind === "network") throw new TypeError("fetch failed");
    if (kind === "rate_limit_403") return apiError(403, "rateLimitExceeded");
    if (kind === "rate_limit_429") return apiError(429, "rateLimitExceeded");
    if (kind === "unauthorized") return apiError(401, "authError");
    return apiError(500, "backendError");
  }

  readonly fetch = async (url: string, init: RequestInit = {}): Promise<Response> => {
    const method = (init.method ?? "GET").toUpperCase();
    const parsed = new URL(url);
    const response = await this.route(method, parsed, init);
    this.calls.push({ method, path: parsed.pathname, status: response.status });
    return response;
  };

  private async route(method: string, url: URL, init: RequestInit): Promise<Response> {
    const href = `${url.origin}${url.pathname}`;
    if (href === GOOGLE_TOKEN_URL && method === "POST") return this.token(String(init.body ?? ""));
    if (href === GOOGLE_REVOKE_URL && method === "POST") return this.revoke(String(init.body ?? ""));
    if (!href.startsWith(`${GOOGLE_CALENDAR_API_BASE}/`)) return apiError(404, "notFound");

    const parts = url.pathname.slice(new URL(GOOGLE_CALENDAR_API_BASE).pathname.length).split("/").filter(Boolean).map(decodeURIComponent);
    // ["calendars"], ["calendars", id], ["calendars", id, "acl"], ["calendars", id, "events"], ["calendars", id, "events", eid]
    if (parts[0] !== "calendars") return apiError(404, "notFound");
    const kind = parts.length >= 3 ? parts[2]! : "calendars";
    const op = `${method} ${kind}`;
    const failure = this.takeFailure(op);
    if (failure) return this.failureResponse(failure);

    const auth = this.authorize(init.headers);
    if (auth instanceof Response) return auth;

    let body: Record<string, unknown> = {};
    if (typeof init.body === "string" && init.body) {
      try {
        body = JSON.parse(init.body) as Record<string, unknown>;
      } catch {
        return apiError(400, "parseError");
      }
    }

    if (parts.length === 1) {
      if (method !== "POST") return apiError(405, "methodNotAllowed");
      if (typeof body.summary !== "string" || !body.summary.trim()) return apiError(400, "required");
      const id = `${randomBytes(16).toString("hex")}@group.calendar.google.com`;
      this.calendars.set(id, {
        id,
        owner: auth.email,
        clientId: auth.clientId,
        summary: body.summary,
        timeZone: typeof body.timeZone === "string" ? body.timeZone : "UTC",
        deleted: false,
        events: new Map(),
      });
      return json(200, { kind: "calendar#calendar", id, summary: body.summary, timeZone: body.timeZone ?? "UTC", dataOwner: auth.email });
    }

    const calendar = this.calendars.get(parts[1]!);
    // Only calendars this client made, in this person's account, can be reached.
    if (!calendar || calendar.owner !== auth.email || calendar.clientId !== auth.clientId) return apiError(404, "notFound");
    if (calendar.deleted) return apiError(404, "notFound");

    if (parts.length === 2) {
      if (method === "GET") return json(200, { kind: "calendar#calendar", id: calendar.id, summary: calendar.summary, timeZone: calendar.timeZone });
      if (method === "DELETE") {
        calendar.deleted = true;
        return new Response(null, { status: 204 });
      }
      return apiError(405, "methodNotAllowed");
    }

    if (kind === "acl" && method === "GET") {
      return json(200, { items: [{ role: "owner", scope: { type: "user", value: calendar.owner } }] });
    }
    if (kind !== "events") return apiError(404, "notFound");

    if (parts.length === 3) {
      if (method !== "POST") return apiError(405, "methodNotAllowed");
      const id = typeof body.id === "string" ? body.id : newId(12).toLowerCase().replace(/[^a-v0-9]/g, "a");
      if (!/^[a-v0-9]{5,1024}$/.test(id)) return apiError(400, "invalid");
      if (calendar.events.has(id)) return apiError(409, "duplicate");
      const invalid = this.validateEvent(body);
      if (invalid) return invalid;
      const event: FakeEvent = { ...body, id, status: typeof body.status === "string" ? body.status : "confirmed" };
      calendar.events.set(id, event);
      return json(200, event);
    }

    const event = calendar.events.get(parts[3]!);
    if (method === "PATCH") {
      if (!event) return apiError(404, "notFound");
      if ("id" in body && body.id !== event.id) return apiError(400, "invalid");
      const merged = { ...event, ...body, id: event.id } as FakeEvent;
      const invalid = this.validateEvent(merged);
      if (invalid) return invalid;
      calendar.events.set(event.id, merged);
      return json(200, merged);
    }
    if (method === "DELETE") {
      if (!event) return apiError(404, "notFound");
      if (event.status === "cancelled") return apiError(410, "deleted");
      event.status = "cancelled";
      return new Response(null, { status: 204 });
    }
    if (method === "GET") {
      if (!event) return apiError(404, "notFound");
      return json(200, event);
    }
    return apiError(405, "methodNotAllowed");
  }

  private validateEvent(body: Record<string, unknown>): Response | null {
    const start = Date.parse(String((body.start as { dateTime?: unknown } | undefined)?.dateTime ?? ""));
    const end = Date.parse(String((body.end as { dateTime?: unknown } | undefined)?.dateTime ?? ""));
    if (!Number.isFinite(start) || !Number.isFinite(end)) return apiError(400, "required");
    if (end <= start) return apiError(400, "timeRangeEmpty");
    return null;
  }

  private authorize(headers: RequestInit["headers"]): AccessToken | Response {
    const value = new Headers(headers).get("authorization") ?? "";
    const token = value.startsWith("Bearer ") ? this.accessTokens.get(value.slice(7)) : undefined;
    if (!token || token.revoked || token.expiresAt <= this.options.now()) return apiError(401, "authError");
    if (!token.scopes.includes(GOOGLE_CALENDAR_SCOPE)) return apiError(403, "insufficientPermissions");
    return token;
  }

  private issueAccess(source: { email: string; clientId: string; scopes: string[]; family: string }): { token: string; expiresIn: number } {
    const token = `pg-at-${newId()}`;
    this.accessTokens.set(token, {
      ...source,
      expiresAt: this.options.now() + this.options.accessTokenSeconds * 1000,
      revoked: false,
    });
    return { token, expiresIn: this.options.accessTokenSeconds };
  }

  private token(rawBody: string): Response {
    const failure = this.takeFailure("POST token");
    if (failure) return this.failureResponse(failure);
    const form = new URLSearchParams(rawBody);
    const clientId = form.get("client_id") ?? "";
    if (!clientId || !form.get("client_secret")) return oauthError(401, "invalid_client");

    if (form.get("grant_type") === "authorization_code") {
      const code = this.codes.get(form.get("code") ?? "");
      if (!code || code.used || code.clientId !== clientId) return oauthError(400, "invalid_grant");
      if (code.redirectUri !== form.get("redirect_uri")) return oauthError(400, "redirect_uri_mismatch");
      const verifier = form.get("code_verifier") ?? "";
      const challenge = createHash("sha256").update(verifier, "ascii").digest("base64url");
      if (!verifier || challenge !== code.challenge) return oauthError(400, "invalid_grant");
      code.used = true;
      const family = newId(8);
      const refresh = `pg-rt-${newId()}`;
      this.refreshTokens.set(refresh, { email: code.email, clientId, scopes: code.scopes, family, revoked: false, used: false });
      const access = this.issueAccess({ email: code.email, clientId, scopes: code.scopes, family });
      return json(200, {
        access_token: access.token,
        expires_in: access.expiresIn,
        refresh_token: refresh,
        scope: code.scopes.join(" "),
        token_type: "Bearer",
      });
    }

    if (form.get("grant_type") === "refresh_token") {
      const refresh = this.refreshTokens.get(form.get("refresh_token") ?? "");
      if (!refresh || refresh.revoked || refresh.used || refresh.clientId !== clientId) return oauthError(400, "invalid_grant");
      this.refreshCount += 1;
      const access = this.issueAccess(refresh);
      const body: Record<string, unknown> = {
        access_token: access.token,
        expires_in: access.expiresIn,
        scope: refresh.scopes.join(" "),
        token_type: "Bearer",
      };
      if (this.options.rotateRefreshTokens) {
        refresh.used = true;
        const next = `pg-rt-${newId()}`;
        this.refreshTokens.set(next, { ...refresh, used: false });
        body.refresh_token = next;
      }
      return json(200, body);
    }
    return oauthError(400, "unsupported_grant_type");
  }

  private revoke(rawBody: string): Response {
    const token = new URLSearchParams(rawBody).get("token") ?? "";
    const known = this.refreshTokens.get(token) ?? this.accessTokens.get(token);
    if (!known) return oauthError(400, "invalid_token");
    for (const item of this.refreshTokens.values()) if (item.family === known.family) item.revoked = true;
    for (const item of this.accessTokens.values()) if (item.family === known.family) item.revoked = true;
    return new Response(null, { status: 200 });
  }
}

const GLOBAL_KEY = Symbol.for("altair.google-calendar.practice-google");

/** The one practice Google of this developer process (survives hot reloads). */
export function getPracticeGoogle(): PracticeGoogle {
  const holder = globalThis as unknown as Record<symbol, PracticeGoogle | undefined>;
  holder[GLOBAL_KEY] ??= new PracticeGoogle({ rotateRefreshTokens: true });
  return holder[GLOBAL_KEY]!;
}
