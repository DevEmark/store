import { Suspense } from "react";
import type { Brand, Category, Product } from "@/lib/catalog";
import { fromPrice, type Tier } from "@/lib/pricing";
import FilterBar from "./FilterBar";
import ProductCard from "./ProductCard";

export interface ListingParams {
  category?: string;
  brand?: string;
  sort?: string;
  /** Budget ceiling in kwacha — "what can I get for K5,000". */
  max?: string;
}

/**
 * Filter and sort a listing.
 *
 * Prices are resolved at the shopper's own tier, so a budget of K5,000 means
 * five thousand of *their* kwacha — a trade buyer filtering to K5,000 and then
 * seeing a K5,400 retail price on the card would rightly call it broken.
 */
export function applyListing(
  products: Product[],
  params: ListingParams,
  tier: Tier = "retail"
): Product[] {
  let out = products;
  if (params.category) out = out.filter((p) => p.category === params.category);
  if (params.brand) out = out.filter((p) => p.brand === params.brand);

  const max = Number(params.max);
  if (Number.isFinite(max) && max > 0) out = out.filter((p) => fromPrice(p, tier) <= max);

  switch (params.sort) {
    case "price-asc":
      out = [...out].sort((a, b) => fromPrice(a, tier) - fromPrice(b, tier));
      break;
    case "price-desc":
      out = [...out].sort((a, b) => fromPrice(b, tier) - fromPrice(a, tier));
      break;
    case "name":
      out = [...out].sort((a, b) => a.name.localeCompare(b.name));
      break;
  }
  return out;
}

export default function ProductListing({
  products,
  brands,
  categories,
  tier,
  showCategory = true,
  showBrand = true,
  emptyHint = "No products match those filters yet.",
}: {
  products: Product[];
  brands: Brand[];
  categories: Category[];
  tier: Tier;
  showCategory?: boolean;
  showBrand?: boolean;
  emptyHint?: string;
}) {
  const brandName = new Map(brands.map((b) => [b.slug, b.name]));
  return (
    <>
      <Suspense>
        <FilterBar
          brands={brands}
          categories={categories}
          showCategory={showCategory}
          showBrand={showBrand}
          count={products.length}
        />
      </Suspense>
      {products.length === 0 ? (
        <p className="py-20 text-center text-sm text-ink-3">{emptyHint}</p>
      ) : (
        <div className="grid grid-cols-2 gap-[18px] min-[761px]:grid-cols-3 min-[1001px]:grid-cols-4">
          {products.map((p) => (
            <ProductCard key={p.slug} product={p} tier={tier} brandName={brandName.get(p.brand)} />
          ))}
        </div>
      )}
    </>
  );
}
