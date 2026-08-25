# Turning on trade pricing

Trade pricing is **off** right now, deliberately. Every shopper — signed in or
not — sees retail. Two things have to be true before the store will quote a
business rate:

1. The `trade` price list is marked `approved`.
2. The shopper's email belongs to an `active` account that uses that list.

Until then the storefront quotes retail and tells signed-in buyers their rates
are being set up, and the "Request best price" button still routes every deal to
the trade desk by hand.

## Why it is off

The trade prices currently in the database are **not real rates**. They came
from the launch seed, which computed them as retail less ~9–15% — a placeholder
standing in for the price list that still lives in QuickBooks. Serving them
would discount every business order by a margin nobody at E-MARK agreed to.

Before this gate existed, anyone who could receive email at any address got
those rates. That is the leak this closes.

## Step 1 — load the real rates

One row per SKU. `price_kwacha` is whole kwacha.

```sql
insert into price_list_item (price_list, variant, price_kwacha) values
  ('trade', 'IP17-256',  19100),
  ('trade', 'PB450G10',  21200)
on conflict (price_list, variant) do update
  set price_kwacha = excluded.price_kwacha;
```

Check nothing was missed — any SKU listed here still has a placeholder rate:

```sql
select pv.sku, p.name,
       r.price_kwacha as retail,
       t.price_kwacha as trade,
       round(100.0 * (1 - t.price_kwacha::numeric / r.price_kwacha), 1) as discount_pct
from product_variant pv
join product p on p.slug = pv.product
left join price_list_item r on r.variant = pv.sku and r.price_list = 'retail'
left join price_list_item t on t.variant = pv.sku and t.price_list = 'trade'
order by discount_pct desc nulls first;
```

A variant with no `trade` row falls back to its retail price, so a gap
undercharges nobody.

## Step 2 — approve the list

```sql
update price_list set approved = true where id = 'trade';
```

## Step 3 — add the trade accounts

An `account_email` row is either one address or a whole domain (leading `@`),
so a company can be onboarded without listing every employee.

```sql
insert into account (id, name, status, terms) values
  ('acme', 'Acme Holdings', 'active', '30 days from invoice');

insert into account_email (email, account) values
  ('@acme.co.zm',          'acme'),   -- anyone at the company
  ('buyer@gmail.com',      'acme');   -- or one named buyer
```

Create an account as `pending` to have someone signed in on retail while the
paperwork is done — they are told exactly that.

## Reverting

Suspending an account or unapproving the list takes effect on the buyer's **next
page load** — the pricing tier is resolved per request, not baked into their
30-day session cookie.

```sql
update account    set status   = 'suspended' where id = 'acme';
update price_list set approved = false       where id = 'trade';
```

## Checking

`https://emarkzm.com/api/health` reports `trade: { approved, accounts }` and
warns while either is missing.
