"use client";

import { switchStore } from "@/app/actions";
import type { Store } from "@/lib/shop";

/**
 * Only exists to submit on change — one fewer tap for a merchant who runs two
 * shops. The button behind `noscript` keeps it working without JavaScript, and
 * the server checks membership either way.
 */
export function StoreSwitcher({ store, all }: { store: Store; all: Store[] }) {
  return (
    <form action={switchStore}>
      <select
        name="storeId"
        defaultValue={store.id}
        aria-label="Switch shop"
        onChange={(e) => e.currentTarget.form?.requestSubmit()}
        className="field !w-auto !py-2 !text-[13px]"
      >
        {all.map((s) => (
          <option key={s.id} value={s.id} className="bg-ink">
            {s.name}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="btn btn-brand ml-2 !px-4 !py-2 !text-[13px]">
          Switch
        </button>
      </noscript>
    </form>
  );
}
