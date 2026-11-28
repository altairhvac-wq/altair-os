-- Migration 224: automatic Google review requests after a paid invoice.
--
-- ============================ WHAT THIS IS ============================
-- When an invoice is fully paid, Altair can email the customer once, asking
-- for a Google review through the shop's own Google review link. Three
-- tables:
--
--   company_review_settings   one row per company: the shop's Google review
--                             link and the on/off switch (Settings >
--                             Integrations > Google reviews).
--   review_requests           one row per paid invoice that was looked at:
--                             sent, skipped (and why, in fixed words) or
--                             failed. The invoice is unique, so no invoice is
--                             ever asked about twice. It is also how "asked
--                             this customer in the last 180 days" is decided.
--   review_request_opt_outs   customers who pressed "Don't send me review
--                             requests" in one of those emails.
--
-- Nothing here is a review. Altair never reads, stores or filters reviews:
-- every paid customer is asked the same way (Google's review policy forbids
-- asking only happy customers, and forbids rewards for reviews). The rule is
-- written where the decision is made, shared/lib/review-requests.ts.
--
-- ============================ WHO MAY DO WHAT ============================
-- Owners and admins read their company's settings, requests and opt-outs
-- (the Google reviews card). Nobody writes any of it with their own session:
-- the application writes through the service role after it has checked the
-- caller (app/actions/review-requests.ts), or, for a request, after the
-- payment that made the invoice paid was recorded and checked
-- (lib/review-requests/send.ts). An opt-out is written by the service role
-- after the signed link in the email is checked; the customer has no
-- account. The same split every table since 179 uses.
--
-- Additive only. Applying this migration changes no existing row, and it can
-- be run twice.

-- ======================================================================
-- company_review_settings
-- ======================================================================

