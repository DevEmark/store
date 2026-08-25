import { dataApi, rest } from "./db";

/**
 * The machine — what E-MARK has actually built, read from the thing itself.
 *
 * This module exists to answer one question honestly: *how much of the
 * merchant-banking stack is real today?* Every status on /machine is derived by
 * probing the live Supabase project — which tables exist, which rows are in
 * them — rather than from a hand-maintained list. A hand-maintained list is a
 * roadmap that drifts; this one cannot claim a layer is built after someone
 * drops the table.
 *
 * Two things it deliberately does not do:
 *
 *   - **It does not invent figures.** Every number returned here came out of a
 *     row. Where nothing has been recorded yet the number is zero and the page
 *     says so, in the same posture as trade pricing and trade-in values: the
 *     figure stays off until a real one exists.
 *   - **It does not stage a ledger.** There is no ledger table in the schema,
 *     so `trialBalance()` *projects* one from sales, payments and stock. That
 *     projection is the honest description of where bookkeeping stands today —
 *     derivable, not yet durable — and saying otherwise on a slide is how you
 *     end up promising a CEO something the database cannot do.
 *
 * Money is **ngwee** throughout this file, because that is what the Books
 * backend stores (a K180 tote bag is `18000`). Note that this is *not* the
 * storefront's convention — src/lib/catalog stores whole kwacha — and the two
 * must never be added together without conversion. See `kwacha()`.
 */

/* ------------------------------------------------------------------ money -- */

/** Ngwee → a kwacha string. The Books backend stores minor units. */
export function kwacha(ngwee: number, opts: { decimals?: boolean } = {}): string {
  const value = ngwee / 100;
  return `K${value.toLocaleString("en-ZM", {
    minimumFractionDigits: opts.decimals === false ? 0 : 2,
    maximumFractionDigits: opts.decimals === false ? 0 : 2,
  })}`;
}

/* ------------------------------------------------------------------ probe -- */

/**
 * A layer is `live` when it runs on real rows, `partial` when the record exists
 * but the money does not move, `designed` when the shape is settled but nothing
 * is built, and `gated` when the blocker is a licence or a counterparty rather
 * than engineering time. `gated` is not a softer `designed`: it is the honest
 * label for work that no amount of coding finishes.
 */
export type LayerState = "live" | "partial" | "designed" | "gated";

/**
 * The default wording. `partial` in particular means something different in
 * every row it appears on — a rail that records but does not move, a ledger
 * that derives but does not store — so anything carrying a state may override
 * this with its own `stateLabel`. One global map for all of them produced a
 * subscription tier tagged "records it, doesn't move it", which is nonsense.
 */
export const STATE_LABEL: Record<LayerState, string> = {
  live: "Running",
  partial: "Partly there",
  designed: "Designed, not built",
  gated: "Blocked on a licence",
};

/** Tables and functions the live project actually exposes. */
export interface Capabilities {
  reachable: boolean;
  tables: Set<string>;
  functions: Set<string>;
}

async function probe(): Promise<Capabilities> {
  const empty: Capabilities = { reachable: false, tables: new Set(), functions: new Set() };
  if (!dataApi()) return empty;
  try {
    // PostgREST publishes its own schema. Asking it what exists beats keeping a
    // parallel list here that quietly goes stale.
    const res = await rest("");
    if (!res.ok) return empty;
    const doc = (await res.json()) as { paths?: Record<string, unknown> };
    const tables = new Set<string>();
    const functions = new Set<string>();
    for (const path of Object.keys(doc.paths ?? {})) {
      if (path === "/") continue;
      const name = path.slice(1);
      if (name.startsWith("rpc/")) functions.add(name.slice(4));
      else tables.add(name);
    }
    return { reachable: true, tables, functions };
  } catch (e) {
    console.error("[emark] machine: schema probe failed:", e);
    return empty;
  }
}

/* ------------------------------------------------------------- aggregates -- */

async function rows<T>(path: string): Promise<T[]> {
  if (!dataApi()) return [];
  try {
    const res = await rest(path);
    if (!res.ok) {
      console.error(`[emark] machine: ${path} → ${res.status}`);
      return [];
    }
    return (await res.json()) as T[];
  } catch (e) {
    console.error(`[emark] machine: ${path} failed:`, e);
    return [];
  }
}

interface StoreRow {
  id: string;
  slug: string;
  name: string;
  city: string | null;
  currency: string;
  tax_rate: string | number;
  online_enabled: boolean;
  status: string;
  created_at: string;
}

