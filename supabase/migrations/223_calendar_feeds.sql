-- Migration 223: private calendar links ("Add to my calendar").
--
-- ============================ WHAT THIS IS ============================
-- A person's Altair jobs, shown in the calendar app already on their phone
-- (Google Calendar, Apple Calendar, Outlook). One way and read only: the
-- calendar app fetches a private address now and then, and Altair answers
-- with that person's scheduled jobs as an iCalendar file
-- (app/api/calendar/[token]/route.ts). Nothing comes back from the calendar.
--
-- One table, calendar_feed_tokens: one row per link. A person has at most
-- one live link per company (the partial unique index below). "Reset link"
-- stamps revoked_at on the old row and inserts a new one, so the old address
-- stops answering at once.
--
-- The table is not called calendar_feeds on purpose: an unmerged draft of an
-- earlier calendar idea created a table by that name on the scratch database,
-- with other columns. A new name means "create table if not exists" can never
-- quietly keep a stranger's table.
--
-- ============================ THE TOKEN ============================
-- The address carries a random 32-byte token. Two copies are kept, neither
-- of them readable as-is:
--   token_hash        sha256 of the token, hex. The public route hashes what
--                     it was given and looks this up. Unique.
--   token_ciphertext  the token encrypted by lib/integrations/crypto.ts
--                     (AES-256-GCM, versioned key), so the person can open
--                     the page later and copy the same link again.
--
-- ============================ WHO MAY DO WHAT ============================
-- Nobody reads or writes this table with their own session. Row level
-- security is on with no policy, and nothing is granted to anon or
-- authenticated: the shape migration 222 gave accounting_connection_secrets.
-- The application reads and writes it through the service role in one
-- module, lib/calendar/feeds.ts, and only after it has checked the caller:
--   * the Server Actions (app/actions/calendar-feed.ts) resolve the signed-in
--     user and company and check which scopes that person may choose;
--   * the public route checks the token first, then re-checks on every fetch
--     that the link's owner is still an active member whose role allows the
--     scope. A person who leaves the company, or is moved to a role that
--     cannot see all jobs, stops receiving them without anyone resetting
--     anything.
--
-- Additive only. Applying this migration changes no existing row, and it can
-- be run twice.

create table if not exists public.calendar_feed_tokens (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Whose link this is. The link shows what this person may see, decided
  -- again on every fetch.
  user_id uuid not null references public.profiles (id) on delete cascade,

  -- mine:       jobs assigned to user_id (how the dispatch board decides a
  --             job belongs to a technician: jobs.assigned_technician_id).
  -- all:        every job of the company (people who can see all jobs).
  -- technician: jobs assigned to technician_id (dispatchers, owners, admins).
  scope text not null,
  technician_id uuid references public.profiles (id) on delete cascade,

  token_hash text not null,
  token_ciphertext text not null,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  revoked_at timestamptz,
  -- Best-effort: written by the public route at most every few minutes.
  last_fetched_at timestamptz,

  constraint calendar_feed_tokens_scope_check
    check (scope in ('mine', 'all', 'technician')),
  constraint calendar_feed_tokens_technician_matches_scope
    check ((scope = 'technician') = (technician_id is not null)),
  constraint calendar_feed_tokens_token_hash_format
    check (token_hash ~ '^[0-9a-f]{64}$'),
  constraint calendar_feed_tokens_ciphertext_length
    check (char_length(token_ciphertext) between 16 and 512)
);

create unique index if not exists calendar_feed_tokens_token_hash_idx
  on public.calendar_feed_tokens (token_hash);

-- One live link per person per company. Reset revokes, then inserts.
create unique index if not exists calendar_feed_tokens_one_live_per_user_idx
  on public.calendar_feed_tokens (company_id, user_id)
  where revoked_at is null;

comment on table public.calendar_feed_tokens is
  'Private calendar links (migration 223): one row per link, token stored as a sha256 hash and as AES-GCM ciphertext. Service role only: RLS on, no policy, no grant to anon or authenticated. Read and written only by lib/calendar/feeds.ts.';

drop trigger if exists calendar_feed_tokens_set_updated_at on public.calendar_feed_tokens;
create trigger calendar_feed_tokens_set_updated_at
  before update on public.calendar_feed_tokens
  for each row execute function public.set_updated_at();

alter table public.calendar_feed_tokens enable row level security;

-- Supabase grants ALL on a new public table; every one of those is taken
-- away, and only the service role gets it back.
revoke all on table public.calendar_feed_tokens from public;
revoke all on table public.calendar_feed_tokens from anon;
revoke all on table public.calendar_feed_tokens from authenticated;
grant all on table public.calendar_feed_tokens to service_role;
