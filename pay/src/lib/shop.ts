import "server-only";

import { asAdmin, asUser } from "@/lib/supabase";
import type { Ngwee } from "@/lib/money";

/**
 * The merchant OS, as Pay uses it.
 *
 * These are the same `shop_*` tables and functions E-MARK Books runs on — Pay
 * is that product under a new brand, so nothing here is a second copy of
 * anything. What this module adds is the small amount of shape the counter
 * needs: which stores a person may stand at, what is on the shelf, and one
 * function that turns a basket into a paid sale.
 *
 * Everything is called with the merchant's own access token, so RLS is the
 * authorisation model and this file never has to re-implement one.
 */

/* ── payment methods ──────────────────────────────────────────────────────── */

/**
 * `public.shop_payment_method`, exactly. Adding a value here without adding it
 * to the enum in Postgres produces a 400 at the till, so this list is copied
 * from the database rather than invented.
 */
export const METHODS = [
  { id: "cash", label: "Cash", hint: "Notes in the drawer" },
  { id: "mtn_momo", label: "MTN MoMo", hint: "Request to their phone" },
  { id: "airtel_money", label: "Airtel Money", hint: "Request to their phone" },
  { id: "zamtel_kwacha", label: "Zamtel Kwacha", hint: "Request to their phone" },
  { id: "card", label: "Card", hint: "Tap, chip or swipe" },
  { id: "bank_transfer", label: "Bank transfer", hint: "Paid into the account" },
] as const;

export type MethodId = (typeof METHODS)[number]["id"];

export function isMethod(value: string): value is MethodId {
  return METHODS.some((m) => m.id === value);
}

export function methodLabel(id: string): string {
  return METHODS.find((m) => m.id === id)?.label ?? id;
}

/* ── types ────────────────────────────────────────────────────────────────── */

export interface Store {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  currency: string;
  role: string;
}

export interface Item {
  /** The variant id — what `shop_record_sale` actually sells. */
  variantId: string;
  name: string;
  variantName: string | null;
  price: Ngwee;
  sku: string | null;
  image: string | null;
}

export interface Sale {
  id: string;
  number: string;
  total: Ngwee;
  amountPaid: Ngwee;
  paymentStatus: string;
  customerName: string | null;
  createdAt: string;
  method: string | null;
}

export interface Stats {
  revenue: Ngwee;
  orders: number;
  itemsSold: number;
  top: { name: string; qty: number; revenue: Ngwee }[];
}

/* ── reads ────────────────────────────────────────────────────────────────── */

