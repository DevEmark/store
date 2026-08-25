"use client";

import { ViewTransition } from "react";
import type { ReactNode } from "react";

/**
 * Wraps the page body so navigations animate instead of cutting.
 *
 * React only runs a <ViewTransition> when the update is a Transition — and in
 * the App Router every route change is one, so this needs no state of its own.
 * It sits inside <main> in the root layout, which means the header and footer
 * are outside it and hold still; see the `site-header` / `site-footer` rules in
 * globals.css.
 *
 * The three named animations map to what the reader actually did:
 *
 *   nav-forward   they went deeper — a category, a product, a checkout step
 *   nav-back      they came back out — a breadcrumb, a logo, a "keep shopping"
 *   page          everything else, including the browser's own back button
 *
 * The first two come from <AppLink>, which works the direction out from the two
 * URLs. `default: "page"` is what catches the rest: an untyped navigation still
 * crossfades, so nothing on the site is ever a hard swap, but it does not
 * pretend to know a direction it was not told. Browser-initiated back
 * navigations carry no type at all — that is a platform limitation, not an
 * oversight, and a wrong-way slide there would be worse than the crossfade.
 *
 * Shared elements (the product photograph flying from a card into the product
 * page) are *not* configured here. They are named at the two ends — see
 * <ProductMedia> — and the browser pairs them up on its own; this wrapper only
 * has to avoid animating over the top of them, which the `default` does.
 *
 * On a browser with no View Transitions API the children render exactly as they
 * would have, unanimated. Nothing here is load-bearing for content.
 */
export default function PageTransition({ children }: { children: ReactNode }) {
  return (
    <ViewTransition
      enter={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page" }}
      exit={{ "nav-forward": "nav-forward", "nav-back": "nav-back", default: "page" }}
      default="page"
    >
      {children}
    </ViewTransition>
  );
}
