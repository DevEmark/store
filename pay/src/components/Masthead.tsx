"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * The bar at the top of every page — in two forms.
 *
 * On the marketing page it sells: the sections, and a way in. Once someone is
 * signed in and standing at a counter it gets out of the way, because "How they
 * pay" is a question for a merchant deciding, not for one with a customer
 * waiting. The till has its own bar underneath with the things that matter
 * there: which shop, which screen, and the way out.
 */

const APP_ROUTES = ["/till", "/today", "/setup", "/signin"];

export function Masthead() {
  const pathname = usePathname();
  const inApp = APP_ROUTES.some((r) => pathname.startsWith(r));

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-[1180px] items-center justify-between gap-6 px-6 py-4">
        <Link href={inApp ? "/till" : "/"} className="flex items-center gap-2.5">
          <span className="flex h-[30px] w-[76px] items-center justify-center rounded-full bg-brand text-[14px] font-extrabold tracking-[-0.02em] text-paper">
            E-MARK
          </span>
          <span className="text-[15px] font-bold tracking-[0.14em] text-ink">PAY</span>
        </Link>

        {!inApp && (
          <nav className="flex items-center gap-6 text-[14px] font-semibold text-ink-3">
            <Link href="/#tender" className="hidden transition hover:text-ink sm:block">
              How they pay
            </Link>
            <Link href="/#books" className="hidden transition hover:text-ink sm:block">
              With Books
            </Link>
            <Link href="/signin" className="btn btn-brand !px-5 !py-2.5 !text-[13.5px]">
              Open the till
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
