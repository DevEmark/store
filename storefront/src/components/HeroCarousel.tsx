"use client";

import Image from "next/image";
import { useCallback, useEffect, useRef, useState } from "react";
import AppLink from "./AppLink";

/**
 * The store's hero — one full-bleed, edge-to-edge slideshow.
 *
 * ---- what changed, 2026-08-04 ----
 *
 * The page used to open with two heroes stacked: <Masthead>, a photographic
 * brand statement, and then this carousel, which was centred type on white with
 * a product cut-out floating under it in a 1100px box. A reader got a full
 * screen of black photograph, scrolled, and got a second full screen that said
 * "here is another headline" in a completely different idiom. Two openings is
 * one too many, and the white one was the weaker: boxed, centred, and shaped
 * exactly like the three type-on-white sections further down the page.
 *
 * There is now one hero. Every slide fills the frame — no max-width, no white
 * gutter, no page seam between the artwork and the edge of the screen — and the
 * type sits *on* the image rather than above it. Masthead's brand statement is
 * now simply the first slide, which is where it belongs: it is the same kind of
 * thing as the others, and it was only a separate component because it was a
 * separate shape.
 *
 * Two kinds of slide, sharing one frame so they read as one sequence:
 *
 *   story    a photograph, full-bleed, with a scrim weighted to the copy side.
 *            The brand statement, and anything else where the picture is the
 *            argument.
 *
 *   product  a deep field with the product cut-out large on the right and the
 *            copy on the left. The cut-outs in public/cutout are transparent
 *            WebP — that is the whole reason this works; the catalog's opaque
 *            JPEGs would show a white rectangle floating on the field.
 *
 * Both carry a small label in the top-left of the frame, which is what tells
 * you the sequence has moved even when your eye is on the artwork rather than
 * the dots.
 *
 * ---- the mechanism (unchanged, and it was right) ----
 *
 * A real horizontal scroll container with scroll-snap rather than a transform
 * track, so it is genuinely draggable — swipe on a phone, trackpad swipe on a
 * Mac — and the dots and arrows just call scrollTo. It also still works with no
 * JavaScript: a scrollable strip of slides rather than a dead first frame.
 *
 * It keeps moving on its own. The first cut of this got that wrong in two ways
 * worth remembering: a mouse resting anywhere over a hero this big paused it, so
 * on a desktop it looked static, and one touch — including the touch that
 * scrolls the page past it — stopped the rotation for good. Both were meant as
 * courtesy and read as broken.
 *
 * So the only things that stop it are deliberate: the pause button, keyboard
 * focus landing inside (someone is reading or tabbing through), scrolling it out
 * of view, and prefers-reduced-motion. Swiping or pressing a dot only *defers*
 * the next move by GRACE_MS, so taking a look never costs the reader the
 * feature. The pause button is what satisfies WCAG 2.2.2 for everyone else.
 *
 * Focus moving into an off-screen slide's button scrolls that slide into view,
 * because that is what a scroll container does with focus — so tabbing walks the
 * hero, which is the behaviour you want anyway, and it pauses while it happens.
 */

interface SlideBase {
  /** stable key; for a product slide this is the slug */
  id: string;
  /** the small word in the top-left corner — "Featured", "New in", the line of business */
  label: string;
  /** the pill over the headline */
  chip: string;
  /** where the slide's button goes */
  href: string;
  cta: string;
  image: string;
}

export interface StorySlide extends SlideBase {
  kind: "story";
  heading: string;
  body: string;
  /** real alt text — this one is a photograph a reader would want described */
  alt: string;
  /** object-position for the photograph, e.g. "center 30%" */
  focus?: string;
  /**
   * Pin the photograph to the right of the frame on a wide screen, instead of
   * letting it bleed across the whole width.
   *
   * This exists for centred portraits, and it is not a nicety. The scrim is
   * heaviest at the left edge because that is where the copy sits — so a shot
   * whose subject is dead centre gets its subject crushed under the darkest
   * part of the wash, and the slide renders as a black rectangle with a
   * headline on it. /landing/hero-vr.webp is exactly that shot, and this is how
   * the old <Masthead> solved it before the two merged.
   *
   * The left band it leaves behind is not a seam: these shots are studio-black
   * at the edge, so they blend into the ground with nothing to see.
   *
   * Leave it off for a photograph with a wide scene, where full bleed is right.
   */
  pinRight?: boolean;
  /** a second, quieter door — the brand slide's "For business" */
  altHref?: string;
  altCta?: string;
}

