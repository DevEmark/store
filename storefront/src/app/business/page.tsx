import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { getCatalog } from "@/lib/catalog-db";
import { currentTier } from "@/lib/session";
import { K, fromPrice } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Business",
  description:
    "Device fleets, procurement and deployment for Zambian companies — phones, laptops and tablets at volume, with quotes, terms and delivery nationwide.",
};

/**
 * Equipping a company with hardware.
 *
 * This is the page that used to live at /enterprise. It moved because
 * "enterprise" at E-MARK now means the software practice; buying two hundred
 * laptops is a different conversation with a different buyer, and the two were
 * sharing a URL.
 */

/**
 * What a company gets. This used to be four cards, each with a product cutout
 * standing in for an idea — a laptop photo above the words "Clean paperwork".
 * The picture was not of the thing, so it read as filler; the words are the
 * point and they now carry it themselves.
 */
const FEATURES = [
  ["Volume pricing", "Rates that drop as the order grows."],
  ["Clean paperwork", "Pro-forma invoices, VAT receipts, terms."],
  ["Ready on day one", "Set up before it reaches the desk."],
  ["A person to call", "One account manager, not a queue."],
] as const;

const HOW = [
  ["Build a list", "Basket it, or just describe it."],
  ["Send it through", "One button, straight to the desk."],
  ["Get your price", "Back within 24 hours."],
] as const;

export default async function BusinessPage() {
  const [tier, catalog] = await Promise.all([currentTier(), getCatalog()]);
  const bySlug = new Map(catalog.products.map((p) => [p.slug, p]));
  const fleet = ["hp-probook-450-g10", "hp-elitebook-840-g10", "lenovo-thinkbook", "samsung-a07"]
    .map((s) => bySlug.get(s))
    .filter((p) => p !== undefined);

  return (
    <>
      {/* ── OPENING BAND ────────────────────────────────── */}
      <section className="relative isolate flex min-h-[min(56vh,460px)] items-end overflow-hidden bg-ink text-white">
        <Image
          src="/landing/hub-workspace.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-60"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ink/85 via-ink/40 to-ink/20" />
        <div className="relative z-10 mx-auto w-full max-w-[1080px] px-6 pb-10">
          <span className="mb-4 block text-[12.5px] font-bold tracking-[0.18em] text-white/70 uppercase">
            E-MARK for companies
          </span>
          <h1 className="max-w-[14ch] text-[clamp(38px,6vw,74px)] leading-[1.02] font-bold tracking-[-0.042em] text-balance">
            Equip your whole team.
          </h1>
          <p className="mt-6 max-w-[46ch] text-[clamp(16px,2vw,21px)] leading-snug text-white/80">
            Phones, laptops and tablets at volume — priced, delivered and supported across Zambia.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-[1080px] px-6 py-12">
      <div className="grid items-start gap-12 min-[861px]:grid-cols-[1.1fr_0.9fr]">
        <div>
          <dl className="divide-y divide-line border-y border-line">
            {FEATURES.map(([title, sub]) => (
              <div key={title} className="py-4 sm:flex sm:items-baseline sm:gap-6">
                <dt className="text-[17px] font-bold tracking-[-0.01em] sm:w-[38%] sm:flex-none">{title}</dt>
                <dd className="mt-1 text-[15.5px] leading-snug text-ink-3 sm:mt-0">{sub}</dd>
              </div>
            ))}
          </dl>

          <h2 className="mt-12 text-[clamp(24px,3.4vw,34px)] leading-[1.05] font-bold tracking-[-0.035em]">
            How it works
          </h2>
          <ol className="mt-6 space-y-5">
            {HOW.map(([title, sub], i) => (
              <li key={title} className="flex gap-4">
                <span className="grid h-8 w-8 flex-none place-items-center rounded-full bg-brand text-[13.5px] font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <b className="block text-[17px] font-bold tracking-[-0.01em]">{title}</b>
                  <span className="mt-1 block text-[15.5px] leading-snug text-ink-3">{sub}</span>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <aside className="rounded-lg border border-line bg-paper-2 p-7 min-[861px]:sticky min-[861px]:top-24">
          <h2 className="text-[22px] leading-tight font-bold tracking-[-0.03em]">Get a quote</h2>
          <p className="mt-2 mb-6 text-[15.5px] leading-snug text-ink-3">
            Priced by a person, back within 24 hours.
          </p>
          {/* One button. Two equal-weight buttons made the shopper choose
              between asking for a price and opening an account, when asking for
              a price is the thing to do first — the account can follow. */}
          <Link href="/checkout?method=quote" className="btn btn-brand w-full">
            Ask for a price
          </Link>
          <p className="mt-3 text-[14px] leading-snug text-ink-3">
            Buying regularly?{" "}
            <Link href="/signin" className="font-semibold text-brand underline underline-offset-2">
              Open a business account
            </Link>{" "}
            and your details are already on the next order.
          </p>

          <div className="mt-6 border-t border-line pt-5">
            <span className="label">What companies buy</span>
            <div className="mt-3 space-y-2">
              {fleet.map((p) => (
                <Link
                  key={p.slug}
                  href={`/product/${p.slug}`}
                  className="flex items-center gap-2.5 rounded-sm bg-white p-2.5 transition-shadow hover:shadow-[var(--shadow-card)]"
                >
                  <Image src={p.image} alt="" width={44} height={44} className="h-11 w-11 flex-none object-contain" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-bold">{p.name}</span>
                    <span className="tnum block text-[13.5px] text-ink-3">{K(fromPrice(p, tier))}</span>
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-[13.5px] leading-snug text-ink-3">
            Prefer to talk? Lusaka CBD, East Park, Kitwe.
          </p>
        </aside>
      </div>

      <div className="mt-14 grid items-center overflow-hidden rounded-lg border border-line bg-paper-2 sm:grid-cols-[1fr_1fr]">
        <div className="relative min-h-[200px] sm:min-h-[260px]">
          <Image
            src="/landing/servers.jpg"
            alt=""
            fill
            sizes="(max-width: 640px) 100vw, 540px"
            className="object-cover"
          />
        </div>
        <div className="p-7">
        <p className="text-[clamp(22px,2.6vw,28px)] leading-tight font-bold tracking-[-0.03em]">
          Need software, not hardware?
        </p>
        <p className="mt-3 mb-6 max-w-[42ch] text-[15.5px] leading-snug text-ink-3">
          Custom systems for large enterprises, and a point-of-sale for smaller ones.
        </p>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/enterprise" className="btn btn-ghost">Enterprise software</Link>
          <Link href="/books" className="btn btn-ghost">E-Books</Link>
        </div>
        </div>
      </div>
      </div>
    </>
  );
}
