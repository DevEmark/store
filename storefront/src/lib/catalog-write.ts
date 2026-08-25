import { dataApi, pg, rest, storageMode } from "./db";

/**
 * The other half of ./catalog-db: changing a price, a stock figure or whether a
 * product is listed at all. Server-only.
 *
 * 0002 moved the catalog into Postgres so ops could change a price without a
 * deploy — but the only way to actually do it was a SQL client, which in
 * practice meant an engineer, which meant it was still a deploy with extra
 * steps. This is the write path /desk uses.
 *
 * Two rules hold here and are enforced rather than documented:
 *
 *   Retail only. `setPrice` refuses to write the trade list. The trade rates in
 *   the database are placeholders that have never been signed off, and the list
 *   is gated (`price_list.approved`) precisely so nobody publishes a guess to a
 *   business customer. Editing them from a web form is how that gate quietly
 *   stops meaning anything.
 *
 *   Whole kwacha, sane bounds. E-MARK does not price in ngwee, and a fat-
 *   fingered extra zero on a MacBook is a real order at a real loss before
 *   anyone notices. See ./pricing for the display side.
 */

export interface WriteResult {
  ok: boolean;
  error?: string;
}

const MAX_KWACHA = 2_000_000;
const MAX_QTY = 100_000;

/** The retail figure a shopper is charged. Whole kwacha, no ngwee. */
export function parsePrice(raw: unknown): number | null {
  const n = Number(String(raw ?? "").replace(/[\s,]/g, ""));
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > MAX_KWACHA) return null;
  return n;
}

export function parseQty(raw: unknown): number | null {
  const n = Number(String(raw ?? "").trim());
  if (!Number.isFinite(n) || !Number.isInteger(n) || n < 0 || n > MAX_QTY) return null;
  return n;
}

const UNAVAILABLE: WriteResult = {
  ok: false,
  error: "No database is connected, so there is nothing to write to.",
};

const REJECTED: WriteResult = {
  ok: false,
  error: "The database didn't accept the change — nothing was saved.",
};

/**
 * Set the retail price of one variant.
 *
 * Deliberately takes no price-list argument. See the trade-list note above:
 * making the caller unable to name a list is stronger than checking which one
 * they named.
 */
export async function setRetailPrice(sku: string, kwacha: number): Promise<WriteResult> {
  if (parsePrice(kwacha) === null) return { ok: false, error: "That price doesn't look right." };

  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `INSERT INTO price_list_item (price_list, variant, price_kwacha)
         VALUES ('retail', $1, $2)
         ON CONFLICT (price_list, variant) DO UPDATE SET price_kwacha = EXCLUDED.price_kwacha
         RETURNING variant`,
        [sku, kwacha]
      );
      return rows.length ? { ok: true } : { ok: false, error: `No variant ${sku}.` };
    } catch (e) {
      console.error("[emark] price write failed:", e);
      return REJECTED;
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("price_list_item?on_conflict=price_list,variant", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: JSON.stringify({ price_list: "retail", variant: sku, price_kwacha: kwacha }),
      });
      if (res.ok) return { ok: true };
      console.error(`[emark] Data API rejected price for ${sku}: ${res.status} ${await res.text()}`);
      return REJECTED;
    } catch (e) {
      console.error("[emark] Data API unreachable for price write:", e);
      return REJECTED;
    }
  }

  return UNAVAILABLE;
}

/**
 * Set units available at a location. `qty_reserved` is left alone — it belongs
 * to whatever put a hold on the stock, and a desk correcting a shelf count must
 * not silently release someone's reservation.
 */
