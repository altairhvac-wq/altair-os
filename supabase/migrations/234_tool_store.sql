-- Migration 234: the tool store (Platform > Tool store, public page /tools).
--
-- ============================ WHAT THIS IS ============================
-- /tools lists HVAC tools and links to the shops that sell them. What each
-- tool is (its facts and our reasons) lives in code. These three tables hold
-- the parts the founder changes without a deploy:
--
--   platform_store_settings   one row: the Amazon Associates tracking ID.
--                             Null until Amazon issues one; until then every
--                             link is a plain link that earns nothing.
--   platform_store_listings   one row per tool that was changed: hidden or
--                             shown, and the founder's own words or shelf.
--                             A tool with no row is shown as the code has it.
--   platform_store_links      where a tool can be bought: one link per tool
--                             per shop.
--
-- No prices, stock or orders are kept: Altair sells none of these itself.
-- fulfillment, program and relationship are separate columns so that a later
-- direct sale or a paid placement never has to be guessed from another field.
--
-- ============================ WHO CAN READ IT ============================
-- Nobody but the server. The public page is built on the server from these
-- rows, so: RLS on, no policy, nothing granted to anon or authenticated.
--
-- The site works before this runs: with no tables, every tool is shown with
-- its plain links.
--
-- Safe to run twice.

create table if not exists public.platform_store_settings (
  id boolean primary key default true,
  amazon_tag text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),

  constraint platform_store_settings_one_row check (id),
  constraint platform_store_settings_tag_shape
    check (amazon_tag is null or amazon_tag ~* '^[a-z0-9][a-z0-9-]{1,60}-20$')
);

create table if not exists public.platform_store_listings (
  slug text primary key,
  enabled boolean not null default true,
  best_for text,
  category text,
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),

  constraint platform_store_listings_slug_shape check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  constraint platform_store_listings_best_for_len
    check (best_for is null or char_length(btrim(best_for)) between 1 and 160),
  constraint platform_store_listings_category_check
    check (category is null or category in ('meters', 'refrigerant', 'vacuum', 'airflow', 'hand', 'install', 'bags'))
);

create table if not exists public.platform_store_links (
  slug text not null,
  retailer text not null,
  url text not null,
  enabled boolean not null default true,
  fulfillment text not null default 'retailer',
  program text not null default 'none',
  relationship text not null default 'independent',
  updated_by uuid references public.profiles (id) on delete set null,
  updated_at timestamptz not null default now(),

  primary key (slug, retailer),
  constraint platform_store_links_slug_shape check (slug ~ '^[a-z0-9][a-z0-9-]{1,63}$'),
  constraint platform_store_links_retailer_shape check (retailer ~ '^[a-z0-9]{2,24}$'),
  constraint platform_store_links_url_shape check (url like 'https://%' and char_length(url) <= 600),
  constraint platform_store_links_fulfillment_check check (fulfillment in ('retailer', 'dropship', 'altair')),
  constraint platform_store_links_program_check check (program in ('none', 'active')),
  constraint platform_store_links_relationship_check check (relationship in ('independent', 'affiliate', 'sponsored')),
  -- A link that earns has to be told to the reader as one.
  constraint platform_store_links_earning_is_disclosed check (program = 'none' or relationship <> 'independent')
);

comment on table public.platform_store_settings is
  'Tool store (migration 234): the Amazon tracking ID. Platform only: service role, after a platform admin check.';
comment on table public.platform_store_listings is
  'Tool store (migration 234): tools the founder hid or reworded. Platform only: service role, after a platform admin check.';
comment on table public.platform_store_links is
  'Tool store (migration 234): where a tool can be bought, one link per shop. Platform only: service role, after a platform admin check.';

drop trigger if exists platform_store_settings_set_updated_at on public.platform_store_settings;
create trigger platform_store_settings_set_updated_at
  before update on public.platform_store_settings
  for each row execute function public.set_updated_at();

drop trigger if exists platform_store_listings_set_updated_at on public.platform_store_listings;
create trigger platform_store_listings_set_updated_at
  before update on public.platform_store_listings
  for each row execute function public.set_updated_at();

drop trigger if exists platform_store_links_set_updated_at on public.platform_store_links;
create trigger platform_store_links_set_updated_at
  before update on public.platform_store_links
  for each row execute function public.set_updated_at();

alter table public.platform_store_settings enable row level security;
alter table public.platform_store_listings enable row level security;
alter table public.platform_store_links enable row level security;

-- RLS on with no policy, and every privilege taken away from the session
-- roles: no customer, and no signed-in session of any kind, reads a row.
revoke all on table public.platform_store_settings from public;
revoke all on table public.platform_store_settings from anon;
revoke all on table public.platform_store_settings from authenticated;
grant all on table public.platform_store_settings to service_role;

revoke all on table public.platform_store_listings from public;
revoke all on table public.platform_store_listings from anon;
revoke all on table public.platform_store_listings from authenticated;
grant all on table public.platform_store_listings to service_role;

revoke all on table public.platform_store_links from public;
revoke all on table public.platform_store_links from anon;
revoke all on table public.platform_store_links from authenticated;
grant all on table public.platform_store_links to service_role;
