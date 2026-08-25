import type { ReactNode } from "react";

/**
 * The landing page's section opening: heading, tagline pill, body, buttons —
 * centred, in that order, every time.
 *
 * This exists because the approved design (E-MARK Landing Page, 2026-08-13) is
 * the same composition ten times over, and the page had been drifting away from
 * that: some screens opened with a small chip above a left-aligned heading,
 * some with a two-tone <StoreHeading>, some with neither. Read down the page
 * they were nine different section openings for one kind of moment.
 *
 * Note what the design does with the chip, because it inverts what this page
 * used to do. The *name of the section* is the big type — "Enterprise
 * Solutions", "Digital Inclusion", "Just Launched" — and the sentence that used
 * to be the heading drops underneath it, set inside a pill. So the copy fields
 * did not have to move: `…chip` renders as `title` here and `…heading` as
 * `pill`. The labels in /desk were retitled to match; the keys, and therefore
 * anything already overridden in site_copy, are untouched.
 *
 * <StoreHeading> is still the catalog pages' heading and is not affected. That
 * is a different kind of page — a document you scan, where a left-aligned
 * heading over a filter bar is right.
 */
export default function SectionIntro({
  title,
  pill,
  body,
  tone = "ink",
  /** the pill's fill. "glass" is the only one that works on a photograph. */
  pillTone = "glass",
  /**
   * "center" everywhere, except where the screen puts the copy beside a
   * photograph rather than over it — the robotics screen — where centred type in
   * one column of a two-column split reads as a mistake. Only wide viewports
   * left-align; stacked on a phone it stays centred like every other screen.
   */
  align = "center",
  children,
  className = "",
}: {
  title: string;
  pill?: string;
  body?: string;
  /** "light" is white type, for a screen carrying a photograph or brand blue */
  tone?: "ink" | "light";
  pillTone?: "glass" | "sky" | "brand";
  align?: "center" | "start";
  /** the buttons, centred in a row under the body */
  children?: ReactNode;
  className?: string;
}) {
  const light = tone === "light";
  const start = align === "start";
  // `mx-auto` is what actually centres the measure-limited blocks, so it has to
  // come off — text-align alone would leave them sitting in the middle.
  const hold = start ? "min-[861px]:mx-0" : "";
  const pillClass =
    pillTone === "glass" ? "chip-glass" : pillTone === "sky" ? "chip-sky" : "acc-brand chip-solid";

  return (
    <div className={`text-center ${start ? "min-[861px]:text-left" : ""} ${className}`}>
      {/* ---- the size, and why it came down, 2026-08-17 ----
          This was clamp(38px, 6vw, 74px) — the design's display size, set on
          every one of ten section names. Emmanuel, on v1: "I don't know why
          you're using big fonts and it's working against your design." He is
          right, and the reason is that a size drawn once in a deck reads
          differently ten times in a scroll: at 74px the section name is the
          only thing on the screen with any weight, so the photograph it sits
          over and the pill under it both stop registering. At 48px the name
          still leads and the screen has a hierarchy again.

          The floor matters more than the ceiling. 38px on a 390px phone is
          roughly nine characters a line, which is what made "Digital Inclusion"
          three lines tall and pushed everything under it off the screen. */}
      <h2 className={`mx-auto ${hold} max-w-[20ch] text-[clamp(27px,4.6vw,48px)] leading-[1.06] font-bold tracking-[-0.035em] text-balance`}>
        {title}
      </h2>
      {pill && (
        // a block so the pill centres on its own line and can wrap to two —
        // "AI for Good & Robotics for Good Youth Challenge" does, by design
        <p className="mt-4">
          <span className={`chip chip-lg ${pillClass}`}>{pill}</span>
        </p>
      )}
      {body && (
        <p
          className={`mx-auto ${hold} mt-5 max-w-[48ch] text-[clamp(15px,1.7vw,18px)] leading-snug ${
            light ? "text-white/80" : "text-ink-3"
          }`}
        >
          {body}
        </p>
      )}
      {children && (
        <div
          className={`mt-7 flex flex-wrap items-center justify-center gap-3 ${
            start ? "min-[861px]:justify-start" : ""
          }`}
        >
          {children}
        </div>
      )}
    </div>
  );
}
