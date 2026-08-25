"use client";

import { type Product } from "@/lib/catalog";
import { K, fromPrice, savingsPct, type Tier } from "@/lib/pricing";
import { productAccent } from "@/lib/accents";
import { useCart } from "./cart";
import { SaveButton } from "./saved";
import ProductMedia from "./ProductMedia";
import AppLink from "./AppLink";

export default function ProductCard({
  product,
  tier,
  brandName,
}: {
  product: Product;
  tier: Tier;
  /** resolved server-side — the browser has no brand table */
  brandName?: string;
}) {
  const { add, setDrawerOpen } = useCart();
  const v = product.variants[0];
  const price = fromPrice(product, tier);
  const inStock = product.variants.some((x) => x.stock > 0);
  const multi = product.variants.length > 1;
  // Lowest stock across variants, but only worth saying when there is exactly
  // one variant — "only 2 left" under a card offering four storage sizes tells
  // the shopper nothing about the one they want.
  const lastFew = !multi && v.stock > 0 && v.stock <= 5 ? v.stock : 0;
  const accent = productAccent(product);

  return (
    <article
      className={`${accent} group relative flex h-full flex-col overflow-hidden rounded-md border border-line bg-white transition-all duration-300 [transition-timing-function:var(--ease-emark)] hover:-translate-y-1.5 hover:shadow-[var(--shadow-pop)] hover:[border-color:var(--acc)]`}
    >
      <AppLink href={`/product/${product.slug}`} aria-label={product.name} className="block">
        <ProductMedia
          product={product}
          className="aspect-square [&_img]:group-hover:scale-[1.05]"
          padding="p-6"
          morph={`product-${product.slug}`}
        />
      </AppLink>
      {product.badge && (
        <span
          className={`absolute top-3 left-3 rounded-full px-2.5 py-1.5 text-[10px] font-extrabold tracking-[0.08em] text-white uppercase ${
            product.badge === "New" ? "acc-grad" : "bg-ink"
          }`}
        >
          {product.badge}
        </span>
      )}
      <SaveButton
        slug={product.slug}
        sku={v.sku}
        name={product.name}
        className="absolute top-2.5 right-2.5 h-9 w-9 bg-white/80 backdrop-blur-sm hover:bg-white"
      />
      <div className="flex flex-1 flex-col gap-[3px] border-t border-line p-4">
        <span className="text-[11px] font-bold tracking-[0.1em] text-ink-4 uppercase">
          {brandName}
        </span>
        <AppLink
          href={`/product/${product.slug}`}
          className="text-[15px] leading-tight font-bold tracking-[-0.01em] transition-colors group-hover:[color:var(--acc)]"
        >
          {product.name}
        </AppLink>
        <span className="text-xs text-ink-3">{product.tagline}</span>
        {!inStock ? (
          <span className="mt-1.5 inline-flex w-fit items-center gap-1.5 rounded-full bg-paper-3 px-2 py-1 text-[10.5px] font-bold tracking-[0.04em] text-ink-3 uppercase">
            Out of stock
          </span>
        ) : lastFew ? (
          <span className="acc-coral chip chip-dot mt-1.5 w-fit">Only {lastFew} left</span>
        ) : null}
        <div className="mt-auto flex items-end justify-between gap-2 pt-3">
          <div>
            {tier === "trade" ? (
              <>
                <div className="tnum text-[11.5px] text-ink-4 line-through">{K(fromPrice(product, "retail"))}</div>
                <div className="tnum text-lg leading-tight font-extrabold tracking-[-0.02em] text-brand">
                  {multi && <span className="text-[11px] font-semibold text-ink-3">from </span>}
                  {K(price)}
                </div>
                <div className="text-[10.5px] font-bold tracking-[0.05em] text-good uppercase">
                  Trade · save {savingsPct(v)}%
                </div>
              </>
            ) : (
              <div className="tnum text-lg leading-tight font-extrabold tracking-[-0.02em]">
                {multi && <span className="text-[11px] font-semibold text-ink-3">from </span>}
                {K(price)}
              </div>
            )}
          </div>
          <button
            aria-label={`Add ${product.name} to basket`}
            disabled={!inStock}
            onClick={() => {
              add(product.slug, v.sku);
              setDrawerOpen(true);
            }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white transition-all hover:text-white hover:[background:var(--acc)] hover:[border-color:var(--acc)] disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-white disabled:hover:text-inherit"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
      </div>
    </article>
  );
}
