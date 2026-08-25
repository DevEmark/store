-- EMARK commerce core — catalog, pricing and stock (spec C4).
--
-- Until now the catalog lived in src/lib/catalog.ts, which meant every price
-- change and every stock correction needed a deploy. This moves the same shape
-- into Postgres so ops can change a price without shipping code, and so the
-- real trade price list has somewhere to land when it comes out of QuickBooks.
--
-- The tables follow the spec's C4 naming. Pricing is a price_list per tier
-- rather than a column on the variant, because that is what makes per-account
-- negotiated pricing (customer_price) possible later without a rewrite.

create table if not exists public.brand (
  slug text primary key,
  name text not null,
  position integer not null default 0
);

create table if not exists public.category (
  slug     text primary key,
  name     text not null,
  blurb    text not null default '',
  image    text not null default '',
  position integer not null default 0
);

create table if not exists public.product (
  slug        text primary key,
  brand       text not null references public.brand(slug)    on update cascade,
  category    text not null references public.category(slug) on update cascade,
  name        text not null,
  tagline     text not null default '',
  description text not null default '',
  badge       text,
  image       text not null default '',
  -- [["Display", "6.3\" Super Retina XDR"], ...] — ordered, display-only
  specs       jsonb   not null default '[]'::jsonb,
  status      text    not null default 'active' check (status in ('active', 'draft', 'archived')),
  position    integer not null default 0,
  constraint product_badge_known check (
    badge is null or badge in ('New', 'Best seller', 'Bulk favourite')
  )
);

create index if not exists product_category_idx on public.product (category, position);
create index if not exists product_brand_idx    on public.product (brand, position);

create table if not exists public.product_variant (
  sku        text primary key,
  product    text not null references public.product(slug) on update cascade on delete cascade,
  label      text not null,
  -- {"storage": "256GB", "colour": "Midnight"}
  attributes jsonb   not null default '{}'::jsonb,
  position   integer not null default 0
);

create index if not exists product_variant_product_idx on public.product_variant (product, position);

-- Where stock sits. Seeded with one row; the real store list (Flagship,
-- East Park, Copperbelt, warehouse) lands with the POS sync in phase 2.
create table if not exists public.location (
  id   text primary key,
  name text not null
);

create table if not exists public.inventory (
  variant       text    not null references public.product_variant(sku) on update cascade on delete cascade,
  location      text    not null references public.location(id)         on update cascade,
  qty_available integer not null default 0 check (qty_available >= 0),
  qty_reserved  integer not null default 0 check (qty_reserved  >= 0),
  primary key (variant, location)
);

-- Prices in whole kwacha. Integer, not numeric: E-MARK does not price in ngwee,
-- and integers keep the arithmetic exact through the cart and the ledger.
create table if not exists public.price_list (
  id   text primary key,
  name text not null,
  type text not null check (type in ('retail', 'trade', 'enterprise'))
);

create table if not exists public.price_list_item (
  price_list    text    not null references public.price_list(id)        on update cascade on delete cascade,
  variant       text    not null references public.product_variant(sku)  on update cascade on delete cascade,
  price_kwacha  integer not null check (price_kwacha >= 0),
  primary key (price_list, variant)
);

insert into public.location (id, name) values ('main', 'Main warehouse')
  on conflict (id) do nothing;

insert into public.price_list (id, name, type) values
  ('retail', 'Retail',         'retail'),
  ('trade',  'Business trade', 'trade')
  on conflict (id) do nothing;

-- One assembled row per product, shaped exactly like the Product interface in
-- src/lib/catalog.ts. Both storage paths (direct Postgres and the Data API)
-- read this same view, so the assembly logic exists once, here, rather than
-- twice in TypeScript.
create or replace view public.catalog_product
with (security_invoker = on) as
select
  p.slug,
  p.category,
  p.position,
  jsonb_build_object(
    'slug',        p.slug,
    'brand',       p.brand,
    'category',    p.category,
    'name',        p.name,
    'tagline',     p.tagline,
    'description', p.description,
    'badge',       p.badge,
    'image',       p.image,
    'specs',       p.specs,
    'variants',    coalesce(v.variants, '[]'::jsonb)
  ) as product
from public.product p
left join lateral (
  select jsonb_agg(
           jsonb_build_object(
             'sku',        pv.sku,
             'label',      pv.label,
             'attributes', pv.attributes,
             'rrp',        coalesce(retail.price_kwacha, 0),
             -- a variant with no trade price falls back to retail, so a missing
             -- row in the trade list can never quietly sell below cost
             'trade',      coalesce(trade.price_kwacha, retail.price_kwacha, 0),
             'stock',      coalesce(stock.qty, 0)
           )
           order by pv.position, pv.sku
         ) as variants
  from public.product_variant pv
  left join public.price_list_item retail
         on retail.variant = pv.sku and retail.price_list = 'retail'
  left join public.price_list_item trade
         on trade.variant  = pv.sku and trade.price_list  = 'trade'
  left join lateral (
    select sum(i.qty_available - i.qty_reserved) as qty
    from public.inventory i
    where i.variant = pv.sku
  ) stock on true
  where pv.product = p.slug
) v on true
where p.status = 'active';

-- Same posture as orders (0001): RLS on, no policies, so the internet-facing
-- publishable key reaches nothing. The storefront renders on the server and
-- reads with the secret key. Catalog data is not secret, but stock levels and
-- trade prices are commercially sensitive, and a public price_list_item table
-- would hand every competitor E-MARK's business rates.
alter table public.brand           enable row level security;
alter table public.category        enable row level security;
alter table public.product         enable row level security;
alter table public.product_variant enable row level security;
alter table public.location        enable row level security;
alter table public.inventory       enable row level security;
alter table public.price_list      enable row level security;
alter table public.price_list_item enable row level security;
