-- Migration 232: Website Form (a shop's own website sends requests into Altair).
--
-- ============================ WHAT THIS IS ============================
-- A shop turns on "Website form" in Settings -> Integrations and gets three
-- ways to use it:
--   * a link to a hosted request page (altair-op.com/request/<key>),
--   * the same page as an embed for their own site (an iframe),
--   * an address their own website's form can send to
--     (POST altair-op.com/api/forms/<key>).
-- Every request becomes a lead in that workspace with the source 'website'
-- (that source has existed since migration 070), and the owners and admins
-- get an email. Nothing else is stored: the lead IS the record.
--
-- One table, website_forms: at most one row per company.
--
-- ============================ THE KEY ============================
-- public_key ("wf_" + 24 letters and digits) is PUBLIC on purpose, like a
-- payment provider's publishable key: it sits in the shop's website code.
-- It can only create a lead in its own company, never read anything. It is
-- protected by the rate limits on the public route (scope
-- public.website_form), a hidden trap field, the on/off switch, and an
-- optional list of websites allowed to send. "Reset key" replaces it, and the
-- old key stops working at once.
--
-- ============================ WHO MAY DO WHAT ============================
-- Nobody reads or writes this table with their own session. Row level
-- security is on with no policy, and nothing is granted to anon or
-- authenticated (the shape of migrations 222 and 223). The application reads
-- and writes it through the service role in one module,
-- lib/website-forms/forms.ts, and only after it has checked the caller:
--   * the Server Actions (app/actions/website-form.ts) resolve the signed-in
--     user and company and require integrations management (owner, admin);
--   * the public route (app/api/forms/[key]/route.ts) finds the row by its
--     key and only ever writes a lead into that row's company.
--
-- Additive only. Applying this migration changes no existing row, and it can
-- be run twice.

create table if not exists public.website_forms (
  company_id uuid not null references public.companies (id) on delete cascade primary key,
  public_key text not null,
  enabled boolean not null default true,
  -- Websites allowed to send from a browser, as origins
  -- ("https://www.example.com"). Empty = any website may send.
  allowed_origins text[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- Best-effort, written by the public route after a lead is created.
  last_received_at timestamptz,
  received_count integer not null default 0,

  constraint website_forms_public_key_format
    check (public_key ~ '^wf_[A-Za-z0-9]{24}$'),
  constraint website_forms_allowed_origins_count
    check (coalesce(array_length(allowed_origins, 1), 0) <= 10),
  constraint website_forms_received_count_nonnegative
    check (received_count >= 0)
);

create unique index if not exists website_forms_public_key_idx
  on public.website_forms (public_key);

comment on table public.website_forms is
  'Website Form (migration 232): one row per company. public_key is public by design (it only creates leads in its own company). Service role only: RLS on, no policy, no grant to anon or authenticated. Read and written only by lib/website-forms/forms.ts.';

drop trigger if exists website_forms_set_updated_at on public.website_forms;
create trigger website_forms_set_updated_at
  before update on public.website_forms
  for each row execute function public.set_updated_at();

alter table public.website_forms enable row level security;

revoke all on table public.website_forms from public;
revoke all on table public.website_forms from anon;
revoke all on table public.website_forms from authenticated;
grant all on table public.website_forms to service_role;
