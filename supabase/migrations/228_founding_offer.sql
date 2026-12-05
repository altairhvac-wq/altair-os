-- Migration 228: the founding offer. The first 25 companies get 6 months free.
--
-- ===================== WHY =====================
-- OWNER 2026-12-04: "first 25 shops get 6 months free", with a countdown to
-- January and a seat count that fills up. In the 30 days before this, 191
-- people reached the website and one signed up; he needs companies inside the
-- app. The offer is the same card-free trial every new company gets
-- (migration 200), with a longer end date for a limited number of sign-ups.
--
-- ===================== RUNNING THIS MIGRATION OPENS THE OFFER =====================
-- The seeded offer starts at the moment this file runs and ends at midnight
-- Mountain time at the end of December 31, 2026. The public pages read
-- signup_offer_status() and show the offer, its countdown and its seat count
-- only while that function returns an open offer, so until this runs the site
-- says nothing about it. To close it early:
--   update public.signup_offers set ends_at = now() where offer_key = 'founding-2026';
--
-- ===================== WHAT CHANGES =====================
-- 1. signup_offers: one row per offer (key, free months, seats, start, end).
--    RLS on with no policies: only the two functions below read it.
--
-- 2. company_subscriptions.signup_offer_key: which offer a company's trial was
--    started under. Null for everyone else. A seat is a row with this set, so
--    the count on the website is a count of real companies, never a typed-in
--    number.
--
-- 3. bootstrap_company_for_new_user: when a NEW company is given a trial and
--    an offer is open with a seat left, the trial runs for the offer's months
--    instead of 14 days and the seat is recorded. Everything else is carried
--    over from migration 201 unchanged: the same user still gets their
--    existing company back, one trial per inbox still applies (an inbox that
--    already trialed gets no trial and takes no seat), `on conflict do
--    nothing` stays, and no existing row is touched.
--
--    What a seat is worth is decided here and nowhere else. The page can be a
--    few minutes behind the count; the database cannot hand out seat 26.
--
-- 4. signup_offer_status(): the open offer and how many seats are taken.
--    SECURITY DEFINER because the visitor reading it is signed out; it returns
--    one row of counts and dates and nothing about any company.
--
-- Nothing is backfilled. Companies that signed up before this ran keep the
-- trial they were given. (Giving an existing company a founding seat is a
-- decision for the owner: it changes what that customer is billed.)

-- ===================== OFFERS =====================

create table if not exists public.signup_offers (
  offer_key text primary key,
  label text not null,
  free_months integer not null,
  seats_total integer not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint signup_offers_free_months_check check (free_months between 1 and 12),
  constraint signup_offers_seats_total_check check (seats_total > 0),
  constraint signup_offers_window_check check (ends_at > starts_at)
);

comment on table public.signup_offers is
  'Sign-up offers that lengthen the free trial for a limited number of new companies (migration 228). Read only by bootstrap_company_for_new_user and signup_offer_status.';

alter table public.signup_offers enable row level security;

revoke all on table public.signup_offers from public;
revoke all on table public.signup_offers from anon;
revoke all on table public.signup_offers from authenticated;
grant all on table public.signup_offers to service_role;

insert into public.signup_offers (offer_key, label, free_months, seats_total, starts_at, ends_at)
values (
  'founding-2026',
  'Founding shops',
  6,
  25,
  now(),
  timestamptz '2027-01-01 00:00:00 America/Denver'
)
on conflict (offer_key) do nothing;

-- ===================== THE SEAT MARKER =====================

alter table public.company_subscriptions
  add column if not exists signup_offer_key text
  references public.signup_offers (offer_key);

comment on column public.company_subscriptions.signup_offer_key is
  'The sign-up offer this company''s trial was started under (migration 228). Null when the company got the standard trial or none. One row with this set is one seat of that offer.';

create index if not exists company_subscriptions_signup_offer_key_idx
  on public.company_subscriptions (signup_offer_key)
  where signup_offer_key is not null;

-- ===================== BOOTSTRAP =====================

