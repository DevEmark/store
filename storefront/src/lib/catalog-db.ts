import { cache } from "react";
import {
  SEED_BRANDS,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
  type Brand,
  type Category,
  type Product,
} from "./catalog";
import { dataApi, pg, rest, storageMode } from "./db";
import { imageSrc } from "./image-src";

/**
 * The live catalog, read from the commerce core (spec C4). Server-only —
 * importing this from a client component would drag the database layer into
 * the browser bundle.
 *
 * Products are assembled by the `catalog_product` view rather than in
 * TypeScript, so the direct-Postgres and Data API paths return byte-identical
 * shapes and the join logic exists in exactly one place
 * (supabase/migrations/0002_catalog.sql).
 *
 * If no database is configured — or if it is unreachable — everything falls
 * back to the seed in ./catalog, which is the same data the core was loaded
 * with. A database outage degrades prices to "possibly stale", never to a
 * broken storefront.
 */

export interface Catalog {
  products: Product[];
  brands: Brand[];
  categories: Category[];
}

const SEED: Catalog = {
  products: SEED_PRODUCTS,
  brands: SEED_BRANDS,
  categories: SEED_CATEGORIES,
};

/**
 * Ops change a price in the database and see it on the storefront within this
 * window, without a deploy. Short enough to feel live, long enough that a
 * traffic spike doesn't hammer the pooler.
 */
const TTL_MS = Math.max(0, Number(process.env.CATALOG_TTL_SECONDS ?? 60)) * 1000;

/**
 * Cache tag on the Data API reads. A price change made on /desk expires this
 * so the person who made it sees it, rather than waiting out the TTL and
 * concluding the save didn't work. See src/app/desk/actions.ts.
 */
export const CATALOG_TAG = "catalog";

let cached: { at: number; data: Catalog } | null = null;
let inFlight: Promise<Catalog | null> | null = null;

async function fromPostgres(): Promise<Catalog | null> {
  const db = await pg();
  if (!db) return null;
  const [products, brands, categories] = await Promise.all([
    db.query(`SELECT product FROM catalog_product ORDER BY position, slug`),
    db.query(`SELECT slug, name FROM brand ORDER BY position, slug`),
    db.query(`SELECT slug, name, blurb, image FROM category ORDER BY position, slug`),
  ]);
  return {
    products: products.rows.map((r) => r.product as Product),
    brands: brands.rows as unknown as Brand[],
    categories: categories.rows as unknown as Category[],
  };
}

async function fromDataApi(): Promise<Catalog | null> {
  if (!dataApi()) return null;
  const revalidate = Math.round(TTL_MS / 1000);
  const tags = [CATALOG_TAG];
  const [p, b, c] = await Promise.all([
    rest("catalog_product?select=product&order=position,slug", { revalidate, tags }),
    rest("brand?select=slug,name&order=position,slug", { revalidate, tags }),
    rest("category?select=slug,name,blurb,image&order=position,slug", { revalidate, tags }),
  ]);
  if (!p.ok || !b.ok || !c.ok) {
    throw new Error(`catalog read failed: ${p.status}/${b.status}/${c.status}`);
  }
  const rows = (await p.json()) as { product: Product }[];
  return {
    products: rows.map((r) => r.product),
    brands: (await b.json()) as Brand[],
    categories: (await c.json()) as Category[],
  };
}

/**
 * One row with a relative image path crashes every page that renders it (see
 * ./image-src). Repairing here means no component downstream has to know.
 */
function repairImages(data: Catalog): Catalog {
  return {
    ...data,
    products: data.products.map((p) => ({ ...p, image: imageSrc(p.image) ?? "" })),
    categories: data.categories.map((c) => ({ ...c, image: imageSrc(c.image) ?? "" })),
  };
}

async function load(): Promise<Catalog | null> {
  try {
    const data = (await fromPostgres()) ?? (await fromDataApi());
    // An empty catalog means the migration ran but the seed never did. Serving
    // an empty shop would be worse than serving the seed.
    if (!data || data.products.length === 0) return null;
    return repairImages(data);
  } catch (e) {
    console.error("[emark] catalog read failed, using seed:", e);
    return null;
  }
}

