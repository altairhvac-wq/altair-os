/**
 * "Connect Google Calendar" (migration 226): the REAL sync engine, the REAL
 * HTTP client, the REAL OAuth calls and the REAL single-flight refresh, run
 * against the practice Google (lib/google-calendar/fake.ts), which enforces
 * Google's rules: PKCE, single-use codes, rotated refresh tokens, 401 on a
 * dead token, 404 under a deleted calendar, 409 on a repeated event id, 410
 * on a second delete, injectable rate limits and outages.
 *
 * The database side is an in-memory store with the same queue semantics as
 * lib/google-calendar/store.ts; "touch" stands in for the migration 226
 * trigger (which is itself tested on scratch with a rolled-back
 * transaction, see docs/product/GOOGLE_CALENDAR_SYNC.md).
 *
 * Proves: create / reschedule / reassign / cancel / archive / trash / delete
 * reach the calendar; per-role scope rules; no duplicate events on retries
 * or lost answers; unchanged content is not written again; an event changed
 * or deleted in Google is put back by the daily check; a calendar deleted in
 * Google is made again once; rate limits back off and resume; a 400 lands on
 * the Needs attention list; invalid_grant means "connect again"; token
 * refresh is single-flight; disconnect deletes keys and links and,
 * optionally, the calendar; no event carries a price, phone, email or note;
 * the practice-Google switch is off in production.
 *
 * Offline: no network, no database, no credentials. Run:
 *   npm run verify:google-calendar
 */
import { randomBytes } from "node:crypto";
import { readFileSync } from "node:fs";

process.env.INTEGRATIONS_ENCRYPTION_KEY ??= randomBytes(32).toString("base64");

const engine = await import("@/lib/google-calendar/engine");
const sync = await import("@/lib/google-calendar/sync");
const apiModule = await import("@/lib/google-calendar/api");
const oauth = await import("@/lib/google-calendar/oauth");
const tokensModule = await import("@/lib/google-calendar/tokens");
const fakeModule = await import("@/lib/google-calendar/fake");
const constants = await import("@/lib/google-calendar/env-constants");
const envModule = await import("@/lib/google-calendar/env");
const oauthState = await import("@/lib/google-calendar/oauth-state");
const errors = await import("@/lib/google-calendar/errors");
const events = await import("@/shared/lib/calendar/google-events");
const jobEvents = await import("@/shared/lib/calendar/job-events");
const gcTypes = await import("@/shared/types/google-calendar");

let passed = 0;
let failed = 0;
function check(name, ok, detail) {
  if (ok) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failed += 1;
    console.log(`  FAIL  ${name}${detail === undefined ? "" : `\n        ${typeof detail === "string" ? detail : JSON.stringify(detail)}`}`);
  }
}
function section(title) {
  console.log(`\n${title}`);
}
const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const stripComments = (source) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const sqlNoComments = (source) => source.replace(/--[^\n]*/g, "").toLowerCase();

/* ================================================================== */
/* the world: jobs, the queue, the event links, a clock               */
/* ================================================================== */

const COMPANY = "c0000000-0000-4000-8000-000000000001";
const DANA = "d0000000-0000-4000-8000-0000000000da"; // owner
const LUIS = "10000000-0000-4000-8000-00000000001a"; // technician
const MAYA = "20000000-0000-4000-8000-00000000002b"; // technician
const TZ = "America/Denver";
const SECRETS = ["Gate code 4411", "compressor hums", "489.00", "555-0199", "bob@example.com", "photo.jpg"];

const clock = { t: Date.parse("2026-11-28T18:00:00.000Z") };
const now = () => new Date(clock.t);
const advance = (ms) => {
  clock.t += ms;
};
const window = () => jobEvents.calendarFeedWindow(now());
const DAY = 86_400_000;

let jobSeq = 0;
function jobId() {
  jobSeq += 1;
  return `aaaaaaaa-0000-4000-8000-${String(jobSeq).padStart(12, "0")}`;
}

const world = {
  jobs: new Map(),
  queue: new Map(), // `${connection}|${job}` -> row
  links: new Map(), // `${connection}|${job}` -> link
  connections: new Map(), // id -> { id, status, calendarId, ... }
  seq: 0,
};

function makeJob(patch = {}) {
  const id = patch.id ?? jobId();
  const row = {
    id,
    job_number: `JOB-${1000 + jobSeq}`,
    job_type: "AC Not Cooling",
    scheduled_at: new Date(clock.t + 2 * DAY).toISOString(),
    status: "scheduled",
    service_address: "3388 S 1300 E",
    city: "Millcreek",
    state: "UT",
    postal_code: "84106",
    archived_at: null,
    deleted_at: null,
    updated_at: now().toISOString(),
    customers: { name: "Smith, Jane" },
    assigned_technician: { full_name: "Luis Ortega" },
    assigned_technician_id: LUIS,
    dispatch_assignments: [],
    // Never to be sent, though a careless query could return them:
    notes: SECRETS[0],
    description: SECRETS[1],
    total: SECRETS[2],
    customer_phone: SECRETS[3],
    customer_email: SECRETS[4],
    photo_url: SECRETS[5],
    ...patch,
  };
  world.jobs.set(id, row);
  touch(id);
  return row;
}

/** The migration 226 trigger: queue the job for every ACTIVE connection. */
function touch(id) {
  for (const connection of world.connections.values()) {
    if (connection.status !== "active") continue;
    const key = `${connection.id}|${id}`;
    world.seq += 1;
    const existing = world.queue.get(key);
    world.queue.set(key, {
      connectionId: connection.id,
      jobId: id,
      force: existing?.force ?? false,
      queuedAt: `q${world.seq}`,
      state: "pending",
      attempts: 0,
      nextAttemptAt: clock.t,
      lastErrorCode: null,
    });
  }
}

function changeJob(id, patch) {
  Object.assign(world.jobs.get(id), patch, { updated_at: now().toISOString() });
  touch(id);
}

function queueOf(connectionId) {
  return [...world.queue.values()].filter((row) => row.connectionId === connectionId);
}

