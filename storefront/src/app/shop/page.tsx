import type { Metadata } from "next";
import { getCatalog } from "@/lib/catalog-db";
import { currentTier } from "@/lib/session";
import ProductListing, { applyListing } from "@/components/ProductListing";
import StoreHeading from "@/components/StoreHeading";
import { TrackView } from "@/components/Analytics";

export const metadata: Metadata = {
  title: "All products",
  description:
    "The full E-MARK range — phones, computers, tablets, audio, gaming and enterprise tech, priced in kwacha with trade rates for business.",
};

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; brand?: string; sort?: string; max?: string }>;
}) {
  const params = await searchParams;
  const [tier, catalog] = await Promise.all([currentTier(), getCatalog()]);
  const products = applyListing(catalog.products, params, tier);

  return (
    <div className="mx-auto max-w-[1100px] px-6 py-10">
      <TrackView
        event="Product List Viewed"
        props={{
          listing: "shop",
          results: products.length,
          tier,
          filter_category: params.category,
          filter_brand: params.brand,
          sort: params.sort,
          max_price: params.max,
        }}
      />
      <div className="mb-6">
        <StoreHeading lead="Everything." rest="The full E-MARK range." />
      </div>
      <ProductListing
        products={products}
        brands={catalog.brands}
        categories={catalog.categories}
        tier={tier}
      />
    </div>
  );
}
