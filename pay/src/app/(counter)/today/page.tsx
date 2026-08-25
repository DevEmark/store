import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { methodLabel, recentSales, stats, tenderSplit } from "@/lib/shop";
import { formatKwacha } from "@/lib/money";

export const metadata: Metadata = { title: "Home", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

/**
 * The day, in one number — and then in the numbers behind it.
 *
 * This is the half of the pitch the payment screen cannot show: mobile money,
 * card and cash arrive here as one total, from the same function the Books
 * dashboard reads, because it is the same ledger. The tender split sits second
 * because in Zambia the follow-up question is always "how much of that is in a
 * wallet rather than in the drawer".
 */
export default async function TodayPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  const counter = await currentStore(session.accessToken);
  if (!counter) redirect("/setup");

  const from = new Date();
  from.setHours(0, 0, 0, 0);

  const [today, sales, split] = await Promise.all([
    stats(session.accessToken, counter.store.id),
    recentSales(session.accessToken, counter.store.id, 8),
    tenderSplit(session.accessToken, counter.store.id, from.toISOString()),
  ]);

  const takenByTender = split.reduce((n, s) => n + s.amount, 0);

  return (
    <div className="mx-auto max-w-[1180px] px-5 py-7 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.03em]">Today</h1>
          <p className="mt-1 text-[14px] text-ink-3">
            {from.toLocaleDateString("en-ZM", { weekday: "long", day: "numeric", month: "long" })}
          </p>
        </div>
        <Link href="/till" className="btn btn-brand">
          Take a payment
        </Link>
      </div>

      <div className="mt-7 grid gap-4 sm:grid-cols-3">
        <Figure label="Taken today" value={formatKwacha(today.revenue)} big />
        <Figure label="Sales" value={String(today.orders)} />
        <Figure label="Items sold" value={String(today.itemsSold)} />
      </div>

      {split.length > 0 && (
        <section className="mt-8 border-t border-line py-8">
          <span className="label">How it came in</span>
          <div className="mt-4 flex h-2.5 gap-0.5 overflow-hidden rounded-full bg-paper-3">
            {split.map((s, i) => (
              <div
                key={s.method}
                title={`${methodLabel(s.method)} · ${formatKwacha(s.amount)}`}
                style={{ width: `${(s.amount / Math.max(1, takenByTender)) * 100}%` }}
                className={BAR[i % BAR.length]}
              />
            ))}
          </div>
          <ul className="mt-5 grid gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
            {split.map((s, i) => (
              <li key={s.method} className="flex items-baseline gap-2.5">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${BAR[i % BAR.length]}`} />
                <span className="text-[14px] font-semibold">{methodLabel(s.method)}</span>
                <span className="tnum ml-auto text-[14px] text-ink-2">{formatKwacha(s.amount)}</span>
                <span className="tnum w-8 text-right text-[12.5px] text-ink-3">×{s.count}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {today.top.length > 0 && (
        <section className="border-t border-line py-8">
          <span className="label">Moving today</span>
          <ul className="mt-4 divide-y divide-line">
            {today.top.map((t) => (
              <li key={t.name} className="flex items-baseline justify-between gap-4 py-3">
                <span className="text-[15px] font-semibold">{t.name}</span>
                <span className="tnum text-[14px] text-ink-2">
                  {t.qty} · {formatKwacha(t.revenue)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="border-t border-line py-8">
        <div className="flex items-baseline justify-between">
          <span className="label">Latest sales</span>
          <Link href="/sales" className="text-[13px] font-semibold text-brand hover:underline">
            All sales
          </Link>
        </div>
        {sales.length === 0 ? (
          <p className="mt-4 text-[15px] text-ink-3">
            Nothing yet. Take a payment and it appears here the moment it is recorded.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {sales.map((s) => (
              <li key={s.id}>
                <Link
                  href={`/sales/${s.id}`}
                  className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 py-3.5 transition hover:opacity-70"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="tnum text-[13px] text-ink-3">{s.number}</span>
                    <span className="text-[14.5px] font-semibold">{s.customerName || "Walk-in"}</span>
                    {s.method && (
                      <span className="text-[12.5px] text-ink-3">{methodLabel(s.method)}</span>
                    )}
                  </div>
                  <div className="flex items-baseline gap-3">
                    {s.paymentStatus !== "paid" && (
                      <span className="text-[12px] font-bold tracking-[0.05em] text-mango uppercase">
                        {s.paymentStatus}
                      </span>
                    )}
                    <span className="tnum text-[15.5px] font-bold">{formatKwacha(s.total)}</span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

/** The tender colours, as backgrounds — the same hues the checkout labels use. */
const BAR = ["bg-brand", "bg-mango", "bg-good", "bg-cyan", "bg-grape", "bg-lime", "bg-coral"];

function Figure({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-2xl border border-line bg-paper-2 px-5 py-6">
      <div className="label">{label}</div>
      <div
        className={`tnum mt-2 leading-none font-extrabold tracking-[-0.035em] ${
          big ? "text-[38px]" : "text-[30px]"
        }`}
      >
        {value}
      </div>
    </div>
  );
}
