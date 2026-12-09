-- Migration 229: a new company's first job, estimate, invoice and expense are
-- numbered 1001.
--
-- Migration 148 kept the bases the old COUNT(*) formulas happened to use:
-- job 1049, estimate and invoice 1050, expense 1013. They were leftovers from
-- sample data, and a new shop's first job came out as JOB-1049, which reads as
-- if 48 jobs were missing. Every type now starts at 1001.
--
-- WHO THIS CHANGES
--   Only a company that has never allocated a number of that type AND has no
--   existing document of that type. Its first number is 1001.
--
-- WHO THIS DOES NOT CHANGE
--   * A company with a counter row: the counter is authoritative and the base
--     is never read again (allocate_company_document_number, migration 149).
--   * A company with documents but no counter row yet: the seed is
--     greatest(base, highest existing number + 1), so it still continues from
--     its own highest number. A lower base cannot produce a collision.
--
-- This migration replaces one immutable SQL function. It adds no table,
-- changes no data and takes no lock on any table holding customer records.
-- `create or replace` keeps the existing privileges; the grants from
-- migrations 148 and 149 are restated at the end so this file is safe to run
-- on its own: the function is not executable by public, anon or authenticated.

create or replace function public.document_number_base(p_document_type text)
returns bigint
language sql
immutable
set search_path = public, pg_temp
as $$
  select case p_document_type
    when 'job' then 1001::bigint
    when 'estimate' then 1001::bigint
    when 'invoice' then 1001::bigint
    when 'expense' then 1001::bigint
    else null::bigint
  end;
$$;

revoke all on function public.document_number_base(text) from public;
revoke all on function public.document_number_base(text) from anon;
revoke all on function public.document_number_base(text) from authenticated;
grant execute on function public.document_number_base(text) to service_role;

comment on function public.document_number_base(text) is
  'First number a company receives for a document type when it has no counter row and no existing document of that type. 1001 for every type since migration 229. Called only from allocate_company_document_number.';
