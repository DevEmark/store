"use client";

import Image from "next/image";
import { ViewTransition } from "react";
import { type Product } from "@/lib/catalog";
import { K, fromPrice, type Tier } from "@/lib/pricing";
import { cutout } from "@/lib/cutout";
import { imageSrc } from "@/lib/image-src";
import { useCart } from "./cart";
import AppLink from "./AppLink";

/**
 * A product on the dark home page — the same job <ProductCard> does on the
 * white catalog pages, without the card.
 *
 * There is deliberately no border, no panel and no background here. The card
 * chrome is what made a row of products read as a grid of boxes; what is left
 * is the thing itself — a cut-out product floating on the ground, its name, its
 * price, and a way to put it in the basket.
 *
 * It is ground-agnostic, and that is the point: this shipped on a black page on
 * 2026-08-04 and moved to a white one the next morning without a change here.
 * Colours come from `currentColor` and `text-ink*` tokens, and the image is a
 * transparent cut-out, so the same component reads correctly on either.
 *
 * ---- the white-rectangle problem, and the honest fallback ----
 *
 * This only works because the image is transparent. Nearly every shot in
 * public/products is an opaque JPEG on a white studio sheet; dropped on black
 * it is a glowing rectangle with a phone in the middle. src/lib/cutout.ts holds
 * the cut versions, and every product the home page merchandises has one.
 *
 * When a slug has no cut-out — someone merchandises a new product and hasn't
 * run scripts/cutout.mjs yet — this does NOT drop the boxed JPEG on the ground
 * and hope. It renders it on a deliberate plate with a radius, so it reads as
 * an intentional frame rather than as a bug, and it stays legible on any
 * ground. That is the failure mode you want: obviously a placeholder, never
 * broken. Fix it by generating the cut-out, not by restyling this.
 *
 * The `product-<slug>` view-transition name is shared with the product page's
 * hero, so the photograph flies between the two instead of blinking. Two of
 * these for the same slug on one page would make the name ambiguous and cost
 * the entire transition, so the home page's rows are kept disjoint — see the
 * note on `everydayLife` in app/page.tsx.
 */
export default function ProductShowcase({
  product,
  tier,
  brandName,
  /** the first row on a screen loads eagerly; the rest can wait */
  priority = false,
}: {
  product: Product;
  tier: Tier;
  brandName?: string;
  priority?: boolean;
}) {
  const { add, setDrawerOpen } = useCart();
  const v = product.variants[0];
  const price = fromPrice(product, tier);
  const inStock = product.variants.some((x) => x.stock > 0);
  const multi = product.variants.length > 1;

  const cut = cutout(product.slug);
  const src = cut ?? imageSrc(product.image);
  const href = `/product/${product.slug}`;

  return (
    <article className="group flex h-full flex-col">
      <AppLink href={href} aria-label={product.name} className="block">
        <ViewTransition name={`product-${product.slug}`} share="morph">
          <div
            className={`relative aspect-square w-full overflow-hidden ${
              // no plate when the image is cut; a plate when it isn't
              cut ? "" : "rounded-md bg-paper-2"
            }`}
          >
            {src && (
              <Image
                src={src}
                alt={product.name}
                fill
                priority={priority}
                sizes="(max-width: 600px) 80vw, (max-width: 1180px) 33vw, 360px"
                className={`object-contain transition-transform duration-[600ms] [transition-timing-function:var(--ease-emark)] group-hover:scale-[1.06] ${
                  cut ? "p-2" : "p-6"
                }`}
              />
            )}
          </div>
        </ViewTransition>
      </AppLink>

      <div className="mt-5 flex flex-1 flex-col">
        {brandName && (
          <span className="text-[11px] font-bold tracking-[0.12em] text-ink-4 uppercase">{brandName}</span>
        )}
        <AppLink
          href={href}
          className="mt-1 text-[18px] leading-tight font-bold tracking-[-0.02em] transition-colors group-hover:text-brand"
        >
          {product.name}
        </AppLink>
        <span className="mt-1 text-[13.5px] leading-snug text-ink-3">{product.tagline}</span>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="tnum text-[17px] leading-none font-bold tracking-[-0.02em]">
            {multi && <span className="text-[12px] font-medium text-ink-3">from </span>}
            {K(price)}
          </div>
          <button
            aria-label={`Add ${product.name} to basket`}
            disabled={!inStock}
            onClick={() => {
              add(product.slug, v.sku);
              setDrawerOpen(true);
            }}
            className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line text-ink transition-all hover:border-ink hover:bg-ink hover:text-white disabled:opacity-30 disabled:hover:border-line disabled:hover:bg-transparent disabled:hover:text-ink"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </button>
        </div>
        {!inStock && (
          <span className="mt-2 text-[11px] font-bold tracking-[0.08em] text-ink-4 uppercase">Out of stock</span>
        )}
      </div>
    </article>
  );
}
