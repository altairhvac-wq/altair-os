-- Migration 226: "Connect Google Calendar", instant one-way sync.
--
-- ============================ WHAT THIS IS ============================
-- A person connects their own Google account. Altair makes one calendar in
-- it ("Altair jobs · <company>") and from then on writes that person's jobs
-- into it within seconds of a change. One way only: Altair never reads the
-- person's other calendars, and an event changed in Google is put back the
-- next time Altair writes it. Step B of the calendar plan; step A, the
-- read-only calendar link, is migration 223.
--
-- Per PERSON, not per company: one connection per user per company. Four
-- tables:
--
--   google_calendar_connections         one row per person per company: which
--                                       jobs (the same three choices as a
--                                       calendar link), the Google calendar's
--                                       id, and whether it is working.
--   google_calendar_connection_secrets  the encrypted Google keys. Nobody reads
--                                       this but the service role.
--   google_calendar_events              one row per job that is in a person's
--                                       Altair jobs calendar: the Google event
--                                       id and a hash of what was last written,
--                                       so an unchanged job is not written again.
--   google_calendar_sync_queue          jobs waiting to be written (or taken
--                                       out) for one connection. Filled by the
--                                       trigger below, emptied by the sender
--                                       (lib/google-calendar/run.ts).
--
-- Nothing here holds Google data: only ids Google gave back, the address of
-- the Google account the calendar is in (shown on screen), and hashes.
--
-- ============================ WHO MAY DO WHAT ============================
-- Nobody reads or writes any of the four tables with their own session. Row
-- level security is on with no policy and nothing is granted to anon or
-- authenticated: the shape 223 gave calendar_feed_tokens. The application
-- reads and writes them through the service role in lib/google-calendar/,
-- and only after it has checked the caller:
--   * the Server Actions (app/actions/google-calendar.ts) and the callback
--     route resolve the signed-in user and company and touch only that
--     person's own connection (company id and user id from the session);
--   * the sender re-checks, on every run, that the connection's owner is
--     still an active member whose role allows the jobs it shows; if not,
--     nothing more is written and the events are taken out.
-- The card on screen is worked out on the server (lib/google-calendar/panel.ts)
-- from the person's own row; it needs no session read.
--
-- Additive only. Applying this migration changes no existing row, and it can
-- be run twice.

-- ======================================================================
-- google_calendar_connections
-- ======================================================================

