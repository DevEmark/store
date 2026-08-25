import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { allProducts, getBrand, getCatalog, getProduct } from "@/lib/catalog-db";
import { fromPrice } from "@/lib/pricing";
import { currentTier } from "@/lib/session";
import BuyBox from "@/components/BuyBox";
import { TrackView } from "@/components/Analytics";
import ProductCard from "@/components/ProductCard";
import ProductMedia from "@/components/ProductMedia";
import AppLink from "@/components/AppLink";

export async function generateStaticParams() {
  return (await allProducts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProduct(slug);
  if (!p) return {};
  const brand = (await getBrand(p.brand))?.name ?? "";
  // product names already carry the brand where it reads naturally
  const title = p.name.toLowerCase().startsWith(brand.toLowerCase()) ? p.name : `${brand} ${p.name}`;
  return {
    title,
    description: `${p.tagline} Genuine ${brand} at E-MARK Zambia from K${fromPrice(p, "retail").toLocaleString()}. Trade pricing for business.`,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [tier, catalog] = await Promise.all([currentTier(), getCatalog()]);
  const product = catalog.products.find((p) => p.slug === slug);
  if (!product) notFound();
  const brandName = new Map(catalog.brands.map((b) => [b.slug, b.name]));
  const brand = catalog.brands.find((b) => b.slug === product.brand);
  const category = catalog.categories.find((c) => c.slug === product.category);
  const related = catalog.products
    .filter((p) => p.category === product.category && p.slug !== product.slug)
    .slice(0, 4);

  return (
    <div className="mx-auto max-w-[1240px] px-6 py-8">
      <TrackView
        event="Product Viewed"
        props={{
          slug: product.slug,
          name: product.name,
          brand: brand?.name,
          category: product.category,
          price: fromPrice(product, tier),
          currency: "ZMW",
          tier,
          in_stock: product.variants.some((v) => v.stock > 0),
          variants: product.variants.length,
        }}
      />
      {/* AppLink, not Link: a breadcrumb is the one navigation that is always
          climbing back out, and it should animate that way. */}
      <nav aria-label="Breadcrumb" className="mb-6 text-[12.5px] text-ink-3">
        <AppLink href="/" className="hover:text-ink">Home</AppLink>
        <span className="mx-2 text-ink-4">/</span>
        <AppLink href={`/category/${product.category}`} className="hover:text-ink">{category?.name}</AppLink>
        <span className="mx-2 text-ink-4">/</span>
        <span className="text-ink">{product.name}</span>
      </nav>

      <div className="grid gap-10 min-[861px]:grid-cols-[1.05fr_0.95fr]">
        <div>
          <ProductMedia
            product={product}
            priority
            sizes="(max-width: 861px) 100vw, 620px"
            padding="p-10"
            className="aspect-square rounded-lg border border-line"
            morph={`product-${product.slug}`}
          />
        </div>

        <div className="flex flex-col">
          <Link href={`/brand/${product.brand}`} className="label hover:text-ink">
            {brand?.name}
          </Link>
          <h1 className="mt-1.5 text-[clamp(28px,3.6vw,40px)] leading-[1.05] font-extrabold tracking-[-0.03em]">
            {product.name}
          </h1>
          <p className="mt-2 mb-6 text-[15px] text-ink-2">{product.tagline}</p>
          <BuyBox product={product} tier={tier} />
        </div>
      </div>

      <div className="mt-14 grid gap-10 min-[861px]:grid-cols-[1.05fr_0.95fr]">
        <div>
          <h2 className="label mb-3">About</h2>
          <p className="max-w-[62ch] text-[15px] leading-relaxed text-ink-2">{product.description}</p>
        </div>
        <div>
          <h2 className="label mb-3">Specifications</h2>
          <dl className="overflow-hidden rounded-md border border-line">
            {product.specs.map(([k, val], i) => (
              <div
                key={k}
                className={`grid grid-cols-[130px_1fr] gap-4 px-4 py-3 text-[13.5px] ${
                  i % 2 === 0 ? "bg-paper-2" : "bg-white"
                }`}
              >
                <dt className="font-semibold text-ink-3">{k}</dt>
                <dd className="text-ink">{val}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>

      {related.length > 0 && (
        <section className="mt-16">
          <div className="mb-6 flex items-end justify-between">
            <h2 className="text-[clamp(22px,2.8vw,30px)] font-extrabold tracking-[-0.03em]">
              More {category?.name.toLowerCase()}
            </h2>
            <Link
              href={`/category/${product.category}`}
              className="text-[13px] font-semibold whitespace-nowrap hover:underline"
            >
              See all
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-[18px] min-[761px]:grid-cols-3 min-[1001px]:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.slug} product={p} tier={tier} brandName={brandName.get(p.brand)} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