class MemoryStore {
  constructor(connectionId) {
    this.connectionId = connectionId;
    this.calls = { saveCalendar: [], errors: [], synced: 0, reauth: 0 };
  }
  key(jobIdValue) {
    return `${this.connectionId}|${jobIdValue}`;
  }
  async listDue(limit, at) {
    return queueOf(this.connectionId)
      .filter((row) => row.state === "pending" && row.nextAttemptAt <= at.getTime())
      .sort((a, b) => a.nextAttemptAt - b.nextAttemptAt || a.queuedAt.localeCompare(b.queuedAt))
      .slice(0, limit)
      .map((row) => ({ jobId: row.jobId, force: row.force, attempts: row.attempts, queuedAt: row.queuedAt }));
  }
  async loadJobs(ids) {
    return ids.map((id) => world.jobs.get(id)).filter(Boolean).map((row) => ({ ...row }));
  }
  async loadLinks(ids) {
    const map = new Map();
    for (const id of ids) {
      const link = world.links.get(this.key(id));
      if (link) map.set(id, { ...link });
    }
    return map;
  }
  async saveLink(link) {
    world.links.set(this.key(link.jobId), { ...link });
  }
  async removeLink(id) {
    world.links.delete(this.key(id));
  }
  async finish(item) {
    const row = world.queue.get(this.key(item.jobId));
    if (row && row.queuedAt === item.queuedAt) world.queue.delete(this.key(item.jobId));
  }
  async retryLater(item, next) {
    const row = world.queue.get(this.key(item.jobId));
    if (row && row.queuedAt === item.queuedAt) Object.assign(row, { attempts: item.attempts + 1, nextAttemptAt: next.getTime(), lastErrorCode: "unavailable" });
  }
  async holdForAttention(item, code) {
    const row = world.queue.get(this.key(item.jobId));
    if (row && row.queuedAt === item.queuedAt) Object.assign(row, { state: "attention", attempts: item.attempts + 1, lastErrorCode: code });
  }
  async postpone(items, next) {
    for (const item of items) {
      const row = world.queue.get(this.key(item.jobId));
      if (row && row.state === "pending") row.nextAttemptAt = next.getTime();
    }
  }
  async replaceCalendar(newCalendarId) {
    const connection = world.connections.get(this.connectionId);
    connection.calendarId = newCalendarId;
    connection.recreatedAt = now().toISOString();
    for (const key of [...world.links.keys()]) if (key.startsWith(`${this.connectionId}|`)) world.links.delete(key);
  }
  async listCandidateJobs(win, filter) {
    return [...world.jobs.values()]
      .filter((row) => row.status !== "cancelled" && !row.archived_at && !row.deleted_at)
      .filter((row) => Date.parse(row.scheduled_at) >= win.start.getTime() && Date.parse(row.scheduled_at) < win.end.getTime())
      .filter((row) => events.jobBelongsToScope(row, filter))
      .map((row) => ({ id: row.id, scheduledAt: row.scheduled_at }));
  }
  async listLinkedJobIds() {
    return [...world.links.keys()].filter((key) => key.startsWith(`${this.connectionId}|`)).map((key) => key.split("|")[1]);
  }
  async enqueue(ids, forceIds) {
    for (const id of ids) {
      const key = this.key(id);
      if (!world.queue.has(key)) {
        world.seq += 1;
        world.queue.set(key, { connectionId: this.connectionId, jobId: id, force: forceIds.has(id), queuedAt: `q${world.seq}`, state: "pending", attempts: 0, nextAttemptAt: clock.t, lastErrorCode: null });
      } else if (forceIds.has(id) && world.queue.get(key).state === "pending") {
        world.queue.get(key).force = true;
      }
    }
    return ids.length;
  }
  // ConnectionStateStore
  async saveCalendar(input) {
    const connection = world.connections.get(this.connectionId);
    Object.assign(connection, { status: "active", calendarId: input.calendarId, email: input.ownerEmail ?? connection.email, recreatedAt: input.recreated ? now().toISOString() : null });
    this.calls.saveCalendar.push(input);
  }
  async setError(code) {
    world.connections.get(this.connectionId).error = code;
    this.calls.errors.push(code);
  }
  async markSynced() {
    this.calls.synced += 1;
  }
  async markReauthRequired() {
    world.connections.get(this.connectionId).status = "reauth_required";
    this.calls.reauth += 1;
  }
}

/* ================================================================== */
/* the practice Google, the real OAuth calls and the real client      */
/* ================================================================== */

const google = new fakeModule.PracticeGoogle({ rotateRefreshTokens: true });
const CLIENT = { clientId: "verify-client.apps.googleusercontent.com", clientSecret: "verify-secret", fake: false };
const REDIRECT = "https://app.altair-op.com/api/integrations/google-calendar/callback";
const sleeps = [];
const noSleep = async (ms) => {
  sleeps.push(ms);
};

class MemorySecrets {
  constructor(tokens, connectionId) {
    this.connectionId = connectionId;
    this.row = {
      accessToken: tokens.accessToken,
      accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      refreshToken: tokens.refreshToken,
      version: "v1",
      refreshLockUntil: null,
    };
    this.versions = 1;
    this.reauth = 0;
    this.lockAlways = false;
  }
  async read() {
    return this.row ? { ...this.row } : null;
  }
  async claimRefreshLock(at, until) {
    if (this.lockAlways) return true;
    if (this.row.refreshLockUntil && this.row.refreshLockUntil > at) return false;
    this.row.refreshLockUntil = until;
    return true;
  }
  async write(tokens) {
    this.versions += 1;
    this.row = {
      accessToken: tokens.accessToken,
      accessTokenExpiresAt: tokens.accessTokenExpiresAt,
      refreshToken: tokens.refreshToken ?? this.row.refreshToken,
      version: `v${this.versions}`,
      refreshLockUntil: null,
    };
  }
  async releaseRefreshLock() {
    this.row.refreshLockUntil = null;
  }
  async markReauthRequired() {
    this.reauth += 1;
    const connection = world.connections.get(this.connectionId);
    if (connection) connection.status = "reauth_required";
  }
}

async function signIn(email, { grantCalendar = true } = {}) {
  const verifier = randomBytes(32).toString("base64url");
  const code = google.issueCode({ email, clientId: CLIENT.clientId, redirectUri: REDIRECT, codeChallenge: oauthState.pkceChallengeFor(verifier), grantCalendar });
  return { code, verifier, tokens: await oauth.exchangeGoogleCode({ client: CLIENT, fetch: google.fetch, code, redirectUri: REDIRECT, codeVerifier: verifier }) };
}

function apiFor(secrets) {
  return new apiModule.HttpGoogleCalendarApi({
    fetch: google.fetch,
    sleep: noSleep,
    getAccessToken: (options) =>
      tokensModule.getValidAccessTokenWith(secrets, (refreshToken) => oauth.refreshGoogleTokens({ client: CLIENT, fetch: google.fetch, refreshToken }), {
        ...options,
        sleep: noSleep,
      }),
  });
}

async function connect({ id, userId, email, scope, technicianId = null }) {
  const { tokens } = await signIn(email);
  world.connections.set(id, { id, userId, status: "setup", scope, technicianId, calendarId: null, email: null, error: null, recreatedAt: null });
  const secrets = new MemorySecrets(tokens, id);
  return { id, userId, email, scope, technicianId, secrets, store: new MemoryStore(id), api: apiFor(secrets) };
}

const jobUrl = (id) => `https://app.altair-op.com/work/${id}`;

async function runSync(conn, mode = "queue", { role = "owner", maxItems = 500, deadlineMs = 60_000 } = {}) {
  const state = world.connections.get(conn.id);
  return sync.syncConnectionWith({
    state: {
      id: conn.id,
      companyId: COMPANY,
      userId: conn.userId,
      status: state.status === "setup" ? "setup" : "active",
      calendarId: state.calendarId,
      calendarName: gcTypes.googleCalendarNameFor("Wasatch Valley Mechanical"),
      timeZone: TZ,
    },
    stateStore: conn.store,
    store: conn.store,
    api: conn.api,
    filter: sync.scopeFilterForOwner({ scope: state.scope, userId: conn.userId, technicianId: state.technicianId }, role),
    window: window(),
    jobUrl,
    mode,
    deadline: new Date(clock.t + deadlineMs),
    maxItems,
    now,
  });
}

