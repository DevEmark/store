import type { Metadata } from "next";
import Link from "next/link";
import EnquiryForm from "@/components/EnquiryForm";

export const metadata: Metadata = {
  title: "Enterprise software",
  description:
    "Custom software built in Zambia for financial services providers, mining companies and other large enterprises — line-of-business systems, integrations and the support to keep them running.",
};

/**
 * The enterprise software practice.
 *
 * Note this URL used to hold the hardware-fleet pitch; that moved to
 * /business. "Enterprise" at E-MARK means the software side — a different
 * buyer, a different sale, and previously not represented on the site at all.
 *
 * Everything on this page describes what the practice does and how an
 * engagement starts. There are no client names, no case studies and no uptime
 * figures, because none have been supplied — and an invented reference is the
 * one thing a procurement team will check.
 */

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

const SECTORS = [
  {
    accent: "acc-brand",
    title: "Financial services",
    body: "Systems that handle money have to be right every time, reconcile cleanly, and produce the record a regulator asks for. Origination, servicing, reconciliation, reporting.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <path d="M3 10l9-6 9 6" />
        <path d="M5 10v9M19 10v9M9 10v9M15 10v9M3 20h18" />
      </svg>
    ),
  },
  {
    accent: "acc-mango",
    title: "Mining",
    body: "Operations spread across sites, shifts and contractors, where the data that matters is generated far from head office. Tracking, compliance, logistics, and the reporting that ties them together.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <path d="M3 20h18" />
        <path d="M5 20l4-9 5 4 5-8v13" />
      </svg>
    ),
  },
  {
    accent: "acc-teal",
    title: "Other enterprises",
    body: "Distribution, logistics, healthcare, education, government-adjacent bodies — organisations large enough that the spreadsheet stopped working, and specific enough that off-the-shelf never quite fit.",
    icon: (
      <svg viewBox="0 0 24 24" {...stroke}>
        <rect x="3" y="8" width="8" height="12" rx="1.5" />
        <rect x="13" y="4" width="8" height="16" rx="1.5" />
        <path d="M6 12h2M6 16h2M16 8h2M16 12h2M16 16h2" />
      </svg>
    ),
  },
];

const WORK = [
  [
    "Line-of-business systems",
    "The system the organisation actually runs on, built around its real process rather than the process bent to fit a package.",
  ],
  [
    "Integration",
    "Making what you already run talk to what you're adding — core systems, payment rails, mobile money, reporting.",
  ],
  [
    "Data and reporting",
    "One version of the numbers, available to the people who need to act on them, without an export step in the middle.",
  ],
  [
    "Support and iteration",
    "Software is not finished on handover. The team that built it stays reachable, in this time zone.",
  ],
] as const;

export default function EnterprisePage() {
  return (
    <div>
      <section className="mesh acc-brand relative overflow-hidden border-b border-line">
        <span className="blob -top-24 -left-10 h-72 w-72 bg-brand-light" />
        <span className="blob -right-16 -bottom-16 h-72 w-72 bg-grape-bright" />
        <div className="relative mx-auto max-w-[1080px] px-6 py-16">
          <span className="chip chip-solid">For institutions</span>
          <h1 className="mt-4 max-w-[18ch] text-[clamp(32px,5vw,58px)] leading-[1.02] font-extrabold tracking-[-0.035em]">
            Custom software, built in Zambia.
          </h1>
          <p className="mt-5 max-w-[58ch] text-[16.5px] leading-relaxed text-ink-2">
            E-MARK builds and runs software for the organisations behind the country&apos;s economy —
            financial services providers, mining companies, and enterprises whose operations have
            outgrown what they can buy off a shelf.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href="#talk" className="btn btn-brand">Talk about a build</Link>
            <Link href="/books" className="btn btn-ghost">See E-Books</Link>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1080px] px-6 py-14">
        <span className="label">Who we build for</span>
        <h2 className="mt-2 mb-8 max-w-[22ch] text-[clamp(24px,3.2vw,34px)] leading-[1.12] font-bold tracking-[-0.03em]">
          Different sectors, the same problem: the software doesn&apos;t fit.
        </h2>
        <div className="grid gap-4 min-[861px]:grid-cols-3">
          {SECTORS.map((s) => (
            <div key={s.title} className={`${s.accent} rounded-md border border-line bg-white p-6`}>
              <span className="acc-grad grid h-11 w-11 place-items-center rounded-md text-white [&_svg]:h-[21px] [&_svg]:w-[21px]">
                {s.icon}
              </span>
              <b className="mt-4 block text-[16px] font-extrabold tracking-[-0.02em]">{s.title}</b>
              <p className="mt-2 text-[13.5px] leading-relaxed text-ink-3">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-line bg-paper-2">
        <div className="mx-auto max-w-[1080px] px-6 py-14">
          <span className="label">What that means in practice</span>
          <div className="mt-6 grid gap-x-10 gap-y-7 min-[721px]:grid-cols-2">
            {WORK.map(([title, body]) => (
              <div key={title} className="flex gap-3.5">
                <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-brand" />
                <div>
                  <b className="block text-[15px] font-bold">{title}</b>
                  <p className="mt-1 max-w-[46ch] text-[13.5px] leading-relaxed text-ink-3">{body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-[1080px] px-6 py-14">
        <div className="grid items-start gap-10 min-[861px]:grid-cols-[0.9fr_1.1fr]">
          <div>
            <span className="label">Why E-MARK</span>
            <h2 className="mt-2 max-w-[20ch] text-[clamp(22px,2.8vw,30px)] leading-[1.14] font-bold tracking-[-0.03em]">
              We run our own software in production.
            </h2>
            <p className="mt-3 max-w-[46ch] text-[14.5px] leading-relaxed text-ink-3">
              E-Books — the point-of-sale and bookkeeping system we build for Zambian SMEs —
              is our own. So is the store you are reading this on. We are not describing a
              capability from a brochure; it is how the company operates.
            </p>
            <Link
              href="/books"
              className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-bold text-brand hover:underline"
            >
              See what we built
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
                <path d="M5 12h14M13 6l6 6-6 6" />
              </svg>
            </Link>
          </div>

          <div id="talk" className="scroll-mt-24">
            <EnquiryForm
              kind="enterprise"
              accent="acc-brand"
              heading="Tell us what you're trying to build"
              blurb="A rough description is enough to start. We'll come back to arrange a proper conversation — usually within a working day."
              placeholder="What the system needs to do, what you run today, and roughly when you need it."
              cta="Send it through"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
