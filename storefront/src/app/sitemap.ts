import type { MetadataRoute } from "next";
import { getCatalog } from "@/lib/catalog-db";

const BASE = process.env.NEXT_PUBLIC_SITE_URL || "https://emarkzm.com";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, brands, categories } = await getCatalog();
  const page = (path: string, priority: number): MetadataRoute.Sitemap[number] => ({
    url: `${BASE}${path}`,
    lastModified: new Date(),
    priority,
  });

  return [
    page("", 1),
    page("/shop", 0.9),
    page("/about", 0.7),
    page("/business", 0.8),
    page("/enterprise", 0.8),
    page("/books", 0.8),
    page("/hub", 0.7),
    page("/hub/robotics", 0.6),
    ...categories.map((c) => page(`/category/${c.slug}`, 0.8)),
    ...products.map((p) => page(`/product/${p.slug}`, 0.7)),
    ...brands.map((b) => page(`/brand/${b.slug}`, 0.5)),
    ...["/stores", "/help", "/device-repair", "/trade-in", "/ewaste", "/donate", "/careers", "/e-journal", "/terms"].map(
      (p) => page(p, 0.4)
    ),
  ];
}