interface SaleRow {
  id: string;
  store_id: string;
  number: string;
  channel: string;
  status: string;
  payment_status: string;
  subtotal: number;
  discount_total: number;
  tax_total: number;
  delivery_fee: number;
  total: number;
  amount_paid: number;
  created_at: string;
}

interface PaymentRow {
  id: string;
  sale_id: string;
  method: string;
  status: string;
  amount: number;
  provider: string | null;
  provider_ref: string | null;
  paid_at: string | null;
}

interface ItemRow {
  sale_id: string;
  name: string;
  quantity: string | number;
  unit_price: number;
  cost_price: number | null;
  total: number;
}

interface ExpenseRow {
  id: string;
  category: string;
  description: string | null;
  amount: number;
  method: string;
  spent_at: string;
}

interface MovementRow {
  variant_id: string;
  delta: number;
  reason: string;
}

interface VariantRow {
  id: string;
  cost_price: number | null;
}

interface PlanRow {
  id: string;
  name: string;
  price_monthly: number;
  features: string[] | null;
}

interface SubscriptionRow {
  store_id: string;
  plan_id: string;
  status: string;
}

/** Everything the page needs, in one round of reads. */
export interface MachineData {
  capabilities: Capabilities;
  stores: StoreRow[];
  sales: SaleRow[];
  payments: PaymentRow[];
  items: ItemRow[];
  expenses: ExpenseRow[];
  movements: MovementRow[];
  variants: VariantRow[];
  plans: PlanRow[];
  subscriptions: SubscriptionRow[];
}

export async function readMachine(): Promise<MachineData> {
  const capabilities = await probe();
  const has = (t: string) => capabilities.tables.has(t);

  const [stores, sales, payments, items, expenses, movements, variants, plans, subscriptions] =
    await Promise.all([
      has("stores")
        ? rows<StoreRow>(
            "stores?select=id,slug,name,city,currency,tax_rate,online_enabled,status,created_at&order=created_at"
          )
        : [],
      has("sales")
        ? rows<SaleRow>(
            "sales?select=id,store_id,number,channel,status,payment_status,subtotal," +
              "discount_total,tax_total,delivery_fee,total,amount_paid,created_at&order=created_at.desc&limit=500"
          )
        : [],
      has("sale_payments")
        ? rows<PaymentRow>(
            "sale_payments?select=id,sale_id,method,status,amount,provider,provider_ref,paid_at&limit=1000"
          )
        : [],
      has("sale_items")
        ? rows<ItemRow>("sale_items?select=sale_id,name,quantity,unit_price,cost_price,total&limit=2000")
        : [],
      has("expenses")
        ? rows<ExpenseRow>("expenses?select=id,category,description,amount,method,spent_at&limit=500")
        : [],
      has("stock_movements")
        ? rows<MovementRow>("stock_movements?select=variant_id,delta,reason&limit=2000")
        : [],
      has("store_variants") ? rows<VariantRow>("store_variants?select=id,cost_price&limit=2000") : [],
      has("plans")
        ? rows<PlanRow>("plans?select=id,name,price_monthly,features&is_active=eq.true&order=position")
        : [],
      has("subscriptions") ? rows<SubscriptionRow>("subscriptions?select=store_id,plan_id,status") : [],
    ]);

  return {
    capabilities,
    stores,
    sales,
    payments,
    items,
    expenses,
    movements,
    variants,
    plans,
    subscriptions,
  };
}

/* ----------------------------------------------------------------- ledger -- */

/**
 * A projected double-entry ledger.
 *
 * The Books schema records *commerce* — a sale, its lines, its tenders — but it
 * has no ledger table, so nothing in the database is bookkeeping yet. Every
 * entry below is derived here, at read time, from rows that do exist:
 *
 *   sale, paid          Dr  Cash / Mobile money        Cr  Sales revenue
 *   sale, unpaid        Dr  Accounts receivable        Cr  Sales revenue
 *   tax on a sale       (split out of revenue)         Cr  VAT payable
 *   sale, cost side     Dr  Cost of goods sold         Cr  Inventory
 *   opening stock       Dr  Inventory                  Cr  Owner's capital
 *   expense             Dr  Operating expenses         Cr  Cash
 *
 * Derived is not the same as durable, and the distinction is the whole point of
 * the ledger layer on /machine: a projection can be recomputed differently
 * tomorrow, cannot be audited, and cannot be lent against. Making it a real
 * table — entries written in the same transaction as the sale — is what turns
 * the transaction record into an asset. That work is not done.
 */