async function json<T>(res: Response, fallback: T, what: string): Promise<T> {
  if (!res.ok) {
    console.error(`[pay] ${what}: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return fallback;
  }
  return (await res.json()) as T;
}

/**
 * The stores this person may actually stand at.
 *
 * Driven from `store_members`, not from `stores` — a merchant can *see* other
 * published shops through RLS (the storefront needs that), so selecting stores
 * directly would offer someone a till they have no business at.
 */
export async function myStores(token: string): Promise<Store[]> {
  const res = await asUser(
    token,
    "store_members?select=role,stores(id,name,slug,city,currency)&order=created_at.asc",
  );
  type Row = {
    role: string;
    stores: { id: string; name: string; slug: string; city: string | null; currency: string } | null;
  };
  const rows = await json<Row[]>(res, [], "myStores");
  return rows
    .filter((r) => r.stores)
    .map((r) => ({ ...r.stores!, role: r.role }));
}

/** Everything sellable at this store, cheapest lookup first: one join, one trip. */
export async function items(token: string, storeId: string): Promise<Item[]> {
  const res = await asUser(
    token,
    `store_variants?select=id,name,sku,price,image_url,store_products!inner(name,images,is_published)` +
      `&store_id=eq.${storeId}&is_active=eq.true&order=created_at.asc&limit=200`,
  );
  type Row = {
    id: string;
    name: string | null;
    sku: string | null;
    price: number;
    image_url: string | null;
    store_products: { name: string; images: string[] | null; is_published: boolean } | null;
  };
  const rows = await json<Row[]>(res, [], "items");
  return rows
    .filter((r) => r.store_products && r.name !== CUSTOM_VARIANT)
    .map((r) => ({
      variantId: r.id,
      name: r.store_products!.name,
      // "Default" is the variant every single-option product gets; showing it
      // on a till button would be noise on every tile.
      variantName: r.name && r.name !== "Default" ? r.name : null,
      price: r.price,
      sku: r.sku,
      image: r.image_url ?? r.store_products!.images?.[0] ?? null,
    }));
}

/** Today's takings, from the same function the Books dashboard reads. */
export async function stats(token: string, storeId: string): Promise<Stats> {
  const from = new Date();
  from.setHours(0, 0, 0, 0);
  const res = await asUser(
    token,
    `rpc/shop_dashboard_stats?p_store=${storeId}&p_from=${encodeURIComponent(from.toISOString())}`,
  );
  type Raw = {
    revenue?: number;
    orders?: number;
    items_sold?: number | string;
    top_products?: { name: string; qty: number | string; revenue: number }[];
  };
  const raw = await json<Raw>(res, {}, "stats");
  return {
    revenue: raw.revenue ?? 0,
    orders: raw.orders ?? 0,
    itemsSold: Number(raw.items_sold ?? 0),
    top: (raw.top_products ?? []).map((t) => ({
      name: t.name,
      qty: Number(t.qty),
      revenue: t.revenue,
    })),
  };
}

/** The last sales taken at this store, newest first. */
export async function recentSales(
  token: string,
  storeId: string,
  limit = 25,
  sinceISO?: string,
): Promise<Sale[]> {
  const res = await asUser(
    token,
    `sales?select=id,number,total,amount_paid,payment_status,customer_name,created_at,sale_payments(method)` +
      `&store_id=eq.${storeId}` +
      (sinceISO ? `&created_at=gte.${encodeURIComponent(sinceISO)}` : "") +
      `&order=created_at.desc&limit=${limit}`,
  );
  type Row = {
    id: string;
    number: string;
    total: number;
    amount_paid: number;
    payment_status: string;
    customer_name: string | null;
    created_at: string;
    sale_payments: { method: string }[] | null;
  };
  const rows = await json<Row[]>(res, [], "recentSales");
  return rows.map((r) => ({
    id: r.id,
    number: r.number,
    total: r.total,
    amountPaid: r.amount_paid,
    paymentStatus: r.payment_status,
    customerName: r.customer_name,
    createdAt: r.created_at,
    method: r.sale_payments?.[0]?.method ?? null,
  }));
}

/**
 * What was taken today, split by how it arrived.
 *
 * Square's home screen answers "how much, and in what form" before anything
 * else, and in Zambia the second half is the interesting one: a merchant wants
 * to know how much of the day is sitting in a MoMo wallet rather than in the
 * drawer. Summed here rather than in the database because it is one small
 * query over one day of a single shop's sales, and adding a function to a
 * shared ledger for a display detail is the wrong trade.
 */
export interface TenderSlice {
  method: string;
  amount: Ngwee;
  count: number;
}

export async function tenderSplit(
  token: string,
  storeId: string,
  sinceISO: string,
): Promise<TenderSlice[]> {
  const res = await asUser(
    token,
    `sale_payments?select=method,amount,sales!inner(store_id,created_at)` +
      `&sales.store_id=eq.${storeId}&sales.created_at=gte.${encodeURIComponent(sinceISO)}&limit=2000`,
  );
  type Row = { method: string; amount: number };
  const rows = await json<Row[]>(res, [], "tenderSplit");

  const byMethod = new Map<string, TenderSlice>();
  for (const row of rows) {
    const slice = byMethod.get(row.method) ?? { method: row.method, amount: 0, count: 0 };
    slice.amount += row.amount;
    slice.count += 1;
    byMethod.set(row.method, slice);
  }
  return [...byMethod.values()].sort((a, b) => b.amount - a.amount);
}

/* ── one sale, in full ────────────────────────────────────────────────────── */

export interface SaleLine {
  name: string;
  quantity: number;
  unitPrice: Ngwee;
  total: Ngwee;
}

export interface Receipt {
  sale: Sale;
  lines: SaleLine[];
  payments: { method: string; amount: Ngwee }[];
  subtotal: Ngwee;
  tax: Ngwee;
}

/**
 * The receipt behind a row in the transaction list.
 *
 * The lines are fetched separately from the sale rather than as a nested
 * select, so that a shop whose ledger names its line table differently still
 * gets a readable receipt — a missing line list degrades to a total, where a
 * failed join would degrade to a blank page.
 */
export async function receipt(token: string, saleId: string): Promise<Receipt | null> {
  const CORE = "id,number,total,amount_paid,payment_status,customer_name,created_at,sale_payments(method,amount)";

  let [saleRes, lineRes] = await Promise.all([
    asUser(token, `sales?select=${CORE},subtotal,tax&id=eq.${saleId}&limit=1`),
    asUser(
      token,
      `sale_items?select=name,quantity,unit_price,total&sale_id=eq.${saleId}&order=created_at.asc`,
    ),
  ]);

  // A shop whose ledger does not break VAT out into its own column would fail
  // the whole select on `subtotal,tax` and leave the merchant looking at a 404
  // for a sale that plainly exists. The breakdown is a nicety; the sale is not.
  if (!saleRes.ok) {
    saleRes = await asUser(token, `sales?select=${CORE}&id=eq.${saleId}&limit=1`);
  }

  type SaleRow = {
    id: string;
    number: string;
    total: number;
    subtotal: number | null;
    tax: number | null;
    amount_paid: number;
    payment_status: string;
    customer_name: string | null;
    created_at: string;
    sale_payments: { method: string; amount: number }[] | null;
  };
  const rows = await json<SaleRow[]>(saleRes, [], "receipt");
  const row = rows[0];
  if (!row) return null;

  type LineRow = { name: string; quantity: number; unit_price: number; total: number };
  const lines = await json<LineRow[]>(lineRes, [], "receipt lines");

  return {
    sale: {
      id: row.id,
      number: row.number,
      total: row.total,
      amountPaid: row.amount_paid,
      paymentStatus: row.payment_status,
      customerName: row.customer_name,
      createdAt: row.created_at,
      method: row.sale_payments?.[0]?.method ?? null,
    },
    lines: lines.map((l) => ({
      name: l.name,
      quantity: Number(l.quantity),
      unitPrice: l.unit_price,
      total: l.total,
    })),
    payments: (row.sale_payments ?? []).map((p) => ({ method: p.method, amount: p.amount })),
    subtotal: row.subtotal ?? row.total,
    tax: row.tax ?? 0,
  };
}

/* ── writes ───────────────────────────────────────────────────────────────── */

export interface Line {
  variantId: string;
  quantity: number;
  /** Overrides the variant's own price. Used only by the custom-amount line. */
  unitPrice?: Ngwee;
}

export interface Charged {
  ok: true;
  saleId: string;
  number: string;
  total: Ngwee;
}

export interface ChargeFailed {
  ok: false;
  message: string;
}

/**
 * Takes the money and writes the sale — one call, one transaction.
 *
 * `shop_record_sale` is what makes the payment *be* the paperwork: it numbers
 * the sale, writes the lines, records the payment, and moves stock, atomically.
 *
 * `p_amount_paid` is deliberately **not** sent. Left off, the function settles
 * the sale in full against its own computed total — which is the only total
 * that can be right, because tax depends on the store's rate and whether it is
 * inclusive. Working the figure out here and sending it back would be this app
 * second-guessing the ledger, and would quietly under- or over-pay a sale the
 * day someone switches VAT on.
 */
export async function charge(
  token: string,
  storeId: string,
  lines: Line[],
  method: MethodId,
  customerName?: string,
): Promise<Charged | ChargeFailed> {
  const res = await asUser(token, "rpc/shop_record_sale", {
    method: "POST",
    body: {
      p_store: storeId,
      p_items: lines.map((l) => ({
        variant_id: l.variantId,
        quantity: l.quantity,
        ...(l.unitPrice === undefined ? {} : { unit_price: l.unitPrice }),
      })),
      p_method: method,
      p_channel: "pos",
      ...(customerName ? { p_customer_name: customerName } : {}),
    },
  });

  if (!res.ok) {
    const text = await res.text();
    console.error(`[pay] charge failed: ${res.status} ${text.slice(0, 400)}`);
    // Postgres RAISE messages are written for a person ("variant … not found in
    // this store"), so they are worth surfacing. Anything else is ours.
    let message = "The sale could not be recorded. Nothing was charged.";
    try {
      const body = JSON.parse(text) as { message?: string; code?: string };
      if (body.code === "P0001" && body.message) message = body.message;
      if (body.code === "42501") message = "You are not a member of this store.";
    } catch {
      /* keep the generic message */
    }
    return { ok: false, message };
  }

  const sale = (await res.json()) as { id: string; number: string; total: number };
  return { ok: true, saleId: sale.id, number: sale.number, total: sale.total };
}

/**
 * What a basket comes to, worked out by the database.
 *
 * Needed because a mobile-money push has to name a figure before any sale
 * exists. The till knows a total too, but the till's total is arithmetic in a
 * browser; this one is `pay_quote`, which reads the same prices and applies the
 * same tax rules `shop_record_sale` will. When they disagree the database wins,
 * because it is the one the customer's money ends up measured against.
 */
export async function quote(token: string, storeId: string, lines: Line[]): Promise<Ngwee | null> {
  const res = await asUser(token, "rpc/pay_quote", {
    method: "POST",
    body: {
      p_store: storeId,
      p_items: lines.map((l) => ({
        variant_id: l.variantId,
        quantity: l.quantity,
        ...(l.unitPrice === undefined ? {} : { unit_price: l.unitPrice }),
      })),
    },
  });
  if (!res.ok) {
    console.error(`[pay] quote: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return null;
  }
  return (await res.json()) as Ngwee;
}

/* ── the custom-amount line ───────────────────────────────────────────────── */

/**
 * Every sale line must point at a real variant — the database enforces it, so
 * "just type an amount" needs something to point at. Each store gets one
 * unpublished, untracked product for the purpose, created the first time it is
 * needed and reused forever after; the amount rides on `unit_price`.
 *
 * It is deliberately unpublished so it can never appear on a storefront, and
 * untracked so it never moves stock.
 */
const CUSTOM_SLUG = "pay-custom-amount";
const CUSTOM_VARIANT = "Custom amount";

export async function customAmountVariant(token: string, storeId: string): Promise<string | null> {
  const found = await asUser(
    token,
    `store_variants?select=id&store_id=eq.${storeId}&name=eq.${encodeURIComponent(CUSTOM_VARIANT)}&limit=1`,
  );
  const existing = await json<{ id: string }[]>(found, [], "customAmountVariant lookup");
  if (existing[0]) return existing[0].id;

  const productRes = await asUser(token, "store_products", {
    method: "POST",
    prefer: "return=representation",
    body: {
      store_id: storeId,
      name: CUSTOM_VARIANT,
      slug: CUSTOM_SLUG,
      base_price: 0,
      unit: "each",
      track_stock: false,
      is_published: false,
    },
  });
  const product = await json<{ id: string }[]>(productRes, [], "customAmountVariant product");
  if (!product[0]) return null;

  const variantRes = await asUser(token, "store_variants", {
    method: "POST",
    prefer: "return=representation",
    body: {
      store_id: storeId,
      product_id: product[0].id,
      name: CUSTOM_VARIANT,
      price: 0,
      is_default: true,
      is_active: true,
    },
  });
  const variant = await json<{ id: string }[]>(variantRes, [], "customAmountVariant variant");
  return variant[0]?.id ?? null;
}

/* ── the item library ─────────────────────────────────────────────────────── */

export interface CatalogueItem extends Item {
  productId: string;
  active: boolean;
}

/**
 * Everything in the shop, sellable or not.
 *
 * `items()` is what the till draws and so it hides anything switched off;
 * the library has to show those too, because switching one back on is the
 * whole reason someone opens this screen.
 */
export async function catalogue(token: string, storeId: string): Promise<CatalogueItem[]> {
  const res = await asUser(
    token,
    `store_variants?select=id,name,sku,price,image_url,is_active,product_id,store_products!inner(name,images)` +
      `&store_id=eq.${storeId}&order=created_at.desc&limit=300`,
  );
  type Row = {
    id: string;
    name: string | null;
    sku: string | null;
    price: number;
    image_url: string | null;
    is_active: boolean;
    product_id: string;
    store_products: { name: string; images: string[] | null } | null;
  };
  const rows = await json<Row[]>(res, [], "catalogue");
  return rows
    .filter((r) => r.store_products && r.name !== CUSTOM_VARIANT)
    .map((r) => ({
      variantId: r.id,
      productId: r.product_id,
      name: r.store_products!.name,
      variantName: r.name && r.name !== "Default" ? r.name : null,
      price: r.price,
      sku: r.sku,
      image: r.image_url ?? r.store_products!.images?.[0] ?? null,
      active: r.is_active,
    }));
}

/**
 * Adds one thing to sell.
 *
 * A product and its single variant, written with the merchant's own token so
 * RLS is what decides whether they may — the same posture as every other write
 * here. Published, because a shop that adds an item at the counter means to
 * sell it; stock is left untracked and stays Books' business, since this screen
 * has no way to count what is on the shelf.
 *
 * The price is **VAT-inclusive**, like every other price in the system.
 */
export async function createItem(
  token: string,
  storeId: string,
  name: string,
  price: Ngwee,
  sku: string | null,
): Promise<{ ok: true } | { ok: false; message: string }> {
  const slug = await freeSlug(name);

  const productRes = await asUser(token, "store_products", {
    method: "POST",
    prefer: "return=representation",
    body: {
      store_id: storeId,
      name,
      slug,
      base_price: price,
      unit: "each",
      track_stock: false,
      is_published: true,
    },
  });
  if (!productRes.ok) {
    console.error(`[pay] createItem product: ${productRes.status} ${(await productRes.text()).slice(0, 300)}`);
    return { ok: false, message: "Could not add the item. Try again." };
  }
  const product = (await productRes.json()) as { id: string }[];
  if (!product[0]) return { ok: false, message: "Could not add the item. Try again." };

  const variantRes = await asUser(token, "store_variants", {
    method: "POST",
    body: {
      store_id: storeId,
      product_id: product[0].id,
      name: "Default",
      price,
      sku: sku || null,
      is_default: true,
      is_active: true,
    },
  });
  if (!variantRes.ok) {
    console.error(`[pay] createItem variant: ${variantRes.status} ${(await variantRes.text()).slice(0, 300)}`);
    return { ok: false, message: "The item was created without a price. Fix it in Books." };
  }
  return { ok: true };
}

/** Re-prices one variant. The base price on the product follows it. */
export async function setItemPrice(
  token: string,
  variantId: string,
  productId: string,
  price: Ngwee,
): Promise<boolean> {
  const [variant] = await Promise.all([
    asUser(token, `store_variants?id=eq.${variantId}`, { method: "PATCH", body: { price } }),
    asUser(token, `store_products?id=eq.${productId}`, {
      method: "PATCH",
      body: { base_price: price },
    }),
  ]);
  return variant.ok;
}

/** Takes an item off the till without deleting any of its history. */
export async function setItemActive(
  token: string,
  variantId: string,
  active: boolean,
): Promise<boolean> {
  const res = await asUser(token, `store_variants?id=eq.${variantId}`, {
    method: "PATCH",
    body: { is_active: active },
  });
  return res.ok;
}

/* ── onboarding ───────────────────────────────────────────────────────────── */

/**
 * Creates a merchant's first shop.
 *
 * This is the one place the secret key is used, and the reason is a genuine
 * chicken-and-egg: RLS on `stores` is written around membership, and you cannot
 * be a member of a shop that does not exist. Inserting the row fires the
 * database's own triggers, which create the owner's `store_members` row and a
 * default location — so nothing else here has to.
 *
 * `owner_id` is taken from the session, never from the form.
 */
export async function createStore(
  ownerId: string,
  name: string,
  city: string,
): Promise<{ ok: true; storeId: string } | { ok: false; message: string }> {
  const slug = await freeSlug(name);
  const res = await asAdmin("stores", {
    method: "POST",
    prefer: "return=representation",
    body: {
      slug,
      name,
      owner_id: ownerId,
      city: city || null,
      currency: "ZMW",
      country: "ZM",
      timezone: "Africa/Lusaka",
      // Tax stays off until the merchant says otherwise — the same posture the
      // till has always had. Whether this shop charges VAT is for whoever files
      // its return, not for a default in a signup form.
      tax_rate: 0,
      tax_inclusive: true,
    },
  });

  if (!res.ok) {
    console.error(`[pay] createStore: ${res.status} ${(await res.text()).slice(0, 300)}`);
    return { ok: false, message: "Could not create the shop. Try again." };
  }
  const rows = (await res.json()) as { id: string }[];
  if (!rows[0]) return { ok: false, message: "Could not create the shop. Try again." };
  return { ok: true, storeId: rows[0].id };
}

/** Slugs are unique across every shop on the platform, so check before insert. */
async function freeSlug(name: string): Promise<string> {
  const stem =
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 40) || "shop";

  for (let attempt = 0; attempt < 6; attempt++) {
    const slug = attempt === 0 ? stem : `${stem}-${attempt + 1}`;
    const res = await asAdmin(`stores?select=id&slug=eq.${encodeURIComponent(slug)}&limit=1`);
    if (!res.ok) return `${stem}-${Date.now().toString(36)}`;
    const rows = (await res.json()) as unknown[];
    if (rows.length === 0) return slug;
  }
  return `${stem}-${Date.now().toString(36)}`;
}
