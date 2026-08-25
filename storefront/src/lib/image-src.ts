/**
 * Repairing image paths that come out of the database.
 *
 * `next/image` throws on a relative src, and the throw is not local: it takes
 * down the whole page that rendered it. One catalog row whose path had lost its
 * leading slash — `products/iphone-17.jpeg` — was crashing both the homepage
 * and the entire checkout, basket and all, for anyone whose cart held it.
 *
 * Product imagery is edited by people through an ops UI, so the path is data to
 * be repaired, not a contract to be trusted. Applied once where the catalog is
 * read (see ./catalog-db), so every component downstream is handed something
 * `next/image` will accept.
 */

/** A usable src, or null when there is nothing to show. */
export function imageSrc(image: string | null | undefined): string | null {
  const s = String(image ?? "").trim();
  if (!s) return null;
  if (/^(https?:)?\/\//.test(s) || s.startsWith("/") || s.startsWith("data:")) return s;
  return `/${s}`;
}

/** The same repair for callers that must hand `next/image` a string. */
export function imageSrcOr(image: string | null | undefined, fallback: string): string {
  return imageSrc(image) ?? fallback;
}
