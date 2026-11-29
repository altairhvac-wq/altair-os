# Platform analytics

The owner-only analytics page at `/platform/analytics`, and the first-party
tracking behind it. Added on branch `claude/platform-analytics`.

Status: code complete and tested on the scratch project. **Tracking is dormant
in production until migration 202 is applied.** Until then the page still
works: every figure that comes from accounts, companies, subscriptions and the
Stripe ledger is real, and every figure that needs website tracking shows "—"
with the reason, never 0.

## What the page shows

Six tabs, each with a date range (7, 30, 90 days or 12 months):

| Tab | Figures | Source |
|-----|---------|--------|
| Overview | new and active companies, active trials, paying subscribers, MRR, signups, retention, biggest funnel drop-off, insights, data-health | all sources below |
| Website traffic | visitors today / 7 / 30 days, unique visitors, pageviews, sessions, daily trend, top pages, referring sites, channels, devices, new vs returning; after migration 206 also: how many of the owner's own views were left out, visits, bounce rate, pages per visit, median time on site, landing pages (with bounce, signup starts and signups per entry page), exit pages, visitors by hour of day (owner's time zone), and the latest 100 visits one by one (source, device, pages in order, time on site, outcome) | `web_analytics_events` |
| Acquisition | funnel Visit → Viewed pricing → Started signup → Completed signup → Trial activated → First job/estimate/invoice → Paid, signups per day, UTM campaigns | tracking for the first three steps; accounts, companies and subscriptions for the rest |
| Product usage | DAU / WAU / MAU, active and returning companies, jobs / estimates / invoices / customers created, feature usage (most and least used), onboarding completion, inactive trials | records plus tracked signed-in pageviews |
| Revenue | MRR, run rate, paying companies, active trials, trial → paid, collected subscription revenue (kept separate from MRR), cancellations, churn, failed payments, monthly collected trend, trials ending within 4 days | `company_subscriptions` and the Stripe webhook ledger |
| Marketing | signups by channel and by UTM campaign, visit → signup rate per channel, activated and paid per channel | tracking plus first-touch attribution saved on each new user |

Rules the page follows:

- **Real data only.** Nothing is estimated except MRR when a subscription has
  no Stripe price in the ledger; then the card says "estimated from catalog".
- **Unknown is not zero.** A figure that cannot be measured renders "—" with a
  reason. Funnel steps that need tracking are blank for ranges that start
  before tracking began, and a notice says the range is partial.
- **Internal companies are excluded** from every figure: demo-flagged
  companies and companies owned by a platform admin email or a plus-alias of
  one (`owner+test@…`, the owner's test signups). The count of excluded
  companies is shown.
- **The owner's own browsers are excluded** from every website figure, past
  and future (migration 206, see "Owner and bot exclusion").
- **Collected revenue is not MRR.** MRR comes from the latest subscription
  object's prices, normalised to a month. Collected revenue is the sum of paid
  Altair subscription invoices. Customers' own invoice payments through Altair
  are shown only as a footnote, labelled as the customers' revenue.
- Days and "today" run in the owner's own company time zone (the page reads the
  active company; fallback `ANALYTICS_TIME_ZONE`, then America/Denver).
- **Automated visits are left out** (migration 227, see "Automated visits").
- **Unmeasured is not 0 seconds.** Time on the page is the median over visits
  whose browser reported it; under 5 timed visits the card says "Not enough
  data yet".

### Automated visits (227)

Found 2026-11-29: 93 of that day's 95 "visitors" were one link check that
opened every tracked campaign link in a fresh browser, about one a minute
from 10:30 to 12:54 UTC; on every posting day since 2026-10-27 each tracked
link also arrived twice within a second from two new browsers. Now left out:

- `web_analytics_left_out(lo, to)`: browsers marked in
  `web_analytics_internal_visitors` (owner reasons, or `automated`) plus any
  two never-seen browsers whose first page is the same page within 2 seconds.
  Computed from the rows, so it applies to the past without changing data.
- The collect route marks a browser `automated` when its address opens more
  than 30 never-seen browsers in 10 minutes or 12 in an hour
  (`public.analytics_new_visitor`); before 227 only the first pageview was
  dropped and the rest of the visit still counted.
- 227 marks the 2026-11-29 run once (first event in that window).

The Website tab prints how many automated and owner browsers were left out.

Access: the `/platform` layout and the page both call `requirePlatformAdmin()`.
A non-admin gets the not-found screen. All reads use the service role only
after that check.

## Tracking design

First-party and cookieless. No third-party script is added.

