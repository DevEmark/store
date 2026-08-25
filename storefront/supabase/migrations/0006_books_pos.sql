-- EMARK Books core — the till, the sales it rings up, and the ledger they write.
--
-- This is the start of spec phase 2 (C2): grow the phase-1 commerce core into
-- Books proper. 0001–0005 covered what a *customer* does — browse, order,
-- trade a device in. Nothing so far covers what happens at a counter, which is
-- how E-MARK actually takes most of its money, and it is the whole product
-- Books is meant to be.
--
-- Three things this establishes, in the order they matter:
--
--   1. **A tenant.** Books is meant to be resold, so nothing here is allowed to
--      assume there is only one business. E-MARK is tenant #1 and every sale
--      carries its tenant from the first row written. Retrofitting a tenant
--      column onto a table with live money in it is the kind of migration
--      nobody enjoys, so it is here from the start.
--
--   2. **A sale that survives the browser.** The deployed Books app keeps a
--      merchant's records on their device — clear the browser, lose the books.
--      That is the actual gap between Books being deployed and Books being
--      usable. A sale written here is on a server, in Postgres, with backups.
--
--   3. **A double-entry ledger.** "Books that keep themselves" is the promise on
--      the /books page. It only holds if ringing up a sale *is* the bookkeeping
--      rather than something that gets reconciled into bookkeeping later. So a
--      completed sale writes balanced ledger entries in the same transaction,
--      and `ledger_imbalance` at the bottom of this file exists to prove it did.
--
-- Money is whole kwacha in integer columns, matching 0002: E-MARK does not price
-- in ngwee, and integers keep the arithmetic exact from the tile the cashier
-- taps through to the ledger line.

/* ---------------------------------------------------------------- tenants -- */

create table if not exists public.tenant (
  id         text primary key,
  name       text not null,
  -- VAT in basis points (1600 = 16%). Zero by default, and zero means the till
  -- shows no tax line at all rather than a plausible-looking one.
  --
  -- Deliberately not defaulted to Zambia's 16%: whether E-MARK charges VAT on a
  -- given sale, and which lines are standard-rated, is a question for whoever
  -- files the return — not something a migration should decide. Same posture as
  -- the trade price list in 0003 and trade-in values: the number stays off
  -- until a person puts the real one in and says so.
  vat_rate_bp integer not null default 0
              check (vat_rate_bp >= 0 and vat_rate_bp < 10000),
  created_at timestamptz not null default now()
);

comment on column public.tenant.vat_rate_bp is
  'VAT rate in basis points; 1600 = 16%. While 0 the till quotes and records no tax. Set it only when someone has confirmed the business is registered and the rate applies.';

insert into public.tenant (id, name) values ('emark', 'E-MARK')
  on conflict (id) do nothing;

/* ------------------------------------------------------------- registers -- */

-- A till. One row per physical counter, so takings can be reconciled per
-- counter at close of day rather than as one undifferentiated pile.
create table if not exists public.register (
  id       text primary key,
  tenant   text not null references public.tenant(id)   on update cascade,
  location text not null references public.location(id) on update cascade,
  name     text not null,
  active   boolean not null default true
);

create index if not exists register_tenant_idx on public.register (tenant) where active;

insert into public.register (id, tenant, location, name)
  values ('main', 'emark', 'main', 'Main till')
  on conflict (id) do nothing;

/* ----------------------------------------------------------------- sales -- */

create table if not exists public.sale (
  -- Human-readable because it is read aloud across a counter and printed on a
  -- receipt a customer may bring back in six months.
  id       text primary key,
  tenant   text not null references public.tenant(id)   on update cascade,
  register text not null references public.register(id) on update cascade,
  -- The signed-in ops email that rang it up. Text, not a foreign key: who was
  -- on the till is a fact about the past, and it must stay legible on an old
  -- receipt even after that person has left.
  cashier  text not null,

  status text not null default 'completed'
         check (status in ('completed', 'voided', 'refunded')),

  -- Line totals summed. `total` is what the customer pays: subtotal - discount.
  -- VAT-inclusive, matching the storefront, where displayed prices already
  -- include it — `tax` is the portion *of* total, not an addition to it.
  subtotal integer not null default 0 check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  total    integer not null default 0 check (total    >= 0),
  tax      integer not null default 0 check (tax      >= 0),

  -- Optional: a counter sale is usually anonymous, and demanding a name before
  -- the queue can move is how a POS gets abandoned. Captured only when it is
  -- needed (a warranty, a delivery, an account buyer).
  customer_name  text,
  customer_phone text,
  note           text,

  created_at timestamptz not null default now(),
  voided_at  timestamptz,

  constraint sale_total_is_net check (total = subtotal - discount),
  constraint sale_discount_within_subtotal check (discount <= subtotal),
  constraint sale_tax_within_total check (tax <= total),
  -- A void must say when. Without this a voided sale is indistinguishable from
  -- one whose void was half-written.
  constraint sale_void_dated check ((status = 'voided') = (voided_at is not null))
);

