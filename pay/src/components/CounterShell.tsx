"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/app/actions";
import { StoreSwitcher } from "@/components/StoreSwitcher";
import type { Store } from "@/lib/shop";

/**
 * The counter's chrome.
 *
 * Square's arrangement, and it is the right one: a standing rail on a desktop
 * screen, a thumb bar at the bottom of a phone, and Checkout reachable from
 * both without a menu in between. A till is used with one hand while the other
 * is holding a customer's phone, so nothing here is ever more than one tap
 * from the screen that takes money.
 *
 * The words are plain — Home, Checkout, Items, Sales. A cashier hired this
 * morning should be able to read the rail and know what each screen does.
 */

const NAV = [
  { href: "/today", label: "Home", glyph: Home },
  { href: "/till", label: "Checkout", glyph: Checkout },
  { href: "/items", label: "Items", glyph: Items },
  { href: "/sales", label: "Sales", glyph: Sales },
];

export function CounterShell({
  store,
  all,
  children,
}: {
  store: Store;
  all: Store[];
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const on = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      {/* ── the rail: desktop ─────────────────────────────────────────────── */}
      <aside className="hidden w-[232px] shrink-0 border-r border-line bg-paper-2 lg:flex lg:flex-col">
        <div className="px-6 py-6">
          <Link href="/till" className="flex items-center gap-2">
            <span className="flex h-[26px] w-[66px] items-center justify-center rounded-full bg-brand text-[12px] font-extrabold tracking-[-0.02em] text-paper">
              E-MARK
            </span>
            <span className="text-[13px] font-bold tracking-[0.14em]">PAY</span>
          </Link>
        </div>

        <nav className="flex flex-col gap-1 px-3">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              aria-current={on(n.href) ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14.5px] font-semibold transition ${
                on(n.href)
                  ? "bg-brand text-paper"
                  : "text-ink-2 hover:bg-paper-3 hover:text-ink"
              }`}
            >
              <n.glyph />
              {n.label}
            </Link>
          ))}
        </nav>

        <div className="mt-auto border-t border-line px-5 py-5">
          <div className="truncate text-[14px] leading-tight font-bold">{store.name}</div>
          <div className="text-[12px] text-ink-3">
            {store.city ? `${store.city} · ` : ""}
            {store.role}
          </div>
          {all.length > 1 && (
            <div className="mt-3">
              <StoreSwitcher store={store} all={all} />
            </div>
          )}
          <form action={signOut}>
            <button className="mt-3 text-[13px] font-semibold text-ink-3 transition hover:text-ink">
              Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* ── the bar: phone ────────────────────────────────────────────────── */}
      <header className="flex items-center justify-between gap-3 border-b border-line px-5 py-3.5 lg:hidden">
        <div className="min-w-0">
          <div className="truncate text-[15.5px] leading-tight font-extrabold tracking-[-0.02em]">
            {store.name}
          </div>
          <div className="text-[11.5px] text-ink-3">{store.city ?? store.role}</div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {all.length > 1 && <StoreSwitcher store={store} all={all} />}
          <form action={signOut}>
            <button className="text-[13px] font-semibold text-ink-3">Sign out</button>
          </form>
        </div>
      </header>

      {/* Padded at the foot so the thumb bar never covers the last row. */}
      <main className="flex-1 pb-24 lg:pb-0">{children}</main>

      <nav className="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-paper/95 backdrop-blur lg:hidden">
        {NAV.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={on(n.href) ? "page" : undefined}
            className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[11px] font-bold transition ${
              on(n.href) ? "text-brand" : "text-ink-3"
            }`}
          >
            <n.glyph />
            {n.label}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/* ── the glyphs ─────────────────────────────────────────────────────────────
   Drawn rather than imported: four line icons do not justify a dependency, and
   at this size they need to be legible on a cheap screen in daylight. They
   label a word that is already there, so each one is hidden from screen
   readers. ------------------------------------------------------------------ */

const svg = {
  width: 19,
  height: 19,
  viewBox: "0 0 20 20",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  "aria-hidden": true,
};

function Home() {
  return (
    <svg {...svg}>
      <path d="M3 8.5 10 3l7 5.5V16a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8.5Z" />
      <path d="M8 17v-5h4v5" />
    </svg>
  );
}

function Checkout() {
  return (
    <svg {...svg}>
      <rect x="3" y="3" width="14" height="14" rx="2.5" />
      <path d="M7 7h2M11 7h2M7 10h2M11 10h2M7 13h6" />
    </svg>
  );
}

function Items() {
  return (
    <svg {...svg}>
      <path d="M3 6.5 10 3l7 3.5-7 3.5-7-3.5Z" />
      <path d="M3 10.5 10 14l7-3.5M3 14 10 17.5 17 14" />
    </svg>
  );
}

function Sales() {
  return (
    <svg {...svg}>
      <path d="M3 15.5 7.5 10l3.5 3L17 5.5" />
      <path d="M13 5.5h4v4" />
    </svg>
  );
}
