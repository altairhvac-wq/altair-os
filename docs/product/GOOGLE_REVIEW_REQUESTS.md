# Google review requests

Status: built on a draft PR (2026-11-28). Not live until migration `224_google_review_requests.sql` is run in production after the PR is merged. Until then the Settings card is hidden and payments behave exactly as before.

## What it does

When an invoice becomes fully paid, Altair emails the customer once, asking for a Google review through the shop's own Google review link. The goal is more Google reviews for the shop (reviews drive local search) with no extra work.

The email is short and the same for every customer:

- Subject: "Thank you from <Company>"
- From "<Company> via Altair", replies go to the company email when one is set (the same as invoices and estimates).
- "Thanks for choosing <Company>." / "If we did a good job, would you take a minute to leave a review on Google?" / one button, "Leave a Google review", to the stored link / "It helps people nearby find us."
- Footer: "Rather not get these? Don't send me review requests" (a signed opt-out link). The same link is sent as a `List-Unsubscribe` header.

## Google's review policy

Every paid customer is asked the same way. There is no "were you happy?" step, no filtering by rating, job outcome, complaint or refund, and no discount or reward for a review. Google calls the first "review gating" and forbids both. The rule is written at the top of `shared/lib/review-requests.ts`, where the decision is made, and `scripts/verify-review-requests.mjs` fails if the email gains gating or incentive words. A shop that wants fewer requests turns the whole feature off; it never picks among customers.

## Who is asked

All must hold (`decideReviewRequest`, `shared/lib/review-requests.ts`):

1. The company switched it on and saved a valid link.
2. The invoice is now `paid` with a zero balance, and this payment is what made it paid. Partial payments do nothing; imported invoices that arrive already paid are never asked about.
3. The customer has an email address and is not demo data.
4. The customer has not opted out.
5. The customer was not asked (a sent or in-flight request) in the last 180 days, for any invoice.
6. The invoice has never been looked at before (`review_requests.invoice_id` is unique).

A company that has not set this up, or has it switched off, writes nothing at all.

## Where it is triggered

An invoice reaches `paid` only through `record_invoice_payment_atomic`, and that has two callers. Both call `scheduleReviewRequest` when the payment moved the invoice to paid:

- a payment recorded in the app: `app/actions/invoice-payments.ts`
- a Stripe card payment: `lib/payments/process-stripe-webhook-event.ts`

`scheduleReviewRequest` (`lib/review-requests/send.ts`) runs the work in Next's `after()`, so the payment response is not held up, and catches every failure. A review request can never fail or slow a payment. Called outside a request (a script), it does nothing.

Sending claims the invoice first by inserting its row as `sending`; a second caller for the same invoice stops. Two invoices for one customer paid at the same moment both claim and then look at each other; the earlier row sends and the later one is recorded as `asked_recently`. A row left at `sending` by a sender that died is never retried and still counts as asked.

## Settings (owner/admin)

Settings > Integrations > Working today > **Google reviews** (`shared/components/settings/integrations/GoogleReviewsCard.tsx`):

- where to find the link (Google Business Profile: Ask for reviews / Get more reviews, then Copy link)
- **Your Google review link** + **Save link**. Accepted: `https` only, host `g.page`, `google.com` or any subdomain of it (search.google.com, www.google.com, maps.google.com), `maps.app.goo.gl`, `goo.gl`, `business.google.com`. Anything else is refused in plain words. No ports, no user names.
- **Send review requests** switch (cannot be on without a saved link)
- **Preview the email**, drawn from the same words the email uses (`REVIEW_EMAIL_COPY`)
- **Send a test to me**: the real email to the signed-in person's own address, with a stop link that only says "This was a test". Not logged, does not touch the 180-day rule.
- "N requests sent in the last 30 days · M skipped", with the reasons in plain words

The actions (`app/actions/review-requests.ts`) resolve the signed-in company and call `assertIntegrationsManagementAccess` themselves; a technician or office member calling them directly is refused.

The invoice screen shows "Review request sent <date>" to billing roles when one went out (`InvoiceReviewRequestLabel`, read through the service role after the billing check, like the QuickBooks label).

## Opt-out

`/review-requests/stop?c=<customer id>&t=<signature>` (`app/review-requests/stop/page.tsx`), public in the middleware (exact path).

- The signature is an HMAC-SHA256 of `review-request.stop.v1:<customer id>` with `PUBLIC_RATE_LIMIT_HASH_SECRET`, or `INTEGRATIONS_ENCRYPTION_KEY` when that is not set (`lib/review-requests/links.ts`). With neither, no link can be made and no request is sent (`failed`, `email_unavailable`). It never falls back to an unkeyed hash. No token is stored.
- Opening the link changes nothing (mail scanners open links). The page shows one button; `stopReviewRequestsAction` checks the link again behind the `public.token_view` rate limit, then writes `review_request_opt_outs`.
- A wrong, edited or incomplete link shows "This link is not valid". The token gives no other access.

## Data (migration 224)

| Table | What | Read | Write |
| --- | --- | --- | --- |
| `company_review_settings` | link + switch, one row per company | owners/admins (RLS) | service role after the action's check |
| `review_requests` | one row per paid invoice looked at: `sending`, `sent`, `skipped`, `failed`; fixed `reason` (`no_email`, `opted_out`, `asked_recently`, `not_configured`, `email_unavailable`, `send_failed`); `sent_at` | owners/admins (RLS) | service role |
| `review_request_opt_outs` | customers who pressed the stop button | owners/admins (RLS) | service role after the signed link is checked |

All three: company-scoped with cascading foreign keys, RLS on, `revoke all` from anon/authenticated then `grant select` to authenticated, no new functions. Additive and re-runnable.

## Checks

- `npm run verify:review-requests`: link accept/reject cases, every skip reason and the 180-day edges, the summary line, stop-link sign/verify/tamper and the no-secret case, the email (link, opt-out, escaping, no gating or incentive words), and the wiring (both payment paths, `after()`, permission and signature order).
- `node scripts/verify-integration-migrations.mjs` covers 224's tenancy, RLS and grants.

## Not done

- Text-message review requests, reviews from other sites, and reading reviews back. "Review services such as NiceJob or Podium" stays under Not available yet, reworded for what is still missing.
- A Stripe card payment was not exercised end to end on scratch (the webhook needs Stripe); its hook is checked statically and uses the same `scheduleReviewRequest`.
