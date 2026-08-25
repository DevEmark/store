"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { matchVariant, variantAxes, type Product } from "@/lib/catalog";
import { K, savingsPct, unitPrice, type Tier } from "@/lib/pricing";
import { productAccent } from "@/lib/accents";
import { useCart } from "./cart";
import { SaveButton } from "./saved";
import { TrustStrip } from "./Trust";

/** how "storage" / "colour" should read above their row of buttons */
const AXIS_LABEL: Record<string, string> = {
  storage: "Storage",
  memory: "Memory",
  colour: "Colour",
  color: "Colour",
  size: "Size",
};

/**
 * PDP variant picker + price block + actions.
 *
 * The picker is one labelled row per axis — Storage, then Colour — rather than
 * a single flat list of every variant. With one axis the two are identical; the
 * moment a product has four capacities in five colours, the flat list is twenty
 * buttons reading "256GB / Midnight" and the shopper cannot think about the two
 * decisions separately. See `variantAxes` in lib/catalog.ts.
 *
 * Selection is held as the chosen value per axis, not as a SKU, because that is
 * what the buttons actually set. The SKU is derived. A combination the catalog
 * does not stock resolves to no variant, and the UI says so and disables the
 * actions rather than quietly falling back to a different one — substituting
 * would change the price under options the shopper had already picked.
 */
export default function BuyBox({ product, tier }: { product: Product; tier: Tier }) {
  const axes = variantAxes(product);
  const [chosen, setChosen] = useState<Record<string, string>>(() =>
    Object.fromEntries(axes.map((a) => [a.key, product.variants[0].attributes[a.key] ?? a.values[0]]))
  );
  const [qty, setQty] = useState(1);
  const { add, setDrawerOpen } = useCart();
  const router = useRouter();

  const match = axes.length ? matchVariant(product, chosen) : product.variants[0];
  const unavailable = !match;
  // Price and stock still need something to read from when the combination is
  // not stocked; the first variant keeps the block rendered and the actions are
  // disabled below, so nothing can be bought at the wrong price.
  const v = match ?? product.variants[0];
  const price = unitPrice(v, tier);
  const accent = productAccent(product);

  /** is this value reachable at all, given what is chosen on the other axes? */
  const offered = (key: string, value: string) =>
    Boolean(matchVariant(product, { ...chosen, [key]: value }));

  return (
    <div className={accent}>
      {axes.map((axis) => (
        <div key={axis.key} className="mb-5">
          <span className="label">{AXIS_LABEL[axis.key.toLowerCase()] ?? axis.key}</span>
          <div
            className="mt-2 flex flex-wrap gap-2"
            role="radiogroup"
            aria-label={AXIS_LABEL[axis.key.toLowerCase()] ?? axis.key}
          >
            {axis.values.map((value) => {
              const active = chosen[axis.key] === value;
              // Not hidden and not disabled: a shopper needs to see that the
              // colour exists, and pressing it should move them to it rather
              // than do nothing. It only reads as unavailable *in combination*.
              const combinable = offered(axis.key, value);
              return (
                <button
                  key={value}
                  role="radio"
                  aria-checked={active}
                  onClick={() => setChosen((c) => ({ ...c, [axis.key]: value }))}
                  className={`rounded-full border px-4 py-2 text-[13px] font-semibold transition-all ${
                    active
                      ? "border-transparent text-white [background:var(--acc)]"
                      : combinable
                        ? "border-line bg-white text-ink-2 hover:[border-color:var(--acc)]"
                        : "border-line bg-white text-ink-4 line-through decoration-ink-4/60"
                  }`}
                >
                  {value}
                </button>
              );
            })}
          </div>
        </div>
      ))}

      {unavailable && (
        <p className="mb-5 rounded-sm border border-line bg-paper-2 px-4 py-3 text-[13px] text-ink-2">
          We don&apos;t stock that combination.{" "}
          <Link href="/checkout?method=quote" className="font-semibold text-brand underline underline-offset-2">
            Ask us to source it
          </Link>
          .
        </p>
      )}

      <div className="mb-5 rounded-sm border border-line bg-paper-2 p-4">
        {tier === "trade" ? (
          <>
            <div className="flex items-center justify-between py-[3px] text-[13px] text-ink-2">
              <span>Retail (RRP)</span>
              <span className="tnum line-through">{K(v.rrp)}</span>
            </div>
            <div className="flex items-center justify-between py-[3px] text-[13px]">
              <span className="text-ink-2">Your trade price</span>
              <span className="font-bold text-good tnum">
                {K(v.trade)} (−{savingsPct(v)}%)
              </span>
            </div>
            <div className="mt-1.5 flex items-center justify-between border-t border-line pt-2 text-[22px] font-extrabold">
              <span>Per unit</span>
              <span className="tnum">{K(price)}</span>
            </div>
          </>
        ) : (
          <>
            <div className="flex items-center justify-between text-[22px] font-extrabold">
              <span>Price</span>
              <span className="tnum">{K(price)}</span>
            </div>
            <p className="mt-1 text-[12px] text-ink-3">
              Buying for a business or in bulk?{" "}
              <Link
                href="/checkout?method=quote"
                className="font-semibold text-brand underline underline-offset-2"
              >
                Ask for a business price
              </Link>
            </p>
          </>
        )}
      </div>

      <div className="mb-3.5 flex flex-wrap items-center gap-2 text-[13px]">
        {!unavailable && v.stock > 0 ? (
          <>
            {v.stock <= 5 ? (
              <span className="acc-coral chip chip-dot">Only {v.stock} left</span>
            ) : (
              <span className="chip chip-dot text-good [--acc-wash:#e8f5ee]">In stock</span>
            )}
            <span className="acc-cyan chip">Lusaka same-day</span>
            <span className="acc-cyan chip">Nationwide 1–3 days</span>
          </>
        ) : (
          <>
            <span className="h-2 w-2 rounded-full bg-ink-4" />
            <span className="font-semibold text-ink-3">Out of stock — ask us to source it</span>
          </>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex items-center rounded-full border border-line bg-white">
          <button
            aria-label="Decrease quantity"
            onClick={() => setQty(Math.max(1, qty - 1))}
            className="grid h-11 w-11 place-items-center text-lg text-ink-2 hover:text-ink"
          >
            −
          </button>
          <span className="tnum min-w-8 text-center text-[15px] font-bold">{qty}</span>
          <button
            aria-label="Increase quantity"
            onClick={() => setQty(qty + 1)}
            className="grid h-11 w-11 place-items-center text-lg text-ink-2 hover:text-ink"
          >
            +
          </button>
        </div>
        <button
          disabled={unavailable || v.stock === 0}
          onClick={() => {
            add(product.slug, v.sku, qty);
            setDrawerOpen(true);
          }}
          className="btn btn-acc flex-1"
        >
          {unavailable ? "Unavailable" : `Add to basket · ${K(price * qty)}`}
        </button>
        <SaveButton
          slug={product.slug}
          sku={v.sku}
          name={product.name}
          className="h-11 w-11 flex-none border border-line bg-white hover:border-pink"
        />
      </div>
      <button
        disabled={unavailable}
        onClick={() => {
          add(product.slug, v.sku, Math.max(qty, 1));
          router.push("/checkout?method=quote");
        }}
        className="btn btn-ghost mt-2.5 w-full"
      >
        Buying {qty > 1 ? `${qty} units` : "a few"}? Ask for a business price
      </button>

      <TrustStrip />
    </div>
  );
}