const calendarOf = (conn) => world.connections.get(conn.id).calendarId;
const liveEvents = (conn) => google.liveEvents(calendarOf(conn));
const eventFor = (conn, id) => liveEvents(conn).find((event) => event.id === events.googleEventIdForJob(id));

/* ================================================================== */
section("Event content (the calendar link's rules)");
/* ================================================================== */
{
  const row = makeJob();
  world.queue.clear();
  const body = events.buildGoogleEventForJob(row, { window: window(), jobUrl, includeTechnician: false, timeZone: TZ });
  const text = JSON.stringify(body);
  check("event id is altair + the job's 32 hex digits, valid base32hex", body.id === `altair${row.id.replace(/-/g, "")}` && events.GOOGLE_EVENT_ID_PATTERN.test(body.id));
  check("the same job always gets the same id", events.googleEventIdForJob(row.id) === events.googleEventIdForJob(row.id.toUpperCase()));
  check("title: job type, customer, job number", body.summary === `AC Not Cooling · Smith, Jane · ${row.job_number}`, body.summary);
  check("location is the service address", body.location === "3388 S 1300 E, Millcreek, UT 84106");
  check("description has the map link and the link back to the job", body.description.includes("https://www.google.com/maps/search/?api=1&query=") && body.description.includes(`Open in Altair: ${jobUrl(row.id)}`));
  check("description says the calendar follows Altair", body.description.includes("Change jobs in Altair; this calendar follows."));
  check("time in UTC with the company's zone; one hour when no end", body.start.dateTime === row.scheduled_at && body.start.timeZone === TZ && Date.parse(body.end.dateTime) - Date.parse(body.start.dateTime) === 3_600_000);
  check("source link opens the job", body.source.url === jobUrl(row.id));
  for (const secret of SECRETS) check(`never carries "${secret}"`, !text.includes(secret));
  check("My jobs carries no technician line", !body.description.includes("Technician:"));
  const all = events.buildGoogleEventForJob(row, { window: window(), jobUrl, includeTechnician: true, timeZone: TZ });
  check("All jobs names the technician", all.description.includes("Technician: Luis Ortega"));
  check("a cancelled, archived or trashed job has no event", ["cancelled"].every((status) => events.buildGoogleEventForJob({ ...row, status }, { window: window(), jobUrl, includeTechnician: false, timeZone: TZ }) === null) && events.buildGoogleEventForJob({ ...row, archived_at: now().toISOString() }, { window: window(), jobUrl, includeTechnician: false, timeZone: TZ }) === null && events.buildGoogleEventForJob({ ...row, deleted_at: now().toISOString() }, { window: window(), jobUrl, includeTechnician: false, timeZone: TZ }) === null);
  check("the hash is stable and changes with content", engine.contentHash(body) === engine.contentHash(events.buildGoogleEventForJob(row, { window: window(), jobUrl, includeTechnician: false, timeZone: TZ })) && engine.contentHash(body) !== engine.contentHash(all));
  check("scope: mine is the person's own jobs", events.jobBelongsToScope(row, { scope: "mine", ownerId: LUIS, technicianId: null }) && !events.jobBelongsToScope(row, { scope: "mine", ownerId: MAYA, technicianId: null }));
  check("scope: one technician's jobs", events.jobBelongsToScope(row, { scope: "technician", ownerId: DANA, technicianId: LUIS }) && !events.jobBelongsToScope(row, { scope: "technician", ownerId: DANA, technicianId: MAYA }));
  check("calendar name: Altair jobs · company", gcTypes.googleCalendarNameFor("Wasatch Valley Mechanical") === "Altair jobs · Wasatch Valley Mechanical" && gcTypes.googleCalendarNameFor("") === "Altair jobs");
  world.jobs.clear();
}

/* ================================================================== */
section("Who may show what (the calendar link's rule, re-checked every run)");
/* ================================================================== */
{
  const f = (scope, role, technicianId = null) => sync.scopeFilterForOwner({ scope, userId: DANA, technicianId }, role);
  check("owner: mine, all, one technician", f("mine", "owner") && f("all", "owner") && f("technician", "owner", LUIS));
  check("dispatcher: mine, all, one technician", f("mine", "dispatcher") && f("all", "dispatcher") && f("technician", "dispatcher", LUIS));
  check("office staff: all only", f("all", "office_staff") && !f("mine", "office_staff") && !f("technician", "office_staff", LUIS));
  check("technician: mine only", f("mine", "technician") && !f("all", "technician") && !f("technician", "technician", LUIS));
  check("customer login: nothing", !f("mine", "customer") && !f("all", "customer"));
  check("someone no longer a member: nothing", f("all", null) === null);
  check("one technician's jobs needs a technician", f("technician", "owner", null) === null);
}

/* ================================================================== */
section("Sign-in: PKCE, single-use codes, the one permission");
/* ================================================================== */
{
  const url = new URL(oauth.buildGoogleAuthorizeUrl({ client: CLIENT, state: "nonce123", redirectUri: REDIRECT, codeChallenge: "challenge" }));
  check("goes to Google's own sign-in", url.origin + url.pathname === constants.GOOGLE_AUTHORIZE_URL);
  check("asks for calendar.app.created and nothing else", url.searchParams.get("scope") === "https://www.googleapis.com/auth/calendar.app.created");
  check("offline + consent (a refresh token every time), no inherited permissions", url.searchParams.get("access_type") === "offline" && url.searchParams.get("prompt") === "consent" && url.searchParams.get("include_granted_scopes") === "false");
  check("PKCE S256", url.searchParams.get("code_challenge") === "challenge" && url.searchParams.get("code_challenge_method") === "S256");
  const practice = new URL(oauth.buildGoogleAuthorizeUrl({ client: { ...CLIENT, fake: true }, state: "s", redirectUri: "http://localhost:3000/api/integrations/google-calendar/callback", codeChallenge: "c" }));
  check("the practice Google's consent page is this app's own dev route", practice.origin === "http://localhost:3000" && practice.pathname === constants.GOOGLE_CALENDAR_PRACTICE_AUTHORIZE_PATH);

  const verifier = randomBytes(32).toString("base64url");
  const code = google.issueCode({ email: "x@practice.test", clientId: CLIENT.clientId, redirectUri: REDIRECT, codeChallenge: oauthState.pkceChallengeFor(verifier) });
  let wrongVerifier = null;
  try {
    await oauth.exchangeGoogleCode({ client: CLIENT, fetch: google.fetch, code, redirectUri: REDIRECT, codeVerifier: "x".repeat(43) });
  } catch (error) {
    wrongVerifier = error;
  }
  check("a wrong PKCE verifier is refused (invalid_grant -> auth)", errors.isGoogleCalendarError(wrongVerifier) && wrongVerifier.kind === "auth");
  const issued2 = google.issueCode({ email: "x@practice.test", clientId: CLIENT.clientId, redirectUri: REDIRECT, codeChallenge: oauthState.pkceChallengeFor(verifier) });
  const tokens = await oauth.exchangeGoogleCode({ client: CLIENT, fetch: google.fetch, code: issued2, redirectUri: REDIRECT, codeVerifier: verifier });
  check("the right verifier gets keys and the calendar permission", Boolean(tokens.accessToken && tokens.refreshToken) && oauth.grantedCalendarScope(tokens));
  let reused = null;
  try {
    await oauth.exchangeGoogleCode({ client: CLIENT, fetch: google.fetch, code: issued2, redirectUri: REDIRECT, codeVerifier: verifier });
  } catch (error) {
    reused = error;
  }
  check("a code works once", reused?.kind === "auth");
  const unticked = await signIn("y@practice.test", { grantCalendar: false });
  check("a person who unticks the calendar box is caught", !oauth.grantedCalendarScope(unticked.tokens));
  const refreshed = await oauth.refreshGoogleTokens({ client: CLIENT, fetch: google.fetch, refreshToken: tokens.refreshToken });
  check("refresh hands back a new access token (and here a new refresh token)", refreshed.accessToken !== tokens.accessToken && refreshed.refreshToken && refreshed.refreshToken !== tokens.refreshToken);
  let old = null;
  try {
    await oauth.refreshGoogleTokens({ client: CLIENT, fetch: google.fetch, refreshToken: tokens.refreshToken });
  } catch (error) {
    old = error;
  }
  check("a rotated-out refresh token is refused", old?.kind === "auth");
  check("revoke works and kills the refresh token", (await oauth.revokeGoogleToken({ fetch: google.fetch, token: refreshed.refreshToken })) && google.liveRefreshTokens("x@practice.test") === 0);
}

