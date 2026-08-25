"use client";

import { useEffect, useRef, useState } from "react";
import type { ElementType, ReactNode } from "react";

/**
 * Reveals its children as they scroll into view — the landing page's only
 * motion, and what pays for how plain the rest of it now is.
 *
 * Deliberately one-way: once a band has been shown it stays shown. Re-hiding on
 * the way back up means a reader who scrolls up to re-read something watches it
 * fade out from under them, which reads as a bug every time.
 *
 * ---- why nothing is hidden until the observer proves it works ----
 *
 * The obvious build — start at opacity 0, let an observer reveal you — has a
 * failure mode that costs you the whole page: if the callback never arrives,
 * every band below the fold stays invisible forever. And it does not arrive as
 * often as you would think. A browser only delivers intersection callbacks for
 * a document it is actually rendering, so a page opened in a background tab, or
 * in an embedded webview that reports itself hidden, can sit there fully laid
 * out and completely blank. (That is not hypothetical: it is exactly what the
 * preview pane did while this component was being written.)
 *
 * So the hidden state is not the starting state. It is applied only from inside
 * the observer's *first* callback — which is proof the browser is delivering
 * them. If that callback never comes, `hidden` is never set, `.reveal` is never
 * added, and the reader simply gets the page with no animation. The worst case
 * degrades to plain, which is the correct worst case for a shop.
 *
 * A timer would have worked too, but it guesses; this doesn't.
 *
 * The observer is disconnected once the element has been shown, so a long page
 * doesn't keep a dozen live observers for elements that can never change state
 * again.
 *
 * `index` staggers a row of siblings. Keep the multiplier small — this is a
 * shop, and a shopper should not wait on choreography to see a price.
 */
export default function Reveal({
  children,
  as: Tag = "div",
  index = 0,
  className = "",
}: {
  children: ReactNode;
  /** the element to render — `section` for a page band, `div` inside one */
  as?: ElementType;
  /** position among siblings; each step adds 70ms of delay */
  index?: number;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  /** set only from inside an observer callback — see the note above */
  const [hidden, setHidden] = useState(false);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;

    let first = true;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          // Already on screen — anything above the fold, or a deep link that
          // landed mid-page. Show it without ever having hidden it, so the top
          // of the page never blinks.
          setShown(true);
          io.disconnect();
          return;
        }
        // Below the fold, and the browser is delivering callbacks: safe to hide
        // and wait. Only on the first one — a later non-intersecting entry is
        // the element scrolling back off, which must not re-hide it.
        if (first) setHidden(true);
        first = false;
      },
      // fire a little before the band's top edge clears the bottom of the
      // viewport, so the movement finishes about when the reader gets there
      { rootMargin: "0px 0px -12% 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <Tag
      ref={ref}
      className={`${hidden ? "reveal" : ""} ${className}`.trim()}
      style={index ? ({ "--reveal-delay": `${index * 70}ms` } as React.CSSProperties) : undefined}
      {...(shown ? { "data-shown": "" } : {})}
    >
      {children}
    </Tag>
  );
}
