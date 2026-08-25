import { randomBytes } from "crypto";
import { dataApi, pg, rest, storageMode } from "./db";
import { allProducts } from "./catalog-db";
import type { SaleLine, SaleRecord, TenderMethod } from "./till";

/**
 * EMARK Books — the till. Server-only.
 *
 * Schema and the authoritative write live in
 * supabase/migrations/0006_books_pos.sql. This module is a thin typed wrapper
 * over `record_sale(jsonb)`: it does not compute the sale itself, because the
 * database does, and having a second implementation of the arithmetic in
 * TypeScript is how the receipt and the ledger start disagreeing.
 *
 * The one exception is the memory fallback at the bottom, for local dev with no
 * database configured. It is clearly marked, and it is the only place in this
 * file where a total is worked out in JavaScript.
 */

/**
 * Tender vocabulary and the record shape live in ./till, which is client-safe —
 * the receipt is rendered in the browser and must not import this module.
 */
export type { TenderMethod, SaleLine, SalePayment, SaleRecord } from "./till";
export { TENDER_LABEL, TENDER_METHODS } from "./till";

/** A line as the till submits it. Prices are resolved server-side. */
export interface TillLineInput {
  /** Catalog SKU. Omit for a custom line — a repair, a delivery charge. */
  variant?: string;
  /** Required for a custom line; ignored for a catalog line, which uses the catalog's name. */
  name?: string;
  variantLabel?: string;
  qty: number;
  /** Honoured only for a custom line. A catalog line is priced from the retail list. */
  unitPrice?: number;
}

export interface TenderInput {
  method: TenderMethod;
  amount: number;
  /** Cash handed over, when more than `amount`. Change due is the difference. */
  tendered?: number;
  /** Mobile-money transaction id, card auth code. */
  reference?: string;
}

export interface SaleInput {
  register?: string;
  cashier: string;
  discount?: number;
  customerName?: string;
  customerPhone?: string;
  note?: string;
  items: TillLineInput[];
  payments: TenderInput[];
}

export const TENANT = "emark";
export const DEFAULT_REGISTER = "main";

/**
 * Receipt number. Short enough to read across a counter and to write on a box,
 * long enough that two tills on the same day will not collide.
 */
export function makeSaleId(): string {
  return `S-${randomBytes(3).toString("hex").toUpperCase()}`;
}

/** Thrown when the sale itself is wrong — not when the database is down. */
export class SaleRejected extends Error {}

/* ---------- shaping ---------- */

/** snake_case from Postgres → the camelCase the app speaks. */
function toRecord(row: Record<string, unknown>): SaleRecord {
  const items = (row.items as Record<string, unknown>[] | null) ?? [];
  const payments = (row.payments as Record<string, unknown>[] | null) ?? [];
  return {
    id: String(row.id),
    tenant: String(row.tenant),
    register: String(row.register),
    cashier: String(row.cashier),
    status: row.status as SaleRecord["status"],
    subtotal: Number(row.subtotal),
    discount: Number(row.discount),
    total: Number(row.total),
    tax: Number(row.tax),
    customerName: (row.customer_name as string) ?? null,
    customerPhone: (row.customer_phone as string) ?? null,
    note: (row.note as string) ?? null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    items: items.map((i) => ({
      position: Number(i.position),
      variant: (i.variant as string) ?? null,
      name: String(i.name),
      variantLabel: String(i.variant_label ?? ""),
      qty: Number(i.qty),
      unitPrice: Number(i.unit_price),
      lineTotal: Number(i.line_total),
    })),
    payments: payments.map((p) => ({
      method: p.method as TenderMethod,
      amount: Number(p.amount),
      tendered: p.tendered === null || p.tendered === undefined ? null : Number(p.tendered),
      reference: (p.reference as string) ?? null,
    })),
  };
}

