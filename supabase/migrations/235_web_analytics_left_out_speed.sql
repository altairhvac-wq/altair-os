-- 235: the website traffic figures load again (owner 2026-12-30: the Analytics page said "Website tracking is not
-- switched on yet ... (57014)" and "canceling statement due to statement timeout").
--
-- ==================== WHAT WAS WRONG ====================
-- web_analytics_left_out (227) finds link checkers by looking for two never-seen browsers that open the same page
-- within 2 seconds. It did that by comparing every new browser with every other new browser on that page, so its time
-- grew with the square of the traffic. Every traffic figure calls it, and the page stopped finishing in time.
--
-- ==================== WHAT THIS CHANGES ====================
-- The same rule, read a cheaper way: sort the new browsers by page and time and look only at the one before and the
-- one after. first_pv holds one row per browser, so a neighbour is always a different browser, and if any browser is
-- within 2 seconds the nearest neighbour is too. The rows returned are the same as before.
--
-- Nothing is deleted or rewritten. Idempotent: safe to run twice. Service role only, as before.
-- Rollback: re-run section 2 of 227.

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
  neighbours as (
    select f.visitor_hash, f.occurred_at,
      lag(f.occurred_at) over w as before_at,
      lead(f.occurred_at) over w as after_at
    from fresh f
    window w as (partition by f.path order by f.occurred_at)
  ),
  -- Two never-seen browsers opening the same page within 2 seconds: a link checker or a preview scanner opening
  -- each link twice. People do not arrive in pairs like that.
  pairs as (
    select n.visitor_hash
    from neighbours n
    where n.before_at >= n.occurred_at - interval '2 seconds'
       or n.after_at <= n.occurred_at + interval '2 seconds'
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