export async function setStock(sku: string, qty: number, location = "main"): Promise<WriteResult> {
  if (parseQty(qty) === null) return { ok: false, error: "That quantity doesn't look right." };

  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `INSERT INTO inventory (variant, location, qty_available)
         VALUES ($1, $2, $3)
         ON CONFLICT (variant, location) DO UPDATE SET qty_available = EXCLUDED.qty_available
         RETURNING variant`,
        [sku, location, qty]
      );
      return rows.length ? { ok: true } : { ok: false, error: `No variant ${sku}.` };
    } catch (e) {
      console.error("[emark] stock write failed:", e);
      return REJECTED;
    }
  }

  if (dataApi()) {
    try {
      const res = await rest("inventory?on_conflict=variant,location", {
        method: "POST",
        prefer: "resolution=merge-duplicates,return=minimal",
        body: JSON.stringify({ variant: sku, location, qty_available: qty }),
      });
      if (res.ok) return { ok: true };
      console.error(`[emark] Data API rejected stock for ${sku}: ${res.status} ${await res.text()}`);
      return REJECTED;
    } catch (e) {
      console.error("[emark] Data API unreachable for stock write:", e);
      return REJECTED;
    }
  }

  return UNAVAILABLE;
}

export type ProductStatus = "active" | "draft" | "archived";
export const PRODUCT_STATUSES: ProductStatus[] = ["active", "draft", "archived"];

/**
 * List or unlist a product. `archived` rather than a delete: an archived
 * product still has orders pointing at it, and the catalog view already filters
 * on status, so unlisting is a one-word change that nothing downstream has to
 * know about.
 */
export async function setProductStatus(slug: string, status: ProductStatus): Promise<WriteResult> {
  if (!PRODUCT_STATUSES.includes(status)) return { ok: false, error: "Unknown status." };

  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `UPDATE product SET status = $2 WHERE slug = $1 RETURNING slug`,
        [slug, status]
      );
      return rows.length ? { ok: true } : { ok: false, error: `No product ${slug}.` };
    } catch (e) {
      console.error("[emark] product status write failed:", e);
      return REJECTED;
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(`product?slug=eq.${encodeURIComponent(slug)}`, {
        method: "PATCH",
        prefer: "return=minimal",
        body: JSON.stringify({ status }),
      });
      if (res.ok) return { ok: true };
      console.error(`[emark] Data API rejected status for ${slug}: ${res.status}`);
      return REJECTED;
    } catch (e) {
      console.error("[emark] Data API unreachable for status write:", e);
      return REJECTED;
    }
  }

  return UNAVAILABLE;
}

/** Whether the desk can write at all — /desk says so plainly rather than failing on Save. */
export function catalogWritable(): boolean {
  return storageMode() !== "memory";
}

/* ---------- what the desk reads ---------- */

export interface DeskVariant {
  sku: string;
  label: string;
  /** null means no row in that price list — shown as "not set", never as 0 */
  retail: number | null;
  trade: number | null;
  available: number;
  reserved: number;
}

export interface DeskProduct {
  slug: string;
  name: string;
  brand: string;
  category: string;
  status: ProductStatus;
  variants: DeskVariant[];
}

/**
 * Every product, listed or not, with prices and shelf counts.
 *
 * Not `getCatalog()` — that reads `catalog_product`, which filters to active
 * products, so a product unlisted by mistake would be missing from the one
 * screen that could restore it. Reads `desk_product` instead (migration 0009).
 *
 * Uncached and uncacheable: this is an internal screen for a handful of people,
 * and showing a stale stock figure to the person about to correct it is the one
 * thing it must not do.
 */
export async function deskCatalog(): Promise<DeskProduct[] | null> {
  const db = await pg();
  if (db) {
    try {
      const { rows } = await db.query(
        `SELECT slug, name, brand, category, status, variants
           FROM desk_product ORDER BY category, position, slug`
      );
      return rows as unknown as DeskProduct[];
    } catch (e) {
      console.error("[emark] desk catalog read failed:", e);
      return null;
    }
  }

  if (dataApi()) {
    try {
      const res = await rest(
        "desk_product?select=slug,name,brand,category,status,variants&order=category,position,slug"
      );
      if (res.ok) return (await res.json()) as DeskProduct[];
      console.error(`[emark] Data API desk catalog read failed: ${res.status}`);
      return null;
    } catch (e) {
      console.error("[emark] Data API desk catalog read failed:", e);
      return null;
    }
  }

  return null;
}
