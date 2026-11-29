# Calendar links ("Add to my calendar")

Status: built 2026-11-28 (owner approved the design that day: "Yes, start both"). Step A of the calendar plan. Migration `223_calendar_feeds.sql` has been run on the scratch database only.

## What it is

A person's Altair jobs in the calendar app already on their phone (Google Calendar, Apple Calendar, Outlook), without opening Altair. Each person makes a private link; their calendar app subscribes to it and fetches it on its own schedule.

- One way and read only. Moving or deleting an event in the calendar changes nothing in Altair.
- Not instant. Google Calendar refreshes a subscribed link every 12 to 24 hours (Google decides; the `REFRESH-INTERVAL` hint is ignored by Google). Apple and Outlook look more often. The card says this in plain words.
- Window: jobs scheduled from 30 days ago to 180 days ahead.

## Who gets what

Decided by `getCalendarFeedScopeAccess` in `lib/database/access-control.ts`, from the same permission map as the rest of the app:

| Choice | Who may choose it | What it shows |
| --- | --- | --- |
| My jobs (`mine`) | anyone who can be assigned work (owner, admin, dispatcher, technician, subcontractor) | jobs whose `assigned_technician_id` is the person, the same rule the dispatch board uses |
| All jobs (`all`) | anyone who can already see every job (owner, admin, dispatcher, office staff) | every job of the company |
| One technician's jobs (`technician`) | anyone who can see the technician roster (owner, admin, dispatcher) | jobs assigned to that person (must be on the roster) |

A customer login gets no link. The public route asks the same question about the link's owner on every fetch, so a person who leaves the company, or whose role changes so the choice is no longer allowed, stops receiving jobs without anyone resetting anything.

## What an event carries

Owner-approved content: job type, customer name and job number (`SUMMARY`), the service address (`LOCATION`), a Google Maps link and a link that opens the job in Altair (`DESCRIPTION`, `URL`), the job's status, and on All/One-technician links the technician's name.

Never included: prices, notes, job descriptions, phone numbers, emails, photos. The jobs query does not select those columns and the event row type has no field for them.

Times: start is `jobs.scheduled_at`. Jobs store no end; when the job's dispatch assignment has a `scheduled_end` after the start (and within 24 hours), that is the end, otherwise one hour. Cancelled, archived and trashed jobs are left out, so a cancelled job disappears from the calendar on its next refresh. Times are written in UTC (`Z`), so no time zone block is needed; `X-WR-TIMEZONE` carries the company's zone as a display hint.

The job link opens the technician app (`/technician/schedule?jobId=`) for people whose home is the technician app, and the Work hub (`/work/<id>`) for everyone else.

## Where it is on screen

- Settings > Integrations, under **Working today**, the **Calendar** card (owners and admins).
- Schedule > **Add to my calendar** (`/schedule/calendar`) in the office app, for anyone who can open Schedule (dispatchers and office staff have no Settings).
- Technician app: Schedule > **Add jobs to my calendar** (`/technician/calendar`).

The card: purpose line; **What it shows** (only the choices the person may make); **Make my calendar link**; then **Add to Google Calendar** (opens `https://calendar.google.com/calendar/render?cid=<webcal URL, encoded>` in a new tab), **Add to iPhone / Apple Calendar** (the `webcal://` link), **Copy link** (for Outlook and anything else), the link itself in a read-only box, the refresh note, and **Reset link** (asks first). Changing what it shows keeps the same link.

Google's "add by URL" page works on a computer only; once added there, the calendar shows in Google Calendar on the phone. The card and the help notes say so.

## Files

