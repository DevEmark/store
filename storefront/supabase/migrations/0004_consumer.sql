-- EMARK commerce core — the retail customer (spec D1 phase 3).
--
-- Phases 1–2 modelled the buyer as a *business*: an `account` with a price
-- list, terms, and a trade desk that already knows the delivery address. A
-- walk-up consumer has none of that. What they have is a phone, one or two
-- places they want things delivered, and a list of things they are saving up
-- for — and none of it survived a sign-out before this migration.
--
-- Keyed by email rather than by a customer id, deliberately: email *is* the
-- identity in this store (auth is email OTP, orders are looked up by email),
-- and inventing a second key would only create two things to keep in step.
-- When Books becomes the system of record it brings a real customer entity and
-- these tables get a foreign key instead.

create table if not exists public.customer_address (
  id         text primary key,
  email      text not null,
  -- what the shopper calls it: "Home", "The shop", "Mum's"
  label      text not null,
  recipient  text not null,
  phone      text not null,
  town       text not null,
  -- one free-text line, because Zambian addresses are directions more often
  -- than they are house numbers
  street     text not null,
  notes      text,
  is_default boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists customer_address_email_idx
  on public.customer_address (email, created_at desc);

-- At most one default per shopper, enforced here rather than in the app so a
-- concurrent write cannot leave two.
create unique index if not exists customer_address_one_default_idx
  on public.customer_address (email) where is_default;

-- The saved list ("things I want"), distinct from the cart ("things I am
-- buying now"). Held per variant, because a shopper saves the 256GB one.
create table if not exists public.saved_item (
  email      text not null,
  slug       text not null,
  sku        text not null,
  created_at timestamptz not null default now(),
  primary key (email, sku)
);

create index if not exists saved_item_email_idx
  on public.saved_item (email, created_at desc);

-- Trade-in enquiries. A shopper tells us what they have and what state it is
-- in; the desk comes back with a figure. Kept out of `orders` on purpose —
-- this is not an order, it has no items and no subtotal, and forcing it into
-- that table would put it in the customer's order history.
--
-- No valuation is stored, because the storefront does not quote one: see the
-- gate in src/lib/tradein.ts. What is stored is what the shopper told us, so
-- the desk can price it without phoning them to ask again.
create table if not exists public.tradein_enquiry (
  id         text primary key,
  email      text not null,
  name       text not null,
  phone      text not null,
  family     text not null,
  age_band   text not null,
  grade      text not null,
  condition  jsonb not null,
  notes      text,
  status     text not null default 'new',
  created_at timestamptz not null default now()
);

create index if not exists tradein_enquiry_email_idx
  on public.tradein_enquiry (email, created_at desc);
create index if not exists tradein_enquiry_status_idx
  on public.tradein_enquiry (status, created_at desc);

-- Enquiries from the non-retail lines: the enterprise software practice and
-- Books. Neither has a basket, so neither fits `orders` — what they have is a
-- person, an organisation and a problem described in prose.
create table if not exists public.enquiry (
  id           text primary key,
  kind         text not null check (kind in ('enterprise', 'books')),
  name         text not null,
  organisation text,
  email        text not null,
  phone        text not null,
  message      text,
  status       text not null default 'new',
  created_at   timestamptz not null default now()
);

create index if not exists enquiry_kind_idx on public.enquiry (kind, created_at desc);

-- Order tracking. `orders.status` was free text carrying exactly two values
-- ('placed', 'quote_requested'); a consumer wants to know where the box is, so
-- the column now carries the fulfilment stage as well. Not a CHECK constraint:
-- ops writes these from outside this app today, and a rejected status update
-- would lose the information rather than record it. src/lib/tracking.ts is the
-- reader and treats anything unrecognised as "in progress".
comment on column public.orders.status is
  'Lifecycle stage. Orders: placed → confirmed → packed → dispatched → delivered (or cancelled). Quotes: quote_requested → quoted → accepted (or declined). See src/lib/tracking.ts.';

-- Same posture as every other table here: RLS on, no policies, so the public
-- publishable key reaches nothing. These rows are one shopper's home address
-- and phone number — they are served only by our own authenticated routes,
-- through the server's secret key.
alter table public.customer_address enable row level security;
alter table public.saved_item       enable row level security;
alter table public.tradein_enquiry  enable row level security;
alter table public.enquiry          enable row level security;
