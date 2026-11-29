-- 227: website analytics you can trust (owner 2026-11-29: "95 visits today", "0 time spent", "I don't trust the cards").
--
-- ==================== WHAT WAS WRONG (checked against the production rows, read-only) ====================
-- * Automated visits were counted as people. On 2026-11-29 between 10:30 and 12:54 UTC (3:30-5:54 AM Denver) a link
--   check opened every tracked campaign link (w1-labor-rate, w2-invoices, w3-network, every utm_content) roughly one a
--   minute, often two or three at the same second, each in a brand-new browser that stayed 4 to 7 seconds: 93 of the
--   day's 95 "visitors". Smaller runs of the same shape (each tracked link arriving twice within a second from two
--   never-seen browsers) appear on every posting day since 2026-10-27. The 10-minute new-browser limit (30 per address)
--   never tripped because the run was slower than that.
-- * "Time on site" was the median over ALL visits, and a visit that never reported its visible time counted as
--   0 seconds. Only 57 of 337 visits in the last 30 days ever reported a time (the time report started 2026-11-25), so
--   the median was 0.
-- * The funnel's "Website visit" step counted every anonymous event, including customers opening estimate and
--   invoice links and sign-in pages, while every other figure left those out.
-- * Campaign rows had no utm_content, so the weekly posts (reel-mon, company-tue, ...) could not be told apart.
--
-- ==================== WHAT THIS CHANGES ====================
-- 1. web_analytics_internal_visitors also holds browsers left out as automated (reason 'automated'). The collect route
--    marks a browser that way when its address opens too many never-seen browsers (see public-rate-limit.ts).
-- 2. web_analytics_left_out(p_lo, p_to): every browser left out of the figures and why - the owner's (marked), automated
--    (marked), or automated because it arrived as a pair: two never-seen browsers whose first page is the same page
--    within 2 seconds of each other. Computed from the rows, so it applies to past data without changing any of it.
-- 3. The 2026-11-29 link-check run above is marked automated, one time (visitors whose first event falls in that window).
-- 4. platform_web_analytics_summary: leaves all of the above out; visits and people for today, yesterday, 7 and 30 days
--    with the period before; time on site only over visits that reported a time (and says how many did); campaign rows
--    per utm_content with engaged visits and signup starts; the funnel's first step uses the same website definition as
--    everything else; `excluded` says how much was left out for each reason.
-- 5. platform_web_analytics_engagement (what visitors did) leaves automated browsers out too.
--
-- Nothing is deleted from web_analytics_events. Idempotent: safe to run twice. Service role only, like 206/209/217.
-- Rollback: re-run 217's two functions, drop web_analytics_left_out, delete reason 'automated' rows and restore 206's
-- reason check.

-- ---------------------------------------------------------------- 1. 'automated' reason
alter table public.web_analytics_internal_visitors
  drop constraint if exists web_analytics_internal_visitors_reason_check;

alter table public.web_analytics_internal_visitors
  add constraint web_analytics_internal_visitors_reason_check
  check (reason in ('platform_admin', 'internal_account', 'manual', 'automated'));

comment on table public.web_analytics_internal_visitors is
  'Browsers left out of the website figures (HMAC of the analytics browser id): the owner''s own (platform_admin, internal_account, manual) or automated (227). Service role only.';

-- ---------------------------------------------------------------- 2. who is left out
create or replace function public.web_analytics_left_out(p_lo timestamptz, p_to timestamptz)
returns table (visitor_hash text, reason text)
language sql
stable
set search_path = public, pg_temp
as $fn$
  with marked as (
    select m.visitor_hash,
      case when m.reason = 'automated' then 'automated' else 'owner' end as reason
    from public.web_analytics_internal_visitors m
  ),
  -- Each browser's first page ever, for browsers first seen in the window.
  first_pv as (
    select distinct on (e.visitor_hash) e.visitor_hash, e.occurred_at, e.path
    from public.web_analytics_events e
    where e.event_name = 'pageview'
      and e.user_id is null
      and e.occurred_at < p_to
    order by e.visitor_hash, e.occurred_at
  ),
  fresh as (
    select * from first_pv where occurred_at >= p_lo - interval '1 minute'
  ),
  -- Two never-seen browsers opening the same page within 2 seconds: a link checker or a preview scanner opening
  -- each link twice. People do not arrive in pairs like that.
  pairs as (
    select a.visitor_hash
    from fresh a
    where exists (
      select 1 from fresh b
      where b.visitor_hash <> a.visitor_hash
        and b.path = a.path
        and b.occurred_at between a.occurred_at - interval '2 seconds' and a.occurred_at + interval '2 seconds'
    )
  )
  select visitor_hash, reason from marked
  union all
  select p.visitor_hash, 'automated' from pairs p
  where not exists (select 1 from marked m where m.visitor_hash = p.visitor_hash);
