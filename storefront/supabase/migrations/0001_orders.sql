-- EMARK commerce core — orders & quotes.
-- Applied to project iukeblxruvhjlmaggyle (eu-west-1) on 2026-07-29.
--
-- Shape matches src/lib/store.ts: a typed spine for querying (id, kind, status,
-- email, subtotal, created_at) plus the full OrderRecord as JSONB so the record
-- stays faithful to what the customer actually submitted, even as the app's
-- types evolve.

create table if not exists public.orders (
  id          text primary key,
  kind        text        not null check (kind in ('order', 'quote')),
  status      text        not null,
  email       text        not null,
  subtotal    integer     not null default 0 check (subtotal >= 0),
  data        jsonb       not null,
  created_at  timestamptz not null default now()
);

create index if not exists orders_email_idx on public.orders (email, created_at desc);
create index if not exists orders_kind_idx  on public.orders (kind, created_at desc);

-- The Data API is internet-facing and the publishable key is, by design, public.
-- RLS on with zero policies means anon/publishable traffic can read and write
-- nothing at all; only the server's secret key (which bypasses RLS) gets through.
-- Customer order history is served by our own authenticated route, not by
-- PostgREST directly — so no policy is needed here, and adding one would widen
-- access rather than enable a feature.
alter table public.orders enable row level security;
