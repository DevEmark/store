import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { allCategories, getCatalog, getCategory } from "@/lib/catalog-db";
import { currentTier } from "@/lib/session";
import ProductListing, { applyListing } from "@/components/ProductListing";
import { TrackView } from "@/components/Analytics";

export async function generateStaticParams() {
  return (await allCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const cat = await getCategory(slug);
  return cat
    ? { title: cat.name, description: `${cat.name} at E-MARK — ${cat.blurb}. Genuine stock, kwacha pricing, trade rates for business.` }
    : {};
}

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ brand?: string; sort?: string; max?: string }>;
}) {
  const { slug } = await params;
  const [tier, catalog] = await Promise.all([currentTier(), getCatalog()]);
  const cat = catalog.categories.find((c) => c.slug === slug);
  if (!cat) notFound();
  const products = applyListing(
    catalog.products.filter((p) => p.category === slug),
    await searchParams,
    tier
  );

  return (
    <div className="mx-auto max-w-[1240px] px-6 py-10">
      <TrackView
        event="Product List Viewed"
        props={{ listing: "category", category: cat.slug, results: products.length, tier }}
      />
      <span className="label">Category</span>
      <h1 className="mt-2 text-[clamp(28px,4vw,44px)] font-extrabold tracking-[-0.03em]">{cat.name}</h1>
      <p className="mt-1 mb-6 text-sm text-ink-3">{cat.blurb}</p>
      <ProductListing
        products={products}
        brands={catalog.brands}
        categories={catalog.categories}
        tier={tier}
        showCategory={false}
      />
    </div>
  );
}