create or replace function public.bootstrap_company_for_new_user(
  p_company_name text,
  p_trade text default null
)
returns uuid
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user_id uuid := auth.uid();
  v_email text;
  v_full_name text;
  v_company_id uuid;
  v_slug_base text;
  v_slug text;
  v_trade text := null;
  v_created_new_company boolean := false;
  v_trial_already_used boolean := false;
  v_offer_key text := null;
  v_offer_months integer := null;
  v_offer_seats integer := null;
  v_offer_taken integer := 0;
  v_trial_ends_at timestamptz := now() + interval '14 days';
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_company_name is null or length(trim(p_company_name)) = 0 then
    raise exception 'Company name is required';
  end if;

  if p_trade is not null and length(trim(p_trade)) > 0 then
    v_trade := lower(trim(p_trade));

    if v_trade not in (
      'hvac',
      'plumbing',
      'electrical',
      'roofing',
      'landscaping',
      'general_contracting',
      'appliance_repair',
      'garage_door',
      'cleaning',
      'other'
    ) then
      raise exception 'Invalid trade selection';
    end if;
  end if;

  select
    coalesce(u.email, ''),
    nullif(trim(u.raw_user_meta_data->>'full_name'), '')
  into v_email, v_full_name
  from auth.users u
  where u.id = v_user_id;

  insert into public.profiles (id, email, full_name)
  values (v_user_id, v_email, v_full_name)
  on conflict (id) do update set
    email = excluded.email,
    full_name = coalesce(public.profiles.full_name, excluded.full_name);

  select cm.company_id
  into v_company_id
  from public.company_memberships cm
  where cm.user_id = v_user_id
    and cm.role = 'owner'
    and cm.status = 'active'
  order by cm.created_at asc
  limit 1;

  if v_company_id is null then
    -- One trial per inbox: has this address, in any spelling, already owned a
    -- company that was given a trial? Decided before the new company exists,
    -- so the new row can never match itself.
    if length(v_email) > 0 then
      select exists (
        select 1
        from auth.users u
        join public.company_memberships cm
          on cm.user_id = u.id
         and cm.role = 'owner'
        join public.company_subscriptions cs
          on cs.company_id = cm.company_id
        where cs.trial_ends_at is not null
          and u.email is not null
          and public.normalize_trial_email(u.email) = public.normalize_trial_email(v_email)
      )
      into v_trial_already_used;
    end if;

    v_slug_base := lower(regexp_replace(trim(p_company_name), '[^a-zA-Z0-9]+', '-', 'g'));
    v_slug_base := trim(both '-' from v_slug_base);

    if length(v_slug_base) = 0 then
      v_slug_base := 'company';
    end if;

    v_slug := v_slug_base || '-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);

    insert into public.companies (name, slug, trade)
    values (trim(p_company_name), v_slug, v_trade)
    returning id into v_company_id;

    insert into public.company_memberships (
      company_id,
      user_id,
      role,
      status,
      joined_at
    )
    values (
      v_company_id,
      v_user_id,
      'owner',
      'active',
      now()
    );

    v_created_new_company := true;
  end if;

  update public.profiles
  set default_company_id = v_company_id
  where id = v_user_id;

  if v_created_new_company then
    if v_trial_already_used then
      insert into public.company_subscriptions (
        company_id,
        plan_key,
        status,
        trial_starts_at,
        trial_ends_at,
        access_grant,
        trial_withheld_reason
      )
      values (
        v_company_id,
        'starter',
        'incomplete',
        null,
        null,
        'none',
        'email_already_trialed'
      )
      on conflict (company_id) do nothing;
    else
      -- A sign-up offer that is open right now (migration 228). At most one
      -- row's window contains now(); with none open this whole block is one
      -- indexed lookup and the company gets the standard 14 days.
      select o.offer_key, o.free_months, o.seats_total
      into v_offer_key, v_offer_months, v_offer_seats
      from public.signup_offers o
      where now() >= o.starts_at
        and now() < o.ends_at
      order by o.starts_at desc
      limit 1;

      if v_offer_key is not null then
        -- Seats are counted and taken one sign-up at a time. The lock is held
        -- to the end of this transaction, so two companies signing up in the
        -- same second cannot both be given the last seat.
        perform pg_advisory_xact_lock(hashtextextended('signup_offer:' || v_offer_key, 0));

        select count(*)::integer
        into v_offer_taken
        from public.company_subscriptions cs
        where cs.signup_offer_key = v_offer_key;

        if v_offer_taken < v_offer_seats then
          v_trial_ends_at := now() + make_interval(months => v_offer_months);
        else
          v_offer_key := null;
        end if;
      end if;

      insert into public.company_subscriptions (
        company_id,
        plan_key,
        status,
        trial_starts_at,
        trial_ends_at,
        access_grant,
        signup_offer_key
      )
      values (
        v_company_id,
        'starter',
        'trialing',
        now(),
        v_trial_ends_at,
        'none',
        v_offer_key
      )
      on conflict (company_id) do nothing;
    end if;
  end if;

  return v_company_id;
end;
$$;

comment on function public.bootstrap_company_for_new_user(text, text) is
  'Creates a company + owner membership for a new user. New companies start a 14-day card-free trial (status=trialing, access_grant=none), or the months of an open sign-up offer while it has seats left, recorded in signup_offer_key (migration 228). If the owner''s normalized email already owned a trialed company the row is seeded status=incomplete with trial_withheld_reason=email_already_trialed and takes no seat (one trial per inbox, migration 201). Stripe Checkout converts the trial when a payment method is added. Existing rows are not modified.';

revoke all on function public.bootstrap_company_for_new_user(text, text) from public;
grant execute on function public.bootstrap_company_for_new_user(text, text) to authenticated;

-- ===================== WHAT THE WEBSITE READS =====================

create or replace function public.signup_offer_status()
returns table (
  offer_key text,
  free_months integer,
  seats_total integer,
  seats_taken integer,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select
    o.offer_key,
    o.free_months,
    o.seats_total,
    (
      select count(*)::integer
      from public.company_subscriptions cs
      where cs.signup_offer_key = o.offer_key
    ) as seats_taken,
    o.ends_at
  from public.signup_offers o
  where now() >= o.starts_at
    and now() < o.ends_at
  order by o.starts_at desc
  limit 1;
$$;

comment on function public.signup_offer_status() is
  'The sign-up offer whose window contains now(), with the number of seats taken (a count of company_subscriptions rows). No row when none is open. Read by the public website, signed out (migration 228).';

revoke all on function public.signup_offer_status() from public;
grant execute on function public.signup_offer_status() to anon;
grant execute on function public.signup_offer_status() to authenticated;
grant execute on function public.signup_offer_status() to service_role;

-- So the REST layer serves the new function without waiting for its own refresh.
notify pgrst, 'reload schema';
