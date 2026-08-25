"use client";

import Image from "next/image";
import { ViewTransition } from "react";
import AppLink from "./AppLink";

/**
 * A product on the landing page, in the card the design asks for: a rounded
 * blue-grey plate with the device on it, then category, name and price.
 *
 * ---- why the card is back ----
 *
 * <ProductShowcase> put products straight on the ground with no card at all,
 * and the reason was sound: the catalog's shots are opaque JPEGs on white, so
 * on the dark page that shipped on 2026-08-04 every card was a glowing white
 * rectangle. The fix was to cut the products out.
 *
 * The design (E-MARK Landing Page, 2026-08-13) brings the plate back, and the
 * cut-outs are exactly what makes it work rather than what it replaces: the
 * plate is `--color-paper-blue`, not white, so an uncut JPEG would still show
 * its white square sitting inside a blue one. Cut-outs are still mandatory for
 * anything merchandised here — see src/lib/cutout.ts.
 *
 * So `plate` below is not a style choice. It is the honest fallback for a slug
 * whose cut-out nobody has generated yet: the shot goes on a white rounded
 * panel inside the card, which reads as an obvious placeholder rather than as a
 * broken card. Fix it by running scripts/cutout.mjs, not by restyling this.
 *
 * The `product-<slug>` view-transition name is shared with the product page's
 * hero so the photograph flies between the two. TWO CARDS FOR ONE SLUG ON ONE
 * PAGE make that name ambiguous and cost the whole transition, not just the
 * morph — which is why the rows on the home page are kept disjoint.
 *
 * Deliberately not a cart control. <ProductShowcase> carried an add button;
 * the design's card is a photograph and three lines of type, and the decision
 * it wants from a reader is "open this", not "buy this from a thumbnail".
 * Adding to the basket is the product page's job.
 */
export default function ShopCard({
  slug,
  href,
  image,
  /** the category, per the design — "Phones", "Audio" — not the brand */
  label,
  name,
  /** pre-formatted and tier-aware; the server does the pricing */
  price,
  /** the design's blue "New" pill, top-left of the plate */
  badge,
  /** true when `image` is an uncut catalog shot — see the note above */
  plate = false,
  priority = false,
}: {
  slug: string;
  href: string;
  image?: string;
  label?: string;
  name: string;
  price: string;
  badge?: string;
  plate?: boolean;
  priority?: boolean;
}) {
  return (
    <AppLink href={href} className="group block h-full">
      {/* The plate is deliberately tighter than the design's, and the image
          panel is 5:4 rather than square. Both are height, and height is the
          budget: the screen this sits on is a snap stop, and a section that
          overflows the viewport under mandatory snapping can leave its own
          bottom unreachable. See <Screen>. */}
      <article className="flex h-full flex-col rounded-lg bg-paper-blue p-4 transition-transform duration-300 [transition-timing-function:var(--ease-emark)] group-hover:-translate-y-1 min-[601px]:p-5">
        <div className="relative">
          {badge && (
            <span className="chip chip-solid acc-brand absolute top-0 left-0 z-10">{badge}</span>
          )}
          <ViewTransition name={`product-${slug}`} share="morph">
            <div
              className={`relative aspect-[5/4] w-full overflow-hidden ${
                plate ? "rounded-md bg-white" : ""
              }`}
            >
              {image && (
                <Image
                  src={image}
                  alt={name}
                  fill
                  priority={priority}
                  sizes="(max-width: 600px) 45vw, (max-width: 1180px) 30vw, 260px"
                  className={`object-contain transition-transform duration-[600ms] [transition-timing-function:var(--ease-emark)] group-hover:scale-[1.06] ${
                    plate ? "p-6" : "p-2"
                  }`}
                />
              )}
            </div>
          </ViewTransition>
        </div>

        <div className="mt-4 flex flex-1 flex-col justify-end">
          {label && <span className="text-[12.5px] leading-none text-ink-3">{label}</span>}
          <h3 className="mt-2 text-[clamp(16px,1.6vw,19px)] leading-tight font-bold tracking-[-0.025em] transition-colors group-hover:text-brand">
            {name}
          </h3>
          <p className="tnum mt-1.5 text-[clamp(14px,1.5vw,16px)] leading-none font-bold text-brand">
            {price}
          </p>
        </div>
      </article>
    </AppLink>
  );
}
