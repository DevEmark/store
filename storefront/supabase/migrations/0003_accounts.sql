-- EMARK commerce core — trade accounts and price-list approval (spec C4).
--
-- Two problems this closes, both of which cost real money at launch:
--
--   1. Sign-in granted the trade price list to anyone who could receive an
--      email at any address. A consumer with a personal address got business
--      rates. Trade pricing is now something an account has, not something a
--      verified inbox earns.
--
--   2. The trade prices themselves are still the placeholder formula (retail
--      less ~9–15%) carried over from the seed — rates nobody at E-MARK has
--      agreed to. A price list must now be explicitly approved before the
--      storefront will quote from it.
--
-- Default state after this migration: no accounts exist and the trade list is
-- not approved, so every shopper sees retail. That is deliberate — the store
-- undercharges nobody until someone loads the real rates and says so.

alter table public.price_list
  add column if not exists approved boolean not null default false;

comment on column public.price_list.approved is
  'The storefront will only quote from this list when true. Flip it once the real rates are loaded and signed off — see supabase/TRADE-PRICING.md.';

-- Retail is what is on the shelf; it needs no sign-off.
update public.price_list set approved = true where id = 'retail';

create table if not exists public.account (
  id         text primary key,
  name       text not null,
  price_list text not null default 'trade' references public.price_list(id) on update cascade,
  status     text not null default 'pending'
             check (status in ('active', 'pending', 'suspended')),
  terms      text,
  created_at timestamptz not null default now()
);

-- Who may sign in as an account. An entry is either a full address
-- ('buyer@acme.co.zm') or a whole domain ('@acme.co.zm') so a company can be
-- onboarded without listing every employee.
create table if not exists public.account_email (
  email   text primary key,
  account text not null references public.account(id) on update cascade on delete cascade
);

create index if not exists account_email_account_idx on public.account_email (account);

alter table public.account       enable row level security;
alter table public.account_email enable row level security;
