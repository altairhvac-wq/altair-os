# Connect Google Calendar (instant, one way)

Status: built 2026-11-28 on a draft branch (owner approved: "let's start the google calendar instant sync"). Step B of the calendar plan (`reports/Google Calendar and next integrations - design for your approval - 2026-11-28.txt`, PART 1). Migration `226_google_calendar_sync.sql` has been run on the scratch database only. Tested end to end against the practice Google (below); not yet against a real Google account.

## What it is

A person presses **Connect Google Calendar** on the Calendar card and signs in with Google. Altair makes one calendar in their Google account, "Altair jobs · <company>", and from then on writes their jobs into it within seconds of a change in Altair.

- Per person, not per company: each person connects their own Google account. One connection per person per company.
- One way. Altair never reads anything back. An event moved or deleted in Google is put back the next time Altair writes it (the daily check rewrites the next two weeks). The card says: "Change jobs in Altair; the calendar follows."
- Altair holds one permission, `https://www.googleapis.com/auth/calendar.app.created`: make its own calendars and change the events on them. It cannot see or touch any other calendar. Non-sensitive, so no Google verification. No profile or email permission is requested: the account's address shown on the card is read from the calendar Altair made (`dataOwner` on the insert answer, else the calendar's owner sharing rule). If Google gives neither, the card says "in your Google account".
- Window: the calendar link's, jobs from 30 days ago to 180 days ahead. A job that slips more than 30 days into the past keeps its event in Google as history; Altair just stops looking after it.

## Who gets what

The calendar link's three choices and the same rule (`getCalendarFeedScopeAccess`): technicians My jobs; owners, admins and dispatchers My jobs, All jobs or One technician's jobs; office staff All jobs; a customer login nothing. Every run re-checks the owner's current membership and role (`scopeFilterForOwner` in `lib/google-calendar/sync.ts`); a person who left the company or whose role no longer allows the choice gets Altair's events taken out and the card says why.

## What an event carries

Built by the calendar link's own builder (`buildJobCalendarEvents`), so both read the same: title "job type · customer · job number"; location = service address; description = job number, customer, technician (All / One technician's jobs), status, Google Maps link, link back to the job, "Change jobs in Altair; this calendar follows."; start and end in UTC with the company's time zone; `source` = link back to the job; `extendedProperties.private.altairJobId`. Never: prices, notes, job descriptions, phone numbers, emails, photos (the sender's jobs query does not select those columns, and the row type has no field for them).

## How a change gets there

