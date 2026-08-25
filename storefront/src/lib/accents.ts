/**
 * Consumer accent assignment.
 *
 * The storefront was built business-first, which meant one blue on grey. For a
 * retail shopper colour is wayfinding: phones are always azure, audio is always
 * gold, a deal is always graphite — across the nav, the cards, the category
 * pages and the account. This module is the single place that decides which.
 *
 * The slot names below (grape, coral, pink, lime) no longer describe the hue
 * they paint: the palette was rebuilt in globals.css to the CEO's "no green,
 * red or purple" rule and the names were kept so the hundred-odd class
 * references did not have to move. Read them as slots — globals.css says what
 * each one actually renders.
 *
 * Returns a class name, never a colour value. The class sets `--acc`,
 * `--acc-bright` and `--acc-wash` (see globals.css) and every accent-aware
 * utility paints from those, so a component only ever composes one string. That
 * also keeps it safe to pick an accent at runtime — a constructed
 * `text-${hue}` would not survive Tailwind's static scan, `acc-grape` does.
 */

export type Accent =
  | "acc-brand"
  | "acc-grape"
  | "acc-coral"
  | "acc-mango"
  | "acc-teal"
  | "acc-pink"
  | "acc-cyan"
  | "acc-lime";

/** Category → accent. Stable: a shopper learns these. */
const BY_CATEGORY: Record<string, Accent> = {
  phones: "acc-grape",
  computers: "acc-cyan",
  tablets: "acc-teal",
  audio: "acc-pink",
  gaming: "acc-coral",
  fitness: "acc-mango",
  accessories: "acc-lime",
  // Enterprise keeps the corporate blue — it is the one B2B category and it
  // should read as the business end of the store.
  enterprise: "acc-brand",
};

const ROTATION: Accent[] = [
  "acc-grape",
  "acc-cyan",
  "acc-teal",
  "acc-pink",
  "acc-coral",
  "acc-mango",
  "acc-lime",
];

/**
 * The accent for a category slug. Unknown slugs — a category added in the
 * commerce core after this deploy — get a stable colour from the rotation
 * rather than falling back to grey, so a new category still looks designed.
 */
export function categoryAccent(slug: string): Accent {
  const known = BY_CATEGORY[slug];
  if (known) return known;
  let hash = 0;
  for (let i = 0; i < slug.length; i++) hash = (hash * 31 + slug.charCodeAt(i)) >>> 0;
  return ROTATION[hash % ROTATION.length];
}

/** Accent for a product, via its category. */
export function productAccent(p: { category: string }): Accent {
  return categoryAccent(p.category);
}

/** Fixed accents for the merchandising and service surfaces. */
export const ACCENTS = {
  deal: "acc-coral",
  new: "acc-grape",
  tradeIn: "acc-teal",
  business: "acc-brand",
  delivery: "acc-cyan",
  warranty: "acc-lime",
  support: "acc-mango",
} as const satisfies Record<string, Accent>;
