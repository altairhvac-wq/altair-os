-- Migration 233: the founding offer runs to March 31, 2027.
--
-- Owner, 2026-12-20: "we can extend the promotion to new companies that join",
-- then chose "Until March 31". One seat of 25 was taken when this was written.
-- Same offer (6 months free, first 25 companies); only the last day moves
-- from December 31, 2026 to March 31, 2027, midnight Mountain time.
--
-- Data only: no table, function, policy or grant changes. Every page, the
-- countdown, the terms and the sign-up check read `ends_at` from this row
-- through signup_offer_status() and bootstrap_company_for_new_user (228), so
-- nothing else needs to change.
--
-- Safe to run more than once: it only ever moves the end later, never earlier,
-- and does nothing once the end is already March 31 or later.
--
-- To close the offer early instead (owner's call):
--   update public.signup_offers set ends_at = now() where offer_key = 'founding-2026';

update public.signup_offers
set ends_at = timestamptz '2027-04-01 00:00:00 America/Denver'
where offer_key = 'founding-2026'
  and ends_at < timestamptz '2027-04-01 00:00:00 America/Denver';

-- Check (expected: ends_at = 2027-04-01 06:00:00+00, i.e. midnight Mountain daylight time):
select offer_key, free_months, seats_total, ends_at
from public.signup_offers
where offer_key = 'founding-2026';
