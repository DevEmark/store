"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ComponentProps } from "react";

/**
 * A <Link> that tells the page transition which way it is going.
 *
 * Direction is not something Next can infer — `transitionTypes` is a prop you
 * set — so rather than hand-tagging every link on the site, this works it out
 * from the two paths. The rule is depth, and it is deliberately crude:
 *
 *   /                    → /category/phones          forward (0 → 2)
 *   /category/phones     → /product/iphone-17        forward (2 → 2, but a
 *                                                    different branch — see
 *                                                    below)
 *   /product/iphone-17   → /category/phones          back
 *
 * Segment count decides it, and a tie goes to forward: moving sideways between
 * two pages at the same depth (phones → computers, or a card on a category page
 * → the product) is browsing on, not backing out, and that is what the reader
 * feels. A genuine "back out" almost always climbs — the breadcrumb, the logo,
 * "keep shopping" — and the shorter path catches every one of them.
 *
 * Same-path links get no type at all, so an anchor within a page doesn't fire a
 * whole-page slide. Neither do external or non-http hrefs, which never take a
 * client transition anyway.
 *
 * This is a drop-in for next/link: every other prop passes straight through. It
 * is used on the navigational surfaces where direction actually reads — the
 * chrome, the product grid, the home page. Anywhere still on plain next/link
 * simply gets the untyped crossfade, which is a fine thing to get.
 */
export default function AppLink({ href, ...rest }: ComponentProps<typeof Link>) {
  const here = usePathname();
  return <Link href={href} transitionTypes={direction(here, href)} {...rest} />;
}

/** exported for the unit-less sanity of being able to read it in isolation */
export function direction(from: string, href: ComponentProps<typeof Link>["href"]): string[] {
  // Object hrefs and absolute URLs: not worth parsing. An object href is always
  // an in-app route, but its shape varies enough that guessing wrong is likelier
  // than guessing right, and the untyped crossfade is the safe answer.
  if (typeof href !== "string" || !href.startsWith("/")) return [];
  const to = href.split(/[?#]/)[0];
  if (!to || to === from) return [];
  const depth = (p: string) => p.split("/").filter(Boolean).length;
  return depth(to) < depth(from) ? ["nav-back"] : ["nav-forward"];
}