create table if not exists public.company_review_settings (
  company_id uuid not null references public.companies (id) on delete cascade,

  -- The link the owner copies from their Google Business Profile ("Ask for
  -- reviews"), for example https://g.page/r/<id>/review. The application
  -- accepts only https links on Google's own hosts; the check here is the
  -- floor under that, not the whole rule.
  google_review_url text,
  -- Off until the owner turns it on. Turning it off stops new requests at
  -- once; requests already sent stay in the log.
  enabled boolean not null default false,

  updated_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint company_review_settings_pkey primary key (company_id),
  constraint company_review_settings_url_https
    check (google_review_url is null or google_review_url ~ '^https://'),
  constraint company_review_settings_url_length
    check (google_review_url is null or char_length(google_review_url) between 12 and 500),
  constraint company_review_settings_enabled_has_url
    check (not enabled or google_review_url is not null)
);

comment on table public.company_review_settings is
  'One row per company: its Google review link and whether review requests are on (migration 224). Owner/admin read; service-role write after an application check.';

drop trigger if exists company_review_settings_set_updated_at on public.company_review_settings;
create trigger company_review_settings_set_updated_at
  before update on public.company_review_settings
  for each row execute function public.set_updated_at();

alter table public.company_review_settings enable row level security;

-- RLS narrows a privilege; it does not create one. Everything is taken away
-- first (Supabase grants ALL, TRUNCATE included, on a new public table), and
-- only the read is given back for the policy below to narrow.
revoke all on table public.company_review_settings from public;
revoke all on table public.company_review_settings from anon;
revoke all on table public.company_review_settings from authenticated;
revoke insert, update, delete on table public.company_review_settings from authenticated;
grant select on table public.company_review_settings to authenticated;
grant all on table public.company_review_settings to service_role;

drop policy if exists "owners and admins can view review settings" on public.company_review_settings;

create policy "owners and admins can view review settings"
on public.company_review_settings
for select
to authenticated
using (
  public.has_company_role(
    company_id,
    array['owner', 'admin']::public.company_role[]
  )
);

-- ======================================================================
-- review_requests
-- ======================================================================

create table if not exists public.review_requests (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  -- One row per invoice, ever: the unique index below is what makes "never
  -- twice for the same invoice" true even when two payment paths finish at
  -- the same moment.
  invoice_id uuid not null references public.invoices (id) on delete cascade,

  -- sending: claimed; the email is being sent right now. A row left here by
  --          a sender that died is never retried (asking twice is worse
  --          than not asking) and still counts as "asked".
  -- sent:    the email provider accepted it.
  -- skipped: deliberately not sent; reason says why.
  -- failed:  tried and did not go out; reason says why. Not retried.
  status text not null,
  -- Fixed words, never provider text or an address.
  reason text,
  sent_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint review_requests_status_check
    check (status in ('sending', 'sent', 'skipped', 'failed')),
  constraint review_requests_reason_check
    check (
      reason is null
      or reason in (
        'no_email',
        'opted_out',
        'asked_recently',
        'not_configured',
        'email_unavailable',
        'send_failed'
      )
    ),
  constraint review_requests_reason_matches_status
    check (
      (status in ('sending', 'sent') and reason is null)
      or (status in ('skipped', 'failed') and reason is not null)
    ),
  constraint review_requests_sent_has_time
    check (status <> 'sent' or sent_at is not null)
);

create unique index if not exists review_requests_invoice_idx
  on public.review_requests (invoice_id);

-- "Was this customer asked in the last 180 days?"
create index if not exists review_requests_customer_idx
  on public.review_requests (customer_id, created_at desc);

-- The card's "in the last 30 days" counts.
create index if not exists review_requests_company_created_idx
  on public.review_requests (company_id, created_at desc);

comment on table public.review_requests is
  'One row per paid invoice looked at for a Google review request: sent, skipped or failed, with a fixed reason (migration 224). Owner/admin read; service-role write after an application check.';

drop trigger if exists review_requests_set_updated_at on public.review_requests;
create trigger review_requests_set_updated_at
  before update on public.review_requests
  for each row execute function public.set_updated_at();

alter table public.review_requests enable row level security;

revoke all on table public.review_requests from public;
revoke all on table public.review_requests from anon;
revoke all on table public.review_requests from authenticated;
revoke insert, update, delete on table public.review_requests from authenticated;
grant select on table public.review_requests to authenticated;
grant all on table public.review_requests to service_role;

drop policy if exists "owners and admins can view review requests" on public.review_requests;

create policy "owners and admins can view review requests"
on public.review_requests
for select
to authenticated
using (
  public.has_company_role(
    company_id,
    array['owner', 'admin']::public.company_role[]
  )
);

-- ======================================================================
-- review_request_opt_outs
-- ======================================================================

create table if not exists public.review_request_opt_outs (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  customer_id uuid not null references public.customers (id) on delete cascade,
  -- email_link: the customer pressed the button behind the link in a review
  -- request email. The only way in today.
  source text not null default 'email_link',
  opted_out_at timestamptz not null default now(),
  created_at timestamptz not null default now(),

  constraint review_request_opt_outs_source_check
    check (source in ('email_link'))
);

create unique index if not exists review_request_opt_outs_customer_idx
  on public.review_request_opt_outs (customer_id);

create index if not exists review_request_opt_outs_company_idx
  on public.review_request_opt_outs (company_id);

comment on table public.review_request_opt_outs is
  'Customers who asked not to get review request emails (migration 224). Owner/admin read; service-role write after the signed email link is checked.';

alter table public.review_request_opt_outs enable row level security;

revoke all on table public.review_request_opt_outs from public;
revoke all on table public.review_request_opt_outs from anon;
revoke all on table public.review_request_opt_outs from authenticated;
revoke insert, update, delete on table public.review_request_opt_outs from authenticated;
grant select on table public.review_request_opt_outs to authenticated;
grant all on table public.review_request_opt_outs to service_role;

drop policy if exists "owners and admins can view review request opt-outs" on public.review_request_opt_outs;

create policy "owners and admins can view review request opt-outs"
on public.review_request_opt_outs
for select
to authenticated
using (
  public.has_company_role(
    company_id,
    array['owner', 'admin']::public.company_role[]
  )
);