/** The payload `record_sale` expects. */
function payload(input: SaleInput) {
  return {
    id: makeSaleId(),
    tenant: TENANT,
    register: input.register ?? DEFAULT_REGISTER,
    cashier: input.cashier,
    discount: input.discount ?? 0,
    customer_name: input.customerName ?? null,
    customer_phone: input.customerPhone ?? null,
    note: input.note ?? null,
    items: input.items.map((i) => ({
      variant: i.variant ?? null,
      name: i.name ?? null,
      variant_label: i.variantLabel ?? null,
      qty: i.qty,
      // Sent for custom lines only. The function ignores it when `variant` is
      // set, so a tampered request cannot re-price a catalog item.
      unit_price: i.variant ? null : (i.unitPrice ?? null),
    })),
    payments: input.payments.map((p) => ({
      method: p.method,
      amount: p.amount,
      tendered: p.method === "cash" ? (p.tendered ?? null) : null,
      reference: p.reference ?? null,
    })),
  };
}

/**
 * A `raise exception` from record_sale means the sale was invalid — tender that
 * does not add up, a line with no approved price. That is a 400 for the caller
 * and must not be retried or swallowed; a connection failure is a different
 * thing entirely and is handled by falling through to the next storage path.
 */
function rejection(message: string): SaleRejected | null {
  // Over the Data API the whole error arrives as one line of JSON, so stop at
  // the closing quote — otherwise the cashier is shown `…total 200","details":
  // null,"hint":null}`.
  const m = /record_sale:\s*([^"\\\n]+)/.exec(message);
  if (m) return new SaleRejected(m[1].trim());
  // Constraint violations are also the sale's fault, not the network's.
  if (/violates (check|foreign key|not-null) constraint/i.test(message)) {
    return new SaleRejected("That sale could not be recorded — it failed a consistency check.");
  }
  return null;
}

/* ---------- recording ---------- */

/**
 * Records a completed sale. Resolves with what was actually written.
 *
 * Throws `SaleRejected` when the sale is invalid. Throws a plain Error when no
 * storage path could take it — the caller must not tell a cashier the sale went
 * through in that case, because the customer is standing there and the money is
 * real.
 */
export async function recordSale(input: SaleInput): Promise<SaleRecord> {
  const body = payload(input);

  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(`SELECT public.record_sale($1::jsonb) AS sale`, [
        JSON.stringify(body),
      ]);
      const sale = rows[0]?.sale as Record<string, unknown> | undefined;
      if (sale) return toRecord(sale);
      throw new Error("record_sale returned nothing");
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const rejected = rejection(message);
      if (rejected) throw rejected;
      console.error("[emark] till: Postgres write failed:", message);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("rpc/record_sale", {
        method: "POST",
        body: JSON.stringify({ payload: body }),
      });
      if (res.ok) return toRecord((await res.json()) as Record<string, unknown>);
      const text = await res.text();
      const rejected = rejection(text);
      if (rejected) throw rejected;
      console.error(`[emark] till: Data API rejected the sale: ${res.status} ${text}`);
    } catch (e) {
      if (e instanceof SaleRejected) throw e;
      console.error("[emark] till: Data API unreachable:", e);
    }
  }

  // Memory is for a developer with nothing configured — never a safety net for a
  // configured backend that failed. Falling back here when Supabase is set up but
  // unreachable (or not yet migrated) would hand the cashier a receipt for a sale
  // that exists only until the process restarts. Better to fail loudly at the
  // counter, where someone can write it down, than silently in the ledger.
  if (storageMode() !== "memory") {
    throw new Error("no storage path accepted the sale");
  }

  return memorySale(body);
}

/* ---------- reading ---------- */

const SALE_SELECT = `
  s.id, s.tenant, s.register, s.cashier, s.status, s.subtotal, s.discount,
  s.total, s.tax, s.customer_name, s.customer_phone, s.note, s.created_at,
  coalesce(
    (select jsonb_agg(jsonb_build_object(
       'position', si.position, 'variant', si.variant, 'name', si.name,
       'variant_label', si.variant_label, 'qty', si.qty,
       'unit_price', si.unit_price, 'line_total', si.line_total
     ) order by si.position) from sale_item si where si.sale = s.id), '[]'::jsonb) as items,
  coalesce(
    (select jsonb_agg(jsonb_build_object(
       'method', sp.method, 'amount', sp.amount,
       'tendered', sp.tendered, 'reference', sp.reference
     ) order by sp.id) from sale_payment sp where sp.sale = s.id), '[]'::jsonb) as payments`;

