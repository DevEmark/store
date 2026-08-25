import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/catalog";
import { K, fromPrice, savingsPct, type Tier } from "@/lib/pricing";

/** Editorial promo card — the dark lead card in an offer row. */
export function PromoCard({
  kicker,
  title,
  href,
  cta,
  image,
  imageAlt,
}: {
  kicker: string;
  title: string;
  href: string;
  cta: string;
  image: string;
  imageAlt: string;
}) {
  return (
    <Link
      href={href}
      className="group relative flex min-h-[420px] flex-col overflow-hidden rounded-md bg-ink p-7 text-white transition-shadow duration-300 hover:shadow-[var(--shadow-pop)]"
    >
      <div className="absolute -top-20 -right-20 h-64 w-64 rounded-full bg-brand/40 blur-3xl" />
      <div className="relative">
        <span className="text-[11px] font-bold tracking-[0.08em] text-brand-light uppercase">{kicker}</span>
        <p className="mt-2.5 text-[26px] leading-[1.12] font-bold tracking-[-0.025em] text-balance">{title}</p>
        <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-white/90">
          {cta}
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            className="transition-transform duration-300 group-hover:translate-x-1"
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </div>
      <div className="relative mt-auto h-[190px] w-full">
        <Image src={image} alt={imageAlt} fill sizes="320px" className="object-contain object-bottom" />
      </div>
    </Link>
  );
}

/** Product offer card — image, name, one-line pitch, "From K…" pricing. */
export function OfferCard({ product, tier }: { product: Product; tier: Tier }) {
  const price = fromPrice(product, tier);
  const v = product.variants[0];
  const multi = product.variants.length > 1;

  return (
    <Link
      href={`/product/${product.slug}`}
      className="group flex min-h-[420px] flex-col rounded-md bg-paper-2 p-7 transition-all duration-300 [transition-timing-function:var(--ease-emark)] hover:bg-white hover:shadow-[var(--shadow-card)]"
    >
      <div>
        <span className="text-[11px] font-bold tracking-[0.08em] text-brand uppercase">
          {tier === "trade" ? `Trade price · save ${savingsPct(v)}%` : "Business pricing available"}
        </span>
        <p className="mt-2 text-[24px] leading-tight font-bold tracking-[-0.025em]">{product.name}</p>
        <p className="mt-1.5 text-[14px] leading-snug text-ink-2">{product.tagline}</p>
        <p className="tnum mt-3 text-[13.5px] text-ink-3">
          {multi ? "From " : ""}
          <b className="text-ink">{K(price)}</b>
          {tier === "trade" ? " with trade pricing" : ""}
        </p>
      </div>
      <div className="relative mt-auto h-[200px] w-full">
        <Image
          src={product.image}
          alt={product.name}
          fill
          sizes="320px"
          className="object-contain transition-transform duration-[450ms] [transition-timing-function:var(--ease-emark)] group-hover:scale-[1.05]"
        />
      </div>
    </Link>
  );
}

/** Horizontal offer row that scrolls on narrow screens, like a carousel. */
export function OfferRow({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mx-6 overflow-x-auto px-6 pb-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <div className="grid auto-cols-[minmax(280px,1fr)] grid-flow-col gap-5">{children}</div>
    </div>
  );
}
