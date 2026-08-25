"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { K, unitPrice } from "@/lib/pricing";
import { track } from "@/lib/analytics";
import { QtyStepper, useCart } from "@/components/cart";
import ProductMedia from "@/components/ProductMedia";

export default function CartPage() {
  const { tier, lines, subtotal, hydrated, setQty, remove, product, variant } = useCart();

  // The basket page and the drawer are the same moment for a shopper, so they
  // share an event and are told apart by `surface`. It waits for hydration:
  // before that the basket always looks empty, and every visit would report
  // an abandoned one.
  const seen = useRef(false);
  useEffect(() => {
    if (seen.current || !hydrated) return;
    seen.current = true;
    track("Cart Viewed", {
      surface: "page",
      items: lines.reduce((s, l) => s + l.qty, 0),
      subtotal,
      currency: "ZMW",
      tier,
    });
  }, [hydrated, lines, subtotal, tier]);

  return (
    <div className="mx-auto max-w-[980px] px-6 py-10">
      <span className="label">Basket</span>
      <h1 className="mt-2 mb-8 text-[clamp(28px,4vw,44px)] font-extrabold tracking-[-0.03em]">
        Your basket
      </h1>

      {lines.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-ink-3">
            Your basket is empty — add something to see your {tier === "trade" ? "trade " : ""}total.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/shop" className="btn btn-brand">Browse the range</Link>
            <Link href="/account/saved" className="btn btn-ghost">See what you saved</Link>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-10 min-[861px]:grid-cols-[1.2fr_0.8fr]">
          <div className="divide-y divide-line rounded-lg border border-line bg-white px-5">
            {lines.map((l) => {
              const p = product(l.slug);
              if (!p) return null;
              const v = variant(p, l.sku);
              return (
                <div key={l.sku} className="flex items-center gap-4 py-4">
                  <Link href={`/product/${p.slug}`}>
                    <ProductMedia product={p} className="h-[72px] w-[72px] flex-none rounded-sm border border-line" padding="p-2" sizes="72px" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <Link href={`/product/${p.slug}`} className="block truncate text-[14.5px] font-bold">
                      {p.name}
                    </Link>
                    <div className="text-[12.5px] text-ink-3">
                      {v.label} · {K(unitPrice(v, tier))} each
                    </div>
                    <div className="mt-2 flex items-center gap-4">
                      <QtyStepper qty={l.qty} onChange={(q) => setQty(l.sku, q)} />
                      <button onClick={() => remove(l.sku)} className="text-xs text-ink-4 hover:text-ink">
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="tnum text-[15px] font-extrabold">{K(l.qty * unitPrice(v, tier))}</div>
                </div>
              );
            })}
          </div>

          <aside className="rounded-lg border border-line bg-paper-2 p-6">
            <div className="flex justify-between text-[16px] font-extrabold">
              <span>{tier === "trade" ? "Trade total" : "Total"}</span>
              <span className="tnum">{K(subtotal)}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-ink-3">Delivery confirmed before dispatch · VAT receipt issued</p>
            <div className="mt-5 space-y-2.5">
              <Link href="/checkout" className="btn btn-brand w-full">Checkout</Link>
              <Link href="/checkout?method=quote" className="btn btn-ghost w-full">
                Ask for a business price
              </Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
