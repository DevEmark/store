import { randomBytes } from "crypto";
import { dataApi, pg, rest } from "./db";

/**
 * The retail customer's own data — delivery addresses and the saved list.
 * Server-only. Schema in supabase/migrations/0004_consumer.sql.
 *
 * Mirrors ./store: Postgres when DATABASE_URL is set, otherwise the Supabase
 * Data API, otherwise process memory so local dev works offline. Every read
 * degrades to "you have nothing saved" rather than throwing — a shopper with a
 * flaky database should still be able to check out by typing an address, which
 * is exactly what they did before this existed.
 *
 * Callers must pass an email that came from the session cookie. Nothing here
 * authorises anything; it will happily read whatever address book you name.
 */

export interface Address {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  town: string;
  street: string;
  notes?: string;
  isDefault: boolean;
  createdAt: string;
}

export interface SavedItem {
  slug: string;
  sku: string;
  createdAt: string;
}

export type AddressInput = Omit<Address, "id" | "createdAt" | "isDefault"> & {
  id?: string;
  isDefault?: boolean;
};

export function makeAddressId(): string {
  return "addr_" + randomBytes(6).toString("hex");
}

/* ---------- local-dev bootstrap ---------- */

let bootstrapped: Promise<void> | null = null;
async function tables() {
  const db = await pg();
  if (!db) return null;
  if (!bootstrapped) {
    bootstrapped = (async () => {
      await db.query(`
        CREATE TABLE IF NOT EXISTS customer_address (
          id         TEXT PRIMARY KEY,
          email      TEXT NOT NULL,
          label      TEXT NOT NULL,
          recipient  TEXT NOT NULL,
          phone      TEXT NOT NULL,
          town       TEXT NOT NULL,
          street     TEXT NOT NULL,
          notes      TEXT,
          is_default BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        )`);
      await db.query(
        `CREATE INDEX IF NOT EXISTS customer_address_email_idx ON customer_address (email, created_at DESC)`
      );
      await db.query(
        `CREATE UNIQUE INDEX IF NOT EXISTS customer_address_one_default_idx
           ON customer_address (email) WHERE is_default`
      );
      await db.query(`
        CREATE TABLE IF NOT EXISTS saved_item (
          email      TEXT NOT NULL,
          slug       TEXT NOT NULL,
          sku        TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          PRIMARY KEY (email, sku)
        )`);
      await db.query(`CREATE INDEX IF NOT EXISTS saved_item_email_idx ON saved_item (email, created_at DESC)`);
    })().catch((e) => {
      console.error("[emark] customer bootstrap failed:", e);
      bootstrapped = null;
    });
  }
  await bootstrapped;
  return db;
}

// dev / degraded fallback — one server process only
const memAddresses = new Map<string, Address[]>();
const memSaved = new Map<string, SavedItem[]>();

const norm = (email: string) => email.trim().toLowerCase();

interface AddressRow {
  id: string;
  label: string;
  recipient: string;
  phone: string;
  town: string;
  street: string;
  notes: string | null;
  is_default: boolean;
  created_at: string;
}

function fromRow(r: AddressRow): Address {
  return {
    id: r.id,
    label: r.label,
    recipient: r.recipient,
    phone: r.phone,
    town: r.town,
    street: r.street,
    notes: r.notes ?? undefined,
    isDefault: r.is_default,
    createdAt: new Date(r.created_at).toISOString(),
  };
}

/** Default first, then newest — the order the checkout wants to offer them in. */
function order(list: Address[]): Address[] {
  return [...list].sort(
    (a, b) => Number(b.isDefault) - Number(a.isDefault) || b.createdAt.localeCompare(a.createdAt)
  );
}

/* ---------- addresses ---------- */