create index if not exists sale_tenant_idx   on public.sale (tenant, created_at desc);
create index if not exists sale_register_idx on public.sale (register, created_at desc);
create index if not exists sale_cashier_idx  on public.sale (cashier, created_at desc);

create table if not exists public.sale_item (
  sale     text    not null references public.sale(id) on update cascade on delete cascade,
  position integer not null,
  -- Nullable so the till can ring up something the catalog does not carry — a
  -- repair, a delivery charge, a one-off. Square calls these custom amounts;
  -- a counter needs them, and refusing them sends the cashier to a paper book,
  -- which defeats the point of the ledger.
  variant  text references public.product_variant(sku) on update cascade,

  -- Name and price are snapshotted, not joined. A receipt must keep saying what
  -- it said on the day: if ops re-prices a variant or archives a product next
  -- month, last month's receipt is still the truth about that transaction.
  name          text    not null,
  variant_label text    not null default '',
  qty           integer not null check (qty > 0),
  unit_price    integer not null check (unit_price >= 0),
  line_total    integer not null check (line_total >= 0),

  primary key (sale, position),
  constraint sale_item_total_is_qty_times_price check (line_total = qty * unit_price)
);

create index if not exists sale_item_variant_idx on public.sale_item (variant) where variant is not null;

/* -------------------------------------------------------------- payments -- */

-- Tender, one row per method. Separate rows rather than a column on `sale`
-- because split payment is normal here: part mobile money, the rest cash.
create table if not exists public.sale_payment (
  id       bigserial primary key,
  sale     text not null references public.sale(id) on update cascade on delete cascade,
  method   text not null check (method in ('cash', 'mobile-money', 'card', 'credit')),
  amount   integer not null check (amount > 0),
  -- Cash handed over, when it exceeds `amount`; change due is the difference.
  -- Null for every other method, where the exact amount is taken.
  tendered integer check (tendered is null or tendered >= amount),
  -- Provider reference: the MTN/Airtel transaction id, the card auth code. What
  -- makes a disputed payment traceable back to the provider.
  reference text,
  created_at timestamptz not null default now(),

  constraint sale_payment_tendered_is_cash check (tendered is null or method = 'cash')
);

create index if not exists sale_payment_sale_idx on public.sale_payment (sale);

/* ---------------------------------------------------------------- ledger -- */

-- Chart of accounts. Small on purpose: these are the accounts a counter sale
-- actually touches. Cost of sales and stock valuation are missing because the
-- catalog holds no cost prices — adding the accounts before the data would let
-- a gross-margin figure be computed from nothing, which is worse than not
-- offering one. See the note at the end of this file.
create table if not exists public.ledger_account (
  code text primary key,
  name text not null,
  kind text not null check (kind in ('asset', 'liability', 'equity', 'revenue', 'expense'))
);

insert into public.ledger_account (code, name, kind) values
  ('cash',         'Cash on hand',        'asset'),
  ('mobile-money', 'Mobile money',        'asset'),
  ('card',         'Card settlement',     'asset'),
  ('credit',       'Trade receivables',   'asset'),
  ('sales',        'Sales',               'revenue'),
  ('vat-payable',  'VAT payable',         'liability'),
  ('discounts',    'Discounts given',     'expense')
  on conflict (code) do nothing;

create table if not exists public.ledger_entry (
  id       bigserial primary key,
  tenant   text not null references public.tenant(id)          on update cascade,
  account  text not null references public.ledger_account(code) on update cascade,
  -- What caused this entry. Nullable so the ledger can later carry entries that
  -- are not sales (a supplier bill, a bank charge) without a schema change.
  sale     text references public.sale(id) on update cascade on delete cascade,

  debit  integer not null default 0 check (debit  >= 0),
  credit integer not null default 0 check (credit >= 0),
  memo   text,
  occurred_at timestamptz not null default now(),

  -- An entry is one side or the other, never both and never neither. This is
  -- the constraint that stops a malformed write from silently unbalancing the
  -- books.
  constraint ledger_entry_one_sided check ((debit = 0) <> (credit = 0))
);