const REST_SELECT =
  "id,tenant,register,cashier,status,subtotal,discount,total,tax," +
  "customer_name,customer_phone,note,created_at," +
  "items:sale_item(position,variant,name,variant_label,qty,unit_price,line_total)," +
  "payments:sale_payment(method,amount,tendered,reference)";

export async function getSale(id: string): Promise<SaleRecord | null> {
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT ${SALE_SELECT} FROM sale s WHERE s.id = $1`,
        [id]
      );
      if (rows[0]) return toRecord(rows[0]);
      return null;
    } catch (e) {
      console.error("[emark] till: sale lookup failed:", e);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest(
        `sale?id=eq.${encodeURIComponent(id)}&select=${encodeURIComponent(REST_SELECT)}&limit=1`
      );
      if (res.ok) {
        const rows = (await res.json()) as Record<string, unknown>[];
        return rows[0] ? toRecord(rows[0]) : null;
      }
      console.error(`[emark] till: sale lookup failed: ${res.status} ${await res.text()}`);
    } catch (e) {
      console.error("[emark] till: sale lookup failed:", e);
    }
  }
  return memory.get(id) ?? null;
}

export async function recentSales(limit = 20): Promise<SaleRecord[]> {
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT ${SALE_SELECT} FROM sale s
          WHERE s.tenant = $1 ORDER BY s.created_at DESC LIMIT $2`,
        [TENANT, limit]
      );
      return rows.map(toRecord);
    } catch (e) {
      console.error("[emark] till: recent sales failed:", e);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest(
        `sale?tenant=eq.${TENANT}&select=${encodeURIComponent(REST_SELECT)}` +
          `&order=created_at.desc&limit=${limit}`
      );
      if (res.ok) return ((await res.json()) as Record<string, unknown>[]).map(toRecord);
      console.error(`[emark] till: recent sales failed: ${res.status} ${await res.text()}`);
    } catch (e) {
      console.error("[emark] till: recent sales failed:", e);
    }
  }
  return [...memory.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/**
 * Every completed sale since midnight in Lusaka.
 *
 * Aggregated in TypeScript rather than by a view, because the breakdown a day
 * close needs — takings split by tender — is a join the Data API cannot express,
 * and a counter does a few hundred sales a day at most. When that stops being
 * true this becomes a view; it is not true yet.
 */
export async function salesToday(register = DEFAULT_REGISTER): Promise<SaleRecord[]> {
  const since = lusakaDayStartUtc();

  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT ${SALE_SELECT} FROM sale s
          WHERE s.tenant = $1 AND s.register = $2
            AND s.status = 'completed' AND s.created_at >= $3
          ORDER BY s.created_at DESC`,
        [TENANT, register, since]
      );
      return rows.map(toRecord);
    } catch (e) {
      console.error("[emark] till: day sales failed:", e);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(
        `sale?tenant=eq.${TENANT}&register=eq.${encodeURIComponent(register)}` +
          `&status=eq.completed&created_at=gte.${encodeURIComponent(since)}` +
          `&select=${encodeURIComponent(REST_SELECT)}&order=created_at.desc`
      );
      if (res.ok) return ((await res.json()) as Record<string, unknown>[]).map(toRecord);
      console.error(`[emark] till: day sales failed: ${res.status} ${await res.text()}`);
    } catch (e) {
      console.error("[emark] till: day sales failed:", e);
    }
  }

  const today = lusakaToday();
  return [...memory.values()]
    .filter((s) => s.status === "completed" && lusakaDate(s.createdAt) === today)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * `closeOut` and its shapes live in ./till: the Day view recomputes the close in
 * the browser between reloads, and a second implementation here is how the
 * cashier's screen and the evening's figures start disagreeing.
 */
export type { TenderLine, DayClose } from "./till";
export { closeOut } from "./till";

/** Midnight in Lusaka, as a UTC instant — the boundary a trading day closes on. */
function lusakaDayStartUtc(): string {
  const now = new Date();
  const lusaka = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  const midnight = Date.UTC(
    lusaka.getUTCFullYear(),
    lusaka.getUTCMonth(),
    lusaka.getUTCDate()
  );
  return new Date(midnight - 2 * 60 * 60 * 1000).toISOString();
}

export interface TillDay {
  sales: number;
  total: number;
  tax: number;
  discount: number;
}

/**
 * Today's takings on this register, in Lusaka time — the figure a counter is
 * reconciled against at close of day. The `till_day` view does the grouping so
 * "today" means the cashier's today rather than UTC's.
 */
export async function todayOnRegister(register = DEFAULT_REGISTER): Promise<TillDay> {
  const empty: TillDay = { sales: 0, total: 0, tax: 0, discount: 0 };
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT sales, total, tax, discount FROM till_day
          WHERE tenant = $1 AND register = $2
            AND day = (now() AT TIME ZONE 'Africa/Lusaka')::date`,
        [TENANT, register]
      );
      const r = rows[0];
      if (!r) return empty;
      return {
        sales: Number(r.sales),
        total: Number(r.total),
        tax: Number(r.tax),
        discount: Number(r.discount),
      };
    } catch (e) {
      console.error("[emark] till: day total failed:", e);
    }
  }
  if (dataApi()) {
    try {
      // The view has no date parameter over REST, so ask for this register's
      // rows and pick today's. There is one row per day, so this stays small.
      const res = await rest(
        `till_day?tenant=eq.${TENANT}&register=eq.${encodeURIComponent(register)}` +
          `&select=day,sales,total,tax,discount&order=day.desc&limit=1`
      );
      if (res.ok) {
        const rows = (await res.json()) as {
          day: string;
          sales: number;
          total: number;
          tax: number;
          discount: number;
        }[];
        const today = lusakaToday();
        const r = rows[0];
        if (r && r.day === today) {
          return {
            sales: Number(r.sales),
            total: Number(r.total),
            tax: Number(r.tax),
            discount: Number(r.discount),
          };
        }
        return empty;
      }
      console.error(`[emark] till: day total failed: ${res.status} ${await res.text()}`);
    } catch (e) {
      console.error("[emark] till: day total failed:", e);
    }
  }

  const today = lusakaToday();
  return [...memory.values()]
    .filter((s) => s.status === "completed" && lusakaDate(s.createdAt) === today)
    .reduce<TillDay>(
      (a, s) => ({
        sales: a.sales + 1,
        total: a.total + s.total,
        tax: a.tax + s.tax,
        discount: a.discount + s.discount,
      }),
      empty
    );
}

