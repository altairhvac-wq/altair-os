-- Migration 230: office staff can see who their coworkers are.
--
-- WHAT WAS WRONG
--   An office staff member could read only their own row in
--   company_memberships. The policy that lets a member read a coworker's
--   profile (migration 032) looks the coworker up in company_memberships, so
--   with no membership row visible there was no profile visible either.
--   Every screen that names a person showed a placeholder to office staff:
--   "Team member" in the shift history and on a job's technician, and
--   "Assigned" with a question mark on the dashboard's job list. This is the
--   role that reviews hours and bills finished work, so it needs the names.
--
--   Migration 071 created "office staff can view company memberships" for
--   this reason. The policy is not present on a restored copy of the
--   production database, so it was lost or never applied. This migration puts
--   a narrower one in place and removes the old name if it exists, so a
--   database that does have the 071 policy ends up the same as one that
--   does not.
--
-- WHAT OFFICE STAFF CAN READ AFTER THIS
--   The same rows a dispatcher can (migration 041): active members of their
--   own company who have signed in, not customer-portal rows. Not pending
--   invitations and not suspended members.
--
-- WHAT THIS DOES NOT CHANGE
--   No write access. Inviting, removing and changing roles stay with owners
--   and admins. No table, column, function or data is changed.

drop policy if exists "office staff can view company memberships"
  on public.company_memberships;

drop policy if exists "office staff can view active memberships"
  on public.company_memberships;

create policy "office staff can view active memberships"
on public.company_memberships
for select
to authenticated
using (
  public.has_company_role(
    company_id,
    array['office_staff']::public.company_role[]
  )
  and status = 'active'
  and user_id is not null
  and role <> 'customer'::public.company_role
);
