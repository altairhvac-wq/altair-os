-- Migration 225: Company costs (Platform > Company costs).
--
-- ============================ WHAT THIS IS ============================
-- What it costs to run Altair Operating System itself: Vercel, Supabase,
-- OpenAI, Zoom and the rest. The founder adds each cost at /platform/costs,
-- sees whether subscription revenue covers it, and downloads a CSV for the
-- accountant. It is NOT the Expenses feature customers use for their own
-- businesses, and it shares nothing with it but the private file bucket.
--
-- Two tables:
--
--   platform_cost_bills   a bill that repeats (every month or every year),
--                         entered once. Its paid_to, category, amount and
--                         note are what each new month (or year) is added
--                         with. cancelled_on stops future months and keeps
--                         every month already recorded.
--   platform_costs        every cost that was actually paid: one-time costs,
--                         and one row per month (or year) of a repeating
--                         bill. A repeating bill's rows carry bill_id and a
--                         period ('2026-11' for a monthly bill, '2026' for a
--                         yearly one); (bill_id, period) is unique, so adding
--                         the same month twice is impossible however many
--                         times, or however concurrently, it is attempted.
--
-- ======================= HOW REPEATING BILLS FILL IN ======================
-- The application adds the months that have come due (app code, not a
-- database function): lib/company-costs/store.ts. It runs in the daily
-- billing-maintenance cron and after every change on the Company costs page.
-- An insert of an existing (bill_id, period) is ignored, so it is safe to
-- run any number of times. filled_through records how far a bill has been
-- filled so a run only looks at months after it.
--
-- A month the founder deletes stays as a row with skipped = true. That is
-- what stops the next run adding it back. Skipped rows are left out of every
-- total, list and download.
--
-- Money is whole cents (integer), like every Stripe figure in Platform
-- analytics. A cost is at least 1 cent and at most $1,000,000.
--
-- ============================ WHO MAY DO WHAT ============================
-- Platform only. These rows belong to no company and no customer may ever
-- read them, so: RLS on, no policy, nothing granted to anon or authenticated,
-- service_role only. The page, its Server Actions and its download route all
-- check for a platform admin first and then read and write with the service
-- role (app/actions/platform-company-costs.ts, app/(admin)/platform/costs,
-- app/api/platform/company-costs).
--
-- Receipts are files in the existing private company-files bucket under
-- platform/company-costs/<cost id>/. No storage policy reaches that prefix
-- (every company-files policy requires the first folder to be 'company'), so
-- only the service role can read or write it. The bucket stays private.
--
-- Additive only. Applying this migration changes no existing row, and it can
-- be run twice.

-- ======================================================================
-- platform_cost_bills
-- ======================================================================

create table if not exists public.platform_cost_bills (
  id uuid primary key default gen_random_uuid(),

  paid_to text not null,
  -- The fixed list in shared/types/company-costs.ts.
  category text not null,
  -- What each new month (or year) is added with. Changing it changes the
  -- months still to come, never a month already recorded.
  amount_cents integer not null,
  cadence text not null,
  -- The first payment. Its day of the month is the day every later month is
  -- added on (the 31st becomes the last day of a shorter month); for a
  -- yearly bill its month is the month every later year is added in.
  starts_on date not null,
  -- Copied to each new month.
  note text,
  -- "Cancelled this subscription": nothing is added after this date.
  cancelled_on date,
  -- The latest date this bill has been filled in up to (see above).
  filled_through date,

  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint platform_cost_bills_paid_to_len
    check (char_length(btrim(paid_to)) between 1 and 80),
  constraint platform_cost_bills_category_check
    check (
      category in (
        'hosting',
        'database',
        'ai_services',
        'email_texting',
        'video_creative',
        'software',
        'marketing_ads',
        'domains',
        'contractors',
        'legal_accounting',
        'equipment',
        'other'
      )
    ),
  constraint platform_cost_bills_amount_range
    check (amount_cents between 1 and 100000000),
  constraint platform_cost_bills_cadence_check
    check (cadence in ('monthly', 'yearly')),
  constraint platform_cost_bills_starts_on_range
    check (starts_on >= date '2020-01-01'),
  constraint platform_cost_bills_cancelled_after_start
    check (cancelled_on is null or cancelled_on >= starts_on),
  constraint platform_cost_bills_note_len
    check (note is null or char_length(note) <= 500)
);

-- "Renews next" and the daily fill read the bills that are still running.
create index if not exists platform_cost_bills_active_idx
  on public.platform_cost_bills (cancelled_on, starts_on);