/** Zambia does not observe DST, so Lusaka is a fixed UTC+02:00. */
function lusakaDate(iso: string): string {
  return new Date(new Date(iso).getTime() + 2 * 60 * 60 * 1000).toISOString().slice(0, 10);
}
function lusakaToday(): string {
  return lusakaDate(new Date().toISOString());
}

/**
 * The VAT rate the till should apply, in basis points. Zero — the default —
 * means no tax line is shown or recorded anywhere. See the note on
 * `tenant.vat_rate_bp`: this stays off until somebody who files the return sets
 * the real rate.
 */
export async function vatRateBp(): Promise<number> {
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(`SELECT vat_rate_bp FROM tenant WHERE id = $1`, [TENANT]);
      return Number(rows[0]?.vat_rate_bp ?? 0);
    } catch (e) {
      console.error("[emark] till: vat rate read failed:", e);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest(`tenant?id=eq.${TENANT}&select=vat_rate_bp&limit=1`, {
        revalidate: 300,
      });
      if (res.ok) {
        const rows = (await res.json()) as { vat_rate_bp: number }[];
        return Number(rows[0]?.vat_rate_bp ?? 0);
      }
    } catch (e) {
      console.error("[emark] till: vat rate read failed:", e);
    }
  }
  return 0;
}

export interface TillStorage {
  mode: string;
  /** Records will survive a restart. */
  durable: boolean;
  /** 0006 has been applied, so there is somewhere for a sale to go. */
  ready: boolean;
}

/**
 * Whether the till can actually record anything. The interface says so out loud:
 * a cashier taking real money needs to know whether the records will survive the
 * day, and Books' whole problem to date has been storage that quietly wasn't
 * there.
 *
 * `ready` is a separate question from `durable`. A configured Supabase project
 * whose migration has not been run is durable and useless — the sale has
 * nowhere to land. Discovering that at a counter, mid-queue, is exactly what
 * this check exists to prevent.
 */