1. **Queued by the database.** Trigger `google_calendar_enqueue_on_change` (migration 226) on `jobs` (insert, delete, or an update to time, technician, status, kind, number, customer, address, archived, trashed), `dispatch_assignments` (insert, delete, end time, status, job) and `customers` (a name change: that customer's jobs from 30 days ago on). It inserts one row per ACTIVE connection in the job's company into `google_calendar_sync_queue` (or moves an existing row's `queued_at` forward and resets it to pending). Every mutation path (job form, dispatch board, bulk tools, technician status buttons, archive/trash/delete, estimate approval, imports, demo data) ends up there, so none can be missed. Security definer with `search_path = public, pg_temp`; EXECUTE revoked from everyone. A company being deleted queues nothing.
2. **Sent right after the response.** `scheduleGoogleCalendarSync(companyId)` (Next's `after()`, `lib/google-calendar/run.ts`) is called by the job, dispatch, bulk, lifecycle and customer actions and by `applyEstimateApprovalRouting` (every estimate approval path). One send per company per request; a busy connection is tried again three seconds later.
3. **The daily check** rides the existing `accounting-sync` cron (10:30 UTC, vercel.json; no new cron, Vercel Hobby): QuickBooks first (32 s), then `runDueGoogleCalendarSyncs` with the time left. Per connection: queue every job that should be on the calendar plus every job Altair wrote before, write the next two weeks again (`reconcile_force_near`), refresh keys quiet for 30 days (Google retires refresh tokens after six months of disuse).
4. **Sync now** on the card: the same as the daily check, for one person, now.

## The sender

`lib/google-calendar/engine.ts`, for each queued job: should it be on this calendar? If yes and the content hash matches what was last written (and not forced), nothing. If yes otherwise, PATCH the event, or INSERT it with Altair's own id; a 409 means it is already there (a lost answer, or one deleted in Google, which Google keeps as cancelled) and is patched instead, with `status: confirmed`. If no and Altair wrote it before, DELETE it (404/410 = already gone).

- **Event ids** are chosen by Altair: `altair` + the job id's 32 hex digits (valid base32hex). Retries never make a second event. The id is also stored in `google_calendar_events` with a sha256 of what was written.
- **The queue row** is taken out only if `queued_at` is still what was read, so a change made while writing is written too.
- **Errors:** 401 → one forced token refresh and retry, then "connect again" (`reauth_required`). 403 `rateLimitExceeded`/`userRateLimitExceeded` and 429 → wait 1 s, 2 s, 4 s (plus jitter), then stop the run; this job and the rest wait two minutes without counting a try. 400 and other 403s → the job goes on the **Needs attention** list (plain words from `shared/types/google-calendar.ts`, never Google's). 5xx and network → that job is tried again after 1, 2, 4, 8 minutes; after five tries it goes on the list; three in a row stop the run. An INSERT answered 404 means the calendar is gone: confirmed with a calendar read, then a new calendar is made once per run, every link is forgotten, everything is queued again, and the card says "The Altair jobs calendar was removed in Google, so Altair made a new one".
- **One sender per connection:** `sync_lock_until` claimed with a conditional update (the QuickBooks shape).
- **Tokens:** single-flight refresh (`lib/google-calendar/tokens.ts`, the QuickBooks pattern): `refresh_lock_until` is claimed first; losers wait for the winner's token. A new refresh token from Google is stored; otherwise the old one is kept.

## Sign-in

`startGoogleCalendarConnectAction` (checks role and choice, then sets an encrypted HttpOnly state cookie with a nonce, the company, the person, the choice, the return page, the exact redirect_uri and a PKCE verifier; ten minutes, path `/api/integrations/google-calendar`) → Google with `access_type=offline`, `prompt=consent`, `include_granted_scopes=false`, PKCE S256 → `app/api/integrations/google-calendar/callback/route.ts`: state cookie, then the same signed-in person and company, then the role still allows the choice (and the technician is on the roster), then the code exchange with the cookie's verifier and redirect, then "did Google grant calendar.app.created" (the consent screen lets a person untick it: `scope_missing`), then the keys are stored encrypted. The calendar is made and filled in `after()`. It always redirects back to the page the person started on (`?google_calendar=<word>#calendar`) and never puts a token or Google's words in the address. The sign-in returns to the host it started on (app. or www.), like QuickBooks; both callbacks plus localhost are registered in Google Cloud.

Connecting again keeps the old calendar when Google still has it (same account), else makes a new one and forgets the old links.

## Disconnect

Optionally delete the Altair jobs calendar (checkbox "Also delete the Altair jobs calendar from my Google account", ticked by default; only while the keys still work), then revoke the token at Google, then delete the keys, the event links and the queue, and mark the connection disconnected. All of the deleting happens even when Google does not answer. If the person keeps the calendar, its id is kept so connecting again fills the same calendar instead of making a second one.

## Storage (migration 226)

| Table | What |
| --- | --- |
| `google_calendar_connections` | one per person per company (`unique (company_id, user_id)`): `status` (`setup`, `active`, `reauth_required`, `disconnected`), `scope` + `technician_id` (calendar link's choices), `google_calendar_id`, `calendar_name`, `connected_email`, `calendar_recreated_at`, `sync_lock_until`, `last_synced_at`, `last_error_code` (a fixed word) |
| `google_calendar_connection_secrets` | encrypted access and refresh tokens (`lib/integrations/crypto.ts`), `refresh_lock_until`; mirrors `accounting_connection_secrets` |
| `google_calendar_events` | `(connection_id, job_id)` → `google_event_id`, `content_hash`; no FK to jobs so a deleted job's event can still be found |
| `google_calendar_sync_queue` | `(connection_id, job_id)`, `force`, `queued_at`, `state` (`pending`, `attention`), `attempts`, `next_attempt_at`, `last_error_code` |

All four: RLS on, no policy, nothing granted to `anon` or `authenticated`, service role only (registered in `scripts/verify-integration-migrations.mjs`). Nobody reads them with a session; the card is worked out on the server for the signed-in person's own row (`lib/google-calendar/panel.ts`) and every action uses the session's company and user ids.

## Configuration

Server-only, in `.env.example`: `GOOGLE_CALENDAR_CLIENT_ID`, `GOOGLE_CALENDAR_CLIENT_SECRET` (Google Cloud project "Altair Calendar", web client "Altair web"; never the YouTube client or variables), `INTEGRATIONS_ENCRYPTION_KEY`; optional `GOOGLE_CALENDAR_REDIRECT_URI` (leave unset). Until configured, the card shows only the calendar link.

## The practice Google (developer machine only)

`GOOGLE_CALENDAR_FAKE=1` swaps Google for `lib/google-calendar/fake.ts`, an in-memory Google that answers the real addresses and enforces Google's rules (PKCE, single-use codes, rotated refresh tokens, 401 on a dead token, 404 under a deleted calendar, 409 on a repeated id, 410 on a second delete, injectable rate limits and outages). Honoured only when NODE_ENV is not production AND `VERCEL` is unset AND `NEXT_PUBLIC_SUPABASE_URL` is exactly the scratch project's host (`isGoogleCalendarFakeEnabled`, checked by the verifier). Its stand-in consent page and a JSON view of the practice calendars are at `/api/dev/google-calendar-practice` (404 otherwise; redirects only to this app's own callback).

## Files

| File | What |
| --- | --- |
| `supabase/migrations/226_google_calendar_sync.sql` | the four tables and the trigger |
| `lib/google-calendar/env.ts`, `env-constants.ts` | configuration, pinned Google endpoints, the one scope, the practice switch |
| `lib/google-calendar/oauth.ts`, `oauth-state.ts` | sign-in link, exchange, refresh, revoke; the state cookie with PKCE |
| `lib/google-calendar/api.ts`, `errors.ts` | the Calendar API over fetch, retries and error kinds |
| `lib/google-calendar/tokens.ts`, `connection.ts` | single-flight refresh; the connection row, keys, disconnect |
| `lib/google-calendar/engine.ts`, `sync.ts`, `store.ts`, `run.ts` | the sender, one run, the Supabase store, scheduling/cron |
| `lib/google-calendar/panel.ts` | the card's state |
| `lib/google-calendar/fake.ts`, `transport.ts`, `app/api/dev/google-calendar-practice/route.ts` | the practice Google |
| `app/actions/google-calendar.ts` | connect, change what it shows, Sync now, Try again, disconnect |
| `app/api/integrations/google-calendar/callback/route.ts` | the sign-in's return |
| `shared/lib/calendar/google-events.ts`, `shared/types/google-calendar.ts` | job → event; words, states, reasons |
| `shared/components/calendar/GoogleCalendarSection.tsx`, `CalendarScopePicker.tsx`, `CalendarFeedCard.tsx` | the card (both options) |
| `app/api/cron/accounting-sync/route.ts` | hosts the daily check |
| `scripts/verify-google-calendar.mjs` (`npm run verify:google-calendar`, in `verify:all`) | the real engine, client, OAuth and refresh against the practice Google |

## Not done / known limits

- Not yet run against a real Google account (keys are not in this environment). To check then: the consent screen shows only the calendar permission; `dataOwner` (or the acl read) gives the account address; PATCH with `status: confirmed` brings back an event deleted in Google; INSERT into a deleted calendar answers 404.
- A person who only hides the calendar in Google (rather than deleting it) gets nothing back; Altair cannot see that.
- A technician's name change, a company time zone change and a dispatch assignment moved to a different job reach the calendar with the daily check, not instantly.
- No batching of Google calls: a first fill of a big shop's All jobs (thousands of jobs) takes several rounds; what does not fit in the first minute goes with the next change, Sync now or the daily check.
- The help notes describe the Google option; it shows only where the keys are configured.
