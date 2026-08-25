import type { Metadata } from "next";
import Image from "next/image";
import AppLink from "@/components/AppLink";
import EnquiryForm from "@/components/EnquiryForm";
import Reveal from "@/components/Reveal";
import { STORES } from "@/components/InfoPage";

export const metadata: Metadata = {
  title: "Digital inclusion",
  description:
    "Help expand access to technology, digital skills and opportunity across Zambia — laptops for students, AI and digital skills, STEM education, robotics and innovation.",
};

/**
 * Where the home page's Digital Inclusion screen lands.
 *
 * ---- 2026-08-18: rewritten to Emmanuel's copy ----
 *
 * Emmanuel supplied the whole page as prose — the opening, the four programmes
 * under "Where your support goes", and the closing block. It is his copy and it
 * leads, verbatim. What was here before argued a different case, and the
 * difference is not a matter of wording:
 *
 *   this page used to ask for a DEVICE — bring a laptop to a counter, we wipe
 *   it, refurbish it and place it with a school;
 *
 *   Emmanuel's copy asks for MONEY — "every donation", "your contribution helps
 *   fund the devices, training, mentorship", and a Donate Now button.
 *
 * Both are real and they are not in conflict, so the money ask is now the page
 * and the device route survives as the last section rather than being deleted:
 * the counter hand-in, the wipe promise and the store list are operational
 * facts nobody asked to retire, and they are the answer for a reader who has a
 * laptop rather than a budget. If that is one section too many, it is one block
 * to remove — but removing it should be a decision, not a side effect of a
 * rewrite.
 *
 * ---- the Donate Now button, which cannot take money ----
 *
 * READ THIS BEFORE WIRING ANYTHING TO IT. There is no payment rail in this
 * repo, and no bank or mobile-money details have been supplied to publish. A
 * button that says "Donate Now" and then asks for an account number we invented
 * is the worst possible thing this page could do.
 *
 * So it scrolls to a form, and the form opens a conversation: the enquiry is
 * saved as kind `donate` and reaches ops as "DONATION OFFER" rather than a
 * lead. The moment there is a payment link or published account details, point
 * the button at it and demote this form to the secondary path for people who
 * would rather speak to someone. That is a two-line change and it is the only
 * thing standing between this page and actually collecting.
 *
 * ---- what this page may and may not say ----
 *
 * The 60% figure is Emmanuel's and is carried as written. It is in the right
 * range for the published ITU numbers on African internet use, but it is a
 * claim about the world rather than about us, so it wants a source line before
 * this page goes anywhere near paid media — the same rule as everything else on
 * the site: a donor checks the one thing you invent.
 *
 * Beyond that: no figures we were not given, no named schools, no device
 * counts, no claim about tax deductibility. Whether a donation is deductible is
 * a ZRA question and not one a storefront should answer.
 */

/** Emmanuel's four programmes, verbatim. */
const PROGRAMMES: [string, string][] = [
  [
    "Ubuntu Student Laptop Empowerment Programme",
    "Providing laptops to students who cannot afford a personal computer, giving them greater access to education, digital learning and the tools they need to build their future.",
  ],
  [
    "Artificial Intelligence & Digital Skills",
    "Expanding access to practical AI and digital skills that prepare people for the future of work, entrepreneurship and innovation.",
  ],
  [
    "STEM Education",
    "Creating more opportunities to explore science, technology, engineering and mathematics through practical, hands-on learning.",
  ],
  [
    "Robotics & Innovation",
    "Giving young people access to coding, robotics, mentorship and the opportunity to turn ideas into real solutions.",
  ],
];

/** the device route, kept: what happens to a machine after it is handed over */
const STEPS: [string, string][] = [
  [
    "You hand it in",
    "Bring it to any E-MARK counter, or send an enquiry if you have several to move and we will arrange collection. No appointment, no paperwork to prepare.",
  ],
  [
    "We wipe it, in front of you if you want",
    "Every drive is erased before anything else happens — photos, accounts, saved passwords. Ask at the counter and you can watch it done before you leave. Sign out of iCloud or your Google account first if you can; a locked device cannot be passed on.",
  ],
  [
    "We refurbish what is viable",
    "Our technicians test, replace what they can and set the device up ready to use. What cannot be saved is stripped for parts and the rest goes into responsible recycling rather than a landfill.",
  ],
  [
    "It goes to a school or a community organisation",
    "Working machines are placed with schools and community programmes through E-MARK's digital inclusion work, and set up on site rather than dropped at a gate.",
  ],
];

