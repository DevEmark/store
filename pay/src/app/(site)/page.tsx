import Link from "next/link";
import { PayTerminal } from "@/components/PayTerminal";
import { PayApp } from "@/components/PayApp";
import { METHODS, WITH_BOOKS } from "@/lib/methods";

/**
 * E-MARK Pay — the product page.
 *
 * Pay is the payments half of a merchant OS whose other half, Books, is already
 * running shops. So this page sells one thing: take the money, and the books do
 * themselves. Everything on it is written for a merchant deciding whether to
 * put this on their counter — not for anyone inside E-MARK.
 */
export default function Home() {
  return (
    <div>
      {/* ------------------------------------------------------------- hero */}
      <section className="relative overflow-hidden border-b border-line">
        <span className="blob -top-40 -left-24 h-[520px] w-[520px] bg-brand opacity-[0.07]" />
        <span className="blob -right-32 -bottom-32 h-[520px] w-[520px] bg-brand-light opacity-[0.09]" />

        <div className="relative mx-auto grid max-w-[1180px] items-center gap-16 px-6 py-20 md:grid-cols-[1.05fr_0.95fr] md:py-24">
          <div>
            <span className="label">E-MARK Pay</span>
            <h1 className="mt-4 max-w-[13ch] text-[46px] leading-[1.0] font-extrabold tracking-[-0.045em] md:text-[72px]">
              Take the money. <span className="text-brand">The books do themselves.</span>
            </h1>
            <p className="mt-7 max-w-[52ch] text-[17.5px] leading-relaxed text-ink-2 md:text-[19px]">
              Mobile money, card and cash on one screen, in one total. Every sale lands in E-MARK
              Books as it happens — stock down, day&apos;s takings up, nothing retyped after
              closing.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="/signin" className="btn btn-brand">
                Open the till
              </Link>
              <Link href="#app" className="btn btn-ghost">
                See it take a payment
              </Link>
            </div>

            <ul className="mt-10 flex flex-wrap gap-x-7 gap-y-2 text-[14px] text-ink-3">
              <li>MTN and Airtel Money</li>
              <li>Card — tap, chip, swipe</li>
              <li>Cash on the same screen</li>
            </ul>
          </div>

          <div className="relative">
            <PayTerminal className="mx-auto w-full max-w-[320px] drop-shadow-[0_30px_60px_rgba(31,31,31,0.22)]" />
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------------- tender */}
      <section id="tender" className="scroll-mt-20">
        <div className="mx-auto max-w-[1180px] px-6 py-20">
          <span className="label">Every way they pay</span>
          <h2 className="mt-3 max-w-[20ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[46px]">
            One screen for all of it.
          </h2>
          <p className="mt-5 max-w-[58ch] text-[16px] leading-relaxed text-ink-2">
            A customer walks in with whatever they have. The merchant should not have to think about
            which drawer, which phone, or which ledger it goes in.
          </p>

          <dl className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {METHODS.map((m) => (
              <div key={m.id} className="border-t-2 border-ink pt-5">
                <dt className="text-[21px] font-bold tracking-[-0.02em]">{m.name}</dt>
                <dd className="mt-3 max-w-[46ch] text-[15.5px] leading-relaxed text-ink-2">
                  {m.blurb}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* -------------------------------------------------------------- app */}
      <section id="app" className="scroll-mt-20 border-y border-line bg-paper-2">
        <div className="mx-auto grid max-w-[1180px] items-center gap-16 px-6 py-20 lg:grid-cols-[1fr_380px]">
          <div>
            <span className="label">Three taps</span>
            <h2 className="mt-3 max-w-[18ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[46px]">
              Type the amount. Take the payment.
            </h2>
            <p className="mt-5 max-w-[54ch] text-[16.5px] leading-relaxed text-ink-2">
              That is the whole app. It runs on the phone in the merchant&apos;s pocket, so a shop
              can start taking mobile money today and add the reader when card volume justifies it.
            </p>

            <ol className="mt-10 border-t border-line">
              {STEPS.map((s, i) => (
                <li
                  key={s.title}
                  className="grid grid-cols-[3rem_1fr] gap-x-6 border-b border-line py-6"
                >
                  <span className="tnum text-[15px] font-bold text-brand">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="text-[19px] font-bold tracking-[-0.02em]">{s.title}</h3>
                    <p className="mt-2 max-w-[54ch] text-[15px] leading-relaxed text-ink-2">
                      {s.body}
                    </p>
                  </div>
                </li>
              ))}
            </ol>

            <p className="mt-8 text-[14px] text-ink-3">
              Tap through it — it is the real screen, running here in the page.
            </p>
          </div>

          <div className="lg:sticky lg:top-24">
            <PayApp />
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ books */}
      <section id="books" className="scroll-mt-20">
        <div className="mx-auto max-w-[1180px] px-6 py-20">
          <span className="label">Pay + Books</span>
          <h2 className="mt-3 max-w-[24ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[46px]">
            The payment is the paperwork.
          </h2>
          <p className="mt-5 max-w-[62ch] text-[16.5px] leading-relaxed text-ink-2">
            E-MARK Books already runs the shop — products, stock, customers, expenses, the day&apos;s
            numbers. Pay is the counter it was missing. A card machine hands you a slip; this hands
            you a closed book.
          </p>

          <div className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-2">
            {WITH_BOOKS.map((w) => (
              <div key={w.title} className="border-t-2 border-ink pt-5">
                <h3 className="text-[20px] font-bold tracking-[-0.02em]">{w.title}</h3>
                <p className="mt-3 max-w-[48ch] text-[15.5px] leading-relaxed text-ink-2">
                  {w.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ------------------------------------------------------------ start */}
      <section id="start" className="scroll-mt-20 border-t border-line bg-brand-wash">
        <div className="mx-auto max-w-[1180px] px-6 py-24">
          <div className="grid items-start gap-14 md:grid-cols-[1.1fr_0.9fr]">
            <div>
              <h2 className="max-w-[16ch] text-[34px] leading-[1.05] font-extrabold tracking-[-0.04em] md:text-[52px]">
                Put it on your counter.
              </h2>
              <p className="mt-6 max-w-[52ch] text-[16.5px] leading-relaxed text-ink-2">
                Start on the phone you already have. Add the reader when you want to take cards.
                E-MARK sets the shop up, moves your product list across, and trains whoever stands at
                the till.
              </p>
              <div className="mt-9 flex flex-wrap gap-3">
                <Link href="/signin" className="btn btn-brand">
                  Open the till
                </Link>
                <a href="https://emark-books.vercel.app" className="btn btn-ghost">
                  See E-MARK Books
                </a>
              </div>
            </div>

            {/* The honest column. Rates and the reader are not set, and a merchant
                finding that out after signing is worse than reading it here. */}
            <dl className="border-t border-brand/20">
              {OPEN.map((o) => (
                <div key={o.q} className="border-b border-brand/20 py-5">
                  <dt className="text-[16px] font-bold tracking-[-0.015em]">{o.q}</dt>
                  <dd className="mt-2 text-[14.5px] leading-relaxed text-ink-2">{o.a}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ data -- */

const STEPS = [
  {
    title: "Type the amount",
    body: "Or tap the products if the shop is ringing up items. Either way the merchant is looking at one number.",
  },
  {
    title: "Pick how they are paying",
    body: "MTN, Airtel, Zamtel, card or cash. Mobile money goes to the customer's own phone, so nothing is read out across a counter and nothing goes to the wrong till.",
  },
  {
    title: "Done — and recorded",
    body: "The customer gets a receipt, and the sale is already in Books with the stock adjusted.",
  },
];

const OPEN = [
  {
    q: "What does it cost?",
    a: "Rates per transaction are still being set with the mobile-money and card providers, so E-MARK is not publishing a number it would have to change. Ask and you will get the current one.",
  },
  {
    q: "When can I have the reader?",
    a: "The card reader is in design. Mobile money and cash need no hardware at all — that is where a shop starts.",
  },
  {
    q: "Where is my money held?",
    a: "Settlement runs through a licensed provider into the merchant's own account. E-MARK does not hold merchant funds.",
  },
];