export async function listAddresses(email: string): Promise<Address[]> {
  const e = norm(email);
  const db = await tables();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT id, label, recipient, phone, town, street, notes, is_default, created_at
           FROM customer_address WHERE email = $1 ORDER BY is_default DESC, created_at DESC LIMIT 20`,
        [e]
      );
      return (rows as unknown as AddressRow[]).map(fromRow);
    } catch (err) {
      console.error("[emark] address list failed:", err);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(
        `customer_address?email=eq.${encodeURIComponent(e)}` +
          `&select=id,label,recipient,phone,town,street,notes,is_default,created_at` +
          `&order=is_default.desc,created_at.desc&limit=20`
      );
      if (res.ok) return ((await res.json()) as AddressRow[]).map(fromRow);
      console.error(`[emark] Data API address list failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API address list failed:", err);
    }
  }

  return order(memAddresses.get(e) ?? []);
}

export async function saveAddress(email: string, input: AddressInput): Promise<Address> {
  const e = norm(email);
  const existing = await listAddresses(e);
  const address: Address = {
    id: input.id ?? makeAddressId(),
    label: input.label,
    recipient: input.recipient,
    phone: input.phone,
    town: input.town,
    street: input.street,
    notes: input.notes,
    // The first address a shopper saves is their default whether they ticked
    // the box or not — otherwise checkout has a list with nothing preselected.
    isDefault: input.isDefault ?? existing.length === 0,
    createdAt: new Date().toISOString(),
  };

  const db = await tables();
  if (db) {
    try {
      if (address.isDefault) {
        await db.query(`UPDATE customer_address SET is_default = false WHERE email = $1`, [e]);
      }
      await db.query(
        `INSERT INTO customer_address (id, email, label, recipient, phone, town, street, notes, is_default)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO UPDATE SET
           label = EXCLUDED.label, recipient = EXCLUDED.recipient, phone = EXCLUDED.phone,
           town = EXCLUDED.town, street = EXCLUDED.street, notes = EXCLUDED.notes,
           is_default = EXCLUDED.is_default`,
        [
          address.id,
          e,
          address.label,
          address.recipient,
          address.phone,
          address.town,
          address.street,
          address.notes ?? null,
          address.isDefault,
        ]
      );
      return address;
    } catch (err) {
      console.error("[emark] address save failed:", err);
    }
  }

  if (dataApi()) {
    try {
      if (address.isDefault) {
        await rest(`customer_address?email=eq.${encodeURIComponent(e)}&is_default=is.true`, {
          method: "PATCH",
          prefer: "return=minimal",
          body: JSON.stringify({ is_default: false }),
        });
      }
      const res = await rest("customer_address?on_conflict=id", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: JSON.stringify({
          id: address.id,
          email: e,
          label: address.label,
          recipient: address.recipient,
          phone: address.phone,
          town: address.town,
          street: address.street,
          notes: address.notes ?? null,
          is_default: address.isDefault,
        }),
      });
      if (res.ok) return address;
      console.error(`[emark] Data API address save failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API address save failed:", err);
    }
  }

  const list = (memAddresses.get(e) ?? []).filter((a) => a.id !== address.id);
  if (address.isDefault) for (const a of list) a.isDefault = false;
  memAddresses.set(e, [...list, address]);
  return address;
}

export async function deleteAddress(email: string, id: string): Promise<void> {
  const e = norm(email);
  const db = await tables();
  if (db) {
    try {
      await db.query(`DELETE FROM customer_address WHERE email = $1 AND id = $2`, [e, id]);
      return;
    } catch (err) {
      console.error("[emark] address delete failed:", err);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest(
        `customer_address?email=eq.${encodeURIComponent(e)}&id=eq.${encodeURIComponent(id)}`,
        { method: "DELETE", prefer: "return=minimal" }
      );
      if (res.ok) return;
      console.error(`[emark] Data API address delete failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API address delete failed:", err);
    }
  }
  memAddresses.set(e, (memAddresses.get(e) ?? []).filter((a) => a.id !== id));
}