export default function DonatePage() {
  return (
    <>
      {/* ── the frame the reader arrived from ─────────────
          Same artwork and same blue as the home page's screen, anchored to the
          same corner for the same reason: the wifi mark is cut at the picture's
          right and bottom edges, so those cuts have to land on the screen's own
          edges or they read as a rectangle. The note on the home page has the
          full reasoning. */}
      <section className="relative isolate flex flex-col overflow-hidden bg-brand text-white">
        <div className="mx-auto w-full max-w-[1180px] px-6 pt-14 pb-0 min-[861px]:pt-20">
          <div className="grid items-end gap-8 min-[861px]:grid-cols-[1fr_0.9fr] min-[861px]:gap-10">
            <div className="pb-8 min-[861px]:pb-24">
              <span className="text-[11px] font-bold tracking-[0.16em] text-white/70 uppercase">
                Digital inclusion
              </span>
              <h1 className="mt-3 max-w-[17ch] text-[clamp(30px,5vw,52px)] leading-[1.04] font-extrabold tracking-[-0.035em] text-balance">
                Digital Inclusion Starts With You
              </h1>
              <p className="mt-5 max-w-[54ch] text-[clamp(15px,1.8vw,18px)] leading-snug text-white/85">
                More than 60% of people across Africa remain offline, while millions more still lack
                access to the devices, skills and opportunities that shape participation in today&apos;s
                digital world.
              </p>
              <div className="mt-7 flex flex-wrap items-center gap-3">
                <AppLink
                  href="#give"
                  className="btn bg-white text-brand hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]"
                >
                  Donate Now
                </AppLink>
                <AppLink
                  href="#device"
                  className="btn border border-white/55 text-white hover:-translate-y-0.5 hover:border-white hover:bg-white/10"
                >
                  Or donate a device
                </AppLink>
              </div>
            </div>
            {/* Held inside the measure rather than bled to the viewport edge:
                the picture is the second column of the grid, so its left edge
                lines up with the copy above it and its right edge with the rest
                of the page. */}
            <div className="-mx-6 min-[861px]:mx-0">
              <Image
                src="/landing/inclusion-child-wifi.webp"
                alt="A girl working on a laptop, in front of a large wifi mark"
                width={1600}
                height={1186}
                sizes="(max-width: 860px) 100vw, 46vw"
                priority
                className="h-auto w-full"
              />
            </div>
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-[820px] px-6 py-14">
        {/* ── the case, in Emmanuel's words ───────────── */}
        <Reveal>
          <p className="text-[clamp(16px,2vw,19px)] leading-relaxed text-ink-2">
            Closing this gap takes more than connectivity. It means expanding access to technology,
            digital skills and opportunity for young people, women, persons with disabilities and
            underserved communities — enabling more people to learn, work, create, build businesses
            and participate in the digital economy.
          </p>
          <p className="mt-5 text-[clamp(16px,2vw,19px)] leading-relaxed font-semibold text-ink">
            Every donation helps turn that ambition into practical access.
          </p>
        </Reveal>

        {/* ── where the money goes ────────────────────── */}
        <Reveal className="mt-14">
          <h2 className="text-[clamp(22px,3vw,30px)] leading-tight font-bold tracking-[-0.03em]">
            Where Your Support Goes
          </h2>
          {/* Numbered rather than carded. Four programmes as a row of tiles
              would be the SaaS grid this site does not do; as an ordered list
              they read as a programme with parts, which is what they are. */}
          <ol className="mt-8 space-y-7">
            {PROGRAMMES.map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span className="mt-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-full bg-brand-wash text-[14px] font-bold text-brand">
                  {i + 1}
                </span>
                <div>
                  <b className="block text-[16px] font-bold">{title}</b>
                  <p className="mt-1.5 max-w-[62ch] text-[14.5px] leading-relaxed text-ink-3">
                    {body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </Reveal>

        {/* ── the ask ─────────────────────────────────── */}
        <section id="give" className="scroll-mt-24" />
        <Reveal className="mt-14">
          <h2 className="text-[clamp(22px,3vw,30px)] leading-tight font-bold tracking-[-0.03em]">
            Your Support Creates Opportunities
          </h2>
          <p className="mt-5 max-w-[62ch] text-[16px] leading-relaxed text-ink-2">
            Your contribution helps fund the devices, training, mentorship and learning experiences
            that make digital participation possible.
          </p>
          <p className="mt-4 max-w-[62ch] text-[16px] leading-relaxed text-ink-2">
            Together, we can open more pathways to education, employment, entrepreneurship and
            innovation — and build a more digitally inclusive future.
          </p>
          {/* The form, not a checkout — see the note at the top of this file on
              why, and what to change the day there is a payment rail. */}
          <div className="mt-8">
            <EnquiryForm
              kind="donate"
              accent="acc-brand"
              heading="Tell us how you would like to give"
              blurb="Leave your details and someone from the programme will come back to you with the ways to donate — one-off or ongoing, an individual or an organisation. We would rather arrange it with you than publish an account number on a web page."
              placeholder="What you would like to support, and anything we should know — a programme in particular, a budget, a timeline."
              cta="Send this"
            />
          </div>
        </Reveal>

        {/* ── the other way to give ───────────────────── */}
        {/* The anchor is its own empty element rather than an id on <Reveal>:
            the reveal wrapper is the thing that starts translated down the page,
            so anchoring to it lands the reader at a moving target. */}
        <section id="device" className="scroll-mt-24" />
        <Reveal className="mt-16">
          <h2 className="text-[clamp(22px,3vw,30px)] leading-tight font-bold tracking-[-0.03em]">
            Or donate a device
          </h2>
          <p className="mt-4 max-w-[62ch] text-[16px] leading-relaxed text-ink-2">
            A laptop you have outgrown is a term&apos;s worth of schoolwork for someone else. Bring
            it to any counter — we wipe it, refurbish what is viable and place it with a school or
            community organisation here in Zambia. Age is not the test and neither is condition: a
            machine that will not boot is often two parts away from a classroom.
          </p>
          <ol className="mt-8 space-y-7">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="flex gap-4">
                <span className="mt-0.5 flex h-8 w-8 flex-none items-center justify-center rounded-full bg-paper-2 text-[14px] font-bold text-ink-3">
                  {i + 1}
                </span>
                <div>
                  <b className="block text-[16px] font-bold">{title}</b>
                  <p className="mt-1.5 max-w-[62ch] text-[14.5px] leading-relaxed text-ink-3">
                    {body}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          <p className="mt-7 max-w-[62ch] text-[14px] leading-relaxed text-ink-3">
            Talk to us first about a swollen or leaking battery — tell us and we will collect it
            safely instead — anything you are still paying off or that is not yours to give, and any
            machine locked to an iCloud or Google account you cannot sign out of. None of that is a
            refusal; it is the short list of things we would rather handle with you than have you
            carry across town.
          </p>

          <div className="mt-8 divide-y divide-line overflow-hidden rounded-lg border border-line">
            {STORES.map((s) => (
              <div key={s.name} className="flex flex-wrap items-baseline gap-x-3 gap-y-1 p-5">
                <b className="text-[15px] font-bold">{s.name}</b>
                <span className="text-[13.5px] text-ink-3">{s.detail}</span>
                <span className="ml-auto text-[13px] text-ink-3">{s.hours}</span>
              </div>
            ))}
          </div>
          <p className="mt-5 text-[13.5px] leading-relaxed text-ink-3">
            Several to move?{" "}
            <AppLink href="/checkout?method=quote" className="font-semibold text-brand hover:underline">
              Arrange a collection
            </AppLink>
            . Decommissioning equipment at scale, or need drives wiped to a standard you can
            evidence? That is{" "}
            <AppLink href="/ewaste" className="font-semibold text-brand hover:underline">
              e-waste and secure disposal
            </AppLink>{" "}
            — same counter, different process.
          </p>
        </Reveal>
      </div>
    </>
  );
}
