import AppLink from "./AppLink";
import Backdrop from "./Backdrop";

/**
 * The store's opening frame: one photograph, the brand statement over it, and
 * the two doors out of it — Store and Business.
 *
 * ---- why this is not a carousel any more, 2026-08-13 ----
 *
 * <HeroCarousel> held this slot: the brand statement as slide one, then four
 * products rotating behind it. The approved design (E-MARK Landing Page) opens
 * on a single still frame, and Njavwa took that over the slideshow.
 *
 * It is the better opening for a reason worth writing down. The carousel's four
 * product slides were merchandising placed where nobody has decided anything
 * yet, and they moved on their own — so the first thing the page did was ask
 * the reader to keep up. What the page needs at the top is one sentence about
 * what E-MARK is and two doors, held still. The products get their own screens
 * a scroll later, where the reader is actually shopping.
 *
 * <HeroCarousel> is still in the repo and still works. Nothing renders it now;
 * it is kept because the slideshow may yet be right for a campaign page, and
 * because deleting it would take the accessibility work in it with it (pause
 * control, focus handling, reduced motion) — all of which was hard-won.
 *
 * ---- the photograph, 2026-08-18 ----
 *
 * The frame the design specifies, cut straight out of the design page at the
 * size the page holds it — 2200px wide, where what we shipped until today was a
 * 941px original upsampled to 1599 and soft at every desktop width. That was
 * flagged here as the thing to replace the moment a better original turned up;
 * the better original was inside the deck all along.
 *
 * It is cut twice, wide and tall, because a phone and a laptop crop a full-bleed
 * photograph to opposite shapes. <Backdrop> has the full reasoning.
 *
 * ---- zoomed back out, 2026-08-19 ----
 *
 * Njavwa: "can you zoom out maybe, so we have more of her its cut." The frame
 * we were shipping was cut from the design page, and the design page crops this
 * photograph HARD — headset across the whole width, her chin and the top of her
 * head both outside the frame. Every landscape band of that page is a detail
 * shot, so no crop box fixes it; the whole composition only exists in the
 * supplied original, hero-vr-full.webp, at 940x669 once its black letterbox is
 * trimmed off.
 *
 * That original is too narrow to fill a laptop without being cropped back into
 * the same close-up, so it is not cropped: scripts/hero-frames.mjs CONTINUES the
 * photograph's own vignette outwards — the edge column faded to black on a
 * squared falloff — until the canvas is 1.85 wide, and upwards for the phone
 * file. The subject is never cut; what gets cropped at any viewport is the haze
 * beside her. The seam is invisible because the picture is already near-black
 * at three of its four edges (the fourth is her white tee, which is why the
 * extension only ever goes out and up, never down).
 *
 * The cost is sharpness: this is a 940px original doing a 2475px job. That is
 * the trade the page has already made once, on the fitness frame — "a sharper
 * picture of a third of the subject is not the better picture." GET A LICENSED
 * HIGH-RES ORIGINAL OF THIS SHOT and re-run the script; nothing else changes.
 *
 * The design-page cuts (hero-vr-headset*.webp) and the earlier hero
 * (hero-vr.webp, a different person) are unused and kept as fallbacks.
 */
export default function HomeHero({
  heading,
  sub,
  ctaPrimary,
  ctaSecondary,
}: {
  heading: string;
  sub: string;
  ctaPrimary: string;
  ctaSecondary: string;
}) {
  return (
    <section className="relative isolate flex min-h-[calc(var(--screen-h)-var(--strip-h))] snap-start flex-col justify-end overflow-hidden bg-ink-deep text-white">
      {/* ---- the crop, and why it differs on a phone ----

          Emmanuel, on v1: "Hero image is not aligned (on mobile)." The answer
          then was to move `object-position` on the phone, which is as far as one
          landscape file goes; it is a different FILE now, framed on the subject
          for a portrait screen, and the wide one is untouched by that choice.
          See <Backdrop>.

          The tall file was 0.72 until 2026-08-24, which is WIDER than the 0.46
          of the phone it was cut for — so `object-cover` fitted it by height,
          `focusTall` did nothing at all, and the black the frame had been padded
          out with filled the top half of the screen. It is a 0.5 portrait cut of
          the photograph now; scripts/hero-frames.mjs carries the reasoning.

          focusWide sits a little above centre: the headset is the upper two
          thirds of the frame and her eyeline should not land on the horizontal
          middle of a full-bleed picture. focusTall sits higher still — at 0.5
          the file is a shade wider than a tall phone, so it is squarer handsets
          that crop it vertically, and what they must not crop is her head. */}
      <Backdrop
        wide="/landing/hero-vr-wide.webp"
        tall="/landing/hero-vr-tall.webp"
        width={1200}
        height={2400}
        alt="A woman wearing a VR headset, lit in blue and magenta"
        focusTall="50% 35%"
        focusWide="50% 46%"
        priority
      />
      {/* Bottom-weighted rather than the side-weighted `.band-scrim` every
          other photographic screen uses: the copy is centred here, and a
          scrim that darkens one side of a centred composition reads as a
          gradient someone forgot to remove. */}
      <div
        aria-hidden
        className="-z-10 absolute inset-0 bg-[linear-gradient(to_top,rgb(8_10_14/0.92)_0%,rgb(8_10_14/0.72)_32%,rgb(8_10_14/0.22)_62%,rgb(8_10_14/0.35)_100%)]"
      />

      {/* Padding tightened on a phone (was pt-28 pb-24 at every width): on a
          375x667 SE that was 208px of nothing around three short blocks, and it
          pushed the buttons under the fold. */}
      <div className="mx-auto w-full max-w-[1180px] px-6 pt-20 pb-14 text-center min-[861px]:pt-28 min-[861px]:pb-[16vh]">
        {/* Down from clamp(44px, 8vw, 92px) — see the note in <SectionIntro>.
            92px was two words a line on a laptop and the sub-line read as a
            caption to a poster rather than the sentence after the headline. */}
        <h1 className="mx-auto max-w-[13ch] text-[clamp(32px,6.4vw,62px)] leading-[1.02] font-bold tracking-[-0.04em] text-balance">
          {heading}
        </h1>
        <p className="mx-auto mt-5 max-w-[38ch] text-[clamp(15px,1.8vw,19px)] leading-snug text-white/80">
          {sub}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <AppLink
            href="/shop"
            className="btn bg-white text-ink hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]"
          >
            {ctaPrimary}
          </AppLink>
          <AppLink
            href="/business"
            className="btn border border-white/55 text-white hover:-translate-y-0.5 hover:border-white hover:bg-white/10"
          >
            {ctaSecondary}
          </AppLink>
        </div>
      </div>
    </section>
  );
}