export interface ProductSlide extends SlideBase {
  kind: "product";
  heading: string;
  /** one line of product copy, already ending in a full stop */
  body: string;
  /** formatted, tier-aware — the server does the pricing */
  price: string;
  /** e.g. " with your trade pricing"; empty on the retail tier */
  priceNote: string;
  multi: boolean;
}

export type HeroSlide = StorySlide | ProductSlide;

const AUTO_MS = 6800;
/** how long a manual move holds the rotation off before it picks up again */
const GRACE_MS = 11000;

/**
 * How to travel to a slide. Smooth is the point of the thing, but a browser
 * only animates a scroll while it is painting frames: in a background tab — or
 * an embedded view that reports itself hidden — a smooth scrollTo simply never
 * arrives, and a dot press would look broken. Jump instead when nobody can see
 * the movement anyway, and when the reader has asked for less of it.
 */
const behavior = (): ScrollBehavior =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden ? "auto" : "smooth";

const rotates = () => !window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const Chevron = ({ back = false }: { back?: boolean }) => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" aria-hidden>
    <path d={back ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
  </svg>
);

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

/**
 * `ownsHeading` is true when the carousel is the top of the page and its first
 * slide should carry the <h1> — which, now that the masthead has folded into
 * it, is the normal case.
 */