1. `FirstPartyAnalytics` (mounted once in `app/layout.tsx`) sends a beacon on
   every route change to `POST /api/analytics/collect`.
2. The browser keeps a random visitor id and the current visit in
   `localStorage` (since 217: one visit for all tabs, ended after 30 minutes
   with no activity; before, one per tab in `sessionStorage` that never
   ended). First-touch and visit attribution (UTM tags, referrer host,
   landing path) are kept the same way. No cookies.
3. The route refuses, silently with 204: non-production deployments, bots and
   headless browsers, cross-site origins, oversized or malformed bodies,
   unknown events, bad ids, more than 300 events per address per 15 minutes,
   and platform admins.
4. The server HMACs the visitor and session ids, strips the path, reduces the
   referrer to a host, classifies the channel and stores one row. Duplicate
   beacons are dropped by a unique dedupe key.
5. `signup_completed` is recorded by the signup action itself, never by the
   browser. The same action saves the visitor's first-touch attribution on the
   new user (`user_metadata.signup_attribution`), so the source of every signup
   after deploy is known even if the visitor later clears storage.

Events: `pageview` (when the path changes; query-string changes are the same
page since 217), `page_engaged` (217: milliseconds the page was visible, sent
when the tab is hidden, closed or left), `signup_started` (first focus in the
signup form), `signup_completed` (server only).

Channels: direct, search, social, email, paid, referral, internal, unknown.
UTM medium and source win over the referrer. YouTube, Facebook, Instagram,
TikTok, X, LinkedIn, Reddit and others are recognised as social; Google, Bing,
DuckDuckGo and others as search. Sign-in, consent and payment returns
(`accounts.google.com`, Microsoft and Apple sign-in, Stripe checkout and
billing) are internal: before 206 a return from "Sign in with Google" or a
YouTube connect read as Google search.

### Owner and bot exclusion

Added after 2026-10-25, when most of that day's "11 visitors" turned out to be
the owner's own integration-setup session plus Search Console's renderer.

Bots never reach the table. The collect route refuses any user agent that
matches the bot list in `shared/lib/analytics/attribution.ts`: crawlers and
link unfurlers, Google's tools that do not say "bot" (`Google-InspectionTool`,
the Search Console URL-inspection renderer, which runs JavaScript;
`GoogleOther`, `Google-Site-Verification` and the other `Google-` agents),
page-speed and SEO tools, AI fetchers, HTTP libraries, automation frameworks
(Selenium, WebDriver, Playwright, Puppeteer, Cypress), headless browsers and
Electron app browser panes. The browser itself does not send when
`navigator.webdriver` is true, and a page Chrome prerenders is counted only if
the person actually opens it.

The owner's browsers are marked once and then left out of every figure,
including their earlier visits (`web_analytics_internal_visitors`, migration
206; nothing is deleted):

- **Automatically** when a platform admin, or a plus-alias of one, is signed
  in: the collect route records nothing, marks that browser, and answers
  `x-altair-analytics: internal`. The browser then stops sending beacons for
  good, signed in or not.
- **Owner test signups** (a platform-admin address or a plus-alias) are not
  counted as signups; the signup action marks the browser instead.
- **By hand** for a phone or laptop the owner never signs in on: open any page
  once with `?altair_analytics=off`. That sends one `exclude_device` beacon
  (marks the browser, records no visit) and opts the device out.

The Website traffic tab shows how many views were left out and how many
browsers are marked.

### Privacy

Stored: event name, sanitised path, referrer host, UTM values, channel, device
class, HMAC of the random visitor and session ids, and the user id for
signed-in product use.

Kept: 25 months. Older rows are deleted daily by the billing maintenance
cron (migration 203; see "Known limits and follow-ups").

Not stored: IP addresses, user agents, full referrer URLs, query strings,
emails, names, form contents. Token pages (`/estimate-approval`,
`/invoice-payment`, `/auth/callback`, `/reset-password`) are reduced to their
prefix so tokens never reach the beacon. Record ids in paths become `[id]`.

Honoured: Global Privacy Control and Do Not Track stop all recording for that
browser. Visiting any page with `?altair_analytics=off` opts that device out
permanently (`?altair_analytics=on` reverses it).

Not added: session replay, heatmaps, fingerprinting, third-party analytics.
The site already loads the Meta Pixel when `NEXT_PUBLIC_META_PIXEL_ID` is set;
that is unchanged by this work.