create index if not exists ledger_entry_tenant_idx  on public.ledger_entry (tenant, occurred_at desc);
create index if not exists ledger_entry_account_idx on public.ledger_entry (account, occurred_at desc);
create index if not exists ledger_entry_sale_idx    on public.ledger_entry (sale) where sale is not null;

-- Any sale whose entries do not balance. Should always be empty; surfaced by
-- /api/health so a bookkeeping bug is caught by us, not by an accountant a
-- quarter later. A per-row constraint cannot express "these N rows sum to
-- zero", so this is the check that can actually be made.
create or replace view public.ledger_imbalance
with (security_invoker = on) as
select
  e.sale,
  e.tenant,
  sum(e.debit)  as debits,
  sum(e.credit) as credits,
  sum(e.debit) - sum(e.credit) as difference
from public.ledger_entry e
where e.sale is not null
group by e.sale, e.tenant
having sum(e.debit) <> sum(e.credit);

-- Takings per register per day, which is the number a counter is reconciled
-- against at close of day.
create or replace view public.till_day
with (security_invoker = on) as
select
  s.tenant,
  s.register,
  (s.created_at at time zone 'Africa/Lusaka')::date as day,
  count(*)                                          as sales,
  sum(s.total)                                      as total,
  sum(s.tax)                                        as tax,
  sum(s.discount)                                   as discount
from public.sale s
where s.status = 'completed'
group by s.tenant, s.register, (s.created_at at time zone 'Africa/Lusaka')::date;

comment on view public.till_day is
  'Completed takings per register per calendar day, in Lusaka time — a day''s till must close on the day the cashier worked, not on UTC''s.';

/* ----------------------------------------------------- recording a sale -- */

-- The whole sale — header, lines, tender, ledger, stock — in one statement.
--
-- It lives here rather than in TypeScript for two reasons. The first is
-- atomicity: a sale that saved its lines but not its tender, or its tender but
-- not its ledger entries, is corrupt in a way that is expensive to find later,
-- and the app talks to Postgres two different ways (direct, and the Data API
-- over HTTPS) of which only one can hold a transaction open. The second is the
-- same reason `catalog_product` is a view — one implementation, so both paths
-- behave identically instead of drifting.
--
-- It also means prices are resolved *here*, from the price list, and are never
-- taken from the caller. The till is staff-only, so this is not the front line
-- of defence, but a point-of-sale whose prices arrive from a browser is one
-- tampered request away from selling a laptop for one kwacha.
-- Returns the sale as it was actually written — header, lines at the prices the
-- server resolved, and tender — rather than an id the caller then has to read
-- back. The receipt is then a report of what is in the ledger, not a re-render
-- of what the browser hoped it sent.
create or replace function public.record_sale(payload jsonb)
returns jsonb
language plpgsql
as $$
declare
  v_tenant   text    := coalesce(payload ->> 'tenant', 'emark');
  v_register text    := coalesce(payload ->> 'register', 'main');
  v_id       text    := payload ->> 'id';
  v_discount integer := coalesce((payload ->> 'discount')::integer, 0);
  v_location text;
  v_rate     integer;
  v_subtotal integer;
  v_total    integer;
  v_tax      integer;
  v_tendered integer;
  v_lines    jsonb;
  v_sale     public.sale;