/* ================================================================== */
section("The sign-in cookie");
/* ================================================================== */
{
  const made = oauthState.createGoogleCalendarState({ companyId: COMPANY, userId: DANA, redirectUri: REDIRECT, choice: { scope: "technician", technicianId: LUIS }, returnTo: "/schedule/calendar" });
  const back = oauthState.readGoogleCalendarState(made.cookieValue, made.state);
  check("round trip keeps company, person, choice, return page and redirect", back?.companyId === COMPANY && back.userId === DANA && back.choice.technicianId === LUIS && back.returnTo === "/schedule/calendar" && back.redirectUri === REDIRECT);
  check("Google gets only the S256 hash of the verifier", made.codeChallenge === oauthState.pkceChallengeFor(back.codeVerifier) && made.codeChallenge !== back.codeVerifier && !made.state.includes(back.codeVerifier));
  check("a wrong state is refused", oauthState.readGoogleCalendarState(made.cookieValue, "nope") === null);
  check("a tampered cookie is refused", oauthState.readGoogleCalendarState(`${made.cookieValue.slice(0, -3)}AAA`, made.state) === null);
  check("an unknown return page becomes Settings > Integrations", gcTypes.normalizeGoogleCalendarReturnPath("https://evil.example/") === "/settings/integrations");
}

/* ================================================================== */
section("Single-flight token refresh");
/* ================================================================== */
{
  const { tokens } = await signIn("flight@practice.test");
  const secrets = new MemorySecrets({ ...tokens, accessTokenExpiresAt: new Date(Date.now() - 1000) }, "none");
  const before = google.refreshCount;
  const refresh = (refreshToken) => oauth.refreshGoogleTokens({ client: CLIENT, fetch: google.fetch, refreshToken });
  const results = await Promise.allSettled([
    tokensModule.getValidAccessTokenWith(secrets, refresh, { sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 20))) }),
    tokensModule.getValidAccessTokenWith(secrets, refresh, { sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 20))) }),
    tokensModule.getValidAccessTokenWith(secrets, refresh, { sleep: (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 20))) }),
  ]);
  check("three callers at once: all get a token", results.every((r) => r.status === "fulfilled"), results.map((r) => r.status));
  check("...from ONE refresh at Google", google.refreshCount - before === 1, google.refreshCount - before);
  check("...and the rotated refresh token is the one stored", secrets.row.refreshToken !== tokens.refreshToken && secrets.reauth === 0);

  // Without the lock, the same race gets the connection refused.
  const { tokens: t2 } = await signIn("race@practice.test");
  const unlocked = new MemorySecrets({ ...t2, accessTokenExpiresAt: new Date(Date.now() - 1000) }, "none");
  unlocked.lockAlways = true;
  const raced = await Promise.allSettled([
    tokensModule.getValidAccessTokenWith(unlocked, refresh, { sleep: noSleep }),
    tokensModule.getValidAccessTokenWith(unlocked, refresh, { sleep: noSleep }),
  ]);
  check("(control) without the lock, the second refresh is refused by Google", raced.some((r) => r.status === "rejected" && r.reason?.kind === "auth") && unlocked.reauth === 1);

  const fresh = new MemorySecrets({ ...tokens, accessToken: "still-good", accessTokenExpiresAt: new Date(Date.now() + 3_600_000) }, "none");
  check("a fresh token is used without refreshing", (await tokensModule.getValidAccessTokenWith(fresh, () => Promise.reject(new Error("must not refresh")))) === "still-good");
}

/* ================================================================== */
section("Connect: the calendar is made and filled (Luis, My jobs)");
/* ================================================================== */
const mine = [];
const others = [];
for (let i = 0; i < 4; i += 1) mine.push(makeJob({ scheduled_at: new Date(clock.t + (i + 1) * DAY).toISOString() }).id);
for (let i = 0; i < 2; i += 1) others.push(makeJob({ assigned_technician_id: MAYA, assigned_technician: { full_name: "Maya Chen" } }).id);
makeJob({ status: "cancelled" });
makeJob({ scheduled_at: new Date(clock.t + 200 * DAY).toISOString() }); // beyond 180 days

const luis = await connect({ id: "conn-luis", userId: LUIS, email: "luis@practice.test", scope: "mine" });
let outcome = await runSync(luis, "queue", { role: "technician" });
check("first run makes the calendar and marks it active", outcome.ran && outcome.calendarMade && world.connections.get(luis.id).status === "active");
check("calendar is called Altair jobs · Wasatch Valley Mechanical, in Luis's account", google.calendarsOf("luis@practice.test").length === 1 && google.calendarsOf("luis@practice.test")[0].summary === "Altair jobs · Wasatch Valley Mechanical");
check("the account address is read from the calendar (no email permission)", world.connections.get(luis.id).email === "luis@practice.test");
check("only Luis's 4 live jobs in the window are written", liveEvents(luis).length === 4 && mine.every((id) => eventFor(luis, id)), liveEvents(luis).length);
check("Maya's, the cancelled one and the one 200 days out are not", others.every((id) => !eventFor(luis, id)));
check("every event has Altair's own id", liveEvents(luis).every((event) => /^altair[0-9a-f]{32}$/.test(event.id)));
check("the queue is empty afterwards", queueOf(luis.id).length === 0);

{
  const writes = google.writes();
  outcome = await runSync(luis, "reconcile", { role: "technician" });
  check("a second full check writes nothing (unchanged content is skipped)", outcome.ran && outcome.result.written === 0 && outcome.result.unchanged >= 4 && google.writes() === writes, { writes: google.writes() - writes, result: outcome.result });
  changeJob(mine[0], { updated_at: now().toISOString() });
  outcome = await runSync(luis, "queue", { role: "technician" });
  check("a change that does not change the event writes nothing", outcome.result.unchanged === 1 && google.writes() === writes);
}

