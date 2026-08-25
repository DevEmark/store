"use client";

import { useEffect } from "react";

/**
 * Turns scroll snapping on for the page that renders it, and — the part that
 * matters — off again for every page that doesn't.
 *
 * Snapping is a property of the scroll container, and the scroll container is
 * <html>, which lives in the root layout and is shared by the whole site. It
 * cannot be set from the home page's own markup. So it goes on as an attribute
 * here and comes off in the effect's cleanup, which React runs when the home
 * page unmounts on navigation.
 *
 * That cleanup is not a nicety. Without it, clicking into a product page would
 * leave the shop, checkout and every article page snapping to arbitrary element
 * boundaries — content that is a genuine document, where snapping is actively
 * hostile. The failure would also be invisible on the page that caused it.
 *
 * The rules themselves are in globals.css under `html[data-snap]`, including
 * the mobile/desktop split and the reduced-motion opt-out.
 */
export default function SnapScroll() {
  useEffect(() => {
    document.documentElement.setAttribute("data-snap", "");
    return () => document.documentElement.removeAttribute("data-snap");
  }, []);
  return null;
}
