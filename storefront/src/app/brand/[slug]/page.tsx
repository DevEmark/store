import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allBrands, getBrand, getCatalog } from "@/lib/catalog-db";
import { currentTier } from "@/lib/session";
import ProductListing, { applyListing } from "@/components/ProductListing";
import { TrackView } from "@/components/Analytics";

export async function generateStaticParams() {
  return (await allBrands()).map((b) => ({ slug: b.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const brand = await getBrand(slug);
  return brand
    ? { title: brand.name, description: `Genuine ${brand.name} at E-MARK Zambia — kwacha pricing, real warranty, trade rates for business.` }
    : {};
}

export default async function BrandPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ category?: string; sort?: string; max?: string }>;
}) {
  const { slug } = await params;
  const [tier, catalog] = await Promise.all([currentTier(), getCatalog()]);
  const brand = catalog.brands.find((b) => b.slug === slug);
  if (!brand) notFound();
  const products = applyListing(
    catalog.products.filter((p) => p.brand === slug),
    await searchParams,
    tier
  );

  return (
    <div className="mx-auto max-w-[1240px] px-6 py-10">
      <TrackView
        event="Product List Viewed"
        props={{ listing: "brand", brand: brand.slug, results: products.length, tier }}
      />
      <span className="label">Brand</span>
      <h1 className="mt-2 mb-6 text-[clamp(28px,4vw,44px)] font-extrabold tracking-[-0.03em]">{brand.name}</h1>
      <ProductListing
        products={products}
        brands={catalog.brands}
        categories={catalog.categories}
        tier={tier}
        showBrand={false}
      />
    </div>
  );
}
