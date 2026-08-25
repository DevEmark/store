import Link from "next/link";
import StoreHeading from "./StoreHeading";

/**
 * The other things E-MARK does.
 *
 * Enterprise software used to be the middle tile here. It now has its own
 * full-bleed band near the top of the home page — see <EnterpriseBand /> — so
 * repeating it down here would make the same pitch twice in one scroll. What is
 * left is hardware for companies, and Books.
 *
 * First attempt at this was a 2×2 grid of cards with an icon, a paragraph and
 * a ticked feature list each — which is how a SaaS pricing page introduces
 * itself, and read as a separate website bolted to the bottom of a shop. The
 * store's own idiom is the big editorial tile: a colour field, a chip, one
 * sentence in a large weight, an arrow. It is already how Trade-in and Stores
 * appear further up this page.
 *
 * So these use exactly that, and a shopper scrolling past reads them as more
 * of the same page rather than as an ad break. No feature lists — a tile's job
 * is to make you want the page behind it, not to summarise it.
 */

const Arrow = (
  <svg
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2.4"
    className="transition-transform duration-300 group-hover:translate-x-1"
    aria-hidden
  >
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

interface Tile {
  href: string;
  chip: string;
  title: string;
  body: string;
  cta: string;
  /** the colour field behind the tile */
  gradient: string;
  /** paths only — rendered into the tile's own oversized <svg> */
  mark: React.ReactNode;
}

const markStroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.1,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const TILES: Tile[] = [
  {
    href: "/business",
    chip: "For companies",
    title: "Equip the whole team.",
    body: "Ten laptops or five hundred phones — priced for volume, delivered ready to work, invoiced the way your finance team needs.",
    cta: "E-MARK for business",
    gradient: "linear-gradient(150deg, var(--color-cyan-bright), var(--color-brand))",
    mark: (
      <>
        <path d="M3 21h18M5 21V7l7-4 7 4v14" />
        <path d="M9 21v-5h6v5M9 11h.01M15 11h.01" />
      </>
    ),
  },
  {
    href: "/books",
    chip: "For small business",
    title: "Turn your phone into a till.",
    body: "E-Books rings up the sale, keeps the stock straight and writes the books while you serve the next customer.",
    cta: "See E-Books",
    gradient: "linear-gradient(150deg, var(--color-lime-bright), var(--color-teal))",
    mark: (
      <>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 3v18M12 8h5M12 12h5M12 16h3" />
      </>
    ),
  },
];

export default function Divisions() {
  return (
    <section className="mx-auto max-w-[1100px] px-6 pt-16">
      <StoreHeading lead="More than a shop." rest="E-MARK also equips and builds." />
      <p className="mt-2.5 max-w-[58ch] text-sm text-ink-3">
        The same company behind this store supplies Zambian business with hardware at volume, and
        makes the system running on the shop counter.
      </p>

      <div className="mt-7 grid gap-5 min-[721px]:grid-cols-2">
        {TILES.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="shine group relative flex min-h-[340px] flex-col justify-end overflow-hidden rounded-md p-7 text-white transition-transform duration-300 [transition-timing-function:var(--ease-emark)] hover:-translate-y-1"
            style={{ backgroundImage: t.gradient }}
          >
            {/* oversized mark, bled off the corner — texture, not an icon */}
            <svg
              viewBox="0 0 24 24"
              aria-hidden
              {...markStroke}
              className="pointer-events-none absolute -top-10 -right-12 h-52 w-52 text-white/15 transition-transform duration-[600ms] [transition-timing-function:var(--ease-emark)] group-hover:scale-110"
            >
              {t.mark}
            </svg>
            {/* Each gradient starts on a light stop, where white type would be
                marginal. Same scrim the Trade-in tile uses, so contrast holds
                regardless of which colour a tile is painted. */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/40 via-black/10 to-transparent"
            />
            <div className="relative">
              <span className="chip chip-glass">{t.chip}</span>
              <p className="mt-3 max-w-[15ch] text-[clamp(22px,2.6vw,28px)] leading-[1.12] font-bold tracking-[-0.03em]">
                {t.title}
              </p>
              <p className="mt-2.5 max-w-[34ch] text-[13.5px] leading-relaxed text-white/85">
                {t.body}
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold">
                {t.cta} {Arrow}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