Privacy-policy disclosure: approved by the owner on 2026-10-19 and published
in the "Cookies and analytics" section of `app/(marketing)/privacy/page.tsx`.
The published text adds three points to the draft so it matches the code:
signed-in app use is linked to the account, signup keeps the first-visit
source with the account, and the no-IP and not-shared promises are limited
to our analytics. That limit matters because the same page discloses
security logs, which do record IP addresses, and the Meta Pixel on marketing
pages. Keep that page in step with any change to what is collected.

## Configuration

| Variable | Where | Purpose |
|----------|-------|---------|
| `PLATFORM_ADMIN_EMAILS` | server | Who can open the page. Their browsing is never recorded and companies they own are excluded. Already required. |
| `PUBLIC_RATE_LIMIT_HASH_SECRET` | server | Key for the visitor/session HMAC and the rate-limit subject. Optional but should be set in production. Changing it splits unique-visitor counts at the change. |
| `ANALYTICS_COLLECTION` | server | Set to `off` to stop all recording immediately (kill switch). Unset means on. |
| `ANALYTICS_RECORD_NON_PRODUCTION` | server | Set to `1` only on a test deployment pointed at a test database, to record outside `VERCEL_ENV=production`. Never set it on a preview that shares the production database. |

| `ANALYTICS_TIME_ZONE` | server | IANA zone for the hour-of-day panel and visit times. Default `America/Denver`. Day buckets stay UTC. |

No new public (`NEXT_PUBLIC_`) variables.

## Migration 202

`supabase/migrations/202_first_party_web_analytics.sql` creates
`public.web_analytics_events` (service role only, RLS on, no policy) and
`public.platform_web_analytics_summary(p_from, p_to)` (service role only). It
is idempotent and was applied twice on the scratch project without error.

Apply in production: open the Supabase SQL editor on the production project,
paste the whole file, run it. Then run this read-only probe:

```sql
select
  to_regclass('public.web_analytics_events') is not null as table_exists,
  (select relrowsecurity from pg_class where oid = 'public.web_analytics_events'::regclass) as rls_on,
  has_table_privilege('anon', 'public.web_analytics_events', 'select') as anon_can_read,
  has_table_privilege('authenticated', 'public.web_analytics_events', 'select') as authed_can_read,
  has_function_privilege('authenticated', 'public.platform_web_analytics_summary(timestamptz, timestamptz)', 'execute') as authed_can_call,
  (select count(*) from public.web_analytics_events) as rows_so_far;
```

Expected: `true, true, false, false, false`, and a row count that starts at 0
and grows after the deploy.

Order: applying the migration before the deploy is safe (nothing writes yet).
Deploying before the migration is also safe: the beacon fails quietly and the
page shows tracking as not set up.

## Migration 203

`supabase/migrations/203_web_analytics_retention_sweep.sql` adds
`public.sweep_web_analytics_events(p_retain_months, p_batch_size)`: it deletes
one batch of the oldest rows past the retention period and returns the count.
Service role only, security invoker. It changes no data when applied. Apply it
with or after 202, the same way (paste into the SQL editor). Read-only probe:

```sql
select
  to_regprocedure('public.sweep_web_analytics_events(integer, integer)') is not null as sweep_exists,
  has_function_privilege('anon', 'public.sweep_web_analytics_events(integer, integer)', 'execute') as anon_can_call,
  has_function_privilege('authenticated', 'public.sweep_web_analytics_events(integer, integer)', 'execute') as authed_can_call,
  has_function_privilege('service_role', 'public.sweep_web_analytics_events(integer, integer)', 'execute') as service_can_call;
```

Expected: `true, false, false, true`.

Order: deploying before 203 is applied is safe. The cron records
`webAnalyticsSweepInstalled: false` and treats it as nothing to do, not as a
failure.

## Migration 206

`supabase/migrations/206_web_analytics_internal_visitors.sql` adds
`public.web_analytics_internal_visitors` (service role only, RLS on) and
replaces `platform_web_analytics_summary` with a version that takes an
optional third argument `p_tz` and leaves out every marked browser. The new
result keys are `excluded`, `engagement`, `landing_pages`, `exit_pages`,
`hourly`, `recent_sessions`, and `sessions` per day. It deletes nothing and
changes no rows when applied. Apply it in the SQL editor after 202/203.

Order: deploying before 206 is applied is safe. The page calls the
three-argument function, gets PGRST202, falls back to the 202 summary and
hides the new panels. Marking a browser before 206 fails quietly (logged once);
the browser opts itself out locally either way. Apply 206 soon after the
deploy so the marks land.

Read-only probe:

