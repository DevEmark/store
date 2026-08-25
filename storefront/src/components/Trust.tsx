import { ACCENTS } from "@/lib/accents";

/**
 * The retail reassurance layer.
 *
 * A business buyer already knows E-MARK — they have an account manager and a
 * history of invoices. A walk-up consumer has neither, so the things the store
 * quietly assumed have to be said on the page: the stock is genuine, the
 * warranty is honoured in Zambia, and someone will actually deliver it.
 *
 * Every claim here is one the store already makes elsewhere (BuyBox, /stores,
 * checkout). Nothing is invented — in particular there is no returns window,
 * because E-MARK has not published one. Add it here once they do.
 */

interface Promise_ {
  accent: string;
  title: string;
  body: string;
  icon: React.ReactNode;
}

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export const PROMISES: Promise_[] = [
  {
    accent: ACCENTS.warranty,
    title: "Genuine stock",
    body: "Sourced through official channels — not grey imports.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <path d="M12 3l7 3v6c0 4.2-2.9 7.6-7 9-4.1-1.4-7-4.8-7-9V6z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    ),
  },
  {
    accent: ACCENTS.support,
    title: "12-month international warranty",
    body: "12 months, international — and honoured at any E-MARK store.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <circle cx="12" cy="9" r="5" />
        <path d="M9 13.5L8 21l4-2 4 2-1-7.5" />
      </svg>
    ),
  },
  {
    accent: ACCENTS.delivery,
    title: "Delivered nationwide",
    body: "Same day in Lusaka, 1–3 days by courier anywhere else.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <path d="M3 7h11v9H3zM14 10h4l3 3v3h-7z" />
        <circle cx="7" cy="18" r="1.6" />
        <circle cx="17" cy="18" r="1.6" />
      </svg>
    ),
  },
  {
    accent: ACCENTS.tradeIn,
    title: "Pay how you pay",
    body: "Mobile money or bank transfer, priced in kwacha. Receipt kept.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <rect x="2.5" y="5.5" width="19" height="13" rx="2.5" />
        <path d="M2.5 10h19" />
        <path d="M6 14.5h4" />
      </svg>
    ),
  },
];

/** Compact inline strip — sits under the buy box on a product page. */
export function TrustStrip() {
  return (
    <ul className="mt-4 grid gap-2.5 border-t border-line pt-4 sm:grid-cols-2">
      {PROMISES.map((p) => (
        <li key={p.title} className={`${p.accent} flex items-start gap-2.5`}>
          <span className="acc-wash-bg acc-text mt-px grid h-7 w-7 flex-none place-items-center rounded-full [&_svg]:h-[15px] [&_svg]:w-[15px]">
            {p.icon}
          </span>
          <span className="text-[12.5px] leading-snug">
            <b className="block font-bold text-ink">{p.title}</b>
            <span className="text-ink-3">{p.body}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * Full-width band — the reassurance section on the homepage.
 *
 * Each promise used to carry its own accent as a gradient-filled icon tile,
 * four different hues in a row at the very bottom of the page. They are one
 * blue now: these are four facets of a single promise, not four categories, and
 * colouring them apart implied a distinction that isn't there.
 */
export function TrustBand() {
  return (
    <section className="border-t border-line bg-white">
      <div className="mx-auto max-w-[1180px] px-6 py-16">
        <div className="grid gap-8 sm:grid-cols-2 min-[981px]:grid-cols-4">
          {PROMISES.map((p) => (
            <div key={p.title}>
              <span className="grid h-11 w-11 place-items-center rounded-sm bg-brand-wash text-brand [&_svg]:h-[21px] [&_svg]:w-[21px]">
                {p.icon}
              </span>
              <b className="mt-4 block text-[15px] font-bold tracking-[-0.01em]">{p.title}</b>
              <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-3">{p.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
