"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Brand, Category } from "@/lib/catalog";

/**
 * Budget rungs, in kwacha. Chosen to sit either side of the real breaks in the
 * range — accessories and entry phones, mid phones and entry laptops, then
 * everything — rather than round numbers that would return the same set twice.
 */
export const BUDGETS = [2000, 5000, 10000, 20000, 40000];

/** PLP filter/sort bar — state lives in the URL so results are shareable. */
export default function FilterBar({
  brands,
  categories,
  showCategory = true,
  showBrand = true,
  count,
}: {
  brands: Brand[];
  categories: Category[];
  showCategory?: boolean;
  showBrand?: boolean;
  count: number;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params.toString());
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${pathname}${next.size ? `?${next}` : ""}`, { scroll: false });
  };

  const selectCls =
    "cursor-pointer appearance-none rounded-full border border-line bg-white py-2.5 pr-9 pl-4 text-[13px] font-semibold outline-none transition-colors hover:border-ink focus:border-brand bg-[url('data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2212%22%20height%3D%2212%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%231f1f1f%22%20stroke-width%3D%222.5%22%3E%3Cpath%20d%3D%22M6%209l6%206%206-6%22%2F%3E%3C%2Fsvg%3E')] bg-[position:right_14px_center] bg-no-repeat";

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2.5">
      {showCategory && (
        <select
          aria-label="Filter by category"
          className={selectCls}
          value={params.get("category") ?? ""}
          onChange={(e) => set("category", e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c.slug} value={c.slug}>
              {c.name}
            </option>
          ))}
        </select>
      )}
      {showBrand && (
        <select
          aria-label="Filter by brand"
          className={selectCls}
          value={params.get("brand") ?? ""}
          onChange={(e) => set("brand", e.target.value)}
        >
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b.slug} value={b.slug}>
              {b.name}
            </option>
          ))}
        </select>
      )}
      <select
        aria-label="Filter by budget"
        className={selectCls}
        value={params.get("max") ?? ""}
        onChange={(e) => set("max", e.target.value)}
      >
        <option value="">Any budget</option>
        {BUDGETS.map((b) => (
          <option key={b} value={b}>
            Under K{b.toLocaleString("en-ZM")}
          </option>
        ))}
      </select>
      <select
        aria-label="Sort products"
        className={selectCls}
        value={params.get("sort") ?? ""}
        onChange={(e) => set("sort", e.target.value)}
      >
        <option value="">Featured</option>
        <option value="price-asc">Price · low to high</option>
        <option value="price-desc">Price · high to low</option>
        <option value="name">Name A–Z</option>
      </select>
      <span className="ml-auto text-[13px] text-ink-3">
        {count} product{count === 1 ? "" : "s"}
      </span>
    </div>
  );
}
