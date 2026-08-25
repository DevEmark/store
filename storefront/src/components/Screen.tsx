import type { ElementType, ReactNode } from "react";

/**
 * One screen of the home page: one idea, one viewport, one snap stop.
 *
 * The brief (Njavwa, 2026-08-04) was "one item per page" — the reader should
 * see one thing at a time and move between them, rather than scroll a column
 * with four rows of merchandising visible at once. So the home page is a stack
 * of these, and the actual snapping is CSS on `html` (see the scroll-snap block
 * in globals.css) rather than anything JavaScript does here.
 *
 * ---- `100svh`, and why it is not `100dvh` or `100vh` ----
 *
 * All three were tried, in that order, and the reasoning matters because the
 * obvious answer is the wrong one.
 *
 * `100vh` is measured against the viewport with the mobile URL bar EXPANDED, so
 * every section is about 60px taller than the screen actually is and each snap
 * stop leaves the next section's edge peeking in at the bottom — the exact seam
 * this layout exists to remove. That is what `dvh` replaced.
 *
 * `100dvh` fixes the measurement and introduces a worse problem, which is what
 * Njavwa hit on Android on 2026-08-13. The *dynamic* viewport height changes
 * continuously as Chrome's toolbar hides and shows on scroll — so on a page
 * that is ten of these stacked, every section resizes, the document height
 * changes underneath the reader's thumb, and the browser corrects the scroll
 * position mid-gesture. It reads as the page fighting you. On a desktop, where
 * no toolbar moves, `dvh` and `svh` are identical and the bug is invisible.
 *
 * `100svh` is the SMALL viewport height: the height with the browser UI at its
 * largest. It is the one value of the three that never changes while scrolling.
 * The cost is a sliver of the next section showing once the toolbar retracts,
 * and that is a fair price — it also quietly signals there is more below.
 *
 * ---- and why it is now a fraction of `100svh`, 2026-08-17 ----
 *
 * `--screen-h` (globals.css) is `88svh` on a phone and `92svh` above it, not a
 * full viewport. Njavwa, on v1: "lets get the image flow slightly smaller in the
 * sense that on every page you scroll you can sort of see what's coming next."
 *
 * A section exactly one viewport tall is a wall — at every scroll position the
 * reader can see the current idea and nothing else, so there is no cue that the
 * page continues except the scrollbar. Leaving a tenth of the next screen in
 * frame is the oldest trick on apple.com: the edge of the following section is
 * the invitation to keep going. It costs nothing, because these sections are
 * centred `min-h` boxes — they were never using the last 12% for anything.
 *
 * Content is centred and the section is `min-h`, never a fixed height: a
 * section whose copy is taller than the viewport on a small phone has to be
 * allowed to grow, or the bottom of it becomes unreachable.
 *
 * The sticky header overlaps the top ~52px of each snapped section. That is
 * fine because the content is vertically centred, and `scroll-padding-top` on
 * `html` keeps anything anchored to the top clear of it.
 */
export default function Screen({
  children,
  as: Tag = "section",
  className = "",
  /**
   * The screen's ground, and its text colour with it.
   *
   * Light by default. The page ran an all-dark ground for half a day on
   * 2026-08-04 — it did solve the seams, and the CEO killed it the next morning
   * ("didn't like the all black"). What replaced it is the brief from Notes on
   * Current Web: premium, minimal, techy, aspirational. In practice that is a
   * white page whose punctuation is photographic: the screens that carry a
   * photograph stay dark, because they are photographs, and everything else is
   * white.
   *
   * The seams do not come back, because the thing that actually made them ugly
   * was never the backgrounds — it was the product shots. Those are cut-outs
   * now (see src/lib/cutout.ts), and a cut-out sits as cleanly on white as it
   * does on black. That is what makes this reversible at all.
   *
   * PASS BOTH HALVES. This replaces the whole token, text colour included, so
   * `tone="bg-brand"` on its own silently inherits `text-ink` and renders a
   * dark heading on a blue field. That is exactly what happened to the digital
   * inclusion and trade-in screens when the default flipped from dark to light,
   * and it is invisible in a diff — the background is right and only the type
   * is wrong. Always write `bg-… text-…`.
   */
  tone = "bg-white text-ink",
  /** false for a tail section (trust, footer) that shouldn't be a snap stop */
  snap = true,
  id,
}: {
  children: ReactNode;
  as?: ElementType;
  className?: string;
  tone?: string;
  snap?: boolean;
  id?: string;
}) {
  return (
    <Tag
      id={id}
      className={`relative isolate flex min-h-[var(--screen-h)] w-full flex-col justify-center overflow-hidden ${tone} ${
        snap ? "snap-start" : ""
      } ${className}`}
    >
      {children}
    </Tag>
  );
}

/** The measure every screen's copy is held to. Screens are full-bleed; type is not. */
export const MEASURE = "mx-auto w-full max-w-[1180px] px-6";
