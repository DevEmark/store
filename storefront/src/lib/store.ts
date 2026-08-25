import { randomBytes } from "crypto";
import type { Tier } from "./pricing";
import { dataApi, pg, rest, storageMode } from "./db";

/**
 * Order / quote persistence — part of the EMARK Books commerce core
 * (spec C2: E-MARK is tenant #1). Schema lives in
 * supabase/migrations/0001_orders.sql; connection handling is in ./db.
 *
 * With no connection configured the store falls back to process memory so
 * local dev works offline; `storageMode()` reports which is live.
 */

export interface OrderItem {
  slug: string;
  sku: string;
  name: string;
  variantLabel: string;
  qty: number;
  unitPrice: number;
}

export interface OrderRecord {
  id: string;
  kind: "order" | "quote";
  status: string; // placed | quote_requested
  paymentMethod: "mobile-money" | "bank-transfer" | "quote";
  tier: Tier;
  customer: {
    name: string;
    business?: string;
    email: string;
    phone: string;
    delivery: "delivery" | "pickup";
    address?: string;
    notes?: string;
  };
  items: OrderItem[];
  subtotal: number;
  createdAt: string;
}

export function makeId(kind: "order" | "quote"): string {
  const token = randomBytes(3).toString("hex").toUpperCase();
  return `${kind === "order" ? "EM" : "Q"}-${token}`;
}

export { storageMode };

/**
 * Creates the orders table if the target database has never been migrated —
 * so pointing DATABASE_URL at a fresh Postgres for local dev just works. Runs
 * once per process; the real schema of record is supabase/migrations.
 */
let bootstrapped: Promise<void> | null = null;
async function ordersTable() {
  const db = await pg();
  if (!db) return null;
  if (!bootstrapped) {
    bootstrapped = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS orders (
          id          TEXT PRIMARY KEY,
          kind        TEXT NOT NULL,
          status      TEXT NOT NULL,
          email       TEXT NOT NULL,
          subtotal    INTEGER NOT NULL DEFAULT 0,
          data        JSONB NOT NULL,
          created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
      await db.query(`CREATE INDEX IF NOT EXISTS orders_email_idx ON orders (email, created_at DESC)`);
      await db.query(`CREATE INDEX IF NOT EXISTS orders_kind_idx  ON orders (kind, created_at DESC)`);
    })().catch((e) => {
      console.error("[emark] orders bootstrap failed:", e);
      bootstrapped = null;
    });
  }
  await bootstrapped;
  return db;
}

// dev / degraded fallback — one server process only
const memory = new Map<string, OrderRecord>();

/* ---------- operations ---------- */

export async function saveOrder(order: OrderRecord): Promise<void> {
  const db = await ordersTable();
  if (db) {
    try {
      await db.query(
        `INSERT INTO orders (id, kind, status, email, subtotal, data)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE
           SET status = EXCLUDED.status, data = EXCLUDED.data`,
        [order.id, order.kind, order.status, order.customer.email, order.subtotal, JSON.stringify(order)]
      );
      return;
    } catch (e) {
      // never lose a customer's order to a database hiccup — keep it in
      // memory and let the ops notification carry it through
      console.error(`[emark] failed to persist ${order.id}:`, e);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest("orders?on_conflict=id", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: JSON.stringify({
          id: order.id,
          kind: order.kind,
          status: order.status,
          email: order.customer.email.toLowerCase(),
          subtotal: order.subtotal,
          data: order,
        }),
      });
      if (res.ok) return;
      console.error(`[emark] Data API rejected ${order.id}: ${res.status} ${await res.text()}`);
    } catch (e) {
      console.error(`[emark] Data API unreachable for ${order.id}:`, e);
    }
  }

  memory.set(order.id, order);
  if (!db && !dataApi()) {
    console.log(`[emark] ${order.kind} ${order.id} in memory (no Supabase connection configured)`);
  }
}

export async function getOrder(id: string): Promise<OrderRecord | null> {
  const db = await ordersTable();
  if (db) {
    try {
      const { rows } = await db.query(`SELECT data FROM orders WHERE id = $1`, [id]);
      if (rows[0]) return rows[0].data as OrderRecord;
    } catch (e) {
      console.error("[emark] order lookup failed:", e);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(`orders?id=eq.${encodeURIComponent(id)}&select=data&limit=1`);
      if (res.ok) {
        const rows = (await res.json()) as { data: OrderRecord }[];
        if (rows[0]) return rows[0].data;
      } else {
        console.error(`[emark] Data API lookup failed: ${res.status} ${await res.text()}`);
      }
    } catch (e) {
      console.error("[emark] Data API lookup failed:", e);
    }
  }

  return memory.get(id) ?? null;
}

export async function ordersForEmail(email: string): Promise<OrderRecord[]> {
  const db = await ordersTable();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT data FROM orders WHERE email = $1 ORDER BY created_at DESC LIMIT 50`,
        [email.toLowerCase()]
      );
      return rows.map((r) => r.data as OrderRecord);
    } catch (e) {
      console.error("[emark] order history failed:", e);
    }
  }

  if (dataApi()) {
    try {
      const q = `orders?email=eq.${encodeURIComponent(email.toLowerCase())}` +
        `&select=data&order=created_at.desc&limit=50`;
      const res = await rest(q);
      if (res.ok) {
        const rows = (await res.json()) as { data: OrderRecord }[];
        return rows.map((r) => r.data);
      }
      console.error(`[emark] Data API history failed: ${res.status} ${await res.text()}`);
    } catch (e) {
      console.error("[emark] Data API history failed:", e);
    }
  }

  return [...memory.values()]
    .filter((o) => o.customer.email.toLowerCase() === email.toLowerCase())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

/**
 * The newest orders and quotes, whoever placed them — the internal desk's feed
 * (see /desk). Everything else here is scoped to one customer's email on
 * purpose; this is the one read that deliberately is not, which is why the only
 * caller is behind the ops allowlist.
 */
export async function recentOrders(limit = 40): Promise<OrderRecord[]> {
  const db = await ordersTable();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT data FROM orders ORDER BY created_at DESC LIMIT $1`,
        [limit]
      );
      return rows.map((r) => r.data as OrderRecord);
    } catch (e) {
      console.error("[emark] recent orders failed:", e);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(`orders?select=data&order=created_at.desc&limit=${limit}`);
      if (res.ok) {
        const rows = (await res.json()) as { data: OrderRecord }[];
        return rows.map((r) => r.data);
      }
      console.error(`[emark] Data API recent orders failed: ${res.status}`);
    } catch (e) {
      console.error("[emark] Data API recent orders failed:", e);
    }
  }

  return [...memory.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, limit);
}

/** Connectivity probe for /api/health. */
export async function pingStore(): Promise<{ mode: string; ok: boolean; error?: string }> {
  const mode = storageMode();

  if (mode === "postgres") {
    try {
      const db = await pg();
      if (!db) return { mode, ok: false, error: "pool unavailable" };
      await db.query("SELECT 1");
      return { mode, ok: true };
    } catch (e) {
      return { mode, ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  if (mode === "data-api") {
    try {
      // Reaches the actual table, so a missing migration surfaces here rather
      // than at a customer's checkout.
      const res = await rest("orders?select=id&limit=1");
      if (res.ok) return { mode, ok: true };
      return { mode, ok: false, error: `${res.status} ${(await res.text()).slice(0, 200)}` };
    } catch (e) {
      return { mode, ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  return { mode: "memory", ok: true };
}
