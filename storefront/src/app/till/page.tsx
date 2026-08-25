import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { isOps, opsConfigured } from "@/lib/ops";
import { allCategories, allProducts } from "@/lib/catalog-db";
import { categoryAccent } from "@/lib/accents";
import { todayOnRegister, tillStorage, vatRateBp, DEFAULT_REGISTER } from "@/lib/books";
import Till, { type TillItem } from "@/components/Till";

export const metadata: Metadata = {
  title: "Till",
  robots: { index: false, follow: false },
};

// Stock, takings and prices must be what they are right now, not what they were
// when this was last built.
export const dynamic = "force-dynamic";

/**
 * E-Books — the till.
 *
 * Internal, and gated the same way the trade desk is: the allowlist in
 * OPS_EMAILS, not a role column, so access is reviewed on deploy rather than
 * granted by a bad row.
 *
 * The till sells E-MARK's own catalog because E-MARK is Books' tenant #1
 * (spec C2). Dogfooding is the point: the counter and the storefront read the
 * same stock and the same price list, so they cannot drift, and every problem a
 * merchant would hit is one E-MARK hits first.
 */
export default async function TillPage() {
  const session = await getSession();
  if (!session) redirect("/signin?next=/till");

  if (!(await opsConfigured())) {
    return (
      <Gate title="The till isn't set up">
        No one is on the internal allowlist yet. Set{" "}
        <code className="font-mono text-[13px]">OPS_EMAILS</code> to a comma-separated list of the
        email addresses that should be able to take payments, then sign in with one of them.
      </Gate>
    );
  }

  if (!(await isOps(session.email))) {
    return (
      <Gate title="Not your till">
        You&apos;re signed in as <b className="text-ink">{session.email}</b>, which isn&apos;t on the
        allowlist. If that&apos;s wrong, ask for it to be added to{" "}
        <code className="font-mono text-[13px]">OPS_EMAILS</code>.
      </Gate>
    );
  }

  const [products, categories, rate, storage, today] = await Promise.all([
    allProducts(),
    allCategories(),
    vatRateBp(),
    tillStorage(),
    todayOnRegister(DEFAULT_REGISTER),
  ]);

  // Trimmed to what a tile needs. The full product — description, specs,
  // imagery — is storefront weight, and a till on shop wifi should not pay to
  // download it.
  const items: TillItem[] = products
    .filter((p) => p.variants.length > 0)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      accent: categoryAccent(p.category),
      variants: p.variants.map((v) => ({
        sku: v.sku,
        label: v.label,
        // Counter sales are retail. Trade pricing belongs to an account with
        // terms, which a walk-in does not have — see supabase/TRADE-PRICING.md.
        price: v.rrp,
        stock: v.stock,
      })),
    }));

  const present = new Set(items.map((i) => i.category));

  return (
    <Till
      items={items}
      categories={categories.filter((c) => present.has(c.slug)).map((c) => ({ slug: c.slug, name: c.name }))}
      registerName="Main till"
      cashier={session.email}
      vatRateBp={rate}
      durable={storage.durable}
      ready={storage.ready}
      today={{ sales: today.sales, total: today.total }}
    />
  );
}

function Gate({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-[620px] px-6 py-16">
      <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">{title}</h1>
      <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">{children}</p>
      <Link href="/account" className="btn btn-ghost mt-6">
        Go to my account
      </Link>
    </div>
  );
}