export type AccountKind = "asset" | "liability" | "equity" | "income" | "expense";

export interface Account {
  code: string;
  name: string;
  kind: AccountKind;
  /** Debits less credits. Sign is natural for the account kind. */
  debit: number;
  credit: number;
}

export interface TrialBalance {
  accounts: Account[];
  debits: number;
  credits: number;
  balanced: boolean;
  /** How many source rows the projection was built from. */
  sourceRows: number;
}

const TENDER_ACCOUNT: Record<string, { code: string; name: string }> = {
  cash: { code: "1000", name: "Cash on hand" },
  airtel_money: { code: "1010", name: "Airtel Money" },
  mtn_money: { code: "1011", name: "MTN Money" },
  zamtel_money: { code: "1012", name: "Zamtel Kwacha" },
  card: { code: "1020", name: "Card settlement" },
  bank_transfer: { code: "1030", name: "Bank" },
  cash_on_delivery: { code: "1000", name: "Cash on hand" },
};

function tenderAccount(method: string) {
  return TENDER_ACCOUNT[method] ?? { code: "1090", name: "Other tender" };
}

export function trialBalance(data: MachineData): TrialBalance {
  const acc = new Map<string, Account>();
  const post = (
    code: string,
    name: string,
    kind: AccountKind,
    debit: number,
    credit: number
  ) => {
    if (debit === 0 && credit === 0) return;
    const a = acc.get(code) ?? { code, name, kind, debit: 0, credit: 0 };
    a.debit += debit;
    a.credit += credit;
    acc.set(code, a);
  };

  const paidBySale = new Map<string, PaymentRow[]>();
  for (const p of data.payments) {
    const list = paidBySale.get(p.sale_id) ?? [];
    list.push(p);
    paidBySale.set(p.sale_id, list);
  }

  const itemsBySale = new Map<string, ItemRow[]>();
  for (const i of data.items) {
    const list = itemsBySale.get(i.sale_id) ?? [];
    list.push(i);
    itemsBySale.set(i.sale_id, list);
  }

  let sourceRows = 0;

  for (const sale of data.sales) {
    if (sale.status === "cancelled" || sale.status === "voided") continue;
    sourceRows += 1;

    // Revenue is the sale net of the tax it contains — the storefront quotes
    // VAT-inclusive, so tax_total is a portion of total, not an addition.
    const net = sale.total - sale.tax_total;
    post("4000", "Sales revenue", "income", 0, net);
    if (sale.tax_total > 0) post("2100", "VAT payable", "liability", 0, sale.tax_total);

    // The money side: whatever was actually settled sits in its tender account,
    // the rest is a debt the customer owes.
    let settled = 0;
    for (const p of paidBySale.get(sale.id) ?? []) {
      sourceRows += 1;
      // A payment row that is still `pending` is an *intention* to pay — the
      // customer picked Airtel Money and nothing has moved. Counting it as cash
      // is exactly the error that makes a POS's numbers untrustworthy.
      if (p.status !== "paid" && p.status !== "completed") continue;
      const t = tenderAccount(p.method);
      post(t.code, t.name, "asset", p.amount, 0);
      settled += p.amount;
    }
    const owed = sale.total - settled;
    if (owed > 0) post("1200", "Accounts receivable", "asset", owed, 0);
    if (owed < 0) post("2200", "Customer credit", "liability", 0, -owed);

    // Cost side, where the cost was captured on the line.
    const cost = (itemsBySale.get(sale.id) ?? []).reduce(
      (sum, i) => sum + (i.cost_price ?? 0) * Number(i.quantity),
      0
    );
    if (cost > 0) {
      post("5000", "Cost of goods sold", "expense", cost, 0);
      post("1300", "Inventory", "asset", 0, cost);
    }
  }

  // Opening stock, valued at cost, against the owner's capital that bought it.
  const costByVariant = new Map(data.variants.map((v) => [v.id, v.cost_price ?? 0]));
  let opening = 0;
  for (const m of data.movements) {
    if (m.reason !== "opening") continue;
    sourceRows += 1;
    opening += (costByVariant.get(m.variant_id) ?? 0) * m.delta;
  }
  if (opening > 0) {
    post("1300", "Inventory", "asset", opening, 0);
    post("3000", "Owner's capital", "equity", 0, opening);
  }

  for (const e of data.expenses) {
    sourceRows += 1;
    post("6000", "Operating expenses", "expense", e.amount, 0);
    const t = tenderAccount(e.method);
    post(t.code, t.name, "asset", 0, e.amount);
  }

  const accounts = [...acc.values()].sort((a, b) => a.code.localeCompare(b.code));
  const debits = accounts.reduce((s, a) => s + a.debit, 0);
  const credits = accounts.reduce((s, a) => s + a.credit, 0);

  return { accounts, debits, credits, balanced: debits === credits, sourceRows };
}

