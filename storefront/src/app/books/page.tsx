import type { Metadata } from "next";
import Link from "next/link";
import EnquiryForm from "@/components/EnquiryForm";

export const metadata: Metadata = {
  title: "E-Books",
  description:
    "A point-of-sale and bookkeeping system for Zambian small businesses — the till, the stock and the books in one place. Built by E-MARK.",
};

/**
 * E-Books — the POS product for SMEs.
 *
 * Written in the present tense about what the product *does* and the future
 * tense about availability, because Books is still being brought to market
 * (spec D1, phase 2). No pricing and no sign-up button: neither has been set,
 * and a "buy now" that leads nowhere is worse than an honest waiting list.
 */

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const FEATURES = [
  {
    accent: "acc-lime",
    title: "The till",
    body: "Ring up a sale, take mobile money or cash, print or send the receipt. Fast enough for a queue.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <rect x="3" y="9" width="18" height="11" rx="2" />
        <path d="M7 9V6a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v3" />
        <path d="M7 14h4" />
      </svg>
    ),
  },
  {
    accent: "acc-teal",
    title: "Stock that stays honest",
    body: "What sold comes off the shelf count automatically. Know what is running low before the customer tells you.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <path d="M3 7l9-4 9 4-9 4z" />
        <path d="M3 7v10l9 4 9-4V7" />
        <path d="M12 11v10" />
      </svg>
    ),
  },
  {
    accent: "acc-cyan",
    title: "Books that keep themselves",
    body: "Every sale is already a line in the ledger. Month end stops being a weekend job with a shoebox of receipts.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <rect x="4" y="3" width="16" height="18" rx="2" />
        <path d="M8 3v18M12 8h5M12 12h5M12 16h3" />
      </svg>
    ),
  },
  {
    accent: "acc-grape",
    title: "Numbers you can act on",
    body: "What sold, what made money, which day is worth opening for. Reporting written for an owner, not an accountant.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />
      </svg>
    ),
  },
];

const FOR = [
  "Shops and counters",
  "Restaurants and bars",
  "Pharmacies",
  "Hardware and building supply",
  "Salons and services",
  "Anyone still running two notebooks",
];

export default function BooksPage() {
  return (
    <div>
      <section className="mesh acc-lime relative overflow-hidden border-b border-line">
        <span className="blob -top-20 -left-12 h-72 w-72 bg-lime-bright" />
        <span className="blob -right-16 -bottom-20 h-80 w-80 bg-teal-bright" />
        <div className="relative mx-auto max-w-[1080px] px-6 py-16">
          <span className="chip chip-solid">E-Books</span>
          <h1 className="mt-4 max-w-[16ch] text-[clamp(32px,5vw,58px)] leading-[1.02] font-extrabold tracking-[-0.035em]">
            E-Books
          </h1>
          <p className="mt-4 max-w-[52ch] text-[clamp(17px,2vw,22px)] leading-snug text-ink-2">
            The till, the stock and the books — one system, instead of three notebooks and a
            spreadsheet nobody trusts.
          </p>
          <p className="mt-4 max-w-[56ch] text-[15px] leading-relaxed text-ink-3">
            A point-of-sale and bookkeeping system built by E-MARK for how small businesses in
            Zambia actually trade: mobile money, cash, credit to a regular, and stock that walks in
            from three different suppliers.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="#talk" className="btn btn-brand">Register your interest</Link>
            <Link href="/business" className="btn btn-ghost">I need devices too</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1080px] px-6 py-14">
        <span className="label">What it does</span>
        <h2 className="mt-2 mb-8 max-w-[24ch] text-[clamp(24px,3.2vw,34px)] leading-[1.12] font-bold tracking-[-0.03em]">
          Everything the counter needs, and nothing it doesn&apos;t.
        </h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className={`${f.accent} rounded-md border border-line bg-white p-6`}>
              <span className="acc-grad grid h-11 w-11 place-items-center rounded-md text-white [&_svg]:h-[21px] [&_svg]:w-[21px]">
                {f.icon}
              </span>
              <b className="mt-4 block text-[16px] font-extrabold tracking-[-0.02em]">{f.title}</b>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-3">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-paper-2">
        <div className="mx-auto max-w-[1080px] px-6 py-14">
          <div className="grid items-start gap-10 min-[861px]:grid-cols-2">
            <div>
              <span className="label">Who it&apos;s for</span>
              <h2 className="mt-2 text-[clamp(22px,2.8vw,30px)] leading-[1.14] font-bold tracking-[-0.03em]">
                Businesses small enough to feel every kwacha.
              </h2>
              <div className="mt-5 flex flex-wrap gap-2">
                {FOR.map((f) => (
                  <span key={f} className="acc-lime chip">
                    {f}
                  </span>
                ))}
              </div>
            </div>
            <div className="rounded-md border border-line bg-white p-6">
              <b className="block text-[15px] font-bold">Where Books is right now</b>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-3">
                Books is being brought to market. We are talking to businesses early — partly to get
                it in front of real counters, partly because the ones we talk to now shape what it
                does next. Tell us about your business and we will come back with where things
                stand, what it will cost, and when you could be running on it.
              </p>
              <p className="mt-3 text-[13px] leading-relaxed text-ink-4">
                No pricing is published yet, deliberately. We would rather quote you something real
                than put a number on a page.
              </p>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[720px] px-6 py-14">
        <div id="talk" className="scroll-mt-24">
          <EnquiryForm
            kind="books"
            accent="acc-lime"
            heading="Tell us about your business"
            blurb="What you sell and how you keep track of it today. We'll come back with where Books is and whether it fits."
            placeholder="What you sell, roughly how many sales a day, and what you use now — a book, a spreadsheet, another system."
            cta="Register interest"
          />
        </div>
        <p className="mt-6 text-center text-[13px] text-ink-3">
          Need a till, a laptop or a receipt printer to run it on?{" "}
          <Link href="/business" className="font-semibold text-brand hover:underline">
            E-MARK supplies those too
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
