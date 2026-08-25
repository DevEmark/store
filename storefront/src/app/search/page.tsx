import type { Metadata } from "next";
import { allBrands, searchProducts } from "@/lib/catalog-db";
import { currentTier } from "@/lib/session";
import ProductCard from "@/components/ProductCard";
import { TrackView } from "@/components/Analytics";

export const metadata: Metadata = { title: "Search" };

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = "" } = await searchParams;
  const [tier, results, brands] = await Promise.all([currentTier(), searchProducts(q), allBrands()]);
  const brandName = new Map(brands.map((b) => [b.slug, b.name]));

  return (
    <div className="mx-auto max-w-[1240px] px-6 py-10">
      {/* Searches that find nothing are the useful half of this event: they
          are a list of what the store is expected to stock and does not. */}
      {q && (
        <TrackView
          event="Search Performed"
          props={{ query: q.toLowerCase().trim(), results: results.length, found: results.length > 0, tier }}
        />
      )}
      <span className="label">Search</span>
      <h1 className="mt-2 text-[clamp(28px,4vw,44px)] font-extrabold tracking-[-0.03em]">
        {q ? <>Results for “{q}”</> : "Search"}
      </h1>
      <p className="mt-1 mb-6 text-sm text-ink-3">
        {q
          ? `${results.length} product${results.length === 1 ? "" : "s"} found`
          : "Use the search icon in the top bar to find a product, brand or category."}
      </p>
      {q && results.length === 0 && (
        <p className="py-16 text-center text-sm text-ink-3">
          Nothing matched — try a brand (Apple, Samsung…) or a product type (laptop, console…).
        </p>
      )}
      <div className="grid grid-cols-2 gap-[18px] min-[761px]:grid-cols-3 min-[1001px]:grid-cols-4">
        {results.map((p) => (
          <ProductCard key={p.slug} product={p} tier={tier} brandName={brandName.get(p.brand)} />
        ))}
      </div>
    </div>
  );
}
