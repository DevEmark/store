# E-MARK — Product Requirements Document

**Status:** Draft v0.3
**Date:** 2026-07-28
**Owner:** njavwa@amano.so
**Sources:** Product notes + live sites ([emark-web.vercel.app](https://emark-web.vercel.app), [emark-books.vercel.app](https://emark-books.vercel.app))

> **How to read this doc:** Statements from the notes or the live sites are unmarked.
> Inferences are tagged **[ASSUMPTION]**. Recommendations I'm proposing (not yet decided) are tagged
> **[PROPOSAL]**. Unresolved items are in [§12 Open Questions](#12-open-questions).

---

## 1. Vision

**Position E-MARK as the leading technology company in Zambia** — one brand that sells the
devices, runs the software, and equips the organisations behind the country's businesses.

This is not a cold start. E-MARK already has **a strong clientele buying thousands of devices
annually** — enterprise and business consumers. The platform's first job is to let that existing
demand **shop seamlessly** online, instead of through manual, QuickBooks-driven back-and-forth.

Three pillars, one system:
1. **Commerce** — a seamless shopping platform for enterprise & business buyers (and retail), replacing manual quoting/ordering.
2. **EMARK Books** — a Square-style POS + bookkeeping product: **used internally by E-MARK first, then resold** to Zambian businesses.
3. **Enterprise & in-store** — device fleets, procurement, deployment, support, and physical Lusaka stores.

**Market:** Zambia. **Currency:** Zambian kwacha (ZMW / "K").

---

## 2. Strategic Context (where we are today)

- **Existing high-volume clientele** — thousands of devices sold annually to enterprise/business customers. The opportunity is to digitize and scale an existing relationship, not manufacture demand.
- **Today's tooling is QuickBooks** — E-MARK currently sends **receipts and quotations** via QuickBooks. This is the manual process the platform should absorb and improve on.
- **Physical presence** — in-person stores in Lusaka (Flagship, East Park, Copperbelt).
- **EMARK Books is live in early access** and E-MARK "runs its own books on it every single day" — validating it internally before reselling.
- **airdial (voice AI)** — a voice-agent platform; **secondary / later phase**, not a v1 dependency.

---

## 3. Architectural Direction — Books as the core backend **[PROPOSAL]**

> The owner's hunch: **EMARK Books should be the core backend platform where all inventory (and
> related data) lives.** This doc endorses that direction, with one dependency to resolve.

**Why it's the right instinct:**
- One **inventory + catalog + pricing** source of truth serves *all* surfaces — online store, in-store POS, enterprise quotes, and resold Books tenants — instead of separate stocks drifting apart.
- It lets E-MARK **retire QuickBooks**: receipts, quotations, sales, and the ledger all live in one owned system.
- It makes Books a **dogfooded product** — E-MARK runs its own commerce on the exact system it resells, which is the proof-of-capability story (G2).

**The dependency to resolve (important):**
The live Books app today is described as **local-first — "your books live on your device."** That
is great for a single independent shop, but it **cannot be the central backend** for E-MARK's own
inventory across web, stores, and enterprise. Making Books the core backend requires a
**server-side, multi-tenant data model** (E-MARK is tenant #1; resold customers are additional
tenants), with the on-device experience becoming a synced client rather than the source of truth.

**[PROPOSAL]** Treat Books' backend as two layers:
1. **E-MARK's own tenant** — the authoritative inventory/catalog/orders/ledger that the commerce platform reads and writes.
2. **The resale SaaS** — the same engine offered to other Zambian businesses.

*This is the single biggest architectural decision in the project — see [Q1](#12-open-questions).*

---

## 4. Goals & Objectives

| # | Objective | Why it matters |
|---|-----------|----------------|
| G1 | **Seamless shopping platform** for enterprise & business buyers (plus retail). | Digitizes the existing thousands-of-devices-a-year demand. |
| G2 | E-MARK as a **proof of capabilities** for wider enterprise software work. | Flagship that wins downstream deals. |
| G3 | **EMARK Books = Square-style POS + bookkeeping**, internal-first then resold. | Recurring product + the ledger/inventory backbone. |
| G4 | **Retire QuickBooks** — bring receipts & quotations in-house. | Own the workflow, cut manual overhead. |
| G5 | **One source of truth for inventory** across online, in-store, and enterprise. | Prevents stock drift; enables real-time availability. |
| G6 | Capture **frequency & usage** across commerce and Books. | Retention, pricing, reporting. |
| G7 | Streamline **enterprise quoting** — organize requests & issue quotes in natural language. | Faster high-touch motion; replaces QuickBooks quotes. |
| G8 | **Bill paying** (Kazang integration). | Frequency/engagement; secondary. |
| G9 | **Voice agents** via airdial. | Secondary / later phase. |

### Non-goals (v1) **[ASSUMPTION — confirm]**
- Reselling Books externally *before* it's solid as E-MARK's own backend.
- Voice agents (airdial) in the first release.
- Building our own bill-payment rails (integrate Kazang instead).

---

## 5. Channels
- **Online** — web/mobile app; delivery across Zambia.
- **WhatsApp** — "we quote, deliver, and keep the receipt"; key for enterprise/business quoting.
- **In store** — Lusaka locations; trade-in, certified repair, e-waste recycling.

---

## 6. Users & Roles

| Role | Description | Primary needs |
|------|-------------|---------------|
| **Enterprise / business buyer** | Existing high-volume device clients. | Self-serve catalog, agreed pricing, quotes, reorder, delivery, support. |
| **Retail buyer** | Individual buying devices. | Browse genuine stock, order, pay, trade-in. |
| **E-MARK ops / sales (back office)** | Internal team quoting & fulfilling. | Manage inventory, draft quotes in natural language, "keep the receipt." |
| **In-store staff** | Selling at Lusaka stores. | POS against shared inventory. |
| **Shop owner (resold Books user)** | External Zambian business — future. | Till, expenses, balance sheet, ZRA taxes. |
| **Admin** | Platform administrator. **[ASSUMPTION]** | Catalog, pricing, users, integrations, tenants. |

---

## 7. Platform Surfaces
- **Commerce web + mobile app** — enterprise/business/retail shopping, ordering, reordering.
- **EMARK Books (web app)** — POS ("Sell"), books, taxes; runs in any browser, syncs to the backend. Nav already includes **Devices**, linking Books to the device catalog.
- **Books backend** — **[PROPOSAL]** the core system of record: inventory, catalog, pricing, orders, receipts, quotations, ledger, taxes.
- **Back-office quoting console** — internal tool for enterprise quotes.

---

## 8. Functional Scope

### 8.1 Commerce — seamless shopping (G1, G5)
- Catalog of genuine devices by brand; **inventory/availability sourced from Books backend**.
- Enterprise/business accounts with **agreed pricing** and reordering. **[ASSUMPTION — confirm pricing model, Q6]**
- Cart, checkout, delivery across Zambia or in-store pickup.
- Order history, reordering, trade-in / repair booking.

### 8.2 EMARK Books — Square-style POS + bookkeeping (G3, G4)
- **Sell:** enter amount or tap a saved item; take **cash, MTN Money, Airtel Money, card, bank transfer, or credit**; sale booked instantly.
- **Expenses:** categorized (stock, rent, transport, salaries).
- **Balance sheet** in plain language (own / owe / worth).
- **Taxes:** countdowns + checklists for turnover tax, VAT, PAYE, NAPSA, NHIMA (ZRA).
- **Receipts & quotations** — bring the QuickBooks workflow in-house (G4).
- **Backup / sync** — currently on-device; **[PROPOSAL]** move to server-backed sync for E-MARK's tenant (see §3).

### 8.3 Enterprise quoting (G7)
- Requests arrive (app, WhatsApp, off-platform).
- Back office organizes them and drafts quotes **in natural language** — NL/LLM-assisted. **[ASSUMPTION — Q4]**
- Quote → accept → order → recorded in Books ("keep the receipt"). Replaces QuickBooks quotes.

### 8.4 Bill paying (G8) — secondary
- Pay bills in-app via **Kazang** (or equivalent) if APIs available. Categories TBD (Q8).

### 8.5 Voice agents — airdial (G9) — later
- Voice agents for phone ordering / quoting / support.

### 8.6 Frequency & usage (G6)
- Cadence/volume of orders, payments, Books activity → retention & reporting.

---

## 9. Key Integrations

| Integration | Purpose | Status / Unknowns |
|-------------|---------|-------------------|
| **EMARK Books backend** | **[PROPOSAL]** core source of truth: inventory, orders, receipts, quotes, ledger. | Needs server-side multi-tenant model — Q1. |
| **QuickBooks** | Current receipts & quotations. | **Migrate away from** (G4); possible one-time data export. Q9 |
| **Mobile money / card / bank** | Payments: MTN Money, Airtel Money, card, bank transfer, credit. | Which PSP/aggregator integrates these? Q3 |
| **Kazang** | Bill paying (maybe payments). | "May have APIs" — confirm. Q8 |
| **WhatsApp** | Quoting/support channel. | Manual or WhatsApp Business API? Q7 |
| **airdial** | Voice agents. | Secondary/later. Q10 |
| **NL / LLM tooling** | Assist back office in drafting/organizing quotes. | Build vs. buy. Q4 |

---

## 10. High-Level Flows

### 10.1 Enterprise/business order
1. Buyer signs in → browses catalog with **their pricing**, live availability from Books.
2. Adds devices → checkout or request a quote.
3. Pays (mobile money / bank / credit terms) → delivery or pickup.
4. Order + receipt recorded in **Books** (no QuickBooks).

### 10.2 Enterprise quote (replaces QuickBooks)
1. Request arrives → back office organizes it, drafts a quote in natural language.
2. Quote sent → accepted → becomes an order in Books.

### 10.3 EMARK Books sale (internal & resold)
1. Open till → tap item / enter amount → take payment.
2. Sale booked → expenses, balance sheet, tax obligations update.

---

## 11. Success Metrics **[ASSUMPTION — to agree]**
- **Commerce:** online order volume & value, % of the existing device demand transacted online, reorder rate.
- **Books:** internal daily use reliability, then external sign-ups / active tills once resold.
- **QuickBooks retirement:** receipts & quotes issued from Books vs. QuickBooks.
- **Enterprise:** quote turnaround, quote→order conversion, deal size.
- **Strategic:** enterprise-software leads attributable to E-MARK (G2).

---

## 12. Open Questions

1. **Books as core backend (biggest decision)** — Confirm making EMARK Books the server-side source of truth for inventory/orders/ledger. Current app is local-first ("data on your device"); moving to a multi-tenant server model is a significant re-architecture. In or out for v1?
2. **Inventory today** — Where does inventory currently live (QuickBooks? spreadsheets? nowhere central)? What's the migration path into Books?
3. **Payments** — Which provider(s)/aggregator for MTN Money, Airtel Money, card, bank transfer online? Credit terms for enterprise?
4. **Enterprise quoting** — Is "natural language to organize this" an LLM-assisted tool, or free-text today? Build vs. buy?
5. **Current codebases** — The two Vercel sites — are they just marketing/prototypes, or is there real app + backend code to extend? Where does the code live (repo)?
6. **Enterprise pricing** — Per-customer negotiated pricing, tiers, or list price? How are agreed prices stored/applied?
7. **WhatsApp** — Manual today or WhatsApp Business API? Should the platform auto-log ("keep the receipt")?
8. **Bill paying** — Which billers? Confirmed Kazang API?
9. **QuickBooks migration** — Historical data export needed, or clean start? Cutover plan?
10. **airdial** — Intended v1+ voice use case and timing?
11. **Sequencing** — Order of build: seamless commerce, Books-as-backend, enterprise quoting, bill paying, voice?

---

## 13. Suggested Next Steps
1. **Decide Q1** (Books as core backend) — it gates the architecture. **[PROPOSAL]** endorse it, and scope the server-side/multi-tenant work.
2. Confirm **current build state** behind both Vercel sites (Q5) — extend vs. build fresh.
3. Map **inventory + QuickBooks migration** (Q2, Q9).
4. Agree **v1 scope + sequencing** (Q11), then produce a technical architecture + phased roadmap.
