# E-MARK Platform — Unified Spec
### Product · Design · Engineering, in one document

**Version:** 1.0 · **Date:** 2026-07-28 · **Owner:** njavwa@amano.so
**Live references:** [emarkzm.com](https://emarkzm.com) (brand + catalog), [emark-books.vercel.app](https://emark-books.vercel.app) (Books), [emark-web.vercel.app](https://emark-web.vercel.app)

> **Purpose.** One source of truth to align the team and start building. Part A is *what & why*
> (product), Part B is *how it looks & feels* (design), Part C is *how it's built* (engineering),
> Part D is *the plan*. Read A→D in order; each part stands on its own for its discipline lead.

---

## 0 · TL;DR — the one-paragraph version

E-MARK is building **an ecommerce platform for buying technology in Zambia**, priced and delivered
for **business and enterprise buyers first**, then retail. The storefront is the product: a fast,
premium catalog with real stock, real brands, and a checkout that works for how Zambian businesses
actually pay (mobile money, bank, terms). Behind it sits **EMARK Books as the single source of truth**
for inventory, pricing, orders and the ledger — which is also the product E-MARK resells. Two things
are **deliberately secondary**: *negotiation* (a Claude-assisted step inside checkout/quotes, not the
homepage), and *voice agents* (a later channel). **First launch, in days: a branded business storefront
with a real catalog, trade pricing, and a working order/quote flow.**

**Priority order:** `1) Storefront + catalog + brand` → `2) Accounts + trade pricing` → `3) Checkout + payments/quotes` → `4) Negotiate-at-checkout (Claude)` → `5) Books as full backend` → `6) Bill pay, voice`.

---

# PART A · PRODUCT (PRD)

## A1. Vision & positioning
Position E-MARK as **Zambia's leading technology company** — one brand that sells the devices, runs
the software, and equips the organisations behind the country's businesses. E-MARK already sells
**thousands of devices a year** to business and enterprise customers through manual, QuickBooks-driven
back-and-forth. **The platform's first job is to let that existing demand shop online, seamlessly.**

**This is an ecommerce app.** The core loop is: **discover a product → view it → add to cart →
check out**. Everything else (negotiation, bill pay, voice) hangs off that loop and must never get in
its way.

## A2. Who it's for (in priority order)
| Audience | v1 priority | What they need |
|---|---|---|
| **Business buyers** (SMEs, shops, trade accounts) | **Primary** | Trade pricing, fast reorder, bulk, terms, delivery across Zambia. |
| **Enterprise buyers** (fleets, orgs) | **Primary** | Quotes, negotiated pricing, procurement paperwork, support. |
| **Retail consumers** | Secondary (fast-follow) | Genuine stock, warranty, simple checkout. |
| **Internal ops / sales** | Enabling | Manage catalog, pricing, orders, quotes; close deals. |

## A3. Scope

### In scope for v1 (the storefront)
- **Catalog** — real products, brands, categories, prices in **kwacha (K)**.
- **Product pages (PDP)** — imagery, specs, variants (storage/colour), stock, price.
- **Category / listing pages (PLP)** — filter, sort, brand pages.
- **Search** — find a product by name/brand.
- **Cart** — add/remove, quantities, running total.
- **Business accounts** — sign in and see **your trade price**.
- **Checkout** — mobile money / bank / **"request a quote / terms"** for B2B.
- **Order confirmation** + back-office notification.

### Explicitly later (not v1)
- **Negotiate-at-checkout** — a Claude-assisted "get your best price" step on the cart/quote (see A5). *Launch with a simple "Request best price / quote" hook that routes to the team; add AI after.*
- **Full Books backend** as system of record (phase 2 — see Part C).
- **Bill paying** (Kazang), **voice agents** (airdial), **loyalty / trade-in / Ubuntu program** flows online.

### Non-goals
- Negotiation as a headline feature or homepage centerpiece.
- Building our own payment rails (integrate an aggregator).
- Reselling Books externally before it's solid internally.

### The core loop (the whole product in one picture)
```mermaid
flowchart LR
  H["Home"] --> PLP["Category<br/>browse + filter"]
  H --> SR["Search"]
  PLP --> PDP["Product page<br/>specs · price · stock"]
  SR --> PDP
  PDP --> CART["Cart"]
  CART --> CO{"Checkout"}
  CO -- "pay now" --> PAY["Mobile money · bank"]
  CO -- "business terms" --> Q["Request quote / best price"]
  PAY --> ORD["Order confirmed<br/>receipt kept"]
  Q --> ORD
  classDef key fill:#1E5A47,stroke:#0f3a2c,color:#fff,font-weight:600;
  class PDP,ORD key;
```

## A4. Product areas & features

| Area | v1 features | Notes |
|---|---|---|
| **Catalog** | Brands, categories, products, variants, media, specs, stock, price | Taxonomy mirrors emarkzm.com: Phones · Computers · Enterprise B2B · Accessories · Consumer Electronics · Audio · Consoles · Wearables |
| **Browse** | PLP with filter (brand, category, price), sort, pagination; brand landing pages | Fast, image-led |
| **PDP** | Gallery, variant picker, price (retail + your trade price), stock, delivery, add-to-cart, specs | The money page — must be excellent |
| **Search** | Query by name/brand/category, suggestions | DB search v1; upgrade later |
| **Cart** | Line items, qty, remove, subtotal, "your trade total" | Persistent per account |
| **Accounts** | Business sign-in (email + OTP), profile, addresses, order history, saved lists | Retail accounts fast-follow |
| **B2B pricing** | Trade price shown when signed in; tiered/negotiated pricing | See C4 data model |
| **Checkout** | Delivery/pickup, pay (mobile money/bank) **or** request quote/terms | B2B often wants an invoice, not instant pay |
| **Orders** | Confirmation, status, receipt; ops notification | Receipt = the "keep the receipt" promise |
| **Quotes / Negotiate** | "Request best price" → routes to ops; later Claude-assisted | *Checkout assist, secondary* |

## A5. Where negotiation actually fits
Negotiation is a **conversion tool at the deal stage**, not the front door. Zambians prefer to talk a
price, and the team already has repeatable (but varied) methodologies. So:
- It lives on the **cart and quote**, as *"Request your best price"* — not on the homepage.
- **v1:** the button creates a quote request and pings the back office (WhatsApp/email). A human replies.
- **Phase 4:** a **Claude-powered agent**, trained on E-MARK's deal methodology, handles the first pass
  by text (and later voice), with **human handoff** always one tap away. It reads the cart, applies the
  pricing rules, and proposes terms — mimicking walking into the shop.
- It must **never block** a buyer who just wants to pay the listed price and check out.

```mermaid
flowchart LR
  CART["Cart"] --> RB["Request best price"]
  RB --> V1["v1 · goes to<br/>trade desk (human)"]
  RB --> V4["phase 4 · Claude agent<br/>applies deal rules"]
  V4 --> FLOOR{"Within<br/>price floor?"}
  FLOOR -- yes --> PROP["Proposes terms → quote"]
  FLOOR -- no --> HUMAN["Hand off to human"]
  V1 --> QUOTE["Quote sent · receipt kept"]
  PROP --> QUOTE
  HUMAN --> QUOTE
  QUOTE --> ORD["Becomes an order"]
  classDef good fill:#1E5A47,stroke:#0f3a2c,color:#fff,font-weight:600;
  class ORD good;
```

## A6. Success metrics
- **Commerce:** online orders & value; **% of existing device demand transacted online**; reorder rate; PDP→cart→checkout conversion.
- **B2B:** quote turnaround time; quote→order conversion; average deal size.
- **Ops:** time saved vs. QuickBooks; receipts/quotes issued from the platform.
- **Strategic:** enterprise-software leads attributable to E-MARK as a proof point.

---

# PART B · DESIGN

## B1. Brand foundations (from emarkzm.com)
E-MARK's identity is **premium, minimal, confident** — Apple-tier retail. Monochrome canvas, generous
whitespace, uppercase micro-labels, product imagery doing the talking, pill-shaped buttons. The design
job is to **honour that and make it faster and more shoppable**, not reinvent it.

## B2. Design principles
1. **Product first.** Imagery and price are the heroes. Chrome recedes.
2. **Premium restraint.** Monochrome base; colour is rare and meaningful.
3. **Fast over flashy.** Motion clarifies (state, hierarchy); it never gates content.
4. **Trust cues everywhere.** Genuine, warranty, kwacha pricing, real stock, delivery.
5. **Business-legible.** Trade price, quantity, terms and quotes read clearly for buyers who buy in bulk.

## B3. Design tokens

**Colour**
| Token | Hex | Use |
|---|---|---|
| `ink` | `#0A0A0A` | Primary text, buttons |
| `ink-2 / ink-3 / ink-4` | `#3C3C3C` / `#767676` / `#A6A6A6` | Secondary text, meta |
| `paper` | `#FFFFFF` | Canvas |
| `paper-2 / paper-3` | `#F6F5F3` / `#EFEEEA` | Cards, wells |
| `line` | `#E4E2DD` | Borders, dividers |
| `accent` (copper) | `#B0592B` | Sparingly — deals, B2B tags, negotiate |
| `good` | `#1E7A4D` | Savings, in-stock, success |

> Copper nods to Zambia and stays a *whisper* — used for savings, trade tags, and the negotiate step, not general UI.

**Type** — premium neutral sans (Helvetica Neue / system stack; if a webfont is licensed, inline it).
Scale: Display 48–76 / H2 26–38 / H3 20 / Body 15–17 / Label 11 (uppercase, `.16em`). Tight tracking on headings (`-.03em`), tabular numerals for prices.

**Space / radius / motion** — 4px base grid; radius 11–22px; motion `cubic-bezier(.22,.61,.36,1)`, 180–420ms; always honour `prefers-reduced-motion`.

## B4. Component inventory (v1)
Nav (sticky, blur) · announcement bar · brand marquee · category tiles · **product card** (media, brand,
name, spec, retail+trade price, add) · **PLP filter/sort bar** · **PDP** (gallery, variant picker,
price block, stock, add-to-cart, specs, delivery) · cart drawer · quantity stepper · price block
(retail vs. trade vs. savings) · quote/negotiate panel · account menu · toast · modal/quick-view ·
footer.

## B5. Key screens
1. **Home** — hero (featured device + shop CTA), categories, featured products (trade pricing), enterprise band, stores/trust, footer. *Negotiate is a small entry, not the hero.*
2. **PLP / category** — filter rail (brand, price, category), sortable grid, brand pages.
3. **PDP** — the priority screen: gallery, variants, price block (retail struck through, **your trade price**, savings), stock + delivery, add-to-cart, specs table, related.
4. **Cart** — line items, quantities, trade total, `Checkout` primary + `Request best price` secondary.
5. **Checkout** — contact/delivery, pay (mobile money/bank) **or** request quote/terms, review, confirm.
6. **Account** — orders, saved lists, addresses, trade pricing status.

## B6. Accessibility
WCAG AA contrast (verify copper on white for text — use `accent-ink #8F4620` for small text), visible
focus states, keyboard-operable menus/drawer/modal, alt text on all product media, reduced-motion path.

## B7. Content dependency (flag)
The premium look **depends on real product photography** on clean/transparent backgrounds. This is a
content pipeline, not just code — see C7. Until assets land, use consistent placeholder treatment; do
not ship mixed-quality images.

---

# PART C · ENGINEERING

## C1. Architecture (target)
```mermaid
flowchart TB
  A["Storefront<br/>web + mobile"] --> API
  B["Books POS<br/>in-store till"] --> API
  C["Ops console<br/>catalog · pricing · orders"] --> API
  API["Commerce API — one door"]
  API --> CORE["EMARK BOOKS CORE<br/>inventory · pricing · orders · quotes · ledger · tax"]
  CORE --> PAY["Payments<br/>MTN / Airtel / card / bank"]
  CORE --> NOTE["WhatsApp + email<br/>quotes · receipts"]
  CORE --> SRCH["Search"]
  CORE --> NEG["Negotiation agent<br/>Claude · later"]
  QB["QuickBooks<br/>retiring"] -. one-time export .-> CORE
  classDef core fill:#1E5A47,stroke:#0f3a2c,color:#fff,font-weight:600;
  classDef retire fill:#F6ECD6,stroke:#9A6510,color:#5b3d08,stroke-dasharray:4 3;
  classDef later fill:#ffffff,stroke:#A75F2C,color:#7a3f1c,stroke-dasharray:5 4;
  class CORE core; class QB retire; class NEG later;
```
**Principle:** every surface reads live stock/pricing and writes orders through **one API** into the
**Books core**. Nothing about stock, price, or money lives in the storefront.

## C2. The pragmatic path (important)
The strategic goal is **Books as the core backend**. But Books today is **local-first** ("data on your
device"), and you need a store live in **days**. So we sequence, we don't compromise the end state:

- **Phase 1 (now):** stand up a **server-side commerce core** — Postgres-backed catalog + pricing +
  orders API — that **is the seed of the Books backend** (E-MARK is *tenant #1*). The storefront reads
  from it. This avoids adopting a third-party commerce we'd later have to migrate off (the QuickBooks lesson).
- **Phase 2:** grow that core into full Books (ledger, tax, POS sync, multi-tenant) and demote the
  on-device Books app to a **synced client**.

> **Recommendation:** build the commerce core ourselves on Postgres rather than Shopify/Medusa, because
> the whole strategy is *owning* the backend that becomes Books. (If speed-to-launch outweighs this,
> a headless commerce for v1 is the fallback — flagged as a decision, see D4/Q.)

## C3. Tech stack
| Layer | Choice | Why |
|---|---|---|
| Storefront | **Next.js (App Router) + React + TypeScript**, Tailwind | Matches current Vercel setup; SSR/ISR for fast, SEO-friendly PDPs |
| Hosting | **Vercel** | Already in use; static+edge; instant deploys |
| Commerce API | **Node/TypeScript** (Next route handlers or a small service), REST/tRPC | One language across the stack |
| Database | **Postgres** (Supabase or Neon) | Relational fits catalog/orders/ledger; managed = fast start |
| Auth | Email + **OTP** (business), roles | Low-friction for Zambian business users |
| Media/CDN | Vercel/Cloudinary or S3+CDN | Product imagery pipeline (C7) |
| Search | Postgres FTS v1 → **Typesense/Algolia** | Start simple, upgrade |
| Payments | **Aggregator** (evaluate Kazang / Broadpay / Lenco / Flutterwave) | MTN & Airtel Money, card, bank |
| Negotiation | Separate service calling **Claude API** | Isolated; human-handoff; added phase 4 |
| Notifications | **WhatsApp Business API** + email | Quotes/receipts; "keep the receipt" |

## C4. Data model (core entities)
```
brand(id, name, slug, logo)
category(id, name, slug, parent_id)
product(id, brand_id, title, slug, description, category_id, status)
product_variant(id, product_id, sku, attributes{storage,colour}, barcode)
media(id, product_id, url, alt, position)
inventory(variant_id, location_id, qty_available, qty_reserved)
location(id, name)                         -- Flagship, East Park, Copperbelt, warehouse

price_list(id, name, type[retail|trade|enterprise])
price_list_item(price_list_id, variant_id, price_kwacha)
customer_price(account_id, variant_id, price_kwacha)   -- negotiated overrides

customer(id, name, email, phone, type[retail|business])
account(id, name, tier, terms)             -- business/enterprise buyer
account_user(account_id, customer_id, role)
address(id, account_id, ...)

cart(id, account_id, status)
cart_item(cart_id, variant_id, qty, unit_price)

order(id, account_id, status, subtotal, tax, total, payment_status)
order_item(order_id, variant_id, qty, unit_price)
payment(id, order_id, method, provider_ref, status, amount)
shipment(id, order_id, location_id|address_id, status)

quote(id, account_id, status, notes)       -- negotiate/enterprise
quote_item(quote_id, variant_id, qty, proposed_price)

-- Phase 2 (Books core):
ledger_entry(...)  tax_obligation(...)  tenant(...)
```

```mermaid
erDiagram
  BRAND ||--o{ PRODUCT : makes
  CATEGORY ||--o{ PRODUCT : groups
  PRODUCT ||--o{ VARIANT : "has"
  VARIANT ||--o{ INVENTORY : "stocked at"
  LOCATION ||--o{ INVENTORY : holds
  PRICE_LIST ||--o{ PRICE_LIST_ITEM : contains
  VARIANT ||--o{ PRICE_LIST_ITEM : "priced in"
  ACCOUNT }o--|| PRICE_LIST : "priced by"
  ACCOUNT ||--o{ CUSTOMER_PRICE : negotiates
  ACCOUNT ||--o{ ORDER : places
  ORDER ||--o{ ORDER_ITEM : contains
  VARIANT ||--o{ ORDER_ITEM : "sold as"
  ORDER ||--|| PAYMENT : "paid by"
  ACCOUNT ||--o{ QUOTE : requests
  QUOTE ||--o{ QUOTE_ITEM : contains
```

**Pricing resolution order:** `customer_price` → account's `price_list` (trade/enterprise) → default `retail`.
```mermaid
flowchart TB
  START["Buyer views a product"] --> Q1{"Negotiated price<br/>for this account?"}
  Q1 -- yes --> USE1["Show negotiated price"]
  Q1 -- no --> Q2{"Account on a<br/>trade / enterprise list?"}
  Q2 -- yes --> USE2["Show trade price"]
  Q2 -- no --> USE3["Show retail price"]
  classDef good fill:#1E5A47,stroke:#0f3a2c,color:#fff,font-weight:600;
  class USE1,USE2 good;
```

## C5. Key APIs (v1)
- `GET /catalog` · `GET /product/:slug` · `GET /search?q=` — public, cache-friendly (ISR).
- `POST /cart` · `PATCH /cart/:id` — session/account cart.
- `GET /pricing` — resolves the signed-in account's price per variant.
- `POST /checkout` → creates `order`, initiates `payment` (mobile money/bank) **or** `quote`.
- `POST /quote` (a.k.a. "request best price") → creates quote, notifies ops (WhatsApp/email).
- `POST /negotiate` *(phase 4)* → Claude service; returns proposal; can escalate to human.
- Webhooks: payment provider → `payment.status`; WhatsApp inbound → quote thread.

## C6. Negotiation service (phase 4, scoped)
Stateless service that receives a cart + account context, applies **E-MARK's pricing rules** as tools,
and uses the **Claude API** to converse and propose terms. Guardrails: hard floor prices from
`price_list`; every proposal writes a `quote`; **human handoff** button always present; full transcript
kept ("keep the receipt"). Voice (airdial) is a channel added on top later — same service.

## C7. Content & data pipeline (do not skip)
- **Product data:** seed catalog from existing inventory/QuickBooks export → normalize into `product/variant`.
- **Imagery:** source clean product photos per SKU (brand assets or shot in-house), store on CDN, enforce a consistent aspect/background. **This gates the premium look and needs an owner + deadline.**
- **Pricing:** import retail + trade price lists; map account tiers.

## C8. Non-functional
SSR/ISR for PDP/PLP performance on Zambian networks; image optimization + lazy load; mobile-first
(most buyers on phones); role-based access (buyer / account admin / ops / super-admin); audit trail on
orders/quotes; env separation (dev/preview/prod on Vercel); backups on Postgres.

## C9. Migration from QuickBooks
One-time export of customers, products, price lists, and open quotes → import into the commerce core.
Run in parallel briefly; cut over receipts/quotes to the platform; decommission QuickBooks once the
ledger lives in Books (phase 2).

---

# PART D · DELIVERY PLAN

## D1. Phases
| Phase | Outcome | Key work |
|---|---|---|
| **1 · Storefront MVP (days)** | Business buyers shop online | Commerce core (Postgres) + seeded catalog + brand storefront (home/PLP/PDP) + cart + business sign-in w/ trade pricing + checkout (pay **or** request quote) + order confirmation + ops notify |
| **2 · Books backend** | One source of truth | Grow core into Books: ledger, tax, POS sync, multi-tenant; retire QuickBooks |
| **3 · Retail + payments depth** | Consumers + smoother pay | Retail accounts, full mobile-money/card, delivery tracking, search upgrade |
| **4 · Negotiate-at-checkout (Claude)** | Faster deal close | Deal-rules engine + Claude agent + human handoff, on cart/quote |
| **5 · Extend** | More surfaces | Bill pay (Kazang), voice (airdial), trade-in / Ubuntu / events online |

```mermaid
flowchart LR
  P1["Phase 1<br/>Storefront MVP<br/>business-only"] --> P2["Phase 2<br/>Books backend<br/>retire QuickBooks"]
  P2 --> P3["Phase 3<br/>Retail + payments<br/>depth"]
  P3 --> P4["Phase 4<br/>Negotiate at checkout<br/>Claude"]
  P4 --> P5["Phase 5<br/>Bill pay · voice ·<br/>trade-in · Ubuntu"]
  classDef now fill:#1E5A47,stroke:#0f3a2c,color:#fff,font-weight:600;
  class P1 now;
```

## D2. Phase-1 launch checklist (the "few days" store, business-only)
- [ ] Commerce core API + Postgres schema (C4 subset: catalog, pricing, cart, order/quote)
- [ ] Seed **real catalog** (top SKUs) with **real imagery** and **trade + retail prices**
- [ ] Storefront: **Home · PLP · PDP · Cart · Checkout** on brand (Part B)
- [ ] Business sign-in (OTP) → **trade pricing** shown
- [ ] Checkout: mobile money/bank **or** "Request quote/terms" → creates order/quote
- [ ] Order/quote confirmation + **ops notification** (WhatsApp/email)
- [ ] Deploy on Vercel (preview → prod), basic analytics
- [ ] "Request best price" is a **simple manual quote hook** (no AI yet)

## D3. Team & ownership (fill in)
Product/PM · Design/UI · Frontend · Backend · **Content/catalog (imagery + data)** · Ops/pricing rules · Payments/integrations.

## D4. Open decisions (need a call before/at build)
1. **Build commerce core ourselves (recommended) vs. headless commerce for v1 speed?** — gates C2/C3.
2. **Payment aggregator** — Kazang vs. Broadpay vs. Lenco vs. Flutterwave for MTN/Airtel/card/bank.
3. **v1 checkout:** instant pay, quote/terms, or both? (B2B often wants terms.)
4. **Catalog source & imagery owner** — who exports data, who supplies photos, by when.
5. **Pricing model** — tiers vs. per-account negotiated; where do trade prices come from today?
6. **Books integration timing** — phase 2 scope and who owns the Books app today.

---

*End of unified spec. Diagrams are embedded above (rendered `mermaid` in GitHub/Notion/most viewers).
Companion files: reference platforms & benchmarks (`references-and-benchmarks.md`), storefront brand
prototype (`store/index.html`, reference for the look — not the production build).*
