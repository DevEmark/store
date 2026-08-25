-- The internal desk: editable website copy, and a record of who changed what.
--
-- Until now every heading on the store was a string literal in src/app/page.tsx,
-- which meant "change the headline" was a code change, a review and a deploy —
-- three people and a day, for a sentence. The catalog already escaped that in
-- 0002 (prices come from the database and change without shipping); this does
-- the same for the words.
--
-- Deliberately a flat key/value table rather than a page/section/block tree.
-- The store is one hand-built layout, not a page builder: nobody is adding a
-- section from an admin screen, they are rewriting a heading that already
-- exists. A tree would let ops create structures the JSX cannot render, and
-- would need a migration every time the design changed anyway. The set of
-- editable fields is declared in src/lib/copy.ts, which is also where the
-- defaults live — so an empty table renders exactly what the code renders
-- today, and a deleted row is a revert rather than a blank page.

create table if not exists public.site_copy (
  -- dotted path into the field registry, e.g. 'home.masthead.heading'.
  -- Unknown keys are ignored on read: removing a field from the registry
  -- retires it without a data migration.
  key        text primary key,
  value      text not null,
  updated_at timestamptz not null default now(),
  -- email from the OPS_EMAILS allowlist; text, not a foreign key, because the
  -- allowlist lives in the environment (see src/lib/ops.ts) and an author who
  -- has since left the list must not stop this row from being readable
  updated_by text
);

alter table public.site_copy enable row level security;

comment on table public.site_copy is
  'Overrides for storefront copy. A missing row means "use the default in src/lib/copy.ts".';

-- Every internal write, appended.
--
-- This exists because the desk hands price and homepage-copy control to people
-- who are not deploying code, and the two questions that follow the first
-- mistake are "what did it say before?" and "who changed it?". `before`/`after`
-- make the first answerable and make a revert a copy-paste rather than an
-- archaeology exercise.
create table if not exists public.ops_event (
  id     bigserial primary key,
  at     timestamptz not null default now(),
  actor  text not null,
  -- 'copy.update' | 'copy.reset' | 'price.update' | 'stock.update' | 'product.visibility'
  action text not null,
  -- what was acted on: a copy key, a SKU, a product slug
  target text not null default '',
  label  text not null default '',
  before text,
  after  text
);

create index if not exists ops_event_at_idx     on public.ops_event (at desc);
create index if not exists ops_event_target_idx on public.ops_event (target, at desc);

alter table public.ops_event enable row level security;

comment on table public.ops_event is
  'Append-only audit of writes made through /desk. Never updated, never deleted.';

-- What the desk sees in the catalog tab.
--
-- `catalog_product` (0002) ends in `where p.status = 'active'`, which is right
-- for the storefront and wrong here: a product unlisted by mistake would vanish
-- from the only screen that could put it back. This is the same assembly with
-- the filter lifted and `status` carried through, so unlisting is reversible.
--
-- Retail and trade prices are separate fields rather than the storefront's
-- coalesced pair: the desk needs to see that a variant has *no* trade row,
-- which the fallback in `catalog_product` deliberately hides.
create or replace view public.desk_product
with (security_invoker = on) as
select
  p.slug,
  p.name,
  p.brand,
  p.category,
  p.status,
  p.position,
  coalesce(v.variants, '[]'::jsonb) as variants
from public.product p
left join lateral (
  select jsonb_agg(
           jsonb_build_object(
             'sku',       pv.sku,
             'label',     pv.label,
             'retail',    retail.price_kwacha,
             'trade',     trade.price_kwacha,
             -- available on the shelf, before anything held for an order; the
             -- desk is correcting a physical count, so it must not be shown a
             -- figure net of reservations it can't see
             'available', coalesce(stock.available, 0),
             'reserved',  coalesce(stock.reserved, 0)
           )
           order by pv.position, pv.sku
         ) as variants
  from public.product_variant pv
  left join public.price_list_item retail
         on retail.variant = pv.sku and retail.price_list = 'retail'
  left join public.price_list_item trade
         on trade.variant  = pv.sku and trade.price_list  = 'trade'
  left join lateral (
    select sum(i.qty_available) as available, sum(i.qty_reserved) as reserved
    from public.inventory i
    where i.variant = pv.sku
  ) stock on true
  where pv.product = p.slug
) v on true;