export async function tillStorage(): Promise<TillStorage> {
  const mode = storageMode();
  if (mode === "memory") return { mode, durable: false, ready: true };

  const db = await pg();
  if (db) {
    try {
      await db.query(`SELECT 1 FROM sale LIMIT 1`);
      // The table can be there while the function is not, and the function is
      // what actually writes a sale.
      const { rows } = await db.query(
        `SELECT 1 AS ok FROM pg_proc WHERE proname = 'record_sale'`
      );
      return { mode, durable: true, ready: rows.length > 0 };
    } catch {
      return { mode, durable: true, ready: false };
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("sale?select=id&limit=1", { revalidate: 15 });
      return { mode, durable: true, ready: res.ok };
    } catch {
      return { mode, durable: true, ready: false };
    }
  }

  return { mode, durable: false, ready: true };
}

/** Any sale whose ledger entries do not balance. Should always be empty. */
export async function ledgerImbalances(): Promise<{ sale: string; difference: number }[]> {
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT sale, difference FROM ledger_imbalance WHERE tenant = $1 LIMIT 20`,
        [TENANT]
      );
      return rows.map((r) => ({ sale: String(r.sale), difference: Number(r.difference) }));
    } catch (e) {
      console.error("[emark] till: imbalance check failed:", e);
      return [];
    }
  }
  if (dataApi()) {
    try {
      const res = await rest(`ledger_imbalance?tenant=eq.${TENANT}&select=sale,difference&limit=20`);
      if (res.ok) return (await res.json()) as { sale: string; difference: number }[];
    } catch (e) {
      console.error("[emark] till: imbalance check failed:", e);
    }
  }
  return [];
}

/* ---------- dev fallback ---------- */

/**
 * Local dev with no database configured. One server process only, lost on
 * restart — which is exactly the failure mode this whole migration exists to
 * fix, so it is never allowed to look like success: `tillStorage()` reports
 * `durable: false` and the till shows a warning while this path is live.
 *
 * This is the one place a total is computed in JavaScript. It mirrors
 * record_sale deliberately; if the two ever disagree, record_sale is right.
 */
const memory = new Map<string, SaleRecord>();

async function memorySale(body: ReturnType<typeof payload>): Promise<SaleRecord> {
  const products = await allProducts();
  const priced = new Map(
    products.flatMap((p) =>
      p.variants.map((v) => [v.sku, { name: p.name, label: v.label, price: v.rrp }] as const)
    )
  );

  const items: SaleLine[] = body.items.map((i, n) => {
    const cat = i.variant ? priced.get(i.variant) : undefined;
    const unitPrice = i.variant ? (cat?.price ?? 0) : (i.unit_price ?? 0);
    if (i.variant && !cat) throw new SaleRejected(`Unknown item ${i.variant}.`);
    return {
      position: n + 1,
      variant: i.variant,
      name: i.name || cat?.name || i.variant || "Item",
      variantLabel: i.variant_label || cat?.label || "",
      qty: i.qty,
      unitPrice,
      lineTotal: i.qty * unitPrice,
    };
  });

  if (items.length === 0) throw new SaleRejected("A sale needs at least one line.");

  const subtotal = items.reduce((a, i) => a + i.lineTotal, 0);
  const discount = body.discount ?? 0;
  if (discount < 0 || discount > subtotal) {
    throw new SaleRejected(`Discount K${discount} is not within the subtotal K${subtotal}.`);
  }
  const total = subtotal - discount;
  const rate = await vatRateBp();
  const tax = rate === 0 ? 0 : Math.round((total * rate) / (10000 + rate));

  const tendered = body.payments.reduce((a, p) => a + p.amount, 0);
  if (tendered !== total) {
    throw new SaleRejected(`Tender K${tendered} does not equal the total K${total}.`);
  }

  const record: SaleRecord = {
    id: body.id,
    tenant: body.tenant,
    register: body.register,
    cashier: body.cashier,
    status: "completed",
    subtotal,
    discount,
    total,
    tax,
    customerName: body.customer_name,
    customerPhone: body.customer_phone,
    note: body.note,
    createdAt: new Date().toISOString(),
    items,
    payments: body.payments.map((p) => ({
      method: p.method,
      amount: p.amount,
      tendered: p.tendered,
      reference: p.reference,
    })),
  };
  memory.set(record.id, record);
  console.log(`[emark] till: sale ${record.id} in memory only (no database configured)`);
  return record;
}
