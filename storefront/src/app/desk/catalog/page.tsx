import { deskCatalog } from "@/lib/catalog-write";
import { tradePricingLive } from "@/lib/catalog-db";
import CatalogEditor from "@/components/desk/CatalogEditor";
import { requireCapability } from "../guard";

/**
 * Products — retail price, shelf count, and whether a product is on the store
 * at all.
 *
 * Reads `desk_product` (migration 0009) rather than the storefront's
 * `catalog_product`, so unlisted products are still here to be re-listed.
 *
 * Trade prices are shown and not editable, and that is not an oversight. The
 * trade list in the database has never been signed off — it is placeholder
 * arithmetic off retail — and `price_list.approved` is the gate that stops it
 * reaching a business customer. A form that could write those numbers would
 * turn a deliberate hold into a typo waiting to happen. See src/lib/catalog-
 * write.ts, which refuses to write that list at all.
 */

export const dynamic = "force-dynamic";

export default async function DeskCatalog() {
  const denied = await requireCapability("pricing");
  if (denied) return denied;

  const [products, trade] = await Promise.all([
    deskCatalog(),
    tradePricingLive().catch(() => ({ approved: false, accounts: 0 })),
  ]);

  if (products === null) {
    return (
      <div className="space-y-4">
        <h1 className="text-[24px] font-extrabold tracking-[-0.03em]">Products</h1>
        <p className="max-w-[62ch] rounded-md border border-line bg-white p-5 text-[14px] leading-relaxed text-ink-2">
          No database is connected, so there is no catalog to edit. The store is running on the seed
          data in <code className="font-mono text-[13px]">src/lib/catalog.ts</code>, which only
          changes with a deploy.
        </p>
      </div>
    );
  }

  const variants = products.reduce((a, p) => a + p.variants.length, 0);
  const listed = products.filter((p) => p.status === "active").length;

  return (
    <div className="space-y-7">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-[-0.03em]">Products</h1>
        <p className="mt-2 max-w-[68ch] text-[14px] leading-relaxed text-ink-2">
          {listed} of {products.length} products listed, {variants} variants. Prices are in whole
          kwacha and include VAT — the figure here is the figure a customer pays. Saving puts it live
          on the store immediately.
        </p>
        {!trade.approved && (
          <p className="mt-3 max-w-[68ch] rounded-sm bg-brand-wash px-4 py-3 text-[13px] leading-relaxed text-ink-2">
            Business trade prices are shown for reference but can&apos;t be edited here — that list
            hasn&apos;t been approved, so nobody is being charged from it yet.
          </p>
        )}
      </header>

      <CatalogEditor products={products} />
    </div>
  );
}