begin
  if v_id is null or v_id = '' then
    raise exception 'record_sale: id is required';
  end if;
  if coalesce(payload ->> 'cashier', '') = '' then
    raise exception 'record_sale: cashier is required';
  end if;

  select r.location into v_location
    from public.register r
   where r.id = v_register and r.tenant = v_tenant and r.active;
  if v_location is null then
    raise exception 'record_sale: no active register % for tenant %', v_register, v_tenant;
  end if;

  select t.vat_rate_bp into v_rate from public.tenant t where t.id = v_tenant;

  -- Resolve the lines and their prices up front, into a jsonb of the finished
  -- rows. A catalog line takes its price from the approved retail list; a custom
  -- line (no variant) carries its own, which is the only way a repair or a
  -- delivery charge gets rung up instead of going into a paper book.
  --
  -- jsonb rather than a temporary table on purpose: a temp table created inside
  -- a function outlives the statement but not the plan cached against it, so the
  -- second call in a session can fail on a stale OID.
  select jsonb_agg(
           jsonb_build_object(
             'position',      x.ord,
             'variant',       x.variant,
             'name',          x.name,
             'variant_label', x.variant_label,
             'qty',           x.qty,
             'unit_price',    x.unit_price
           ) order by x.ord
         )
    into v_lines
  from (
    select
      row_number() over ()::integer as ord,
      i.variant,
      coalesce(nullif(i.name, ''), pv.label, i.variant, 'Item') as name,
      coalesce(i.variant_label, pv.label, '')                   as variant_label,
      i.qty,
      case
        when i.variant is null then i.unit_price
        else (
          select pli.price_kwacha
            from public.price_list_item pli
            join public.price_list pl on pl.id = pli.price_list
           where pli.variant = i.variant and pl.id = 'retail' and pl.approved
        )
      end as unit_price
    from jsonb_to_recordset(coalesce(payload -> 'items', '[]'::jsonb))
         as i(variant text, name text, variant_label text, qty integer, unit_price integer)
    left join public.product_variant pv on pv.sku = i.variant
  ) x;

  if v_lines is null or jsonb_array_length(v_lines) = 0 then
    raise exception 'record_sale: a sale needs at least one line';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_lines) l where l -> 'unit_price' = 'null'::jsonb
  ) then
    raise exception 'record_sale: no approved retail price for one or more lines';
  end if;
  if exists (
    select 1 from jsonb_array_elements(v_lines) l
     where coalesce((l ->> 'qty')::integer, 0) <= 0
  ) then
    raise exception 'record_sale: every line needs a positive quantity';
  end if;

  select sum((l ->> 'qty')::integer * (l ->> 'unit_price')::integer)::integer
    into v_subtotal
    from jsonb_array_elements(v_lines) l;

  if v_discount < 0 or v_discount > v_subtotal then
    raise exception 'record_sale: discount % is not within the subtotal %', v_discount, v_subtotal;
  end if;
  v_total := v_subtotal - v_discount;

  -- VAT is inclusive: the tax is the portion *of* the total, matching the
  -- storefront, where shelf prices already include it. Zero rate → zero tax,
  -- and no tax line anywhere.
  v_tax := case when coalesce(v_rate, 0) = 0
                then 0
                else round(v_total::numeric * v_rate / (10000 + v_rate))::integer
           end;

  select sum((p ->> 'amount')::integer)::integer into v_tendered
    from jsonb_array_elements(payload -> 'payments') p;

  if coalesce(v_tendered, 0) <> v_total then
    raise exception 'record_sale: tender % does not equal the total %', coalesce(v_tendered, 0), v_total;
  end if;

  insert into public.sale (
    id, tenant, register, cashier, status,
    subtotal, discount, total, tax,
    customer_name, customer_phone, note
  ) values (
    v_id, v_tenant, v_register, payload ->> 'cashier', 'completed',
    v_subtotal, v_discount, v_total, v_tax,
    nullif(payload ->> 'customer_name', ''),
    nullif(payload ->> 'customer_phone', ''),
    nullif(payload ->> 'note', '')
  )
  returning * into v_sale;

  insert into public.sale_item (sale, position, variant, name, variant_label, qty, unit_price, line_total)
  select v_id, l.position, l.variant, l.name, l.variant_label, l.qty, l.unit_price, l.qty * l.unit_price
    from jsonb_to_recordset(v_lines)
         as l(position integer, variant text, name text, variant_label text, qty integer, unit_price integer);

  insert into public.sale_payment (sale, method, amount, tendered, reference)
  select
    v_id,
    p ->> 'method',
    (p ->> 'amount')::integer,
    case when p ->> 'method' = 'cash' then (p ->> 'tendered')::integer end,
    nullif(p ->> 'reference', '')
  from jsonb_array_elements(payload -> 'payments') p;

  -- Double entry. Debits: what was received, plus any discount given. Credits:
  -- revenue net of VAT, and the VAT owed. These sum equal by construction —
  -- (total + discount) = subtotal = (subtotal - tax) + tax — and
  -- `ledger_imbalance` is the standing check that they did.
  insert into public.ledger_entry (tenant, account, sale, debit, credit, memo, occurred_at)
  select v_tenant, p ->> 'method', v_id, (p ->> 'amount')::integer, 0,
         'Sale ' || v_id, v_sale.created_at
    from jsonb_array_elements(payload -> 'payments') p
   where (p ->> 'amount')::integer > 0;

  if v_discount > 0 then
    insert into public.ledger_entry (tenant, account, sale, debit, credit, memo, occurred_at)
    values (v_tenant, 'discounts', v_id, v_discount, 0, 'Discount on ' || v_id, v_sale.created_at);
  end if;

  if v_subtotal - v_tax > 0 then
    insert into public.ledger_entry (tenant, account, sale, debit, credit, memo, occurred_at)
    values (v_tenant, 'sales', v_id, 0, v_subtotal - v_tax, 'Sale ' || v_id, v_sale.created_at);
  end if;

  if v_tax > 0 then
    insert into public.ledger_entry (tenant, account, sale, debit, credit, memo, occurred_at)
    values (v_tenant, 'vat-payable', v_id, 0, v_tax, 'VAT on ' || v_id, v_sale.created_at);
  end if;

  -- Stock comes off the shelf the sale was rung up at. Floored at zero rather
  -- than constrained: if the count says none left but the box is in the
  -- customer's hands, the count is what is wrong. Refusing the sale to protect
  -- a number would be the till arguing with reality — the sale is recorded and
  -- the discrepancy is visible in the stock figure afterwards.
  update public.inventory i
     set qty_available = greatest(0, i.qty_available - agg.qty)
    from (
      select l.variant, sum(l.qty)::integer as qty
        from jsonb_to_recordset(v_lines) as l(variant text, qty integer)
       where l.variant is not null
       group by l.variant
    ) agg
   where i.variant = agg.variant and i.location = v_location;

  return jsonb_build_object(
    'id',             v_sale.id,
    'tenant',         v_sale.tenant,
    'register',       v_sale.register,
    'cashier',        v_sale.cashier,
    'status',         v_sale.status,
    'subtotal',       v_sale.subtotal,
    'discount',       v_sale.discount,
    'total',          v_sale.total,
    'tax',            v_sale.tax,
    'customer_name',  v_sale.customer_name,
    'customer_phone', v_sale.customer_phone,
    'note',           v_sale.note,
    'created_at',     v_sale.created_at,
    'items', (
      select coalesce(jsonb_agg(
               jsonb_build_object(
                 'position',      si.position,
                 'variant',       si.variant,
                 'name',          si.name,
                 'variant_label', si.variant_label,
                 'qty',           si.qty,
                 'unit_price',    si.unit_price,
                 'line_total',    si.line_total
               ) order by si.position
             ), '[]'::jsonb)
        from public.sale_item si where si.sale = v_id
    ),
    'payments', (
      select coalesce(jsonb_agg(
               jsonb_build_object(
                 'method',    sp.method,
                 'amount',    sp.amount,
                 'tendered',  sp.tendered,
                 'reference', sp.reference
               ) order by sp.id
             ), '[]'::jsonb)
        from public.sale_payment sp where sp.sale = v_id
    )
  );
