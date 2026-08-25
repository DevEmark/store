import Image from "next/image";
import { ViewTransition } from "react";
import type { Product } from "@/lib/catalog";
import { imageSrc } from "@/lib/image-src";

/**
 * Product imagery — real E-MARK photography on a clean paper wash,
 * object-contain so every product sits consistently in its frame (spec B7).
 */
/**
 * `padding` is a grid-card default and is wrong at thumbnail sizes: at
 * h-12 w-12 a `p-5` frame leaves 8px of actual product, which is what the
 * checkout summary was rendering — a grey square where the phone should be.
 * Small callers pass their own; see `thumb` below for the standard one.
 */
export const THUMB_PADDING = "p-1.5";

/**
 * `morph` opts this frame into the shared-element transition: pass the same
 * string on a grid card and on the product page, and the browser flies one
 * photograph between the two positions instead of destroying one and building
 * another. <ProductCard> and the product page both pass `product-<slug>`.
 *
 * It is opt-in rather than automatic for one reason: a view-transition name has
 * to be unique on the page. Two frames claiming `product-iphone-17` — a card in
 * a grid and the same product sitting in the open cart drawer — make the name
 * ambiguous and the browser drops the whole transition, so every other
 * animation on that navigation is lost too. Callers that can collide (the cart,
 * the checkout summary, saved items) simply don't pass it.
 */
export default function ProductMedia({
  product,
  className = "",
  sizes = "(max-width: 760px) 50vw, 25vw",
  priority = false,
  padding = "p-5",
  morph,
}: {
  product: Pick<Product, "image" | "name">;
  className?: string;
  sizes?: string;
  priority?: boolean;
  padding?: string;
  morph?: string;
}) {
  const url = imageSrc(product.image);
  const frame = (
    <div className={`relative overflow-hidden bg-white ${className}`}>
      {url && (
      <Image
        src={url}
        alt={product.name}
        fill
        priority={priority}
        sizes={sizes}
        className={`object-contain ${padding} transition-transform duration-[450ms] [transition-timing-function:var(--ease-emark)]`}
      />
      )}
    </div>
  );
  // `share="morph"` is what puts the `.morph` class on the transition, which is
  // what the blur keyframe in globals.css hangs off.
  return morph ? (
    <ViewTransition name={morph} share="morph">
      {frame}
    </ViewTransition>
  ) : (
    frame
  );
}
