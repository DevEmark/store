# E-MARK Pay

The product site for E-MARK Pay — the payments counter for E-MARK Books.

Books already runs the shop: products, stock, customers, expenses, the day's
numbers. Pay is how the money actually comes in — MTN Mobile Money, Airtel
Money, card and cash on one screen — and every sale it takes lands in Books as
it happens.

Square's shape, built for how a Zambian counter actually runs: mobile money
first, cash as a first-class tender rather than an afterthought, and a reader
that only matters once card volume justifies it.

## What's here

Two halves, each with its own chrome — see the route groups under `src/app`.

**`(site)` — the public product page.**

- `page.tsx` — the product page.
- `src/components/PayApp.tsx` — the take-a-payment app, running live in the page
  (amount → tender → done). Wired to nothing; the frame says DEMO.
- `src/components/PayTerminal.tsx` — the reader, drawn. Hardware is still in
  design, so this is never presented as a product shot.
- `src/lib/methods.ts` — the tender list and the Books benefits, in one place so
  the page and the demo cannot advertise different things.
- `signin/`, `setup/` — the way in, and a merchant's first shop.

**`(counter)` — the real till.** One layout holds both guards (no session →
sign in, no shop → setup) and the navigation, so every screen inside can assume
a merchant standing at a counter.

- `today/` — **Home.** The day in one number, then the tender split, what is
  moving, and the latest sales.
- `till/` — **Checkout.** Keypad and library behind one toggle, a running sale
  beside them, and a charge button that is the biggest thing on the screen.
  Cash gets a second step: notes given, change due.
- `items/` — **Items.** Add a thing, re-price it inline, take it off the till.
  Anything deeper stays Books' work.
- `sales/`, `sales/[id]/` — **Sales**, grouped by day with a running total, and
  each one openable as a receipt.

`src/lib/shop.ts` is the whole backend surface: the same `shop_*` tables and
functions Books runs on, called with the merchant's own access token so RLS —
not this app — decides what anyone can see or sell.

## The shape it borrows

Square's, on purpose, because the logic behind it holds here: a rail on a
desktop screen and a thumb bar on a phone, Checkout never more than one tap
away, plain words instead of jargon, and the amount always the largest thing in
view. What is not borrowed is the tender order — mobile money leads, and cash is
a first-class button rather than an afterthought.

## Two things to keep true

1. **No transaction rate is published.** Rates are still being set with the
   providers; the page says to ask rather than printing a number that changes.
2. **No claim that E-MARK holds merchant funds.** Settlement runs through a
   licensed provider into the merchant's own account.

## Running it

```bash
npm install
npm run dev
```

Deployed to Vercel as `epay`.
