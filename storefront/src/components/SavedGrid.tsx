"use client";

import Link from "next/link";
import { getVariant } from "@/lib/catalog";
import { K, unitPrice } from "@/lib/pricing";
import { categoryAccent } from "@/lib/accents";
import { useCart } from "./cart";
import { useSaved } from "./saved";
import ProductMedia from "./ProductMedia";

/**
 * The saved list.
 *
 * Client-rendered from the saved context rather than fetched on the server, so
 * it works for a shopper who has never signed in — their list lives on the
 * device until they do. It reads products out of the catalog snapshot the cart
 * provider already holds, so there is no second copy of the catalog and no
 * round trip to draw the page.
 */
export default function SavedGrid() {
  const { saved, remove, synced } = useSaved();
  const { product, add, setDrawerOpen, tier } = useCart();

  // A saved product can vanish from the catalog — archived, renamed, sold out
  // of the range. Drop it from the render rather than showing a broken tile.
  const items = saved.flatMap((s) => {
    const p = product(s.slug);
    return p ? [{ ...s, p }] : [];
  });

  if (items.length === 0) {
    return (
      <div className="rounded-lg border border-line bg-white px-6 py-16 text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-pink-wash text-pink">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
            <path d="M12 20.2l-1.5-1.4C5.7 14.5 3 12 3 8.9 3 6.4 5 4.5 7.5 4.5c1.5 0 2.9.7 3.7 1.8l.8 1 .8-1c.8-1.1 2.2-1.8 3.7-1.8C19 4.5 21 6.4 21 8.9c0 3.1-2.7 5.6-7.5 9.9z" />
          </svg>
        </span>
        <p className="mt-4 text-[15px] font-bold">Nothing saved yet</p>
        <p className="mx-auto mt-1.5 max-w-[40ch] text-[13.5px] text-ink-3">
          Tap the heart on anything you&apos;re thinking about. It waits here — no rush, no
          reminder emails.
        </p>
        <Link href="/shop" className="btn btn-brand mt-6">
          Browse the range
        </Link>
      </div>
    );
  }

  return (
    <>
      {!synced && (
        <p className="mb-5 rounded-sm border border-line bg-paper-2 px-4 py-3 text-[13px] text-ink-2">
          This list is saved on this device.{" "}
          <Link href="/signin" className="font-semibold text-brand underline underline-offset-2">
            Sign in
          </Link>{" "}
          and it follows you to your phone.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 min-[981px]:grid-cols-3">
        {items.map(({ p, sku }) => {
          const v = getVariant(p, sku);
          const accent = categoryAccent(p.category);
          return (
            <article
              key={sku}
              className={`${accent} group flex gap-3.5 rounded-md border border-line bg-white p-3.5 transition-all hover:[border-color:var(--acc)]`}
            >
              <Link href={`/product/${p.slug}`} className="flex-none">
                <ProductMedia product={p} className="h-[92px] w-[92px] rounded-sm border border-line" padding="p-2.5" sizes="92px" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col">
                <Link
                  href={`/product/${p.slug}`}
                  className="text-[14px] leading-tight font-bold transition-colors group-hover:[color:var(--acc)]"
                >
                  {p.name}
                </Link>
                <span className="mt-0.5 text-[12px] text-ink-3">{v.label}</span>
                <span className="tnum mt-1 text-[15px] font-extrabold">{K(unitPrice(v, tier))}</span>
                <div className="mt-auto flex items-center gap-2 pt-2.5">
                  <button
                    disabled={v.stock === 0}
                    onClick={() => {
                      add(p.slug, v.sku);
                      setDrawerOpen(true);
                    }}
                    className="rounded-full px-3.5 py-1.5 text-[12px] font-bold text-white transition-opacity [background:var(--acc)] hover:opacity-90 disabled:opacity-40"
                  >
                    {v.stock === 0 ? "Out of stock" : "Add to basket"}
                  </button>
                  <button
                    onClick={() => remove(sku)}
                    className="text-[12px] text-ink-4 transition-colors hover:text-ink"
                  >
                    Remove
                  </button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </>
  );
}
