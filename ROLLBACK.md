# emarkzm.com — rollback

The old site is **not deleted**. The `deploy-emark-web-app` project and all its
deployments are intact; only the domain assignment moved.

## Restore the previous site

```bash
vercel domains rm emarkzm.com --yes
vercel domains add emarkzm.com deploy-emark-web-app
```

Or in the Vercel dashboard: **deploy-emark-web-app → Settings → Domains → Add `emarkzm.com`**.
Propagation is near-instant; DNS is untouched either way.

## Reference

| | |
|---|---|
| Previous production deployment | `https://deploy-emark-web-p1uan25mx-devs-projects-65be29e4.vercel.app` |
| Previous project | `deploy-emark-web-app` |
| New project | `emark-storefront` |
| New store (always reachable) | `https://emark-storefront.vercel.app` |
| DNS | Cloudflare nameservers — **not modified** by the cutover |

## What the site is now (2026-07-29)

The storefront covers **four lines of business**, each with its own page:

| Line | Route | Notes |
|---|---|---|
| The store (consumers) | `/shop` | Retail-first home, saved list, addresses, order tracking, trade-in |
| Business (equipment) | `/business` | Moved off `/enterprise`; planned to become `business.emark.com` |
| Enterprise (software) | `/enterprise` | Custom builds for financial services, mining, large enterprises |
| E-MARK Books | `/books` | Marketing only — the product itself lives at emark-books.vercel.app |

`/enterprise` **changed meaning**: it used to be the hardware-fleet pitch. There
is still a hardware *category* at `/category/enterprise` ("Business IT" in the
footer), which is a naming collision worth resolving in the catalog.

## Known gaps in the new store

- **Nobody can sign in, and no lead reaches a human.** `RESEND_API_KEY` and
  `OPS_EMAIL` are unset in production, so email OTP codes cannot be sent and
  ops is not notified of orders, quotes, trade-in enquiries or enterprise/Books
  enquiries. Everything persists to Postgres correctly, but a customer filling
  in the enterprise form gets silence. **This is the top blocker** — two env
  vars in Vercel. Confirmed by `/api/health`.
- **Trade prices are still placeholder** (retail − ~9–15%). They now live in the
  `trade` price list in Postgres, so replacing them with the real rates is an
  UPDATE, not a deploy — but nobody has supplied the real rates yet.
- **Trade-in values are gated off** the same way: `/trade-in` grades a device and
  captures the enquiry but quotes no figure until real values are loaded into
  `src/lib/tradein.ts` and `TRADEIN_VALUES_APPROVED=true`.
- **Books has no accounts.** The app at emark-books.vercel.app saves records to
  the device only; `/signup` says accounts are "switching on shortly". That repo
  is not in this Vercel account and not on this machine.
- Product imagery and copy are as launched; the premium look still depends on
  consistent photography per SKU (spec B7/C7), which needs an owner.
- No payment aggregator yet — checkout takes mobile money and bank transfer as
  instructions, not as a live charge (spec D4 #2 is still an open decision).
- Customer accounts from the old site do not carry over; sign-in is email OTP.

## Closed on 2026-07-29

- ~~The store is business-only in shape~~ — retail accounts (saved list, delivery
  addresses, reorder), order tracking with a delivery timeline, a real trade-in
  flow, and a consumer trust layer are live. Migration `0004_consumer.sql` is
  **applied** to `iukeblxruvhjlmaggyle` (`customer_address`, `saved_item`,
  `tradein_enquiry`, `enquiry`).
- ~~Only the shop is represented online~~ — the business, enterprise-software and
  Books lines each have a page, reachable from the landing page and nav.

## Closed

- ~~Catalog seeded in `src/lib/catalog.ts`; prices change by deploy~~ — catalog,
  pricing and stock are in Postgres (`supabase/migrations/0002_catalog.sql`).
  Ops can change a price and it is live within 60 seconds, no deploy. The
  TypeScript seed remains only as the offline fallback.
- ~~Orders/quotes persist only if a database is configured~~ — they persist in
  Supabase (`0001_orders.sql`), over the Data API when there is no
  `DATABASE_URL`.

Check what is actually live at `https://emarkzm.com/api/health` — it reports the
storage mode, the number of products loaded, and whether the catalog fell back
to the seed.
