"use client";

import { useActionState, useState } from "react";
import { addItem, repriceItem, toggleItem, type ItemState } from "@/app/actions";
import { formatKwacha, formatAmount } from "@/lib/money";
import type { CatalogueItem } from "@/lib/shop";

/**
 * The item library.
 *
 * Three things happen here and nothing else: add a thing, change its price,
 * take it off the till. Everything deeper — photographs, variants, categories,
 * stock counts — is Books' work, and duplicating it in a till would produce two
 * places to edit one catalogue and an argument about which is right.
 *
 * Prices are typed and shown VAT-inclusive, the same as everywhere else in
 * E-MARK: what the merchant types is what the customer pays.
 */
export function ItemLibrary({ items }: { items: CatalogueItem[] }) {
  const [state, submit, pending] = useActionState<ItemState, FormData>(addItem, {});
  const [adding, setAdding] = useState(false);
  const [query, setQuery] = useState("");

  const shown = items.filter((i) =>
    query.trim() === ""
      ? true
      : `${i.name} ${i.variantName ?? ""} ${i.sku ?? ""}`
          .toLowerCase()
          .includes(query.trim().toLowerCase()),
  );

  return (
    <div className="mx-auto max-w-[820px] px-5 py-7 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.03em]">Items</h1>
          <p className="mt-1 text-[14px] text-ink-3">
            {items.length === 0
              ? "Nothing yet"
              : `${items.length} item${items.length === 1 ? "" : "s"} · ${
                  items.filter((i) => i.active).length
                } on the till`}
          </p>
        </div>
        <button onClick={() => setAdding((v) => !v)} className="btn btn-brand">
          {adding ? "Close" : "Add an item"}
        </button>
      </div>

      {adding && (
        <form
          action={submit}
          className="mt-6 rounded-3xl border border-line bg-paper-2 p-5"
          key={state.added ?? "new"}
        >
          <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
            <label className="block">
              <span className="label">What is it</span>
              <input
                name="name"
                required
                autoFocus
                placeholder="Airtime K10"
                className="field mt-1.5"
              />
            </label>
            <label className="block">
              <span className="label">Price</span>
              <input
                name="price"
                required
                inputMode="decimal"
                placeholder="10.00"
                className="field tnum mt-1.5"
              />
            </label>
          </div>

          <label className="mt-3 block">
            <span className="label">Code (optional)</span>
            <input name="sku" placeholder="Barcode or your own reference" className="field mt-1.5" />
          </label>

          <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3">
            The price includes VAT, like every other price in E-MARK. Stock is not counted from
            here — set that up in Books if this is something you count.
          </p>

          {state.error && (
            <p className="mt-3 rounded-xl border border-sale/30 bg-sale-wash px-4 py-2.5 text-[13.5px] text-sale">
              {state.error}
            </p>
          )}
          {state.added && (
            <p className="mt-3 rounded-xl border border-good/30 bg-good-wash px-4 py-2.5 text-[13.5px] text-good">
              {state.added} is on the till.
            </p>
          )}

          <button disabled={pending} className="btn btn-brand mt-4 w-full sm:w-auto">
            {pending ? "Adding…" : "Add to the till"}
          </button>
        </form>
      )}

      {items.length > 6 && (
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search items"
          className="field mt-6"
        />
      )}

      {items.length === 0 ? (
        <p className="mt-8 max-w-[52ch] text-[15px] leading-relaxed text-ink-3">
          Your till works without this — type any amount at the keypad and take the money. Add the
          things you sell often and they become buttons.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line border-t border-line">
          {shown.map((item) => (
            <Row key={item.variantId} item={item} />
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * One item.
 *
 * The price is an editable field that posts on blur or Enter rather than a form
 * with a save button — re-pricing is the single most common edit at a counter,
 * and it should not cost three taps. The submit is a plain form post so it
 * still works before the page has hydrated.
 */
function Row({ item }: { item: CatalogueItem }) {
  return (
    <li className={`flex items-center gap-3 py-3.5 ${item.active ? "" : "opacity-55"}`}>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[15px] leading-tight font-semibold">
          {item.name}
          {item.variantName && (
            <span className="ml-2 text-[12.5px] font-normal text-ink-3">{item.variantName}</span>
          )}
        </div>
        <div className="mt-0.5 flex items-center gap-2 text-[12.5px] text-ink-3">
          {item.sku && <span className="tnum">{item.sku}</span>}
          {!item.active && <span className="font-bold text-mango uppercase">Off the till</span>}
        </div>
      </div>

      <form action={repriceItem} className="flex items-center gap-1.5">
        <input type="hidden" name="variantId" value={item.variantId} />
        <input type="hidden" name="productId" value={item.productId} />
        <span className="text-[13px] text-ink-3">K</span>
        <input
          name="price"
          defaultValue={formatAmount(item.price)}
          inputMode="decimal"
          aria-label={`Price of ${item.name}, currently ${formatKwacha(item.price)}`}
          onBlur={(e) => e.currentTarget.form?.requestSubmit()}
          className="tnum w-[86px] rounded-lg border border-transparent bg-paper-2 px-2.5 py-1.5 text-right text-[14.5px] font-bold outline-none transition hover:border-line focus:border-brand focus:bg-paper"
        />
      </form>

      <form action={toggleItem}>
        <input type="hidden" name="variantId" value={item.variantId} />
        <input type="hidden" name="active" value={String(item.active)} />
        <button
          className="rounded-full border border-line px-3 py-1.5 text-[12.5px] font-semibold text-ink-3 transition hover:border-ink hover:text-ink"
          title={item.active ? "Hide this from the till" : "Put this back on the till"}
        >
          {item.active ? "Hide" : "Show"}
        </button>
      </form>
    </li>
  );
}
