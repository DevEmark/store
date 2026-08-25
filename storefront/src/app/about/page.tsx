import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import LandingSection from "@/components/LandingSection";
import { STORES } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "About E-MARK",
  description:
    "E-MARK is Zambia's technology company — devices you live with, software your business runs on, fleets we equip across every province.",
};

// The four lines of business, in the same order and with the same words as the
// landing page (see components/Divisions.tsx) — a visitor who reads both
// should not have to work out that they describe the same company.
const PILLARS: [string, string, string][] = [
  ["Store", "Phones, computers, audio and gaming — genuine stock with a 12-month international warranty.", "/shop"],
  ["Business", "Device fleets, bulk pricing and terms for the companies we supply every day.", "/business"],
  ["Enterprise", "Custom software for financial services providers, mining and large enterprises.", "/enterprise"],
  ["Books", "A point-of-sale and bookkeeping system for Zambian small businesses.", "/books"],
];

export default function AboutPage() {
  return (
    <>
      {/* ── OPENING STATEMENT ───────────────────────────── */}
      <section className="relative isolate flex min-h-[min(84vh,700px)] items-center justify-center overflow-hidden bg-ink text-white">
        <Image
          src="/landing/lifestyle.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="object-cover object-center opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-ink/70 via-ink/35 to-ink/85" />
        <div className="relative z-10 mx-auto max-w-[1100px] px-6 text-center">
          <span className="mb-4 block text-[12px] font-bold tracking-[0.18em] text-white/70 uppercase">
            E-MARK · Zambia
          </span>
          <h1 className="mx-auto max-w-[15ch] text-[clamp(40px,7.4vw,96px)] leading-[0.98] font-bold tracking-[-0.04em] text-balance">
            The technology Zambia runs on.
          </h1>
          <p className="mx-auto mt-5 max-w-[46ch] text-[clamp(17px,2.1vw,23px)] leading-snug text-white/80">
            Devices you live with. Software your business runs on. Fleets we equip, in every
            province.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn bg-white text-brand hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]">
              Shop the range
            </Link>
            <Link
              href="/business"
              className="btn border border-white/40 text-white hover:-translate-y-0.5 hover:border-white"
            >
              For business
            </Link>
          </div>
        </div>
      </section>

      {/* ── EMARK BOOKS ─────────────────────────────────── */}
      <section className="relative overflow-hidden bg-brand text-white">
        <div className="mx-auto max-w-[1100px] px-6 py-20 text-center">
          <span className="mb-3 block text-[13px] font-semibold text-white/60">EMARK Books</span>
          <h2 className="mx-auto max-w-[17ch] text-[clamp(34px,5.6vw,68px)] leading-[1.05] font-bold tracking-[-0.035em] text-balance">
            Run the whole business on Books.
          </h2>
          <p className="mx-auto mt-4 max-w-[46ch] text-[clamp(16px,1.9vw,22px)] leading-snug text-white/80">
            Till, stock, pricing, invoices and the books — one system, built in Zambia for Zambian
            business.
          </p>
          <div className="mt-8">
            <Link href="/books" className="btn bg-white text-brand hover:-translate-y-0.5">
              Talk to us about Books
            </Link>
          </div>
          <div className="mt-14 grid gap-4 text-left min-[721px]:grid-cols-4">
            {[
              ["One till", "Sell in store and online off the same stock."],
              ["Real stock", "What the shelf says is what the site says."],
              ["Your pricing", "Retail, trade and negotiated rates per account."],
              ["The books", "Invoices, receipts and tax that reconcile themselves."],
            ].map(([t, s]) => (
              <div key={t} className="rounded-md border border-white/15 bg-white/10 p-5 backdrop-blur-sm">
                <b className="mb-1 block text-[15px]">{t}</b>
                <span className="text-[13.5px] text-white/75">{s}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── ENTERPRISE ──────────────────────────────────── */}
      <LandingSection
        eyebrow="Business"
        title="Equip the whole team."
        subtitle="From a ten-person startup to a national operation — sourced, deployed, supported, with paperwork your finance team will sign off."
        primary={{ label: "Talk to the business desk", href: "/business" }}
        image="/landing/enterprise-2.png"
        imageAlt="Enterprise office equipment"
        tone="tint"
      />

      {/* ── PILLARS ─────────────────────────────────────── */}
      <section className="bg-white">
        <div className="mx-auto max-w-[1100px] px-6 py-20">
          <h2 className="mb-10 text-center text-[clamp(26px,3.4vw,42px)] leading-[1.06] font-bold tracking-[-0.03em]">
            One company, four ways in.
          </h2>
          <div className="grid gap-4 min-[721px]:grid-cols-4">
            {PILLARS.map(([t, s, href]) => (
              <Link
                key={t}
                href={href}
                className="group rounded-md border border-line bg-paper-2 p-6 transition-all duration-300 [transition-timing-function:var(--ease-emark)] hover:-translate-y-1 hover:border-brand/30 hover:bg-white hover:shadow-[var(--shadow-card)]"
              >
                <b className="block text-[17px] font-bold tracking-[-0.01em]">{t}</b>
                <span className="mt-1.5 block text-[13.5px] leading-relaxed text-ink-3">{s}</span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-[13px] font-semibold text-brand">
                  Explore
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
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── COMMUNITY ───────────────────────────────────── */}
      <section className="bg-paper-2">
        <div className="mx-auto max-w-[1100px] px-6 py-20 text-center">
          <span className="mb-3 block text-[13px] font-semibold text-ink-3">Beyond the sale</span>
          <h2 className="mx-auto max-w-[18ch] text-[clamp(28px,4.4vw,54px)] leading-[1.06] font-bold tracking-[-0.035em] text-balance">
            Technology shouldn&apos;t end up in a drawer.
          </h2>
          <p className="mx-auto mt-4 max-w-[48ch] text-[16.5px] leading-snug text-ink-2">
            Trade in what you&apos;ve outgrown, recycle what&apos;s finished, donate what still has
            life in it. Every E-MARK store takes all three.
          </p>
          <div className="mt-10 grid gap-4 text-left min-[721px]:grid-cols-3">
            {[
              ["Trade-in", "Put your old device towards the new one.", "/trade-in"],
              ["E-waste", "Responsible recycling, handled properly.", "/ewaste"],
              ["Donate", "Working kit, refurbished for schools.", "/donate"],
            ].map(([t, s, href]) => (
              <Link
                key={t}
                href={href}
                className="rounded-md border border-line bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:border-brand/30 hover:shadow-[var(--shadow-card)]"
              >
                <b className="block text-[16px] font-bold">{t}</b>
                <span className="mt-1 block text-[13.5px] text-ink-3">{s}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ── STORES ──────────────────────────────────────── */}
      <section className="bg-white">
        <div className="mx-auto max-w-[1100px] px-6 py-20 text-center">
          <span className="mb-3 block text-[13px] font-semibold text-ink-3">Come and see us</span>
          <h2 className="text-[clamp(28px,4.4vw,54px)] leading-[1.06] font-bold tracking-[-0.035em]">
            Come in. One kwacha price.
          </h2>
          <div className="mt-10 grid gap-4 text-left min-[721px]:grid-cols-3">
            {STORES.map((s) => (
              <div key={s.name} className="rounded-md border border-line p-6">
                <b className="block text-[15.5px] font-bold">{s.name}</b>
                <div className="mt-1 text-[13.5px] text-ink-2">{s.detail}</div>
                <div className="text-[13px] text-ink-3">{s.hours}</div>
              </div>
            ))}
          </div>
          <div className="mt-9 flex flex-wrap justify-center gap-3">
            <Link href="/" className="btn btn-brand">
              Shop online
            </Link>
            <Link href="/stores" className="btn btn-ghost">
              Store details
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
