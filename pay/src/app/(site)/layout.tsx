import { Masthead } from "@/components/Masthead";

/**
 * The public side: the product page and the two doors into it.
 *
 * It keeps the marketing chrome — masthead, footer, the links out to Books and
 * the Store. The counter has none of that on purpose; see `(counter)/layout`.
 */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Masthead />
      <main className="flex-1">{children}</main>
      <Footer />
    </>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line bg-paper-2">
      <div className="mx-auto flex max-w-[1180px] flex-wrap items-center justify-between gap-6 px-6 py-10 text-[13.5px] text-ink-3">
        <p>E-MARK Zambia · Lusaka</p>
        <nav className="flex flex-wrap gap-6">
          <a href="https://emark-books.vercel.app" className="transition hover:text-ink">
            E-MARK Books
          </a>
          <a href="https://emarkzm.com" className="transition hover:text-ink">
            E-MARK Store
          </a>
          <a href="mailto:pay@emarkzm.com" className="transition hover:text-ink">
            pay@emarkzm.com
          </a>
        </nav>
      </div>
    </footer>
  );
}