| File | What |
| --- | --- |
| `supabase/migrations/223_calendar_feeds.sql` | the `calendar_feed_tokens` table |
| `lib/calendar/feeds.ts` | the only reader and writer of that table (service role); token hashing; token lookup with membership and role re-check; the jobs query |
| `lib/calendar/panel.ts` | the card's state for the signed-in person |
| `app/actions/calendar-feed.ts` | `saveCalendarFeedAction`, `resetCalendarFeedAction` |
| `app/api/calendar/[token]/route.ts` | the public feed |
| `shared/lib/calendar/ics.ts` | the RFC 5545 writer (CRLF, folding at 75 octets, escaping, UTC times) |
| `shared/lib/calendar/job-events.ts` | jobs to events (what is and is not carried) |
| `shared/types/calendar-feed.ts` | scopes, choice validation, link building, card state, the refresh note |
| `shared/components/calendar/CalendarFeedCard.tsx` | the card |
| `app/(admin)/schedule/calendar/page.tsx`, `app/technician/calendar/page.tsx` | the two pages besides Settings > Integrations |
| `shared/lib/help/notes/settings.ts`, `shared/lib/help/notes/technician.ts` | help notes `add-jobs-to-your-calendar-app`, `put-jobs-in-my-phone-calendar` |
| `scripts/verify-calendar-feed.mjs` (`npm run verify:calendar-feed`, in `verify:all`) | the writer, the event rules, the role table, the route's order of checks |

## Security model

- **The token is the key.** 32 random bytes, base64url (43 characters), in the address `/api/calendar/<token>.ics`. Calendar apps cannot sign in, so whoever has the address can read those jobs, which is why the card says so and offers **Reset link**.
- **Storage.** `calendar_feed_tokens` keeps `token_hash` (sha256, unique, used for lookup) and `token_ciphertext` (AES-256-GCM via `lib/integrations/crypto.ts`, so the person can copy the same link again). The table has row level security on, no policy, and no grant to `anon` or `authenticated`: service role only, the same shape as `accounting_connection_secrets` (`scripts/verify-integration-migrations.mjs` checks it). The table name is not `calendar_feeds` because an unmerged draft created a table by that name on scratch.
- **One live link per person per company** (partial unique index). Reset stamps `revoked_at` on the old row and inserts a new one; the old address answers 404 at once.
- **Actions** resolve the signed-in company and user, check the choice with `getCalendarFeedScopeAccess`, validate the input (`normalizeCalendarFeedChoice`), check a chosen technician is on the roster (`listTechnicians`), and only then write. Ids never come from the browser.
- **The public route** refuses a malformed token before any read, rate limits (`public.calendar_feed`: 60 an hour per token, 600 per 15 minutes per address; generous because Google fetches every subscriber from a small pool of addresses), looks up the hash, re-checks the owner's active membership and role, and only then reads that company's jobs. Unknown, reset, or no-longer-allowed links all get the same bare 404. Errors are a bare 503. The token is never logged. `last_fetched_at` is written at most every 10 minutes, best effort.
- **Middleware** lets exactly one path segment under `/api/calendar/` through without a session.
- Responses: `Content-Type: text/calendar; charset=utf-8`, `Cache-Control: private, max-age=300`, `X-Robots-Tag: noindex`, `Referrer-Policy: no-referrer`.

## Not done / known limits

- No "turn off" button separate from reset (reset makes a new link; the old one stops).
- The feed does not check the company's subscription status: a company whose plan lapsed still has working links until the members are removed.
- Google Calendar's subscribe link format (`calendar/render?cid=webcal://...`) was checked to be the documented, widely used form, but adding a calendar in a signed-in Google account was not tested (that needs a real Google account and a public address Google can reach; localhost is not).
- Not two-way. Google Calendar and Outlook stay under "Not available yet" on Settings > Integrations as the two-way connection.
- Step B, **Connect Google Calendar** (instant, one way, migration 226), shares this card: it is the first option ("Instant: Connect Google Calendar"), the link is the second ("Calendar link (any app, updates every few hours)"). Both use the same scope choices, the same access rule and the same event builder (`buildJobCalendarEvents`); the picker is `shared/components/calendar/CalendarScopePicker.tsx`. See `docs/product/GOOGLE_CALENDAR_SYNC.md`.
