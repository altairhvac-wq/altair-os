-- Migration 231: directory listings for businesses outside the US ("Remote").
--
-- Builds on 210 (the public directory) and 216 (quote requests).
--
-- A business outside the US chooses "Remote" in place of a state. It is
-- stored as the state code 'RM', which already fits the two-letter state rule
-- (directory_listings_state_shape) and is not used by any US state or
-- territory, so no state rule changes here. Remote listings get no state or
-- city pages: those are built per US state in the app.
--
-- What changes:
--   1. A Remote listing's phone may be an international number, stored as
--      "+" and 8 to 15 digits with its country code ("+442079460958"). Every
--      other listing keeps exactly ten US digits.
--   2. A Remote listing has no ZIP code.
--   3. A quote request may leave an international callback number in the
--      same "+" form, so a customer abroad can reach a Remote business.
--
-- Safe to run more than once. No data changes: every existing row already
-- has a ten-digit phone, a US state and a ZIP or none.

alter table public.directory_listings
  drop constraint if exists directory_listings_phone_shape;

alter table public.directory_listings
  add constraint directory_listings_phone_shape
    check (
      phone ~ '^[0-9]{10}$'
      or (state = 'RM' and phone ~ '^\+[1-9][0-9]{7,14}$')
    );

alter table public.directory_listings
  drop constraint if exists directory_listings_remote_no_postal;

alter table public.directory_listings
  add constraint directory_listings_remote_no_postal
    check (state <> 'RM' or postal_code is null);

alter table public.directory_quote_requests
  drop constraint if exists directory_quote_requests_phone_len;

alter table public.directory_quote_requests
  add constraint directory_quote_requests_phone_len
    check (
      sender_phone ~ '^[0-9]{10}$'
      or sender_phone ~ '^\+[1-9][0-9]{7,14}$'
    );