```sql
select
  to_regclass('public.web_analytics_internal_visitors') is not null as table_exists,
  to_regprocedure('public.platform_web_analytics_summary(timestamptz, timestamptz, text)') is not null as summary_v206,
  to_regprocedure('public.platform_web_analytics_summary(timestamptz, timestamptz)') is null as old_summary_gone,
  has_table_privilege('anon', 'public.web_analytics_internal_visitors', 'select') as anon_can_read,
  has_function_privilege('anon', 'public.platform_web_analytics_summary(timestamptz, timestamptz, text)', 'execute') as anon_can_call;
```

Expected: `true, true, true, false, false`.

Tested on the scratch project inside a rolled-back transaction: a marked
browser's views move to `excluded`, and sessions, bounce, time on site,
landing and exit pages and journeys come out as expected.

## Migration 209

`supabase/migrations/209_site_engagement_events_and_resource_subscribers.sql`
does two things.

1. Engagement events. It widens the `event_name` check on
   `web_analytics_events` to allow `cta_click`, `video_play`,
   `calculator_used`, `template_download`, `results_email_requested` and
   `boss_share`, adds a nullable `event_label` column (a slug chosen by our
   code: which button, video, calculator or template; never anything a visitor
   typed; the same pattern is enforced in the browser, the collect route and a
   check constraint), and adds `platform_web_analytics_engagement(p_from, p_to)`
   for the "What visitors did" panel. Like the 206 summary it leaves out the
   owner's browsers and signed-in use. Service role only.
2. `public.resource_email_subscribers`: the opt-in list from the free
   calculators (RLS on, nothing granted to anon or authenticated). It holds an
   email address, a status (`pending`, `confirmed`, `unsubscribed`), which
   calculator it came from and the consent sentence that was shown. No
   calculator inputs are stored anywhere.

Where the events come from (`shared/lib/analytics/engagement.ts`,
`trackEngagement` in `shared/lib/analytics/client.ts`):

| Event | Sent when | Label |
| --- | --- | --- |
| `cta_click` | a link to `/signup` is pressed | the link's `data-cta`, or `signup` |
| `video_play` | a video starts playing, except the muted preview loop | `data-video`, or `commercial` |
| `calculator_used` | the first field change on a calculator, once per page view | the calculator's slug |
| `template_download` | a template link is pressed | the template's id |
| `results_email_requested` | "Email me these results" succeeds | the calculator's slug |
| `boss_share` | a "Send this to your boss" button is pressed | `text`, `email`, `copy` or `share` |

Order: deploying before 209 is applied is safe. Pageviews are unaffected (a
pageview row never names the new column). Engagement events are refused by
the old check constraint and dropped with one log line each, the panel reads
"Not measured yet", "email me these results" still sends, and ticking the
list box reports that the list is unavailable. It deletes nothing and changes
no rows when applied, and can be run twice.

Read-only probe:

```sql
select
  to_regclass('public.resource_email_subscribers') is not null as list_table,
  to_regprocedure('public.platform_web_analytics_engagement(timestamptz, timestamptz)') is not null as engagement_fn,
  exists (select 1 from information_schema.columns where table_name = 'web_analytics_events' and column_name = 'event_label') as label_column,
  has_table_privilege('anon', 'public.resource_email_subscribers', 'select') as anon_can_read_list,
  has_function_privilege('anon', 'public.platform_web_analytics_engagement(timestamptz, timestamptz)', 'execute') as anon_can_call;
```

Expected: `true, true, true, false, false`.

Tested on the scratch project 2026-11-12: applied twice without error; with a
browser that does not announce itself as automated, one calculator change,
one deliberate video play, one trial-button press, one template download and
one "copy the message" each produced exactly one row with the expected label,
and the muted preview loop produced none.

## Migration 217

`supabase/migrations/217_web_analytics_accuracy.sql` (2026-11-24, after the
owner saw "time on site 9 seconds", "0 returning" and days that reset at
5 pm). Same function signatures, so the app works before and after it runs.

- **Time on site** is the visible time pages report (`page_engaged`,
  `engaged_ms`, at most 30 minutes per row) over every visit. Before, it was
  first-to-last pageview over visits of 2+ pages, so the last page and every
  one-page visit counted as nothing. Visits from before 217 (no report) fall
  back to first-to-last event.
- **Bounce**: under 10 seconds, one page and no action. A one-page visit that
  played the video or used a calculator is engaged.
- **Returning**: a visit that started 30+ minutes after the visitor's first
  visit we hold. Before, the period's first event decided it, so anyone whose
  first visit fell in the period was "new". Phones and in-app browsers
  (YouTube, Facebook, TikTok) often clear storage, so this is a lower bound.