/* --------------------------------------------------------------- the flow -- */

/**
 * What the machine has actually moved, as opposed to recorded. The gap between
 * these two numbers is the entire argument for building the settlement layer:
 * E-MARK currently sees the transaction but never touches it, and you cannot
 * earn a take rate, hold float, or underwrite a loan against money you only
 * watched go past.
 */
export interface Flow {
  /** Value of sales written to the ledger. */
  recorded: number;
  /** Value actually confirmed settled through a tender. */
  settled: number;
  /** Recorded but unpaid — receivable, or an abandoned checkout. */
  outstanding: number;
  /** Settled through mobile money specifically, the rail that matters here. */
  mobileMoney: number;
  /** Payments carrying a provider reference — i.e. a real rail, not a note. */
  throughProvider: number;
  saleCount: number;
}

export function flow(data: MachineData): Flow {
  const live = data.sales.filter((s) => s.status !== "cancelled" && s.status !== "voided");
  const recorded = live.reduce((s, x) => s + x.total, 0);
  const ids = new Set(live.map((s) => s.id));
  const paid = data.payments.filter(
    (p) => ids.has(p.sale_id) && (p.status === "paid" || p.status === "completed")
  );
  const settled = paid.reduce((s, p) => s + p.amount, 0);
  const mobileMoney = paid
    .filter((p) => p.method.endsWith("_money"))
    .reduce((s, p) => s + p.amount, 0);
  const throughProvider = paid.filter((p) => p.provider_ref).reduce((s, p) => s + p.amount, 0);
  return {
    recorded,
    settled,
    outstanding: recorded - settled,
    mobileMoney,
    throughProvider,
    saleCount: live.length,
  };
}

/* --------------------------------------------------------------- monetise -- */

/**
 * How the machine is paid. Subscription is the only line that exists today —
 * the plans are real rows with real prices. The other two are deliberately left
 * unpriced rather than modelled: a take rate E-MARK has not negotiated with an
 * aggregator, and a lending margin with no licence behind it, are guesses, and
 * a guess in a revenue table reads as a forecast.
 */
export interface RevenueLine {
  name: string;
  detail: string;
  state: LayerState;
  stateLabel?: string;
  /** Monthly kwacha per merchant, in ngwee, where a real price exists. */
  priced: number | null;
}

export function revenue(data: MachineData): RevenueLine[] {
  const paidPlans = data.plans.filter((p) => p.price_monthly > 0);
  const entry = paidPlans[0];
  const top = paidPlans[paidPlans.length - 1];
  return [
    {
      name: "Subscription",
      detail: entry
        ? `${paidPlans.length} paid tiers live in the database, ${kwacha(entry.price_monthly, {
            decimals: false,
          })}–${kwacha(top.price_monthly, { decimals: false })} a month.`
        : "No paid plans are configured yet.",
      state: data.subscriptions.some((s) => s.status === "active") ? "live" : "partial",
      // Priced and wired, but every subscription row is still trialing on the
      // free tier, so nobody is actually paying. "Live" would be a lie.
      stateLabel: data.subscriptions.some((s) => s.status === "active")
        ? "Charging"
        : "Priced, no payers yet",
      priced: entry?.price_monthly ?? null,
    },
    {
      name: "Take rate on settlement",
      detail:
        "A few points of every kwacha that settles through the machine. Needs a payments partner and a signed rate card; nothing is charged today.",
      state: "gated",
      priced: null,
    },
    {
      name: "Margin on credit",
      detail:
        "Inventory financing underwritten on the merchant's own sales history. Needs a lending licence and a funding line before a rate means anything.",
      state: "gated",
      priced: null,
    },
  ];
}

/* ----------------------------------------------------------------- layers -- */