/* ================================================================== */
section("Job changes reach the calendar");
/* ================================================================== */
{
  const newStart = new Date(clock.t + 3 * DAY + 3_600_000).toISOString();
  changeJob(mine[0], { scheduled_at: newStart });
  await runSync(luis, "queue", { role: "technician" });
  check("reschedule: the same event moves", eventFor(luis, mine[0])?.start?.dateTime === newStart && liveEvents(luis).length === 4);

  const created = makeJob({ scheduled_at: new Date(clock.t + 5 * DAY).toISOString() }).id;
  await runSync(luis, "queue", { role: "technician" });
  check("a new job assigned to Luis appears", Boolean(eventFor(luis, created)) && liveEvents(luis).length === 5);

  changeJob(created, { customers: { name: "Okafor, Ben" } });
  await runSync(luis, "queue", { role: "technician" });
  check("a customer name change is written", eventFor(luis, created)?.summary.includes("Okafor, Ben"));

  changeJob(mine[1], { assigned_technician_id: MAYA, assigned_technician: { full_name: "Maya Chen" } });
  await runSync(luis, "queue", { role: "technician" });
  check("reassign to Maya: it leaves Luis's calendar", !eventFor(luis, mine[1]) && liveEvents(luis).length === 4);

  changeJob(others[0], { assigned_technician_id: LUIS, assigned_technician: { full_name: "Luis Ortega" } });
  await runSync(luis, "queue", { role: "technician" });
  check("reassign from Maya to Luis: it arrives", Boolean(eventFor(luis, others[0])));

  changeJob(mine[2], { status: "cancelled" });
  changeJob(mine[3], { archived_at: now().toISOString() });
  changeJob(others[0], { deleted_at: now().toISOString() });
  await runSync(luis, "queue", { role: "technician" });
  check("cancel, archive and trash take events out", !eventFor(luis, mine[2]) && !eventFor(luis, mine[3]) && !eventFor(luis, others[0]));

  world.jobs.delete(created);
  touch(created);
  await runSync(luis, "queue", { role: "technician" });
  check("a job deleted for good is taken out too", !eventFor(luis, created));
  check("Luis's calendar now holds exactly his live jobs", liveEvents(luis).length === 1 && Boolean(eventFor(luis, mine[0])), liveEvents(luis).map((e) => e.summary));
}

