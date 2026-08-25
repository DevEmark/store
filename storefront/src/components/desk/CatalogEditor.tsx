"use client";

import { useActionState, useEffect, useMemo, useState } from "react";
import { saveProductStatus, saveVariant, type DeskResult } from "@/app/desk/actions";
import type { DeskProduct, DeskVariant } from "@/lib/catalog-write";
import { K } from "@/lib/pricing";

/**
 * The product list: search, then one row per variant with its price and shelf
 * count in editable boxes.
 *
 * Flat and boring on purpose. The job this replaces is somebody reading a
 * WhatsApp message that says "the S25 went up to 28,500", finding the row, and
 * changing one number. A grid of cards with modals would be slower than the SQL
 * client it is meant to replace.
 */

const STATUS_LABEL: Record<string, string> = {
  active: "On the store",
  draft: "Draft",
  archived: "Unlisted",
};

export default function CatalogEditor({ products }: { products: DeskProduct[] }) {
  const [q, setQ] = useState("");
  const [showUnlisted, setShowUnlisted] = useState(false);

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return products.filter((p) => {
      if (!showUnlisted && p.status !== "active") return false;
      if (!t) return true;
      return `${p.name} ${p.slug} ${p.brand} ${p.category} ${p.variants
        .map((v) => v.sku)
        .join(" ")}`
        .toLowerCase()
        .includes(t);
    });
  }, [products, q, showUnlisted]);

  const unlisted = products.filter((p) => p.status !== "active").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4">
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search by name, SKU or brand"
          aria-label="Search products"
          className="field w-full max-w-[360px]"
        />
        {unlisted > 0 && (
          <label className="flex items-center gap-2 text-[13px] text-ink-2">
            <input
              type="checkbox"
              checked={showUnlisted}
              onChange={(e) => setShowUnlisted(e.target.checked)}
            />
            Show the {unlisted} not on the store
          </label>
        )}
      </div>

      {shown.length === 0 ? (
        <p className="rounded-md border border-line bg-white p-5 text-[13.5px] text-ink-3">
          Nothing matches “{q}”.
        </p>
      ) : (
        shown.map((p) => <ProductBlock key={p.slug} product={p} />)
      )}
    </div>
  );
}

function ProductBlock({ product: p }: { product: DeskProduct }) {
  const [state, act, busy] = useActionState<DeskResult | null, FormData>(saveProductStatus, null);
  const message = state && state.field === p.slug ? state : null;

  return (
    <section className="overflow-hidden rounded-md border border-line bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-bold tracking-[-0.02em]">
            {p.name}
            {p.status !== "active" && (
              <span className="ml-2 rounded-full bg-paper-2 px-2 py-0.5 text-[10.5px] font-semibold tracking-normal text-ink-3">
                {STATUS_LABEL[p.status] ?? p.status}
              </span>
            )}
          </h2>
          <p className="mt-0.5 truncate text-[12px] text-ink-3">
            {p.brand} · {p.category} · {p.slug}
          </p>
        </div>
        <form action={act} className="flex items-center gap-2.5">
          <input type="hidden" name="slug" value={p.slug} />
          <input type="hidden" name="name" value={p.name} />
          <input type="hidden" name="wasStatus" value={p.status} />
          {message && (
            <span className={`text-[12px] ${message.ok ? "font-semibold text-brand" : "text-[#8a4b00]"}`}>
              {message.message}
            </span>
          )}
          <select
            name="status"
            defaultValue={p.status}
            disabled={busy}
            aria-label={`Listing status for ${p.name}`}
            className="field h-9 py-0 text-[13px]"
          >
            {Object.entries(STATUS_LABEL).map(([v, label]) => (
              <option key={v} value={v}>
                {label}
              </option>
            ))}
          </select>
          <button type="submit" disabled={busy} className="btn btn-ghost h-9 px-3 text-[12.5px]">
            {busy ? "…" : "Apply"}
          </button>
        </form>
      </div>

      <div className="divide-y divide-line">
        {p.variants.length === 0 ? (
          <p className="px-5 py-4 text-[13px] text-ink-3">
            This product has no variants, so there is nothing to price.
          </p>
        ) : (
          p.variants.map((v) => <VariantRow key={v.sku} product={p.name} variant={v} />)
        )}
      </div>
    </section>
  );
}

function VariantRow({ product, variant: v }: { product: string; variant: DeskVariant }) {
  const [state, act, busy] = useActionState<DeskResult | null, FormData>(saveVariant, null);

  const livePrice = v.retail === null ? "" : String(v.retail);
  const liveQty = String(v.available);
  const [price, setPrice] = useState(livePrice);
  const [qty, setQty] = useState(liveQty);

  // after a save the page re-renders with the stored figures; follow them
  useEffect(() => setPrice(livePrice), [livePrice]);
  useEffect(() => setQty(liveQty), [liveQty]);

  const dirty = price !== livePrice || qty !== liveQty;
  const message = state && state.field === v.sku ? state : null;
  const priceNum = Number(price);
  const validPrice = price !== "" && Number.isInteger(priceNum) && priceNum >= 0;

  return (
    <form action={act} className="flex flex-wrap items-end gap-x-5 gap-y-3 px-5 py-3.5">
      <input type="hidden" name="sku" value={v.sku} />
      <input type="hidden" name="label" value={`${product} · ${v.label}`} />
      <input type="hidden" name="wasPrice" value={livePrice} />
      <input type="hidden" name="wasQty" value={liveQty} />

      <div className="min-w-[150px] flex-1">
        <b className="block text-[13.5px] font-semibold">{v.label}</b>
        <span className="block text-[11.5px] text-ink-3">{v.sku}</span>
      </div>

      <label className="block">
        <span className="block text-[11px] font-bold tracking-[0.1em] text-ink-3 uppercase">
          Retail (K)
        </span>
        <input
          name="price"
          inputMode="numeric"
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/[^\d]/g, ""))}
          disabled={busy}
          aria-label={`Retail price for ${v.sku}`}
          className="field tnum mt-1 h-9 w-[120px] py-0 text-[13.5px]"
        />
      </label>

      <label className="block">
        <span className="block text-[11px] font-bold tracking-[0.1em] text-ink-3 uppercase">
          On the shelf
        </span>
        <input
          name="qty"
          inputMode="numeric"
          value={qty}
          onChange={(e) => setQty(e.target.value.replace(/[^\d]/g, ""))}
          disabled={busy}
          aria-label={`Units available for ${v.sku}`}
          className="field tnum mt-1 h-9 w-[92px] py-0 text-[13.5px]"
        />
      </label>

      {/* Reference only — see the note in src/lib/catalog-write.ts on why the
          trade list is not editable from here. `reserved` is shown for the same
          reason: the shelf count above is before holds, so a variant that looks
          in stock but is entirely spoken for should say so. */}
      <div className="min-w-[130px] text-[12px] text-ink-3">
        <span className="block">
          Trade: {v.trade === null ? "not set" : <span className="tnum">{K(v.trade)}</span>}
        </span>
        {v.reserved > 0 && <span className="block">{v.reserved} held for orders</span>}
      </div>

      <div className="flex items-center gap-3">
        <button
          type="submit"
          disabled={!dirty || !validPrice || busy}
          className="btn btn-brand h-9 px-4 text-[12.5px] disabled:opacity-40"
        >
          {busy ? "Saving…" : "Save"}
        </button>
        {message && (
          <span className={`text-[12px] ${message.ok ? "font-semibold text-brand" : "text-[#8a4b00]"}`}>
            {message.message}
          </span>
        )}
      </div>
    </form>
  );
}
