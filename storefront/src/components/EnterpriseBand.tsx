import { getCopy } from "@/lib/copy";
import AppLink from "./AppLink";
import Backdrop from "./Backdrop";
import SectionIntro from "./SectionIntro";

/**
 * The enterprise software pitch, given top billing on the store home.
 *
 * The business team is out selling this now, so it sits third on the page —
 * straight after the hero and the category rail — rather than waiting for the
 * bottom of the scroll with the other divisions. The enterprise tile has been
 * taken out of <Divisions /> so the page doesn't make the same pitch twice.
 *
 * ---- the photograph: NEEDS REPLACING ----
 *
 * Njavwa, 2026-08-04: "show someone in a mine using software, most of our tech
 * is built for mining companies." That is the right picture and it is not the
 * one below — the repo holds no mining photography at all, and neither a stock
 * shot nor a generated one belongs on a page making a claim about real clients
 * (we are already carrying one image with a GSMArena watermark burnt into it;
 * that is the mistake not to repeat).
 *
 * So this is wired as a one-line swap and left honest in the meantime. Drop the
 * shot into public/landing, point ENTERPRISE_PHOTO at it, and set FOCUS to
 * whichever part of the frame should survive the crop. What to brief for: a
 * person underground or on a plant site, screen-lit, looking at something we
 * built — a tablet, a control room display, a handheld. Landscape, and with
 * dead space on the left third, because the copy sits there.
 *
 * ---- the photograph we have in the meantime ----
 *
 * This was typographic for a long time, and not for want of trying:
 * public/landing held only product cut-outs, two office printers and a photo of
 * someone in a gym. Nothing pictured a software practice, and a decorative glyph
 * standing in for one — this had an oversized `</>` bracket until Njavwa called
 * it what it was — is worse than no picture at all.
 *
 * Then it was our own floor in Lusaka: the honest picture available, but the
 * room the work happens in rather than the work.
 *
 * Since 2026-08-13 it is the frame the approved design specifies — a stylus over
 * a screen of code, near-monochrome — lifted out of the design PDF itself. Two
 * things to know about that file. It is a crop of the top third of the design's
 * page, which is the part with no type burnt into it, so the strip is wide and
 * shallow (1900×879) and `object-cover` is doing real work at tall viewports;
 * FOCUS is set accordingly. And it is a stock photograph that arrived inside a
 * deck with no provenance — clear the licence before this page goes anywhere
 * near print or paid media. Same warning as the Fold8 render on the home page.
 *
 * The claim we can actually make — we run our own software in production — is
 * its caption, set under a hairline rather than crammed into a second column.
 *
 * No client names, no logos, no uptime figures — same rule as /enterprise. None
 * have been supplied, and a procurement team checks the one thing you invent.
 *
 * ---- 2026-08-13: recomposed to the approved design ----
 *
 * The copy was in the left third; it is centred now, like every other section
 * on the landing page, and it goes through <SectionIntro> so it is composed the
 * same way as the rest. The swap that reads oddly in the diff and is correct:
 * `home.enterprise.chip` is the big heading ("Enterprise solutions") and
 * `home.enterprise.heading` is the pill under it ("Built around your
 * business.") — the design makes the section's name the headline. See the note
 * in <SectionIntro>.
 *
 * The brief above still stands and is the better picture: a mining site, our
 * software on the screen. This is the design's stand-in until that is shot.
 */

/**
 * The band's photograph, and where to crop it. All of it is here rather than
 * inline because these are the lines that change the day a mining shot arrives
 * — see the note above.
 *
 * Two files, not one: the wide strip is 1900×879, which a portrait phone crops
 * to a sliver of its middle. The tall cut is the same frame taken square around
 * the stylus. <Backdrop> picks between them; scripts/design-assets.mjs cuts
 * them. When the mining photograph arrives it wants the same treatment — a
 * landscape frame with dead space on one side, and a portrait crop of the
 * subject for phones.
 */
const ENTERPRISE_PHOTO = "/landing/enterprise-code-stylus.webp";
const ENTERPRISE_PHOTO_TALL = "/landing/enterprise-code-stylus-tall.webp";
/** the stylus tip and the lit code are in the left half of the wide strip;
 *  the tall cut is already centred on them */
const FOCUS_WIDE = "34% 50%";
const FOCUS_TALL = "38% 50%";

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

export default async function EnterpriseBand() {
  const copy = await getCopy();

  return (
    // A full screen and a snap stop, like every other section of the home page
    // — see <Screen>. Not using <Screen> itself only because this component is
    // also the band's whole identity; the classes are the same contract.
    <section className="relative isolate flex min-h-[var(--screen-h)] snap-start flex-col justify-center overflow-hidden bg-ink-deep text-white">
      <Backdrop
        wide={ENTERPRISE_PHOTO}
        tall={ENTERPRISE_PHOTO_TALL}
        width={1120}
        height={1120}
        focusWide={FOCUS_WIDE}
        focusTall={FOCUS_TALL}
      />
      {/* A flat wash rather than `.band-scrim`. The scrim is weighted to one
          side, for the copy-in-the-left-third composition this band used to
          have; the design centres the copy, and a side-weighted gradient under
          centred type reads as a mistake. Heavier than a photograph normally
          wants because the design's enterprise frame is nearly monochrome —
          that near-black is the point of the screen. */}
      <div aria-hidden className="-z-10 absolute inset-0 bg-ink-deep/62" />
      <div className="mx-auto w-full max-w-[1180px] px-6 py-12 min-[861px]:py-16">
        <SectionIntro
          title={copy("home.enterprise.chip")}
          pill={copy("home.enterprise.heading")}
          body={copy("home.enterprise.body")}
          tone="light"
        >
          <AppLink
            href="/enterprise"
            className="btn bg-white text-ink hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]"
          >
            {copy("home.enterprise.cta")}
          </AppLink>
          <AppLink
            href="/enterprise#talk"
            className="btn group border border-white/40 text-white hover:-translate-y-0.5 hover:border-white hover:bg-white/10"
          >
            Talk to an expert {Arrow}
          </AppLink>
        </SectionIntro>

        {/* The proof. Centred with everything else now, and still under a
            hairline so it reads as a footnote to the claim rather than as more
            of the pitch. */}
        <p className="mx-auto mt-8 max-w-[46ch] border-t border-white/15 pt-6 min-[861px]:mt-10 text-center text-[15px] leading-relaxed text-white/55">
          We run our own in production — <b className="font-semibold text-white/90">E-Books</b> on shop
          counters, and the store you are reading this on.
        </p>
      </div>
    </section>
  );
}