export async function setDefaultAddress(email: string, id: string): Promise<void> {
  const e = norm(email);
  const db = await tables();
  if (db) {
    try {
      // Clear before set: the partial unique index allows only one true per
      // email, so the reverse order would collide with itself.
      await db.query(`UPDATE customer_address SET is_default = false WHERE email = $1`, [e]);
      await db.query(`UPDATE customer_address SET is_default = true WHERE email = $1 AND id = $2`, [e, id]);
      return;
    } catch (err) {
      console.error("[emark] default address failed:", err);
    }
  }
  if (dataApi()) {
    try {
      await rest(`customer_address?email=eq.${encodeURIComponent(e)}&is_default=is.true`, {
        method: "PATCH",
        prefer: "return=minimal",
        body: JSON.stringify({ is_default: false }),
      });
      const res = await rest(
        `customer_address?email=eq.${encodeURIComponent(e)}&id=eq.${encodeURIComponent(id)}`,
        { method: "PATCH", prefer: "return=minimal", body: JSON.stringify({ is_default: true }) }
      );
      if (res.ok) return;
      console.error(`[emark] Data API default address failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API default address failed:", err);
    }
  }
  const list = memAddresses.get(e) ?? [];
  for (const a of list) a.isDefault = a.id === id;
  memAddresses.set(e, list);
}

/* ---------- saved list ---------- */

interface SavedRow {
  slug: string;
  sku: string;
  created_at: string;
}

export async function listSaved(email: string): Promise<SavedItem[]> {
  const e = norm(email);
  const db = await tables();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT slug, sku, created_at FROM saved_item WHERE email = $1 ORDER BY created_at DESC LIMIT 60`,
        [e]
      );
      return (rows as unknown as SavedRow[]).map((r) => ({
        slug: r.slug,
        sku: r.sku,
        createdAt: new Date(r.created_at).toISOString(),
      }));
    } catch (err) {
      console.error("[emark] saved list failed:", err);
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(
        `saved_item?email=eq.${encodeURIComponent(e)}&select=slug,sku,created_at&order=created_at.desc&limit=60`
      );
      if (res.ok) {
        return ((await res.json()) as SavedRow[]).map((r) => ({
          slug: r.slug,
          sku: r.sku,
          createdAt: new Date(r.created_at).toISOString(),
        }));
      }
      console.error(`[emark] Data API saved list failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API saved list failed:", err);
    }
  }

  return memSaved.get(e) ?? [];
}

export async function addSaved(email: string, slug: string, sku: string): Promise<void> {
  const e = norm(email);
  const db = await tables();
  if (db) {
    try {
      await db.query(
        `INSERT INTO saved_item (email, slug, sku) VALUES ($1,$2,$3)
         ON CONFLICT (email, sku) DO NOTHING`,
        [e, slug, sku]
      );
      return;
    } catch (err) {
      console.error("[emark] save item failed:", err);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest("saved_item?on_conflict=email,sku", {
        method: "POST",
        prefer: "resolution=ignore-duplicates,return=minimal",
        body: JSON.stringify({ email: e, slug, sku }),
      });
      if (res.ok) return;
      console.error(`[emark] Data API save item failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API save item failed:", err);
    }
  }
  const list = memSaved.get(e) ?? [];
  if (!list.some((s) => s.sku === sku)) {
    memSaved.set(e, [{ slug, sku, createdAt: new Date().toISOString() }, ...list]);
  }
}

export async function removeSaved(email: string, sku: string): Promise<void> {
  const e = norm(email);
  const db = await tables();
  if (db) {
    try {
      await db.query(`DELETE FROM saved_item WHERE email = $1 AND sku = $2`, [e, sku]);
      return;
    } catch (err) {
      console.error("[emark] unsave item failed:", err);
    }
  }
  if (dataApi()) {
    try {
      const res = await rest(
        `saved_item?email=eq.${encodeURIComponent(e)}&sku=eq.${encodeURIComponent(sku)}`,
        { method: "DELETE", prefer: "return=minimal" }
      );
      if (res.ok) return;
      console.error(`[emark] Data API unsave item failed: ${res.status} ${await res.text()}`);
    } catch (err) {
      console.error("[emark] Data API unsave item failed:", err);
    }
  }
  memSaved.set(e, (memSaved.get(e) ?? []).filter((s) => s.sku !== sku));
}
