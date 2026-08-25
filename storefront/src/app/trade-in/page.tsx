import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import TradeInIntake from "@/components/TradeInIntake";

export const metadata: Metadata = {
  title: "Device Trade-In",
  description:
    "Trade your old phone, tablet or laptop towards a new one at E-MARK Zambia. Fill in the details — photos optional — and the desk comes back with a figure within 24 hours.",
};

/**
 * Whether the photo route can be offered at all. The form is the primary intake
 * either way — see <TradeInIntake>; this page used to hide the form entirely
 * whenever the key was set, which in production meant always.
 */
const assisted = Boolean(process.env.ANTHROPIC_API_KEY);

/**
 * Device trade-in.
 *
 * ---- 2026-08-17: built to Emmanuel's mock ----
 *
 * The page opened on a dark full-bleed photograph with a display-size headline
 * over it — half a screen of picture above a form. Emmanuel sent a mock of what
 * he wanted instead: a plain white header, the page's name, one blue line under
 * it, the paragraph he already sends customers, and the device photograph small
 * and to the side. Then the form, and nothing else.
 *
 * That is right for this page, and the reason is worth writing down: this page
 * is not a landing page, it is a document you fill in. The photograph is there
 * to say "phones" and no more. Everything the old opening band did — atmosphere,
 * a statement, a scrim — was competing with the form for the same screen, on a
 * phone especially, where it pushed the first field below the fold.
 *
 * The "How it works" column went with it. Three steps beside a five-card form is
 * a second thing to read before starting the first, and the form now says what
 * happens next in the note above its own button.
 */
export default function TradeInPage() {
  return (
    <div className="mx-auto max-w-[1000px] px-5 py-8 sm:px-6 sm:py-12">
      {/* ── HEADER ──────────────────────────────────────── */}
      <div className="grid items-center gap-6 min-[720px]:grid-cols-[1.15fr_0.85fr]">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[13.5px] font-bold text-brand transition-colors hover:text-ink"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            Back to home
          </Link>
          {/* Sized like the rest of the site after Emmanuel's note on v1 — see
              the note in <SectionIntro>. */}
          <h1 className="mt-3 text-[clamp(28px,4.4vw,44px)] leading-[1.04] font-bold tracking-[-0.038em]">
            Device Trade-In
          </h1>
          <p className="mt-1.5 text-[clamp(17px,2vw,21px)] leading-snug font-bold tracking-[-0.02em] text-brand">
            Your device deserves an upgrade.
          </p>
          {/* Emmanuel's own opening lines to customers, near enough verbatim. */}
          <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-ink-3">
            Thank you for choosing E-MARK Device Trade-In. Tell us about your current device and what
            you&apos;d like to upgrade to, and we&apos;ll use the information to provide an initial
            trade-in estimate.
            {assisted ? " Photos are optional." : ""}
          </p>
        </div>

        {/* Decoration, and treated as such: it carries no information, so it is
            the first thing to go on a narrow screen rather than the thing the
            reader has to scroll past. */}
        <div className="relative hidden aspect-[16/10] w-full overflow-hidden rounded-md min-[720px]:block">
          <Image
            src="/landing/tradein-lineup.webp"
            alt=""
            aria-hidden
            fill
            priority
            sizes="(max-width: 720px) 0px, 380px"
            className="object-contain object-bottom"
          />
        </div>
      </div>

      {/* ── THE FORM ────────────────────────────────────── */}
      <div className="mt-8">
        <TradeInIntake assisted={assisted} />
      </div>

      <p className="mt-8 border-t border-line pt-6 text-[14.5px] leading-snug text-ink-3">
        Upgrading a whole fleet? Send the list through as{" "}
        <Link href="/checkout?method=quote" className="font-semibold text-brand underline underline-offset-2">
          a business enquiry
        </Link>{" "}
        and the desk values the batch alongside your new order.
      </p>
    </div>
  );
}