/**
 * `cache` dedupes within a single render; the TTL dedupes across renders in
 * the same server instance.
 */
export const getCatalog = cache(async (): Promise<Catalog> => {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.data;
  inFlight ??= load().finally(() => {
    inFlight = null;
  });
  const fresh = await inFlight;
  if (fresh) {
    cached = { at: Date.now(), data: fresh };
    return fresh;
  }
  // stale-if-error: keep serving the last good read rather than snapping back
  // to seed prices the moment the database blips
  return cached?.data ?? SEED;
});

/**
 * Drop the in-process catalog cache. Pairs with `updateTag(CATALOG_TAG)` for
 * the Data API path — this clears the module cache, that clears Next's fetch
 * cache, and a write needs both to be visible immediately.
 */
export function forgetCatalog(): void {
  cached = null;
}

/** Which source the catalog is coming from — surfaced by /api/health. */
export async function catalogSource(): Promise<{ mode: string; products: number; seeded: boolean }> {
  const c = await getCatalog();
  return {
    mode: storageMode(),
    products: c.products.length,
    seeded: c === SEED,
  };
}

/**
 * Whether the store can actually quote trade prices: the list has been signed
 * off, and somebody has an account that uses it. Surfaced by /api/health so
 * "why is everyone seeing retail?" is answerable without opening the database.
 */
export async function tradePricingLive(): Promise<{ approved: boolean; accounts: number }> {
  const fallback = { approved: false, accounts: 0 };
  try {
    const db = await pg();
    if (db) {
      const { rows } = await db.query(
        `SELECT (SELECT approved FROM price_list WHERE id = 'trade')        AS approved,
                (SELECT count(*) FROM account WHERE status = 'active')      AS accounts`
      );
      const r = rows[0];
      return { approved: Boolean(r?.approved), accounts: Number(r?.accounts ?? 0) };
    }
    if (!dataApi()) return fallback;
    const [pl, acc] = await Promise.all([
      rest("price_list?id=eq.trade&select=approved&limit=1", { revalidate: 30 }),
      rest("account?status=eq.active&select=id", { revalidate: 30 }),
    ]);
    if (!pl.ok || !acc.ok) return fallback;
    const lists = (await pl.json()) as { approved: boolean }[];
    const accounts = (await acc.json()) as unknown[];
    return { approved: Boolean(lists[0]?.approved), accounts: accounts.length };
  } catch (e) {
    console.error("[emark] trade pricing status check failed:", e);
    return fallback;
  }
}

/* ---------- lookups ---------- */

export async function allProducts(): Promise<Product[]> {
  return (await getCatalog()).products;
}
export async function allBrands(): Promise<Brand[]> {
  return (await getCatalog()).brands;
}
export async function allCategories(): Promise<Category[]> {
  return (await getCatalog()).categories;
}

export async function getProduct(slug: string): Promise<Product | undefined> {
  return (await allProducts()).find((p) => p.slug === slug);
}
export async function getBrand(slug: string): Promise<Brand | undefined> {
  return (await allBrands()).find((b) => b.slug === slug);
}
export async function getCategory(slug: string): Promise<Category | undefined> {
  return (await allCategories()).find((c) => c.slug === slug);
}

export async function productsInCategory(slug: string): Promise<Product[]> {
  return (await allProducts()).filter((p) => p.category === slug);
}
export async function productsForBrand(slug: string): Promise<Product[]> {
  return (await allProducts()).filter((p) => p.brand === slug);
}

export async function searchProducts(q: string): Promise<Product[]> {
  const t = q.trim().toLowerCase();
  if (!t) return [];
  const { products, brands, categories } = await getCatalog();
  const brandName = new Map(brands.map((b) => [b.slug, b.name]));
  const categoryName = new Map(categories.map((c) => [c.slug, c.name]));
  return products.filter((p) =>
    `${brandName.get(p.brand) ?? ""} ${p.name} ${p.tagline} ${categoryName.get(p.category) ?? ""} ${p.variants
      .map((v) => v.sku)
      .join(" ")}`
      .toLowerCase()
      .includes(t)
  );
}