export default function HeroCarousel({ slides, ownsHeading = true }: { slides: HeroSlide[]; ownsHeading?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  /** the same number, readable from listeners that must not re-subscribe */
  const at = useRef(0);
  /** something inside the hero has keyboard focus */
  const [focused, setFocused] = useState(false);
  /** the pause button — the only way to stop it for good */
  const [held, setHeld] = useState(false);
  /** counts manual moves; any bump restarts the grace period, zero means idle */
  const [deferred, setDeferred] = useState(0);
  const [inView, setInView] = useState(true);

  const count = slides.length;

  const goTo = useCallback((i: number) => {
    const el = track.current;
    if (!el) return;
    const next = ((i % el.children.length) + el.children.length) % el.children.length;
    // Animate a step to the neighbouring slide; jump anything longer. The move
    // that matters here is the wrap from the last slide back to the first —
    // sliding that one would drag the whole strip backwards past every slide.
    const far = Math.abs(next - at.current) > 1;
    el.scrollTo({ left: next * el.clientWidth, behavior: far ? "auto" : behavior() });
    // don't wait for the scroll event to light the right dot: it arrives on the
    // next painted frame, and a browser that isn't painting never sends it at
    // all. A drag corrects this from the scroll position either way.
    at.current = next;
    setIndex(next);
  }, []);

  /** a control was used: move there, and hold the rotation off for a while */
  const drive = (i: number) => {
    setDeferred((n) => n + 1);
    goTo(i);
  };

  // which slide is showing is derived from where the strip actually sits, so
  // dragging and the dots can never disagree
  const sync = useCallback(() => {
    const el = track.current;
    // a collapsed container — a hidden ancestor, a pane with no width yet —
    // would divide by zero and leave every dot dark on a NaN index
    if (!el || !el.clientWidth) return;
    at.current = Math.round(el.scrollLeft / el.clientWidth);
    setIndex(at.current);
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    // a browser restores a scroll container's position across a reload, and it
    // does it before React knows anything — so read reality once on mount
    // rather than assuming the strip starts on the first slide
    sync();
    // scrolled past the hero: stop rotating something nobody is looking at.
    // (Deliberately not gated on document.hidden as well — a hidden document
    // paints nothing, so rotation there is free and invisible either way, while
    // some embedded webviews report themselves hidden when they are in plain
    // sight, and gating on it freezes the hero for a reader watching it.)
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.4 });
    io.observe(el);
    // a resize changes what one slide's width means; re-anchor on the slide the
    // reader was on instead of leaving the strip parked between two
    const onResize = () => el.scrollTo({ left: at.current * el.clientWidth, behavior: "auto" });
    window.addEventListener("resize", onResize);
    return () => {
      io.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [sync]);

  useEffect(() => {
    if (count < 2 || held || focused || !inView || !rotates()) return;
    const t = setTimeout(
      () => {
        setDeferred(0);
        goTo(index + 1);
      },
      deferred ? GRACE_MS : AUTO_MS
    );
    return () => clearTimeout(t);
  }, [count, held, focused, inView, index, deferred, goTo]);

  return (
    <section
      // A snap stop like every other section of the home page. The horizontal
      // scroll-snap on the slide track below is a different axis and the two
      // do not interfere.
      className="relative isolate snap-start bg-ink-deep text-white"
      aria-roledescription="carousel"
      aria-label="Featured at E-MARK"
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={() => setFocused(false)}
      // a swipe defers the next move; it does not end the rotation, and the
      // touch that merely scrolls the page past the hero costs nothing
      onTouchStart={() => setDeferred((n) => n + 1)}
    >
      <div
        ref={track}
        onScroll={sync}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {slides.map((s, i) => {
          const Title = i === 0 && ownsHeading ? "h1" : "h2";
          return (
            <article
              key={s.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${count}: ${s.heading}`}
              className="relative isolate flex w-full flex-none snap-center flex-col justify-end overflow-hidden"
            >
              {s.kind === "story" ? (
                <>
                  <div className={`absolute inset-0 -z-10 ${s.pinRight ? "min-[861px]:left-[34%]" : ""}`}>
                    <Image
                      src={s.image}
                      alt={s.alt}
                      fill
                      priority={i === 0}
                      sizes={s.pinRight ? "(max-width: 860px) 100vw, 66vw" : "100vw"}
                      className="object-cover"
                      style={{ objectPosition: s.focus ?? "center 30%" }}
                    />
                  </div>
                  {/* Weighted to the copy: up the frame on a phone, where the
                      type stacks below the subject, and in from the left on a
                      wide screen, where it sits beside them. A flat wash would
                      only dull the photograph for no legibility gained. */}
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(6,8,12,0.95)_0%,rgba(6,8,12,0.6)_45%,rgba(6,8,12,0.15)_100%)] min-[861px]:bg-[linear-gradient(100deg,rgba(6,8,12,0.94)_0%,rgba(6,8,12,0.82)_38%,rgba(6,8,12,0.35)_68%,rgba(6,8,12,0.15)_100%)]"
                  />
                </>
              ) : (
                <>
                  {/* Deep, near-black field. Flat — one colour, no mesh and no
                      blobs; the product is the thing with the colour on it. */}
                  <span aria-hidden className="absolute inset-0 -z-10 bg-ink-deep" />
                  {/* The cut-out, large and bleeding off the right edge. It is
                      decorative here — the headline names the product — so it
                      takes an empty alt rather than repeating it to a screen
                      reader.

                      Boxed into the right of the frame rather than filling it:
                      a full-width `contain` centres the product, which on a
                      wide screen puts a phone straight through the middle of
                      the headline. On a phone the copy stacks over it instead,
                      so there it does fill, and drops back in opacity to keep
                      the type legible. */}
                  <div className="absolute inset-0 -z-10 min-[861px]:left-[46%]">
                    <Image
                      src={s.image}
                      alt=""
                      aria-hidden
                      fill
                      priority={i === 0}
                      sizes="(max-width: 860px) 100vw, 54vw"
                      className="object-contain object-[center_82%] p-10 opacity-65 min-[861px]:object-center min-[861px]:p-12 min-[861px]:opacity-100"
                    />
                  </div>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_top,rgba(8,11,18,0.96)_0%,rgba(8,11,18,0.7)_40%,transparent_100%)] min-[861px]:bg-[linear-gradient(100deg,rgba(8,11,18,0.96)_0%,rgba(8,11,18,0.8)_42%,transparent_72%)]"
                  />
                </>
              )}

              {/* A full screen, like every other section — but `dvh`, and with
                  the padding sized so the whole slide (label, headline,
                  buttons, dots) clears both the sticky header at the top and
                  the dots at the bottom. An earlier cut used 88vh and pushed
                  the slide's own buttons past the fold, which left the reader's
                  first sight of the shop as a headline with no way out of it. */}
              <div className="mx-auto flex min-h-[calc(100dvh-var(--strip-h))] w-full max-w-[1180px] flex-col justify-end px-6 pt-24 pb-28 min-[861px]:justify-center min-[861px]:pb-32">
                {/* the corner label — the sequence's own signposting, so a
                    reader watching the artwork still sees it move */}
                <span className="absolute top-20 left-6 text-[15px] font-semibold text-white/80 min-[861px]:top-24 min-[861px]:left-[max(24px,calc(50vw-566px))] min-[861px]:text-[19px]">
                  {s.label}
                </span>

                {/* Two measures, not one: the headline wants a short line so it
                    breaks into two or three big ones, the body wants a long
                    one so it doesn't. Constraining the whole block to the
                    headline's width turned every sub-line into three ragged
                    fragments. */}
                <div className="max-w-[42ch]">
                  <span className="chip chip-glass">{s.chip}</span>
                  <Title className="mt-4 max-w-[13ch] text-[clamp(36px,6vw,72px)] leading-[0.99] font-bold tracking-[-0.042em] text-balance">
                    {s.heading}
                  </Title>
                  <p className="mt-4 text-[clamp(15px,1.9vw,21px)] leading-snug text-white/75">
                    {s.body}
                  </p>

                  {s.kind === "product" && (
                    <p className="tnum mt-5 text-[15px] text-white/70">
                      {s.multi ? "From " : ""}
                      <b className="font-semibold text-white">{s.price}</b>
                      {s.priceNote}
                    </p>
                  )}

                  <div className="mt-8 flex flex-wrap gap-3">
                    <AppLink
                      href={s.href}
                      className="btn group bg-white text-ink hover:-translate-y-0.5 hover:shadow-[var(--shadow-pop)]"
                    >
                      {s.cta} {Arrow}
                    </AppLink>
                    {s.kind === "story" && s.altHref && (
                      <AppLink
                        href={s.altHref}
                        className="btn border border-white/45 text-white hover:-translate-y-0.5 hover:border-white hover:bg-white/10"
                      >
                        {s.altCta}
                      </AppLink>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      {count > 1 && (
        <>
          {/* Arrows are a desktop affordance; on a phone the strip is the
              control, and a thumb over the artwork is worse than nothing. */}
          {(["back", "next"] as const).map((dir) => (
            <button
              key={dir}
              type="button"
              onClick={() => drive(index + (dir === "back" ? -1 : 1))}
              aria-label={dir === "back" ? "Previous slide" : "Next slide"}
              className={`absolute top-1/2 hidden -translate-y-1/2 place-items-center rounded-full border border-white/25 bg-white/10 p-3 text-white backdrop-blur transition-transform duration-200 [transition-timing-function:var(--ease-emark)] hover:scale-105 hover:bg-white/20 min-[861px]:grid ${
                dir === "back" ? "left-5" : "right-5"
              }`}
            >
              <Chevron back={dir === "back"} />
            </button>
          ))}

          <div className="absolute inset-x-0 bottom-10 flex items-center justify-center gap-2 min-[861px]:justify-start min-[861px]:pl-[max(24px,calc(50vw-566px))]">
            {/* The rotation never stops on its own, so there has to be a way to
                stop it — this is that way, and the whole reason hover no longer
                pauses. Sits with the dots rather than floating on the artwork. */}
            <button
              type="button"
              onClick={() => setHeld((v) => !v)}
              aria-pressed={held}
              aria-label={held ? "Resume the slideshow" : "Pause the slideshow"}
              className="mr-0.5 grid h-9 w-9 place-items-center rounded-full text-white/60 transition-colors hover:bg-white/15 hover:text-white"
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                {held ? <path d="M7 4l13 8-13 8z" /> : <path d="M6 4h4v16H6zM14 4h4v16h-4z" />}
              </svg>
            </button>
            {/* The visible dot stays a dot; the button around it is 36px tall so
                a thumb can actually land on it. An 8px control is a nice mark
                and a poor target. */}
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                onClick={() => drive(i)}
                aria-label={`Show ${s.heading}`}
                aria-current={i === index}
                className="grid h-9 place-items-center px-1"
              >
                <span
                  className={`block h-[3px] rounded-full transition-all duration-300 [transition-timing-function:var(--ease-emark)] ${
                    i === index ? "w-9 bg-white" : "w-4 bg-white/35 hover:bg-white/60"
                  }`}
                />
              </button>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
