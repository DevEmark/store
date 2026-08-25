/**
 * A full-bleed photograph behind a screen, cut for the shape of the screen it
 * lands on.
 *
 * ---- why this exists, 2026-08-18 ----
 *
 * Three sections of the home page — hero, enterprise, fitness — are a
 * photograph with the copy laid over it. A photograph used that way is not
 * cropped by us, it is cropped by the VIEWPORT: `object-cover` on a 1440×800
 * laptop keeps a wide band of the file, and on a 390×750 phone it keeps a
 * narrow column of it, and those two are different pictures.
 *
 * That is the whole of what Emmanuel meant on v1 by "hero image is not aligned
 * (on mobile)". It was answered then by moving `object-position` on the phone,
 * which is the best you can do with one landscape file and is not enough: on
 * the hero the subject — headset plus face — is wider than the column that
 * survives the crop, so every value trades one half of her for the other.
 *
 * So each of these frames is cut twice from the design page (see
 * scripts/design-assets.mjs): a wide file framed for a laptop, and a tall file
 * framed on the subject for a phone. This picks between them.
 *
 * ---- why <picture> and not next/image ----
 *
 * This is art direction — two different crops — not two sizes of one crop, and
 * `<picture>`'s `media` is the only thing that swaps the FILE rather than the
 * resolution. It also means a phone fetches the phone file and never sees the
 * other one, which the CSS alternative (render both, hide one) does not: a
 * `display:none` image is still downloaded.
 *
 * The cost is next/image's resizing, and it costs nothing here: these are
 * static, pre-sized, pre-compressed WebPs from a fixed source, which is exactly
 * the case the optimiser has nothing to add to. Width and height are set so the
 * box has an aspect ratio before the bytes land and nothing below it moves.
 *
 * The 861px switch is the page's own wide/narrow breakpoint, used everywhere
 * else as `min-[861px]:`.
 */
export default function Backdrop({
  wide,
  tall,
  alt = "",
  /** object-position on a phone, where the tall file is showing */
  focusTall = "50% 50%",
  /** object-position from 861px up, where the wide file is showing */
  focusWide = "50% 50%",
  /** the hero, and only the hero: this is the largest paint on the page */
  priority = false,
  className = "",
  width,
  height,
}: {
  wide: string;
  tall: string;
  alt?: string;
  focusTall?: string;
  focusWide?: string;
  priority?: boolean;
  className?: string;
  width: number;
  height: number;
}) {
  return (
    <picture aria-hidden={alt === "" ? true : undefined}>
      <source media="(min-width: 861px)" srcSet={wide} />
      {/* eslint-disable-next-line @next/next/no-img-element -- art direction; see the note above */}
      <img
        src={tall}
        alt={alt}
        width={width}
        height={height}
        decoding={priority ? "sync" : "async"}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : "auto"}
        // `[object-position:…]` twice rather than a style prop, because the two
        // values have to be selected by the same breakpoint that selects the
        // file — a style attribute cannot hold a media query.
        className={`-z-10 absolute inset-0 h-full w-full object-cover [object-position:var(--focus-tall)] min-[861px]:[object-position:var(--focus-wide)] ${className}`}
        style={
          {
            "--focus-tall": focusTall,
            "--focus-wide": focusWide,
          } as React.CSSProperties
        }
      />
    </picture>
  );
}
