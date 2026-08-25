/**
 * The store's section heading: a statement in ink, followed by a muted
 * continuation.
 *
 * This used to paint `lead` inside a coloured highlight box, a different hue
 * per row — azure on one section, gold on the next, teal below that. Stacked
 * down a page it was the loudest thing on the store, and it had typography
 * doing decoration's job. The lead now carries by weight and size alone; the
 * muted continuation, which is what made the device work in the first place,
 * stays.
 *
 * `tone` still means something, but the range is deliberately narrow: ink by
 * default, brand blue where a heading wants emphasis. "accent" is kept for the
 * category pages, which set --acc per category and do want a shopper to tell
 * phones from audio at a glance.
 *
 * "light" is the home page's tone, and the only one that works there: since the
 * 2026-08-04 pass that page is a dark ground end to end, and ink-on-black is
 * unreadable. The muted continuation survives the inversion — it is white at
 * low opacity rather than a grey, so it sits at the same distance from the lead
 * as `text-ink-4` does on white.
 */
export default function StoreHeading({
  lead,
  rest,
  tone = "ink",
}: {
  lead: string;
  rest: string;
  /** "accent" paints from the --acc set by an ancestor (see lib/accents.ts). */
  tone?: "brand" | "ink" | "accent" | "light";
}) {
  const light = tone === "light";
  return (
    <h2 className="text-[clamp(26px,3.4vw,44px)] leading-[1.1] font-bold tracking-[-0.034em]">
      <span
        className={
          light ? "text-white" : tone === "brand" ? "text-brand" : tone === "accent" ? "acc-text" : "text-ink"
        }
      >
        {lead}
      </span>{" "}
      <span className={light ? "text-white/45" : "text-ink-4"}>{rest}</span>
    </h2>
  );
}