- **Days, "today" and daily charts** run in `p_tz` (the app passes
  `ANALYTICS_TIME_ZONE`, default America/Denver). Before, midnight UTC
  (5 pm in Denver).
- **Website pages only**: `web_analytics_is_site_path` leaves out customer
  estimate and invoice links, sign-in and password pages, setup, install,
  subscription activation and the technician screens from every website
  figure.
- The engagement table (209) leaves out `page_engaged`.

Code changes in the same release, no migration needed: the new-visitor burst
limit counts only a browser's first-ever pageview (flag `firstVisit`) and runs
after the owner checks (before, every pageview of a visitor's first UTC day
counted, so a few readers on one office or phone-carrier address lost pages);
a browser without storage keeps one in-memory id per page load instead of a
new id per event.

Run it in production after the release is merged (the app keeps working
either way: until it runs, `page_engaged` rows are refused by the old check
constraint and the old figures show). Probe:

```sql
select
  to_regprocedure('public.web_analytics_is_site_path(text)') is not null as helper,
  exists(select 1 from information_schema.columns where table_name = 'web_analytics_events' and column_name = 'engaged_ms') as engaged_ms,
  has_function_privilege('anon', 'public.platform_web_analytics_summary(timestamptz, timestamptz, text)', 'execute') as anon_can_call;
```

Expected: `true, true, false`. Tested on the scratch project inside a rolled-back
transaction (applied twice): an invoice-link visitor left out of every figure,
a 3-hour return counted as returning, a one-page calculator visit not a
bounce, median of visible times, Denver days, a time on a pageview refused.

## Tagging links

Use UTM tags on every video description, post and ad link so the Marketing tab
can credit signups to the exact piece of content:

```text
https://altair-op.com/?utm_source=youtube&utm_medium=video&utm_campaign=capacitor-short
https://altair-op.com/pricing?utm_source=tiktok&utm_medium=social&utm_campaign=oct-launch
https://altair-op.com/?utm_source=facebook&utm_medium=paid_social&utm_campaign=beta-ad-1
```

`utm_source` and `utm_medium` are lower-cased. A medium of `cpc`, `paid`,
`paid_social` or `display` counts as paid.

## Testing

- `node --experimental-strip-types --import ./scripts/lib/ts-alias-loader-register.mjs scripts/verify-platform-analytics.mjs`
  checks the classification, sanitising, funnel, MRR and churn rules and the
  security shape of the route, page and service. It runs in `verify-all`.
- `verify-integration-migrations`, `verify-perimeter` and
  `verify-public-surface-limits` cover the migration, the admin allowlist and
  the beacon's rate limit.
- The scratch end-to-end run (local build against the scratch project) covered
  real browsing, a real signup with attribution, GPC, token pages, admin
  exclusion, non-admin denial, cross-site and forged beacons, and every tab at
  desktop and phone widths.

## Known limits and follow-ups

- **Retention: 25 months.** `web_analytics_events` rows older than 25 months
  are deleted by the existing daily billing maintenance cron
  (`/api/cron/billing-maintenance`); there is no separate cron entry. The
  page's longest range is the last 12 months, so 25 months keeps that window
  and the year before it, plus a month of slack. The period is
  `WEB_ANALYTICS_RETENTION_MONTHS` in
  `lib/database/services/retention-sweeps.ts`.
  - Deletion is batched: each call to `sweep_web_analytics_events` (migration
    203) removes at most 2,000 of the oldest expired rows in its own short
    transaction, so beacon inserts never wait behind one long delete. The cron
    stops at the first short batch, after 50 batches, or after 5 seconds.
  - The count is recorded on the `billing_maintenance` row in
    `platform_automation_runs`: `totals.webAnalyticsEventsSwept`, with
    `webAnalyticsSweepComplete` (false when a backlog is left for the next
    day; the run is then `partial`) and `webAnalyticsSweepInstalled` (false
    until migration 203 is applied).
  - A failed batch is counted as a run error, keeps the rows deleted so far,
    and never hides the invoice sweep's result.
  - "Tracking since" on the page is the oldest row kept, so after the first
    sweep it moves forward with the retention window.
- Signups before the deploy have no source; they show as "Unknown / before
  tracking".
- DAU / WAU / MAU fall back to sign-in times until tracking has data.
- A visitor who switches device or clears storage counts as a new visitor.
- The older company-level analytics module on mock data
  (`shared/components/analytics/AnalyticsPageView.tsx` and its siblings), which
  no route imported, was removed in the 2026-11-11 unused-code cleanup.
