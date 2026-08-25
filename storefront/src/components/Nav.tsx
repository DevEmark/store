"use client";

import AppLink from "./AppLink";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useCart } from "./cart";
import { useSaved } from "./saved";
import Logo from "./Logo";

/**
 * Product categories first, then the other three lines of business.
 *
 * The `/category/enterprise` tile used to sit in this list labelled
 * "Enterprise". It no longer can: "Enterprise" now means the software
 * practice, and two different destinations cannot share a nav word. The
 * category is still reachable from /shop and the footer.
 */
const MENU = [
  { href: "/category/phones", label: "Phones" },
  { href: "/category/computers", label: "Computers" },
  { href: "/category/tablets", label: "Tablets" },
  { href: "/category/audio", label: "Audio" },
  { href: "/category/gaming", label: "Gaming" },
  { href: "/category/accessories", label: "Accessories" },
];

const LINES = [
  { href: "/business", label: "Business" },
  { href: "/enterprise", label: "Enterprise" },
  { href: "/books", label: "Books" },
  { href: "/help", label: "Support" },
];

export default function Nav({ signedInAs }: { signedInAs: string | null }) {
  const { count, setDrawerOpen, tier } = useCart();
  const { count: savedCount } = useSaved();
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [q, setQ] = useState("");
  const router = useRouter();

  const submitSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!q.trim()) return;
    setSearchOpen(false);
    setMenuOpen(false);
    router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  };

  return (
    <>
      {/* slim promo strip */}
      {tier === "trade" ? (
        // Keyed on the resolved tier, not merely on being signed in — a
        // signed-in shopper without an approved trade account pays retail.
        <div className="flex h-[var(--strip-h)] items-center justify-center overflow-hidden bg-paper-2 px-4 text-center text-[12px] text-ink-3">
          Trade pricing is active on every product.{" "}
          <AppLink href="/checkout?method=quote" className="font-semibold text-brand hover:underline">
            Need better on volume?
          </AppLink>
        </div>
      ) : (
        // The retail strip leads, because most people arriving here are
        // shopping for themselves. The business route is still one tap away —
        // and it says "business", not "trade", which to a retail shopper means
        // trade-in (a different thing entirely, see /trade-in).
        <div className="acc-grad acc-brand flex h-[var(--strip-h)] items-center justify-center overflow-hidden px-4 text-center text-[12px] font-medium text-white">
          <span className="inline-flex items-center justify-center gap-x-2.5 whitespace-nowrap">
            <span>Same-day delivery in Lusaka · 12-month international warranty</span>
            <span className="hidden opacity-40 min-[861px]:inline">|</span>
            <AppLink href="/business" className="hidden underline decoration-white/40 underline-offset-2 hover:decoration-white min-[861px]:inline">
              Buying for a business?
            </AppLink>
          </span>
        </div>
      )}

      {/* Light again, 2026-08-05. It went dark for half a day while the home
          page was an all-black ground; the CEO's note killed that, and a black
          bar over a white page is the seam it was meant to prevent, inverted.

          Named so the page can slide underneath it without the header sliding
          too — the reader needs one thing that does not move. */}
      <header
        style={{ viewTransitionName: "site-header" }}
        className="sticky top-0 z-[60] border-b border-line bg-white/80 backdrop-blur-xl [backdrop-filter:saturate(180%)_blur(20px)]"
      >
        <div className="mx-auto flex h-[52px] max-w-[1100px] items-center gap-4 px-6">
          <AppLink href="/" aria-label="E-MARK home" className="shrink-0 opacity-90 transition-opacity hover:opacity-100">
            <Logo width={82} priority />
          </AppLink>

          {/* desktop menu — light, sentence case, evenly spread */}
          <nav className="hidden flex-1 items-center justify-evenly min-[1025px]:flex" aria-label="Main">
            {MENU.map((m) => (
              <AppLink
                key={m.label}
                href={m.href}
                className="text-[12px] font-normal text-ink-2 transition-colors hover:text-ink"
              >
                {m.label}
              </AppLink>
            ))}
            <span aria-hidden className="h-3.5 w-px bg-line" />
            {LINES.map((m) => (
              <AppLink
                key={m.label}
                href={m.href}
                className="text-[12px] font-medium text-ink-2 transition-colors hover:text-brand"
              >
                {m.label}
              </AppLink>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-1 min-[1025px]:ml-0">
            <button
              aria-label="Search"
              onClick={() => setSearchOpen(!searchOpen)}
              className="grid h-8 w-8 place-items-center rounded-xs text-ink-2 transition-colors hover:text-ink"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="11" cy="11" r="7" />
                <path d="M21 21l-4-4" />
              </svg>
            </button>
            <AppLink
              href="/account/saved"
              aria-label={savedCount ? `Saved items, ${savedCount}` : "Saved items"}
              className="relative grid h-8 w-8 place-items-center rounded-xs text-ink-2 transition-colors hover:text-ink"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
                <path d="M12 20.2l-1.5-1.4C5.7 14.5 3 12 3 8.9 3 6.4 5 4.5 7.5 4.5c1.5 0 2.9.7 3.7 1.8l.8 1 .8-1c.8-1.1 2.2-1.8 3.7-1.8C19 4.5 21 6.4 21 8.9c0 3.1-2.7 5.6-7.5 9.9z" />
              </svg>
              <span
                className={`absolute top-0 right-0 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-pink px-1 text-[9.5px] font-bold text-white transition-transform duration-300 [transition-timing-function:var(--ease-emark)] ${
                  savedCount > 0 ? "scale-100" : "scale-0"
                }`}
              >
                {savedCount}
              </span>
            </AppLink>
            <button
              aria-label={`Cart, ${count} items`}
              onClick={() => setDrawerOpen(true)}
              className="relative grid h-8 w-8 place-items-center rounded-xs text-ink-2 transition-colors hover:text-ink"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <path d="M6 6h15l-1.5 9h-12z" />
                <circle cx="9" cy="20" r="1.3" />
                <circle cx="18" cy="20" r="1.3" />
                <path d="M6 6L5 3H2" />
              </svg>
              <span
                className={`absolute top-0 right-0 grid h-[15px] min-w-[15px] place-items-center rounded-full bg-brand px-1 text-[9.5px] font-bold text-white transition-transform duration-300 [transition-timing-function:var(--ease-emark)] ${
                  count > 0 ? "scale-100" : "scale-0"
                }`}
              >
                {count}
              </span>
            </button>
            <AppLink
              href={signedInAs ? "/account" : "/signin"}
              aria-label={signedInAs ? "My account" : "Sign in"}
              className="relative grid h-8 w-8 place-items-center rounded-xs text-ink-2 transition-colors hover:text-ink"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21a8 8 0 0 1 16 0" />
              </svg>
              {signedInAs && (
                <span className="absolute top-0.5 right-0.5 h-[7px] w-[7px] rounded-full border-2 border-white bg-good" />
              )}
            </AppLink>
            <button
              aria-label="Menu"
              onClick={() => setMenuOpen(!menuOpen)}
              className="grid h-8 w-8 place-items-center rounded-xs text-white/70 min-[1025px]:hidden"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 8h16M4 16h16" />}
              </svg>
            </button>
          </div>
        </div>

        {searchOpen && (
          <div className="border-t border-line bg-white">
            <form onSubmit={submitSearch} className="mx-auto flex max-w-[1100px] gap-2 px-6 py-3">
              <input
                autoFocus
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search iPhone, ProBook, JBL…"
                className="field"
                aria-label="Search products"
              />
              <button className="btn btn-brand py-0">Search</button>
            </form>
          </div>
        )}

        {menuOpen && (
          <nav className="border-t border-line bg-white min-[1025px]:hidden" aria-label="Mobile">
            <div className="mx-auto max-w-[1100px] px-6 py-2">
              {[...MENU, ...LINES, { href: "/about", label: "About E-MARK" }].map((m) => (
                <AppLink
                  key={m.label}
                  href={m.href}
                  onClick={() => setMenuOpen(false)}
                  className="block border-b border-line py-3 text-[15px] font-medium text-ink-2 last:border-0"
                >
                  {m.label}
                </AppLink>
              ))}
            </div>
          </nav>
        )}
      </header>
    </>
  );
}