$fn$;

revoke all on function public.web_analytics_left_out(timestamptz, timestamptz) from public;
revoke all on function public.web_analytics_left_out(timestamptz, timestamptz) from anon;
revoke all on function public.web_analytics_left_out(timestamptz, timestamptz) from authenticated;
grant execute on function public.web_analytics_left_out(timestamptz, timestamptz) to service_role;

-- ---------------------------------------------------------------- 3. the 2026-11-29 link-check run
insert into public.web_analytics_internal_visitors (visitor_hash, reason)
select f.visitor_hash, 'automated'
from (
  select visitor_hash, min(occurred_at) as first_at
  from public.web_analytics_events
  where user_id is null
  group by visitor_hash
) f
where f.first_at >= '2026-11-29 10:30:00+00'
  and f.first_at < '2026-11-29 12:54:00+00'
  and char_length(f.visitor_hash) between 16 and 128
on conflict (visitor_hash) do nothing;

-- ---------------------------------------------------------------- 4. summary
create or replace function public.platform_web_analytics_summary(
  p_from timestamptz,
  p_to timestamptz,
  p_tz text default 'UTC'
)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  with bounds as (
    select
      -- Far enough back for the selected range, the period before it and the 30-day window before the last 30 days.
      least(p_from - (p_to - p_from), p_to - interval '60 days') as lo,
      (date_trunc('day', p_to at time zone p_tz) at time zone p_tz) as today_start,
      ((date_trunc('day', p_to at time zone p_tz) - interval '1 day') at time zone p_tz) as yesterday_start
  ),
  left_out as (
    select l.visitor_hash, l.reason from bounds b, public.web_analytics_left_out(b.lo, p_to) l
  ),
  ev_all as (
    select e.*
    from public.web_analytics_events e, bounds b
    where e.occurred_at >= b.lo
      and e.occurred_at < p_to
  ),
  -- Everything not left out, any page (signup_completed lives here).
  ev_wide as (
    select * from ev_all a
    where not exists (select 1 from left_out l where l.visitor_hash = a.visitor_hash)
  ),
  -- Public website pages only (217): no estimate/invoice links, sign-in, setup or technician screens, no signed-in use.
  pub_wide as (
    select * from ev_wide
    where user_id is null
      and public.web_analytics_is_site_path(path)
  ),
  ev as (select * from ev_wide where occurred_at >= p_from),
  pub as (select * from pub_wide where occurred_at >= p_from),
  first_touch as (
    select distinct on (visitor_hash)
      visitor_hash, channel, device, referrer_host,
      utm_source, utm_medium, utm_campaign, utm_content
    from pub
    order by visitor_hash, occurred_at
  ),
  signups as (
    select distinct visitor_hash from ev where event_name = 'signup_completed'
  ),
  sess as (
    select
      session_hash,
      min(visitor_hash) as visitor_hash,
      min(occurred_at) as started_at,
      max(occurred_at) as ended_at,
      count(*) filter (where event_name = 'pageview') as pages,
      coalesce(sum(engaged_ms) filter (where event_name = 'page_engaged'), 0) / 1000.0 as engaged_seconds,
      count(*) filter (where event_name not in ('pageview', 'page_engaged', 'signup_completed')) as actions,
      coalesce(array_agg(path order by occurred_at) filter (where event_name = 'pageview'), array[]::text[]) as paths,
      (array_agg(channel order by occurred_at))[1] as channel,
      (array_agg(referrer_host order by occurred_at))[1] as referrer_host,
      (array_agg(utm_source order by occurred_at))[1] as utm_source,
      (array_agg(utm_medium order by occurred_at))[1] as utm_medium,
      (array_agg(utm_campaign order by occurred_at))[1] as utm_campaign,
      (array_agg(utm_content order by occurred_at))[1] as utm_content,
      (array_agg(device order by occurred_at))[1] as device,
      bool_or(event_name = 'signup_started') as signup_started
    from pub
    where session_hash is not null
    group by session_hash
  ),
  -- signup_completed is recorded by the server on the signup page; join it to the visit by session.
  sess_signup as (
    select distinct session_hash from ev where event_name = 'signup_completed' and session_hash is not null
  ),
  sess_t as (
    select s.*,
      (ss.session_hash is not null) as signup_completed,
      -- Seconds the pages were on screen, only when the browser reported it (217). Null = not measured, never 0.
      case when s.engaged_seconds > 0 then s.engaged_seconds end as timed_seconds,
      (s.pages > 1 or s.actions > 0 or ss.session_hash is not null
        or greatest(s.engaged_seconds, extract(epoch from s.ended_at - s.started_at)) >= 10) as engaged
    from sess s
    left join sess_signup ss on ss.session_hash = s.session_hash
    where s.pages > 0
  ),
  visitor_history as (
    select e.visitor_hash, min(e.occurred_at) as first_seen_at
    from public.web_analytics_events e
    where e.occurred_at < p_to
      and e.user_id is null
      and e.visitor_hash in (select visitor_hash from pub)
    group by e.visitor_hash
  ),
  visitor_returns as (
    select h.visitor_hash,
      bool_or(s.started_at >= h.first_seen_at + interval '30 minutes') as returned
    from visitor_history h
    join sess_t s on s.visitor_hash = h.visitor_hash
    group by h.visitor_hash
  ),
  days as (
    select generate_series(
      (p_from at time zone p_tz)::date,
      ((p_to - interval '1 microsecond') at time zone p_tz)::date,
      interval '1 day'
    )::date as day
  ),
  -- People (browsers) and visits that opened at least one website page, per window.
  pv_wide as (
    select visitor_hash, session_hash, occurred_at from pub_wide where event_name = 'pageview'
  )
  select jsonb_build_object(
    'version', 227,
    'tracking_since', (select min(occurred_at) from public.web_analytics_events),
    'last_event_at', (select max(occurred_at) from public.web_analytics_events),
    'time_on_site_since', (select min(occurred_at) from public.web_analytics_events where event_name = 'page_engaged'),
    'totals', (
      select jsonb_build_object(
        'pageviews', count(*) filter (where event_name = 'pageview'),
        'visitors', count(distinct visitor_hash) filter (where event_name = 'pageview'),
        'sessions', count(distinct session_hash) filter (where event_name = 'pageview')
      )
      from pub
    ),
    'windows', (
      select jsonb_build_object(
        'today', count(distinct w.visitor_hash) filter (where w.occurred_at >= b.today_start),
        'today_visits', count(distinct w.session_hash) filter (where w.occurred_at >= b.today_start),
        'yesterday', count(distinct w.visitor_hash) filter (where w.occurred_at >= b.yesterday_start and w.occurred_at < b.today_start),
        'yesterday_visits', count(distinct w.session_hash) filter (where w.occurred_at >= b.yesterday_start and w.occurred_at < b.today_start),
        'last_7_days', count(distinct w.visitor_hash) filter (where w.occurred_at >= p_to - interval '7 days'),
        'last_7_days_visits', count(distinct w.session_hash) filter (where w.occurred_at >= p_to - interval '7 days'),
        'previous_7_days', count(distinct w.visitor_hash) filter (where w.occurred_at >= p_to - interval '14 days' and w.occurred_at < p_to - interval '7 days'),
        'previous_7_days_visits', count(distinct w.session_hash) filter (where w.occurred_at >= p_to - interval '14 days' and w.occurred_at < p_to - interval '7 days'),
        'last_30_days', count(distinct w.visitor_hash) filter (where w.occurred_at >= p_to - interval '30 days'),
        'last_30_days_visits', count(distinct w.session_hash) filter (where w.occurred_at >= p_to - interval '30 days'),
        'previous_30_days', count(distinct w.visitor_hash) filter (where w.occurred_at >= p_to - interval '60 days' and w.occurred_at < p_to - interval '30 days'),
        'previous_30_days_visits', count(distinct w.session_hash) filter (where w.occurred_at >= p_to - interval '60 days' and w.occurred_at < p_to - interval '30 days')
      )
      from pv_wide w, bounds b
    ),
    'daily', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'day', to_char(d.day, 'YYYY-MM-DD'),
        'pageviews', coalesce(x.pageviews, 0),
        'visitors', coalesce(x.visitors, 0),
        'sessions', coalesce(x.sessions, 0)
      ) order by d.day), '[]'::jsonb)
      from days d
      left join (
        select (occurred_at at time zone p_tz)::date as day,
          count(*) as pageviews,
          count(distinct visitor_hash) as visitors,
          count(distinct session_hash) as sessions
        from pub
        where event_name = 'pageview'
        group by 1
      ) x on x.day = d.day
    ),
    'top_pages', (
      select coalesce(jsonb_agg(t order by t.pageviews desc), '[]'::jsonb)
      from (
        select path, count(*) as pageviews, count(distinct visitor_hash) as visitors
        from pub
        where event_name = 'pageview'
        group by path
        order by count(*) desc
        limit 20
      ) t
    ),
    'referrers', (
      select coalesce(jsonb_agg(t order by t.visitors desc), '[]'::jsonb)
      from (
        select referrer_host as host, count(*) as visitors
        from first_touch
        where referrer_host is not null and channel not in ('internal', 'direct')
        group by referrer_host
        order by count(*) desc
        limit 15
      ) t
    ),
    'channels', (
      select coalesce(jsonb_agg(t order by t.visitors desc), '[]'::jsonb)
      from (select channel, count(*) as visitors from first_touch group by channel) t
    ),
    'devices', (
      select coalesce(jsonb_agg(t order by t.visitors desc), '[]'::jsonb)
      from (select device, count(*) as visitors from first_touch group by device) t
    ),
    'returning', (
      select jsonb_build_object(
        'returning_visitors', count(*) filter (where r.returned),
        'new_visitors', count(*) filter (where not r.returned),
        'unknown_visitors', 0
      )
      from visitor_returns r
    ),
    -- Visitor-level (first visit in the period), kept for the 217 page.
    'campaigns', (
      select coalesce(jsonb_agg(t order by t.visitors desc), '[]'::jsonb)
      from (
        select f.utm_source as source, f.utm_medium as medium, f.utm_campaign as campaign,
          count(*) as visitors,
          count(*) filter (where s.visitor_hash is not null) as signups
        from first_touch f
        left join signups s on s.visitor_hash = f.visitor_hash
        where f.utm_source is not null or f.utm_campaign is not null
        group by f.utm_source, f.utm_medium, f.utm_campaign
        order by count(*) desc
        limit 25
      ) t
    ),
    -- Visit-level, one row per tracked link (227): the visit's own utm tags, so a person who came from two posts
    -- counts for both posts.
    'campaign_links', (
      select coalesce(jsonb_agg(t order by t.campaign nulls last, t.visits desc), '[]'::jsonb)
      from (
        select s.utm_campaign as campaign, s.utm_source as source, s.utm_medium as medium, s.utm_content as content,
          count(*) as visits,
          count(distinct s.visitor_hash) as visitors,
          count(*) filter (where s.engaged) as engaged_visits,
          count(*) filter (where s.signup_started) as signup_starts,
          count(*) filter (where s.signup_completed) as signups,
          round(sum(s.timed_seconds)::numeric, 0) as timed_seconds_total,
          count(s.timed_seconds) as timed_visits
        from sess_t s
        where s.utm_source is not null or s.utm_campaign is not null
        group by s.utm_campaign, s.utm_source, s.utm_medium, s.utm_content
        order by count(*) desc
        limit 80
      ) t
    ),
    'funnel', (
      select jsonb_build_object(
        -- Same website definition as every other figure (227; 217 counted estimate links and sign-in pages here).
        'visitors', (select count(distinct visitor_hash) from pub where event_name = 'pageview'),
        'pricing_visitors', count(distinct visitor_hash) filter (where event_name = 'pageview' and path = '/pricing'),
        'signup_page_visitors', count(distinct visitor_hash) filter (where event_name = 'pageview' and path = '/signup'),
        'signup_started_visitors', count(distinct visitor_hash) filter (where event_name = 'signup_started'),
        'signup_completed_visitors', count(distinct visitor_hash) filter (where event_name = 'signup_completed')
      )
      from ev
    ),
    'channel_signups', (
      select coalesce(jsonb_agg(t order by t.signups desc), '[]'::jsonb)
      from (
        select f.channel, count(*) as visitors,
          count(*) filter (where s.visitor_hash is not null) as signups
        from first_touch f
        left join signups s on s.visitor_hash = f.visitor_hash
        group by f.channel
      ) t
    ),
    'excluded', (
      select jsonb_build_object(
        'visitors', count(distinct a.visitor_hash) filter (where a.event_name = 'pageview'),
        'pageviews', count(*) filter (where a.event_name = 'pageview'),
        'owner_visitors', count(distinct a.visitor_hash) filter (where a.event_name = 'pageview' and l.reason = 'owner'),
        'owner_pageviews', count(*) filter (where a.event_name = 'pageview' and l.reason = 'owner'),
        'automated_visitors', count(distinct a.visitor_hash) filter (where a.event_name = 'pageview' and l.reason = 'automated'),
        'automated_pageviews', count(*) filter (where a.event_name = 'pageview' and l.reason = 'automated'),
        'automated_today', count(distinct a.visitor_hash) filter (
          where a.event_name = 'pageview' and l.reason = 'automated' and a.occurred_at >= (select today_start from bounds)),
        'marked_browsers', (select count(*) from public.web_analytics_internal_visitors where reason <> 'automated')
      )
      from ev_all a
      join left_out l on l.visitor_hash = a.visitor_hash
      where a.occurred_at >= p_from
    ),
    'engagement', (
      select jsonb_build_object(
        'sessions', count(*),
        'bounced_sessions', count(*) filter (where not engaged),
        'engaged_sessions', count(*) filter (where engaged),
        'avg_pages', round(avg(pages)::numeric, 2),
        -- Over visits that reported a time only (227). Null when none did: "not measured", never 0.
        'median_seconds', percentile_cont(0.5) within group (order by timed_seconds),
        'avg_seconds', round(avg(timed_seconds)::numeric, 1),
        'total_seconds', round(coalesce(sum(timed_seconds), 0)::numeric, 0),
        'timed_sessions', count(timed_seconds)
      )
      from sess_t
    ),
    'landing_pages', (
      select coalesce(jsonb_agg(t order by t.sessions desc), '[]'::jsonb)
      from (
        select paths[1] as path,
          count(*) as sessions,
          count(*) filter (where not engaged) as bounces,
          count(*) filter (where signup_started) as signup_starts,
          count(*) filter (where signup_completed) as signups
        from sess_t
        group by paths[1]
        order by count(*) desc
        limit 15
      ) t
    ),
    'exit_pages', (
      select coalesce(jsonb_agg(t order by t.sessions desc), '[]'::jsonb)
      from (
        select paths[array_length(paths, 1)] as path, count(*) as sessions
        from sess_t
        where pages > 1
        group by 1
        order by count(*) desc
        limit 15
      ) t
    ),
    'hourly', (
      select coalesce(jsonb_agg(jsonb_build_object('hour', h.hour, 'visitors', coalesce(x.visitors, 0)) order by h.hour), '[]'::jsonb)
      from generate_series(0, 23) as h(hour)
      left join (
        select extract(hour from occurred_at at time zone p_tz)::int as hour, count(distinct visitor_hash) as visitors
        from pub
        where event_name = 'pageview'
        group by 1
      ) x on x.hour = h.hour
    ),
    'recent_sessions', (
      select coalesce(jsonb_agg(t order by t.started_at desc), '[]'::jsonb)
      from (
        select s.started_at, s.channel, s.referrer_host, s.utm_source, s.utm_medium, s.utm_campaign, s.utm_content, s.device,
          (s.started_at >= h.first_seen_at + interval '30 minutes') as is_returning,
          s.pages,
          -- Null when the browser never reported its visible time (227; was first-to-last event, usually 0).
          round(s.timed_seconds::numeric, 0) as seconds,
          s.paths[1:15] as paths,
          s.signup_started, s.signup_completed, s.engaged
        from sess_t s
        left join visitor_history h on h.visitor_hash = s.visitor_hash
        order by s.started_at desc
        limit 100
      ) t
    ),
    'app', jsonb_build_object(
      'dau', (
        select count(distinct user_id) from public.web_analytics_events
        where user_id is not null and occurred_at >= p_to - interval '1 day' and occurred_at < p_to
      ),
      'wau', (
        select count(distinct user_id) from public.web_analytics_events
        where user_id is not null and occurred_at >= p_to - interval '7 days' and occurred_at < p_to
      ),
      'mau', (
        select count(distinct user_id) from public.web_analytics_events
        where user_id is not null and occurred_at >= p_to - interval '30 days' and occurred_at < p_to
      ),
      'active_user_ids', (
        select coalesce(jsonb_agg(distinct user_id), '[]'::jsonb)
        from ev where user_id is not null
      ),
      'daily_active_users', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'day', to_char(d.day, 'YYYY-MM-DD'),
          'users', coalesce(x.users, 0)
        ) order by d.day), '[]'::jsonb)
        from days d
        left join (
          select (occurred_at at time zone p_tz)::date as day, count(distinct user_id) as users
          from ev where user_id is not null
          group by 1
        ) x on x.day = d.day
      ),
      'features', (
        select coalesce(jsonb_agg(t order by t.users desc, t.views desc), '[]'::jsonb)
        from (
          select coalesce(nullif(split_part(path, '/', 2), ''), 'home') as area,
            count(distinct user_id) as users,
            count(*) as views
          from ev
          where user_id is not null and event_name = 'pageview'
          group by 1
          order by count(distinct user_id) desc, count(*) desc
          limit 30
        ) t
      )
    )
  );