comment on table public.platform_cost_bills is
  'Company costs (migration 225): bills that repeat every month or year, entered once by the founder. Platform only: service role, after a platform admin check.';

drop trigger if exists platform_cost_bills_set_updated_at on public.platform_cost_bills;
create trigger platform_cost_bills_set_updated_at
  before update on public.platform_cost_bills
  for each row execute function public.set_updated_at();

alter table public.platform_cost_bills enable row level security;

-- RLS on with no policy, and every privilege taken away from the session
-- roles: no customer, and no signed-in session of any kind, reads a row.
revoke all on table public.platform_cost_bills from public;
revoke all on table public.platform_cost_bills from anon;
revoke all on table public.platform_cost_bills from authenticated;
grant all on table public.platform_cost_bills to service_role;

-- ======================================================================
-- platform_costs
-- ======================================================================

create table if not exists public.platform_costs (
  id uuid primary key default gen_random_uuid(),

  -- Set on a month (or year) of a repeating bill; null on a one-time cost.
  -- Deleting a bill (only ever done on purpose, for a bill entered by
  -- mistake) deletes its months with it.
  bill_id uuid references public.platform_cost_bills (id) on delete cascade,
  -- 'YYYY-MM' for a monthly bill, 'YYYY' for a yearly one, null otherwise.
  period text,

  paid_on date not null,
  paid_to text not null,
  category text not null,
  amount_cents integer not null,
  -- True once the founder changed this one month's amount. A later change
  -- to the bill's amount leaves it alone.
  amount_overridden boolean not null default false,
  note text,

  -- A month the founder deleted. Kept so it is never added back; left out
  -- of every total, list and download.
  skipped boolean not null default false,

  -- The receipt, when there is one: an object key in the private
  -- company-files bucket under platform/company-costs/<id>/. Never a URL.
  receipt_path text,
  receipt_name text,
  receipt_mime_type text,
  receipt_size_bytes integer,

  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  -- One row per bill per month (or year). NULLs are distinct, so one-time
  -- costs (no bill) never collide with each other.
  constraint platform_costs_bill_period_key unique (bill_id, period),

  constraint platform_costs_bill_has_period
    check ((bill_id is null) = (period is null)),
  constraint platform_costs_period_shape
    check (period is null or period ~ '^[0-9]{4}(-(0[1-9]|1[0-2]))?$'),
  constraint platform_costs_paid_to_len
    check (char_length(btrim(paid_to)) between 1 and 80),
  constraint platform_costs_category_check
    check (
      category in (
        'hosting',
        'database',
        'ai_services',
        'email_texting',
        'video_creative',
        'software',
        'marketing_ads',
        'domains',
        'contractors',
        'legal_accounting',
        'equipment',
        'other'
      )
    ),
  constraint platform_costs_amount_range
    check (amount_cents between 1 and 100000000),
  constraint platform_costs_paid_on_range
    check (paid_on >= date '2020-01-01'),
  constraint platform_costs_note_len
    check (note is null or char_length(note) <= 500),
  constraint platform_costs_receipt_path_prefix
    check (receipt_path is null or receipt_path like 'platform/company-costs/%'),
  constraint platform_costs_receipt_complete
    check (
      (receipt_path is null and receipt_name is null and receipt_mime_type is null and receipt_size_bytes is null)
      or (receipt_path is not null and receipt_name is not null and receipt_mime_type is not null and receipt_size_bytes is not null)
    ),
  constraint platform_costs_receipt_size
    check (receipt_size_bytes is null or receipt_size_bytes between 1 and 10485760)
);

-- The page's list and every total: costs in a date range, newest first.
create index if not exists platform_costs_paid_on_idx
  on public.platform_costs (paid_on desc, created_at desc);

-- "Paid to" suggestions: the names used before, most recent first.
create index if not exists platform_costs_paid_to_idx
  on public.platform_costs (created_at desc, paid_to);

comment on table public.platform_costs is
  'Company costs (migration 225): every cost of running the platform, one-time or one month of a repeating bill (unique per bill and period). Platform only: service role, after a platform admin check.';

drop trigger if exists platform_costs_set_updated_at on public.platform_costs;
create trigger platform_costs_set_updated_at
  before update on public.platform_costs
  for each row execute function public.set_updated_at();

alter table public.platform_costs enable row level security;

revoke all on table public.platform_costs from public;
revoke all on table public.platform_costs from anon;
revoke all on table public.platform_costs from authenticated;
grant all on table public.platform_costs to service_role;