end;
$$;

comment on function public.record_sale(jsonb) is
  'Records a completed counter sale atomically: header, lines at server-resolved prices, tender, balanced ledger entries and the stock movement. Called by src/lib/books.ts over both the direct-Postgres and Data API paths.';

/* ------------------------------------------------------------------ RLS -- */

-- Same posture as every table since 0001: RLS on, zero policies, so the
-- internet-facing publishable key reaches none of it. The till renders on the
-- server and writes with the secret key. This matters more here than anywhere
-- else in the schema — these tables are the business's money, and a stray
-- policy would expose a competitor's turnover as well as E-MARK's once Books
-- has a second tenant.
alter table public.tenant         enable row level security;
alter table public.register       enable row level security;
alter table public.sale           enable row level security;
alter table public.sale_item      enable row level security;
alter table public.sale_payment   enable row level security;
alter table public.ledger_account enable row level security;
alter table public.ledger_entry   enable row level security;

-- Still to come, and deliberately not faked here:
--   * cost prices → cost of sales, stock valuation, real gross margin
--   * refunds against an original sale (status is here; the reversing entries
--     and the returned-stock movement are not)
--   * cash drawer sessions — open/close float, so an over/short is attributable
--   * tenant-scoped RLS, once a second tenant exists and the till authenticates
--     as that tenant rather than as E-MARK's server
