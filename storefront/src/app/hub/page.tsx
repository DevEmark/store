import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "E-MARK Innovation Hub",
  description:
    "A place where innovation, technology and entrepreneurship come together — AI and emerging technologies, coworking, startup incubation, and training with industry leaders.",
};

/**
 * The Innovation Hub — the landing page's four programme rows land on the
 * matching section here (#ai, #coworking, #incubation, #training).
 *
 * Typographic throughout: no photography of the Hub exists in this repo yet,
 * and the rule stands — real photography or pure type, never a stock stand-in.
 * When the space is shot, the hero takes the picture.
 *
 * Every programme funnels to the same enquiry channel the rest of the site
 * uses. No dates, prices or booking flow — none exist yet, and this page
 * doesn't pretend otherwise.
 */
const PROGRAMMES: {
  id: string;
  kicker: string;
  title: string;
  body: string;
  detail: string;
}[] = [
  {
    id: "ai",
    kicker: "AI & emerging technologies",
    title: "Build the future.",
    body: "Discover artificial intelligence, robotics and emerging technologies through practical learning and real-world innovation.",
    detail:
      "Hands-on, not theoretical: work with the tools, models and hardware that are changing how Zambia works, guided by people who use them every day.",
  },
  {
    id: "coworking",
    kicker: "Coworking",
    title: "Work. Connect. Grow.",
    body: "Flexible workspaces designed for entrepreneurs, startups, freelancers and remote professionals.",
    detail:
      "A desk when you need one, a room when the team grows, and a community of people building things around you.",
  },
  {
    id: "incubation",
    kicker: "Startup incubation",
    title: "Turning ideas into businesses.",
    body: "Mentorship, business development and strategic support to help founders build scalable businesses.",
    detail:
      "From first pitch to first customer — structured support from a company that has built and run its own products in Zambia.",
  },
  {
    id: "training",
    kicker: "Training & masterclasses",
    title: "Learn from industry leaders.",
    body: "Hands-on workshops, certifications and practical training in technology, business and innovation.",
    detail:
      "Short, practical programmes that leave you with a skill you can use the same week — not a folder of slides.",
  },
];

export default function HubPage() {
  return (
    <>
      {/* ── HERO ────────────────────────────────────────── */}
      <section className="relative overflow-hidden bg-ink text-white">
        <span className="blob -top-24 -left-16 h-80 w-80 bg-grape-bright opacity-60" />
        <span className="blob -right-24 top-1/2 h-96 w-96 bg-brand opacity-50" />
        <div className="relative mx-auto max-w-[1100px] px-6 py-20 text-center min-[861px]:py-28">
          <span className="chip chip-glass">E-MARK Innovation Hub</span>
          <h1 className="mx-auto mt-5 max-w-[14ch] text-[clamp(38px,6.6vw,80px)] leading-[1.0] font-bold tracking-[-0.04em] text-balance">
            Where ideas become reality.
          </h1>
          <p className="mx-auto mt-5 max-w-[44ch] text-[clamp(16px,2vw,22px)] leading-snug text-white/75">
            A place where innovation, technology and entrepreneurship come together.
          </p>
        </div>
      </section>

      {/* ── PROGRAMMES ──────────────────────────────────── */}
      {PROGRAMMES.map((p, i) => (
        <section
          key={p.id}
          id={p.id}
          className={`scroll-mt-24 ${i % 2 ? "bg-paper-2" : "bg-white"} border-b border-line`}
        >
          <div className="mx-auto grid max-w-[1100px] gap-6 px-6 py-16 min-[861px]:grid-cols-[0.9fr_1.1fr] min-[861px]:gap-14 min-[861px]:py-20">
            <div>
              <span className="label text-brand">{p.kicker}</span>
              <h2 className="mt-2 max-w-[14ch] text-[clamp(28px,4vw,46px)] leading-[1.05] font-bold tracking-[-0.03em]">
                {p.title}
              </h2>
            </div>
            <div className="min-[861px]:pt-9">
              <p className="max-w-[52ch] text-[16.5px] leading-relaxed text-ink-2">{p.body}</p>
              <p className="mt-4 max-w-[52ch] text-[14px] leading-relaxed text-ink-3">{p.detail}</p>
            </div>
          </div>
        </section>
      ))}

      {/* ── GET IN ──────────────────────────────────────── */}
      <section className="bg-white">
        <div className="mx-auto max-w-[1100px] px-6 py-16 text-center min-[861px]:py-20">
          <h2 className="mx-auto max-w-[18ch] text-[clamp(26px,3.8vw,44px)] leading-[1.06] font-bold tracking-[-0.03em] text-balance">
            Want in? Start the conversation.
          </h2>
          <p className="mx-auto mt-3 max-w-[48ch] text-[15px] leading-relaxed text-ink-3">
            Tell us which programme you&apos;re interested in — a workspace, a cohort, a
            masterclass — and the team will come back to you with what&apos;s on and when.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Link href="/checkout?method=quote" className="btn btn-brand">
              Send an enquiry
            </Link>
            <Link href="/stores" className="btn btn-ghost">
              Visit a store
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
