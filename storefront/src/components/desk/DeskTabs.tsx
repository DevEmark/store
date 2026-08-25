"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The desk's rooms. A client component only because the current tab has to be
 * known from the URL — everything inside each tab renders on the server.
 *
 * Which tabs appear depends on the signed-in person's role, computed by the
 * layout and passed down. That is presentation, not security: each page and
 * every server action re-checks the capability itself, because a hidden tab is
 * only a hidden URL.
 */
const TABS: [href: string, label: string, needs: "desk" | "website" | "pricing" | "people"][] = [
  ["/desk", "Today", "desk"],
  ["/desk/content", "Website", "website"],
  ["/desk/catalog", "Products", "pricing"],
  ["/desk/people", "People", "people"],
  ["/desk/activity", "Activity", "desk"],
];

export default function DeskTabs({ allowed }: { allowed: string[] }) {
  const path = usePathname();

  return (
    <nav className="mx-auto flex max-w-[1100px] gap-1 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {TABS.filter(([, , needs]) => allowed.includes(needs)).map(([href, label]) => {
        // "/desk" is a prefix of every other tab, so it only matches exactly
        const active = href === "/desk" ? path === "/desk" : path.startsWith(href);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 border-b-2 px-3 py-3 text-[13.5px] font-semibold transition-colors ${
              active
                ? "border-brand text-brand"
                : "border-transparent text-ink-3 hover:text-ink"
            }`}
          >
            {label}
          </Link>
        );
      })}
      <Link
        href="/trade-desk"
        className="shrink-0 border-b-2 border-transparent px-3 py-3 text-[13.5px] font-semibold text-ink-3 transition-colors hover:text-ink"
      >
        Trade-ins ↗
      </Link>
    </nav>
  );
}
