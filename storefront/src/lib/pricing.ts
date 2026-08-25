import type { Product, Variant } from "./catalog";

/**
 * Pricing resolution (spec C4): customer_price → account price list → retail.
 * v1 has two tiers; negotiated per-account overrides land with the Books core.
 */
export type Tier = "retail" | "trade";

export function unitPrice(v: Variant, tier: Tier): number {
  return tier === "trade" ? v.trade : v.rrp;
}

export function savingsPct(v: Variant): number {
  return Math.round((1 - v.trade / v.rrp) * 100);
}

/** Lowest price across a product's variants for "From K …" displays. */
export function fromPrice(p: Product, tier: Tier): number {
  return Math.min(...p.variants.map((v) => unitPrice(v, tier)));
}

/** Kwacha formatting — K 44,500 */
export function K(n: number): string {
  return "K " + n.toLocaleString("en-ZM");
}