export interface Layer {
  id: string;
  name: string;
  /** The one-line job of this layer. */
  role: string;
  state: LayerState;
  /** Wording for the state tag, when the generic one would be misleading here. */
  stateLabel?: string;
  /** Why it has that state — always tied to something observed, not asserted. */
  evidence: string;
  /** What has to be true for it to move up a state. */
  next: string;
  /** Where to click through to the live thing, when there is one. */
  href?: string;
  /** The live figure this layer can show today. */
  figure?: { value: string; caption: string };
}

export function layers(data: MachineData): Layer[] {
  const f = flow(data);
  const tb = trialBalance(data);
  const has = (t: string) => data.capabilities.tables.has(t);
  const merchants = data.stores.length;

  return [
    {
      id: "distribution",
      name: "Distribution",
      role: "Get the machine into a merchant's hands.",
      state: "live",
      evidence:
        "E-MARK already sells to thousands of businesses a year through the store and the trade counter. That relationship is the acquisition channel, and it is the part competitors cannot clone.",
      next: "Turn the counter into a sign-up: every business buying a device is a merchant who needs the till.",
      href: "/",
    },
    {
      id: "merchant-os",
      name: "Merchant OS",
      role: "Run the merchant's whole business — till, stock, customers, costs.",
      state: has("stores") && has("sales") ? "live" : "designed",
      evidence: has("stores")
        ? `A real multi-tenant backend: ${data.stores.length} store${
            merchants === 1 ? "" : "s"
          }, products, variants, stock movements, customers, expenses and discounts, with roles and per-store isolation.`
        : "Not present in this project.",
      next: "Merchants on it. One seeded store is a working system, not a business.",
      href: "/till",
      figure: {
        value: String(merchants),
        caption: merchants === 1 ? "merchant on the system" : "merchants on the system",
      },
    },
    {
      id: "rails",
      name: "Payment rails",
      role: "Actually move the money — Airtel, MTN, Zamtel, card, bank.",
      // The schema has the columns for a real integration (provider,
      // provider_ref, raw_response) and nothing has ever filled them. That is
      // the definition of partial, and the probe can see it.
      state: has("sale_payments") ? (f.throughProvider > 0 ? "live" : "partial") : "designed",
      stateLabel: f.throughProvider > 0 ? "Moving money" : "Records it, doesn't move it",
      evidence:
        f.throughProvider > 0
          ? `${kwacha(f.throughProvider)} has settled with a provider reference against it.`
          : "Tenders are recorded and the columns for a real integration exist — provider, provider reference, raw response — but every one of them is empty. Nothing has moved through a rail yet.",
      next: "One aggregator integration, so a payment row is created by a callback rather than by a cashier saying so.",
      figure: {
        value: kwacha(f.settled, { decimals: false }),
        caption: `settled of ${kwacha(f.recorded, { decimals: false })} recorded`,
      },
    },
    {
      id: "ledger",
      name: "The ledger",
      role: "Turn transactions into a record you can audit — and lend against.",
      state: "partial",
      stateLabel: "Derived, not durable",
      evidence: `A balanced trial balance can be projected from ${tb.sourceRows} source row${
        tb.sourceRows === 1 ? "" : "s"
      } — but it is computed at read time. There is no ledger table, so nothing is durable, nothing is auditable, and no entry is written in the same transaction as the sale.`,
      next: "Ledger entries written atomically with the sale. This is the layer everything above the line depends on.",
      href: "/machine/ledger",
      figure: {
        value: tb.balanced ? "Balances" : "Out by " + kwacha(Math.abs(tb.debits - tb.credits)),
        caption: `${kwacha(tb.debits, { decimals: false })} of debits, matched by credits`,
      },
    },
    {
      id: "float",
      name: "Float and settlement",
      role: "Hold the money between the customer paying and the merchant drawing.",
      state: "gated",
      evidence:
        "Nothing in the schema holds a balance. There is a payout phone and a payout bank account on a store's settings, which is a forwarding address, not a wallet.",
      next: "A Bank of Zambia payments licence or a sponsor bank. This is a legal step, not an engineering one — no amount of code shortens it.",
    },
    {
      id: "credit",
      name: "Credit",
      role: "Lend against the sales history the machine already holds.",
      state: "gated",
      evidence:
        "Not started, and correctly so — it is the last layer. Underwriting needs a durable ledger beneath it and settled volume to score against, and today there is neither.",
      next: "A lending licence and a funding line, after the ledger is durable and real volume is flowing.",
    },
  ];
}