$$;

-- ---------------------------------------------------------------- 5. what visitors did
create or replace function public.platform_web_analytics_engagement(
  p_from timestamptz,
  p_to timestamptz
)
returns jsonb
language sql
stable
set search_path = public, pg_temp
as $$
  with left_out as (
    select l.visitor_hash from public.web_analytics_left_out(p_from - interval '1 day', p_to) l
  ),
  ev as (
    select e.event_name, e.event_label, e.visitor_hash
    from public.web_analytics_events e
    where e.occurred_at >= p_from
      and e.occurred_at < p_to
      and e.user_id is null
      and e.event_name not in ('pageview', 'page_engaged', 'signup_started', 'signup_completed')
      and not exists (select 1 from left_out l where l.visitor_hash = e.visitor_hash)
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'event', g.event_name,
        'label', g.event_label,
        'events', g.events,
        'visitors', g.visitors
      )
      order by g.events desc, g.event_name, g.event_label
    ),
    '[]'::jsonb
  )
  from (
    select
      event_name,
      coalesce(event_label, '') as event_label,
      count(*) as events,
      count(distinct visitor_hash) as visitors
    from ev
    group by event_name, coalesce(event_label, '')
  ) g;
$$;

revoke all on function public.platform_web_analytics_summary(timestamptz, timestamptz, text) from public;
revoke all on function public.platform_web_analytics_summary(timestamptz, timestamptz, text) from anon;
revoke all on function public.platform_web_analytics_summary(timestamptz, timestamptz, text) from authenticated;
grant execute on function public.platform_web_analytics_summary(timestamptz, timestamptz, text) to service_role;

revoke all on function public.platform_web_analytics_engagement(timestamptz, timestamptz) from public;
revoke all on function public.platform_web_analytics_engagement(timestamptz, timestamptz) from anon;
revoke all on function public.platform_web_analytics_engagement(timestamptz, timestamptz) from authenticated;
grant execute on function public.platform_web_analytics_engagement(timestamptz, timestamptz) to service_role;