/* ================================================================== */
section("No duplicates on retries and lost answers");
/* ================================================================== */
{
  const id = makeJob({ scheduled_at: new Date(clock.t + 6 * DAY).toISOString() }).id;
  // An earlier try wrote the event but its answer was lost: Google has it,
  // Altair has no link.
  await google.fetch(`${constants.GOOGLE_CALENDAR_API_BASE}/calendars/${encodeURIComponent(calendarOf(luis))}/events`, {
    method: "POST",
    headers: { Authorization: `Bearer ${(await luis.secrets.read()).accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ id: events.googleEventIdForJob(id), summary: "half-written", start: { dateTime: now().toISOString() }, end: { dateTime: new Date(clock.t + 3_600_000).toISOString() } }),
  });
  await runSync(luis, "queue", { role: "technician" });
  const copies = google.liveEvents(calendarOf(luis)).filter((event) => event.id === events.googleEventIdForJob(id));
  check("lost answer: Google says 409, Altair writes over it, one event", copies.length === 1 && copies[0].summary.startsWith("AC Not Cooling"));

  const id2 = makeJob({ scheduled_at: new Date(clock.t + 7 * DAY).toISOString() }).id;
  google.failNext("network", "POST events", 2);
  outcome = await runSync(luis, "queue", { role: "technician" });
  check("network failure twice: the job waits for a later try", outcome.result.deferred === 1 && queueOf(luis.id).find((row) => row.jobId === id2)?.attempts === 1);
  advance(5 * 60_000);
  await runSync(luis, "queue", { role: "technician" });
  check("...and the retry writes exactly one event", google.liveEvents(calendarOf(luis)).filter((event) => event.id === events.googleEventIdForJob(id2)).length === 1 && queueOf(luis.id).length === 0);
}

/* ================================================================== */
section("Changed or deleted in Google: Altair puts it back");
/* ================================================================== */
{
  const target = mine[0];
  const eventId = events.googleEventIdForJob(target);
  const original = eventFor(luis, target).start.dateTime;
  google.editEventAsUser(calendarOf(luis), eventId, { start: { dateTime: new Date(clock.t + 9 * DAY).toISOString() }, summary: "moved by hand" });
  await runSync(luis, "queue", { role: "technician" });
  check("nothing is read back: a plain run does not notice", eventFor(luis, target).summary === "moved by hand");
  await runSync(luis, "reconcile_force_near", { role: "technician" });
  check("the daily check writes the next two weeks again: restored", eventFor(luis, target)?.start.dateTime === original && !eventFor(luis, target).summary.includes("moved by hand"));
  google.deleteEventAsUser(calendarOf(luis), eventId);
  check("(the person deleted it in Google)", !eventFor(luis, target));
  await runSync(luis, "reconcile_force_near", { role: "technician" });
  check("deleted in Google: brought back by the daily check", Boolean(eventFor(luis, target)));
}

/* ================================================================== */
section("Calendar deleted in Google: made again, once");
/* ================================================================== */
{
  const oldCalendar = calendarOf(luis);
  const count = liveEvents(luis).length;
  google.deleteCalendarAsUser(oldCalendar);
  changeJob(mine[0], { job_type: "Furnace Tune-Up" });
  outcome = await runSync(luis, "queue", { role: "technician" });
  const newCalendar = calendarOf(luis);
  check("a new calendar was made", outcome.ran && outcome.result.calendarRecreated && newCalendar !== oldCalendar && google.calendarsOf("luis@practice.test").length === 1);
  check("every job is back in it", liveEvents(luis).length === count, { now: liveEvents(luis).length, was: count });
  check("the card is told (calendar_recreated_at)", Boolean(world.connections.get(luis.id).recreatedAt));
  check("the changed job went in with its change", eventFor(luis, mine[0])?.summary.startsWith("Furnace Tune-Up"));
}

/* ================================================================== */
section("Rate limits: wait, then stop and resume");
/* ================================================================== */
{
  sleeps.length = 0;
  const id = makeJob({ scheduled_at: new Date(clock.t + 8 * DAY).toISOString() }).id;
  google.failNext("rate_limit_403", "POST events", 4);
  outcome = await runSync(luis, "queue", { role: "technician" });
  check("403 rateLimitExceeded is retried 3 times with growing waits", sleeps.filter((ms) => ms >= 1000).length === 3 && sleeps[0] < sleeps[1] && sleeps[1] < sleeps[2], sleeps);
  check("then the run stops and says so", outcome.result.stoppedBecause === "rate_limit" && world.connections.get(luis.id).error === "rate_limit");
  check("the job waits, without counting a try", queueOf(luis.id).find((row) => row.jobId === id)?.attempts === 0 && queueOf(luis.id).find((row) => row.jobId === id).nextAttemptAt > clock.t);
  outcome = await runSync(luis, "queue", { role: "technician" });
  check("not before its time", outcome.result.written === 0 && !eventFor(luis, id));
  advance(3 * 60_000);
  google.failNext("rate_limit_429", "POST events", 1);
  outcome = await runSync(luis, "queue", { role: "technician" });
  check("later: written (a single 429 is waited out)", Boolean(eventFor(luis, id)) && world.connections.get(luis.id).error === null);
}

/* ================================================================== */
section("Needs attention: Google refuses one job");
/* ================================================================== */
{
  const bad = makeJob({ scheduled_at: new Date(clock.t + 10 * DAY).toISOString(), dispatch_assignments: [{ scheduled_end: new Date(clock.t + 10 * DAY + 3_600_000).toISOString(), status: "active" }] }).id;
  const good = makeJob({ scheduled_at: new Date(clock.t + 11 * DAY).toISOString() }).id;
  const realFetch = google.fetch;
  // A 400 for one event only.
  luis.api = new apiModule.HttpGoogleCalendarApi({
    sleep: noSleep,
    getAccessToken: async () => (await luis.secrets.read()).accessToken,
    fetch: async (url, init) => {
      if (init.method === "POST" && String(init.body).includes(events.googleEventIdForJob(bad))) {
        return new Response(JSON.stringify({ error: { code: 400, message: "SECRET-ECHO Smith Jane 555-0199", errors: [{ reason: "invalid" }] } }), { status: 400 });
      }
      return realFetch(url, init);
    },
  });
  outcome = await runSync(luis, "queue", { role: "technician" });
  const row = queueOf(luis.id).find((r) => r.jobId === bad);
  check("the refused job is held on the list with a plain reason code", row?.state === "attention" && row.lastErrorCode === "rejected");
  check("the others still go", Boolean(eventFor(luis, good)) && outcome.result.attention === 1);
  check("the reason shown is Altair's words, not Google's", gcTypes.describeGoogleCalendarAttention(row.lastErrorCode) === gcTypes.GOOGLE_CALENDAR_ATTENTION_TEXT.rejected && !gcTypes.describeGoogleCalendarAttention(row.lastErrorCode).includes("SECRET-ECHO"));
  outcome = await runSync(luis, "reconcile", { role: "technician" });
  check("the daily check leaves it on the list", queueOf(luis.id).find((r) => r.jobId === bad)?.state === "attention");
  luis.api = apiFor(luis.secrets);
  changeJob(bad, { dispatch_assignments: [] });
  outcome = await runSync(luis, "queue", { role: "technician" });
  check("when the job changes again, it is tried again (and goes)", Boolean(eventFor(luis, bad)) && !queueOf(luis.id).some((r) => r.jobId === bad));

  const flaky = makeJob({ scheduled_at: new Date(clock.t + 12 * DAY).toISOString() }).id;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    google.failNext("server", "POST events", 2);
    await runSync(luis, "queue", { role: "technician" });
    advance(2 * 60 * 60_000);
  }
  const flakyRow = queueOf(luis.id).find((r) => r.jobId === flaky);
  check("Google down for one job five tries running: it goes on the list", flakyRow?.state === "attention" && flakyRow.lastErrorCode === "unavailable" && flakyRow.attempts === 5, flakyRow);
}

/* ================================================================== */
section("The office: All jobs and One technician's jobs");
/* ================================================================== */
{
  const dana = await connect({ id: "conn-dana", userId: DANA, email: "dana@practice.test", scope: "all" });
  await runSync(dana, "queue", { role: "owner" });
  const expected = [...world.jobs.values()].filter((row) => row.status !== "cancelled" && !row.archived_at && !row.deleted_at && Date.parse(row.scheduled_at) < window().end.getTime() && Date.parse(row.scheduled_at) >= window().start.getTime());
  check("All jobs: every live job in the window, both technicians", liveEvents(dana).length === expected.length && expected.some((row) => row.assigned_technician_id === MAYA), { have: liveEvents(dana).length, want: expected.length });
  check("All jobs events name the technician", liveEvents(dana).every((event) => /Technician: /.test(event.description)));
  world.connections.get(dana.id).scope = "technician";
  world.connections.get(dana.id).technicianId = MAYA;
  await runSync(dana, "reconcile", { role: "owner" });
  const mayaJobs = expected.filter((row) => row.assigned_technician_id === MAYA);
  check("switched to Maya's jobs: only hers remain", liveEvents(dana).length === mayaJobs.length && liveEvents(dana).every((event) => event.description.includes("Technician: Maya Chen")));
  world.connections.get(dana.id).scope = "all";
  await runSync(dana, "reconcile", { role: "technician" });
  check("a role that no longer allows All jobs: Altair's events are taken out", liveEvents(dana).length === 0 && world.connections.get(dana.id).error === "scope_not_allowed");
  world.connections.get(dana.id).error = null;
  await runSync(dana, "reconcile", { role: "owner" });
  check("...and come back when the role allows it again", liveEvents(dana).length === expected.length);

  // Disconnect, keeping the calendar.
  const purged = [];
  let result = await sync.disconnectWith({
    calendarId: calendarOf(dana),
    deleteCalendar: false,
    api: dana.api,
    revoke: () => oauth.revokeGoogleToken({ fetch: google.fetch, token: dana.secrets.row.refreshToken }),
    purge: async (options) => purged.push(options),
  });
  check("disconnect (keep calendar): keys revoked at Google, calendar left", result.revoked && !result.calendarDeleted && google.liveRefreshTokens("dana@practice.test") === 0 && google.calendarsOf("dana@practice.test").length === 1);
  check("...and the purge runs, keeping the calendar id", purged.length === 1 && purged[0].forgetCalendar === false);

  // Disconnect Luis, deleting the calendar.
  const luisCalendar = calendarOf(luis);
  const purged2 = [];
  result = await sync.disconnectWith({
    calendarId: luisCalendar,
    deleteCalendar: true,
    api: luis.api,
    revoke: () => oauth.revokeGoogleToken({ fetch: google.fetch, token: luis.secrets.row.refreshToken }),
    purge: async (options) => {
      purged2.push(options);
      for (const key of [...world.links.keys()]) if (key.startsWith(`${luis.id}|`)) world.links.delete(key);
      for (const key of [...world.queue.keys()]) if (key.startsWith(`${luis.id}|`)) world.queue.delete(key);
      luis.secrets.row = null;
      world.connections.get(luis.id).status = "disconnected";
    },
  });
  check("disconnect (delete calendar): the Altair jobs calendar is gone from Google", result.calendarDeleted && google.calendarsOf("luis@practice.test").length === 0);
  check("...keys revoked, links and queue purged, calendar id forgotten", result.revoked && google.liveRefreshTokens("luis@practice.test") === 0 && purged2[0].forgetCalendar === true && ![...world.links.keys()].some((key) => key.startsWith(`${luis.id}|`)) && luis.secrets.row === null);
  const failing = await sync.disconnectWith({ calendarId: "x", deleteCalendar: true, api: { deleteCalendar: () => Promise.reject(new errors.GoogleCalendarError({ kind: "network" })) }, revoke: () => Promise.reject(new Error("down")), purge: async (o) => purged2.push(o) });
  check("Google down during disconnect: Altair still deletes everything it kept", !failing.calendarDeleted && !failing.revoked && purged2.length === 2);
}

/* ================================================================== */
section("Connect again after Google refused the keys");
/* ================================================================== */
{
  const maya = await connect({ id: "conn-maya", userId: MAYA, email: "maya@practice.test", scope: "mine" });
  await runSync(maya, "queue", { role: "technician" });
  const count = liveEvents(maya).length;
  check("Maya's calendar is filled", count > 0);
  google.expireAccessTokens();
  const before = google.refreshCount;
  changeJob([...world.jobs.values()].find((row) => row.assigned_technician_id === MAYA && !row.deleted_at && row.status !== "cancelled").id, { job_type: "Water Heater" });
  outcome = await runSync(maya, "queue", { role: "technician" });
  check("an expired access token: one refresh, then written", outcome.ran && google.refreshCount - before === 1 && outcome.result.written === 1);
  google.removeAccessAsUser("maya@practice.test");
  google.expireAccessTokens();
  const writes = google.writes();
  changeJob([...world.jobs.values()].find((row) => row.assigned_technician_id === MAYA && !row.deleted_at && row.status !== "cancelled").id, { job_type: "Boiler" });
  outcome = await runSync(maya, "queue", { role: "technician" });
  check("access removed in Google: invalid_grant -> Connect again", !outcome.ran && outcome.reason === "reauth_required" && world.connections.get(maya.id).status === "reauth_required");
  check("...nothing was written and the change stays queued", google.writes() === writes && queueOf(maya.id).length === 1, { writes: google.writes() - writes, queued: queueOf(maya.id) });
  // Connecting again in the same account finds the same calendar.
  const again = await signIn("maya@practice.test");
  maya.secrets = new MemorySecrets(again.tokens, maya.id);
  maya.api = apiFor(maya.secrets);
  world.connections.get(maya.id).status = "setup";
  outcome = await runSync(maya, "queue", { role: "technician" });
  check("connect again: the same calendar is kept and brought up to date", outcome.ran && !outcome.calendarMade && google.calendarsOf("maya@practice.test").length === 1 && liveEvents(maya).some((event) => event.summary.startsWith("Boiler")));
}

/* ================================================================== */
section("A job that slips into the past stays as history");
/* ================================================================== */
{
  const maya = { id: "conn-maya" };
  const mayaJob = [...world.jobs.values()].find((row) => row.assigned_technician_id === MAYA && !row.deleted_at && !row.archived_at && row.status !== "cancelled");
  const store = new MemoryStore("conn-maya");
  const linkBefore = world.links.get(`conn-maya|${mayaJob.id}`);
  advance(40 * DAY);
  const conn = { id: "conn-maya", userId: MAYA, store, api: apiFor(new MemorySecrets((await signIn("maya@practice.test")).tokens, "conn-maya")) };
  world.connections.get("conn-maya").status = "active";
  await runSync(conn, "reconcile", { role: "technician" });
  check("its event stays in Google", Boolean(google.liveEvents(calendarOf(maya)).find((event) => event.id === events.googleEventIdForJob(mayaJob.id))) && Boolean(linkBefore));
  check("...and Altair stops looking after it", !world.links.has(`conn-maya|${mayaJob.id}`));
}

/* ================================================================== */
section("No event in any practice calendar carries private details");
/* ================================================================== */
{
  const all = google.snapshot().flatMap((calendar) => calendar.events);
  const text = JSON.stringify(all);
  check("events were checked", all.length > 5, all.length);
  for (const secret of SECRETS) check(`no "${secret}" anywhere in Google`, !text.includes(secret));
}

/* ================================================================== */
section("The practice-Google switch is off in production");
/* ================================================================== */
{
  const saved = { ...process.env };
  const set = (values) => {
    for (const key of ["GOOGLE_CALENDAR_FAKE", "NODE_ENV", "VERCEL", "NEXT_PUBLIC_SUPABASE_URL"]) delete process.env[key];
    Object.assign(process.env, values);
  };
  const SCRATCH = "https://pdqegctrwgexpameknju.supabase.co";
  set({ GOOGLE_CALENDAR_FAKE: "1", NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: SCRATCH });
  check("on: developer machine, scratch database, flag set", envModule.isGoogleCalendarFakeEnabled() === true);
  set({ GOOGLE_CALENDAR_FAKE: "1", NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: SCRATCH });
  check("off: NODE_ENV=production", envModule.isGoogleCalendarFakeEnabled() === false);
  set({ GOOGLE_CALENDAR_FAKE: "1", NODE_ENV: "development", VERCEL: "1", NEXT_PUBLIC_SUPABASE_URL: SCRATCH });
  check("off: any Vercel deployment", envModule.isGoogleCalendarFakeEnabled() === false);
  set({ GOOGLE_CALENDAR_FAKE: "1", NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: "https://acsmgzkbvstrbggsukyx.supabase.co" });
  check("off: the production database", envModule.isGoogleCalendarFakeEnabled() === false);
  set({ GOOGLE_CALENDAR_FAKE: "1", NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: "https://pdqegctrwgexpameknju.supabase.co.evil.example" });
  check("off: a look-alike host", envModule.isGoogleCalendarFakeEnabled() === false);
  set({ GOOGLE_CALENDAR_FAKE: "true", NODE_ENV: "development", NEXT_PUBLIC_SUPABASE_URL: SCRATCH });
  check('off: anything but the exact "1"', envModule.isGoogleCalendarFakeEnabled() === false);
  set({ NODE_ENV: "production", NEXT_PUBLIC_SUPABASE_URL: SCRATCH, INTEGRATIONS_ENCRYPTION_KEY: saved.INTEGRATIONS_ENCRYPTION_KEY });
  check("not configured without the two Google keys (feature hidden)", envModule.isGoogleCalendarConfigured() === false && envModule.getMissingGoogleCalendarEnvVars().join() === "GOOGLE_CALENDAR_CLIENT_ID,GOOGLE_CALENDAR_CLIENT_SECRET");
  process.env.GOOGLE_CALENDAR_CLIENT_ID = "id";
  process.env.GOOGLE_CALENDAR_CLIENT_SECRET = "secret";
  check("configured with both keys and the encryption key; real Google", envModule.isGoogleCalendarConfigured() && envModule.getGoogleCalendarConfig().fake === false);
  for (const key of Object.keys(process.env)) if (!(key in saved)) delete process.env[key];
  Object.assign(process.env, saved);
}

/* ================================================================== */
section("The wiring (read as text)");
/* ================================================================== */
{
  const migration = sqlNoComments(read("supabase/migrations/226_google_calendar_sync.sql"));
  const fn = migration.slice(migration.indexOf("create or replace function public.google_calendar_enqueue_on_change"), migration.indexOf("$function$;") + 11);
  check("trigger function is security definer with search_path = public, pg_temp", /security definer\s+set search_path = public, pg_temp/.test(fn));
  check("trigger function: EXECUTE revoked from public, anon, authenticated", ["public", "anon", "authenticated"].every((role) => migration.includes(`revoke all on function public.google_calendar_enqueue_on_change() from ${role};`)));
  check("trigger on jobs (insert, update, delete), dispatch_assignments (insert, update, delete), customers (update)", /after insert or update or delete on public\.jobs/.test(migration) && /after insert or update or delete on public\.dispatch_assignments/.test(migration) && /after update on public\.customers/.test(migration));
  check("the trigger queues only for active connections, and skips a company being deleted", (fn.match(/c\.status = 'active'/g) ?? []).length === 2 && /not exists \(\s*select 1 from public\.companies/.test(fn));
  check("the trigger only inserts into the queue (no delete, no call out)", !/\bdelete\s+from\b/.test(fn) && !/http|net\./.test(fn));
  for (const table of ["google_calendar_connections", "google_calendar_connection_secrets", "google_calendar_events", "google_calendar_sync_queue"]) {
    check(`${table}: RLS on, nothing for anon or authenticated, service role only`, migration.includes(`alter table public.${table} enable row level security`) && migration.includes(`revoke all on table public.${table} from authenticated`) && !new RegExp(`grant [^;]* on table public\\.${table} to [^;]*(anon|authenticated)`).test(migration) && migration.includes(`grant all on table public.${table} to service_role`));
  }

  const callback = stripComments(read("app/api/integrations/google-calendar/callback/route.ts"));
  const get = callback.slice(callback.indexOf("export async function GET"));
  check("callback: state cookie first, then the session, then the role, then the exchange", get.indexOf("readGoogleCalendarState(") < get.indexOf("getActiveCompanyContext(") && get.indexOf("getActiveCompanyContext(") < get.indexOf("isCalendarFeedScopeAllowed(") && get.indexOf("isCalendarFeedScopeAllowed(") < get.indexOf("exchangeGoogleCode("));
  check("callback: the same person and company as the cookie", /context\.user\.id !== verified\.userId \|\| context\.company\.id !== verified\.companyId/.test(get));
  check("callback: no calendar permission, no keys stored", get.indexOf("grantedCalendarScope(tokens)") < get.indexOf("saveGoogleCalendarSignIn("));
  check("callback: the code is exchanged with the cookie's verifier and redirect", /codeVerifier: verified\.codeVerifier/.test(get) && /redirectUri: verified\.redirectUri/.test(get));
  check("callback: never logs a token or Google's words", !/console\.[a-z]+\([^)]*(token|message)/i.test(get.replace(/\[google-calendar-callback\] connect failed/, "")));

  const actions = read("app/actions/google-calendar.ts");
  check('actions are "use server" and use the session ids only', /^"use server";/.test(actions) && /companyId: context\.company\.id, userId: context\.user\.id/.test(actions) && !/input\??\.(companyId|userId)/.test(actions));
  check("connect checks the choice before setting the cookie", actions.indexOf("validateChoice(auth.context, input?.choice)") < actions.indexOf("createGoogleCalendarState("));
  check("disconnect deletes the calendar only when the box is ticked", /deleteCalendar = input\?\.deleteCalendar === true/.test(actions));

  const store = read("lib/google-calendar/store.ts");
  const columns = store.slice(store.indexOf("const JOB_COLUMNS"), store.indexOf("`;", store.indexOf("const JOB_COLUMNS")));
  check("the sender's jobs query selects no price, note, phone, email or photo column", !/notes|description|phone|email|total|price|amount|photo|attachment/i.test(columns), columns);
  {
    const segments = store.split('.from("').slice(1).map((segment) => segment.slice(0, segment.indexOf(";")));
    const loose = segments.filter((segment) => !segment.includes('.eq("company_id", this.companyId)') && !segment.includes("upsert("));
    check("every store query is pinned to the company (upserts carry company_id)", segments.length >= 15 && loose.length === 0 && /company_id: this\.companyId/.test(store), loose.map((segment) => segment.slice(0, 60)));
  }

  const lib = ["env.ts", "env-constants.ts", "oauth.ts", "api.ts", "connection.ts", "run.ts", "transport.ts"].map((file) => stripComments(read(`lib/google-calendar/${file}`))).join("\n");
  check("never reuses the YouTube Google client or variables", !/YOUTUBE/i.test(lib) && /GOOGLE_CALENDAR_CLIENT_ID/.test(lib));
  check("asks for no profile or email permission", !/["'\s](openid|email|profile)["'\s]/.test(stripComments(read("lib/google-calendar/oauth.ts"))) && (lib.match(/https:\/\/www\.googleapis\.com\/auth\//g) ?? []).length === 1);
  check("the practice consent route answers 404 unless the switch is on", /if \(!isGoogleCalendarFakeEnabled\(\)\) return NOT_FOUND\(\);/.test(read("app/api/dev/google-calendar-practice/route.ts")));
  check("the practice consent route only redirects back to this app's callback", /redirect\.origin !== request\.nextUrl\.origin \|\| redirect\.pathname !== GOOGLE_CALENDAR_CALLBACK_PATH/.test(read("app/api/dev/google-calendar-practice/route.ts")));
  check("transport picks the practice Google only through the switch", /if \(isGoogleCalendarFakeEnabled\(\)\) return getPracticeGoogle\(\)\.fetch;/.test(read("lib/google-calendar/transport.ts")));

  const cron = read("app/api/cron/accounting-sync/route.ts");
  const vercel = JSON.parse(read("vercel.json"));
  check("the daily check rides the existing daily cron (no new Vercel cron)", /runDueGoogleCalendarSyncs\(/.test(cron) && vercel.crons.length === 7 && !vercel.crons.some((c) => /google/i.test(c.path)));
  for (const [file, minimum] of [["app/actions/jobs.ts", 5], ["app/actions/dispatch.ts", 2], ["app/actions/jobs-bulk.ts", 2], ["app/actions/job-lifecycle.ts", 1], ["app/actions/customers.ts", 1], ["lib/database/services/estimate-approval-routing.ts", 1]]) {
    const calls = (stripComments(read(file)).match(/scheduleGoogleCalendarSync\(/g) ?? []).length;
    check(`${file} sends right after the response (${calls} call${calls === 1 ? "" : "s"})`, calls >= minimum, calls);
  }

  const privacy = read("app/(marketing)/privacy/page.tsx");
  check("the privacy policy has a Google Calendar section with Limited Use", /heading="Google Calendar"/.test(privacy) && /Limited Use/.test(privacy) && /Google API Services User Data Policy/.test(privacy));

  const section = stripComments(read("shared/components/calendar/GoogleCalendarSection.tsx"));
  check("the Google option never claims two-way", !/\btwo-way\b/i.test(section) && !/Altair OS\b/.test(section));
  check("the card says change jobs in Altair; the calendar follows", gcTypes.GOOGLE_CALENDAR_ONE_WAY_NOTE === "Change jobs in Altair; the calendar follows." && /GOOGLE_CALENDAR_ONE_WAY_NOTE/.test(section));
  check("disconnect has the delete-calendar box, ticked by default", /Also delete the Altair jobs calendar from my Google account/.test(section) && /useState\(true\)/.test(section));
}

console.log(`\n${passed}/${passed + failed} checks passed`);
process.exit(failed === 0 ? 0 : 1);