create table if not exists public.google_calendar_connections (
  id uuid primary key default gen_random_uuid(),
  company_id uuid not null references public.companies (id) on delete cascade,
  -- Whose Google calendar this is. Their jobs, decided again on every run.
  user_id uuid not null references public.profiles (id) on delete cascade,

  -- setup:           signed in with Google; the Altair jobs calendar is not
  --                  made yet (the next run makes it). Nothing is written.
  -- active:          writing.
  -- reauth_required: Google refused the keys (access removed in the Google
  --                  account, or the password changed). Nothing is written
  --                  until the person connects again.
  -- disconnected:    the person disconnected. Keys, event links and the
  --                  queue are gone.
  status text not null default 'setup',

  -- The same three choices as a calendar link (223): mine, all, technician.
  scope text not null default 'mine',
  technician_id uuid references public.profiles (id) on delete cascade,

  -- The Altair jobs calendar in the person's Google account, once made.
  google_calendar_id text,
  calendar_name text,
  -- The Google account it is in, for "Connected · Altair jobs calendar in
  -- <address>". Read from the calendar Google made; null when Google did not
  -- say.
  connected_email text,
  -- Set when the person deleted the calendar in Google and Altair made a new
  -- one, so the card can say so once. Cleared by the next connect.
  calendar_recreated_at timestamptz,

  -- One sender at a time per connection: claimed with a conditional update,
  -- expires on its own if a sender dies (the accounting_connections shape).
  sync_lock_until timestamptz,
  last_synced_at timestamptz,
  -- A fixed word (never Google's own words), for the card.
  last_error_code text,
  last_error_at timestamptz,

  connected_at timestamptz not null default now(),
  disconnected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  constraint google_calendar_connections_status_check
    check (status in ('setup', 'active', 'reauth_required', 'disconnected')),
  constraint google_calendar_connections_scope_check
    check (scope in ('mine', 'all', 'technician')),
  constraint google_calendar_connections_technician_matches_scope
    check ((scope = 'technician') = (technician_id is not null)),
  constraint google_calendar_connections_active_has_calendar
    check (status <> 'active' or google_calendar_id is not null),
  constraint google_calendar_connections_calendar_id_length
    check (google_calendar_id is null or char_length(google_calendar_id) between 1 and 1024),
  constraint google_calendar_connections_error_code_length
    check (last_error_code is null or char_length(last_error_code) between 1 and 64)
);

-- One connection per person per company.
create unique index if not exists google_calendar_connections_company_user_idx
  on public.google_calendar_connections (company_id, user_id);

-- The trigger below looks up a company's active connections on every job
-- change.
create index if not exists google_calendar_connections_company_status_idx
  on public.google_calendar_connections (company_id, status);

comment on table public.google_calendar_connections is
  'Google Calendar instant sync (migration 226): one row per person per company. Service role only: RLS on, no policy, no grant to anon or authenticated. Read and written only by lib/google-calendar/ after an application check.';

drop trigger if exists google_calendar_connections_set_updated_at on public.google_calendar_connections;
create trigger google_calendar_connections_set_updated_at
  before update on public.google_calendar_connections
  for each row execute function public.set_updated_at();

alter table public.google_calendar_connections enable row level security;

-- Supabase grants ALL on a new public table; every one of those is taken
-- away, and only the service role gets it back.
revoke all on table public.google_calendar_connections from public;
revoke all on table public.google_calendar_connections from anon;
revoke all on table public.google_calendar_connections from authenticated;
grant all on table public.google_calendar_connections to service_role;

-- ======================================================================
-- google_calendar_connection_secrets
-- ======================================================================

create table if not exists public.google_calendar_connection_secrets (
  connection_id uuid primary key references public.google_calendar_connections (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,

  -- Both written by lib/integrations/crypto.ts (AES-256-GCM, versioned key).
  -- Never plaintext.
  access_token_ciphertext text not null,
  access_token_expires_at timestamptz not null,
  refresh_token_ciphertext text not null,
  -- Google does not say when a refresh token ends; kept for a provider that
  -- does, and null here.
  refresh_token_expires_at timestamptz,

  -- One refresh at a time: a refresh claims this first with a conditional
  -- update; a second caller waits and reads the new token instead.
  refresh_lock_until timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.google_calendar_connection_secrets is
  'Encrypted Google Calendar keys, one row per connection (migration 226). Service role only: RLS on, no policy, no grant to anon or authenticated. Read only by lib/google-calendar/connection.ts.';

drop trigger if exists google_calendar_connection_secrets_set_updated_at on public.google_calendar_connection_secrets;
create trigger google_calendar_connection_secrets_set_updated_at
  before update on public.google_calendar_connection_secrets
  for each row execute function public.set_updated_at();

alter table public.google_calendar_connection_secrets enable row level security;

revoke all on table public.google_calendar_connection_secrets from public;
revoke all on table public.google_calendar_connection_secrets from anon;
revoke all on table public.google_calendar_connection_secrets from authenticated;
grant all on table public.google_calendar_connection_secrets to service_role;

-- ======================================================================
-- google_calendar_events
-- ======================================================================

create table if not exists public.google_calendar_events (
  connection_id uuid not null references public.google_calendar_connections (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  -- The Altair job. No foreign key: a job deleted for good must still let the
  -- sender find its event and take it out of the calendar.
  job_id uuid not null,

  -- The event's id in the person's Altair jobs calendar. Altair chooses it
  -- (lib/google-calendar/events.ts), so a retry after a lost answer finds the
  -- same event instead of adding a second one.
  google_event_id text not null,
  -- sha256 of what was last written. A change that would write the same
  -- thing again is not sent.
  content_hash text not null,
  sent_at timestamptz not null default now(),

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (connection_id, job_id),

  constraint google_calendar_events_hash_format
    check (content_hash ~ '^[0-9a-f]{64}$')
);

-- Google's rule for an event id: base32hex (a-v, 0-9), 5 to 1024 characters.
-- The length is checked apart from the pattern: Postgres regular expressions
-- cannot count past 255. Dropped and added by name so a database that ran an
-- earlier draft of this file (scratch only) gets this version.
alter table public.google_calendar_events
  drop constraint if exists google_calendar_events_event_id_format;
alter table public.google_calendar_events
  add constraint google_calendar_events_event_id_format
    check (char_length(google_event_id) between 5 and 1024 and google_event_id ~ '^[a-v0-9]+$');

create index if not exists google_calendar_events_company_job_idx
  on public.google_calendar_events (company_id, job_id);

comment on table public.google_calendar_events is
  'Which Altair job is which event in a person''s Altair jobs calendar, and a hash of what was last written (migration 226). Service role only: RLS on, no policy, no grant to anon or authenticated.';

drop trigger if exists google_calendar_events_set_updated_at on public.google_calendar_events;
create trigger google_calendar_events_set_updated_at
  before update on public.google_calendar_events
  for each row execute function public.set_updated_at();

alter table public.google_calendar_events enable row level security;

revoke all on table public.google_calendar_events from public;
revoke all on table public.google_calendar_events from anon;
revoke all on table public.google_calendar_events from authenticated;
grant all on table public.google_calendar_events to service_role;

-- ======================================================================
-- google_calendar_sync_queue
-- ======================================================================

create table if not exists public.google_calendar_sync_queue (
  connection_id uuid not null references public.google_calendar_connections (id) on delete cascade,
  company_id uuid not null references public.companies (id) on delete cascade,
  -- No foreign key, for the same reason as google_calendar_events.job_id.
  job_id uuid not null,

  -- true: write the event even when the hash says nothing changed (the daily
  -- check and "Sync now" put back an event somebody changed in Google).
  force boolean not null default false,
  -- Moved forward every time the job changes again. The sender takes a row
  -- out only if this is still what it read, so a change made while it was
  -- writing is written too.
  queued_at timestamptz not null default now(),

  -- pending:   waiting.
  -- attention: could not be written after several tries, or Google refused
  --            it; shown on the card in plain words until the job changes
  --            again or the person presses Try again.
  state text not null default 'pending',
  attempts integer not null default 0,
  next_attempt_at timestamptz not null default now(),
  last_error_code text,
  attention_at timestamptz,

  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (connection_id, job_id),

  constraint google_calendar_sync_queue_state_check
    check (state in ('pending', 'attention')),
  constraint google_calendar_sync_queue_attempts_range
    check (attempts between 0 and 1000),
  constraint google_calendar_sync_queue_error_code_length
    check (last_error_code is null or char_length(last_error_code) between 1 and 64)
);

create index if not exists google_calendar_sync_queue_due_idx
  on public.google_calendar_sync_queue (connection_id, state, next_attempt_at);

comment on table public.google_calendar_sync_queue is
  'Jobs waiting to be written to (or taken out of) one person''s Altair jobs calendar (migration 226). Filled by google_calendar_enqueue_on_change; emptied by lib/google-calendar/run.ts. Service role only.';

drop trigger if exists google_calendar_sync_queue_set_updated_at on public.google_calendar_sync_queue;
create trigger google_calendar_sync_queue_set_updated_at
  before update on public.google_calendar_sync_queue
  for each row execute function public.set_updated_at();

alter table public.google_calendar_sync_queue enable row level security;

revoke all on table public.google_calendar_sync_queue from public;
revoke all on table public.google_calendar_sync_queue from anon;
revoke all on table public.google_calendar_sync_queue from authenticated;
grant all on table public.google_calendar_sync_queue to service_role;

-- ======================================================================
-- Queueing a change: one trigger on jobs, dispatch assignments, customers
-- ======================================================================
--
-- A job's calendar fields change in many places: the office's job form, the
-- dispatch board (assign, unassign, reassign), a technician's status buttons,
-- the bulk tools, archive and trash, an estimate approved by a customer that
-- makes a job, the demo data. No one application function is crossed by all
-- of them, so the queue is filled here, where every one of them ends up. The
-- application only has to SEND; it cannot forget to queue.
--
-- What is queued, for every ACTIVE connection in the job's company (the
-- sender decides per connection whether the job belongs on that calendar):
--   jobs                  inserted; deleted; or updated in a field an event
--                         shows or that decides whether it is shown (time,
--                         technician, status, kind, number, customer,
--                         address, archived, trashed).
--   dispatch_assignments  inserted, deleted, or a change to its end time,
--                         status or job (the event's end comes from it).
--   customers             a name change: that customer's jobs from 30 days
--                         ago on.
--
-- Queuing is cheap and safe to over-do: the sender compares what it would
-- write with what it last wrote and makes no Google call when they match.
-- A company with no connection pays one indexed lookup per changed row.
--
-- A company being deleted (its rows going by cascade) queues nothing.
--
-- security definer because the triggering session (a technician tapping
-- "On my way", the service role of a public estimate approval, a cron) has
-- no write on the queue; set search_path pins every name it uses.

create or replace function public.google_calendar_enqueue_on_change()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $function$
declare
  v_company uuid;
  v_job uuid;
begin
  if tg_table_name = 'jobs' then
    if tg_op = 'DELETE' then
      v_company := old.company_id;
      v_job := old.id;
    else
      if tg_op = 'UPDATE'
        and new.scheduled_at is not distinct from old.scheduled_at
        and new.assigned_technician_id is not distinct from old.assigned_technician_id
        and new.status is not distinct from old.status
        and new.job_type is not distinct from old.job_type
        and new.job_number is not distinct from old.job_number
        and new.customer_id is not distinct from old.customer_id
        and new.service_address is not distinct from old.service_address
        and new.city is not distinct from old.city
        and new.state is not distinct from old.state
        and new.postal_code is not distinct from old.postal_code
        and new.archived_at is not distinct from old.archived_at
        and new.deleted_at is not distinct from old.deleted_at
      then
        return new;
      end if;
      v_company := new.company_id;
      v_job := new.id;
    end if;
  elsif tg_table_name = 'dispatch_assignments' then
    if tg_op = 'DELETE' then
      v_company := old.company_id;
      v_job := old.job_id;
    else
      if tg_op = 'UPDATE'
        and new.scheduled_end is not distinct from old.scheduled_end
        and new.status is not distinct from old.status
        and new.job_id is not distinct from old.job_id
      then
        return new;
      end if;
      v_company := new.company_id;
      v_job := new.job_id;
    end if;
  elsif tg_table_name = 'customers' then
    if tg_op <> 'UPDATE' or new.name is not distinct from old.name then
      return new;
    end if;

    insert into public.google_calendar_sync_queue as q
      (connection_id, company_id, job_id, force, queued_at, state, attempts, next_attempt_at)
    select c.id, c.company_id, j.id, false, now(), 'pending', 0, now()
      from public.google_calendar_connections c
      join public.jobs j
        on j.company_id = c.company_id
     where c.company_id = new.company_id
       and c.status = 'active'
       and j.customer_id = new.id
       and j.scheduled_at >= now() - interval '30 days'
    on conflict (connection_id, job_id) do update
      set queued_at = now(),
          state = 'pending',
          attempts = 0,
          next_attempt_at = now(),
          last_error_code = null,
          attention_at = null;

    return new;
  else
    return null;
  end if;

  if tg_op = 'DELETE' and not exists (
    select 1 from public.companies co where co.id = v_company
  ) then
    return old;
  end if;

  insert into public.google_calendar_sync_queue as q
    (connection_id, company_id, job_id, force, queued_at, state, attempts, next_attempt_at)
  select c.id, c.company_id, v_job, false, now(), 'pending', 0, now()
    from public.google_calendar_connections c
   where c.company_id = v_company
     and c.status = 'active'
  on conflict (connection_id, job_id) do update
    set queued_at = now(),
        state = 'pending',
        attempts = 0,
        next_attempt_at = now(),
        last_error_code = null,
        attention_at = null;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$function$;

comment on function public.google_calendar_enqueue_on_change() is
  'Trigger: queues a job for every active Google Calendar connection in its company when a field its calendar event shows changes (migration 226). Writes nothing to Google itself.';

-- A trigger function is not called by users; nobody needs EXECUTE on it.
revoke all on function public.google_calendar_enqueue_on_change() from public;
revoke all on function public.google_calendar_enqueue_on_change() from anon;
revoke all on function public.google_calendar_enqueue_on_change() from authenticated;

drop trigger if exists jobs_google_calendar_enqueue on public.jobs;
create trigger jobs_google_calendar_enqueue
  after insert or update or delete on public.jobs
  for each row execute function public.google_calendar_enqueue_on_change();

drop trigger if exists dispatch_assignments_google_calendar_enqueue on public.dispatch_assignments;
create trigger dispatch_assignments_google_calendar_enqueue
  after insert or update or delete on public.dispatch_assignments
  for each row execute function public.google_calendar_enqueue_on_change();

drop trigger if exists customers_google_calendar_enqueue on public.customers;
create trigger customers_google_calendar_enqueue
  after update on public.customers
  for each row execute function public.google_calendar_enqueue_on_change();
