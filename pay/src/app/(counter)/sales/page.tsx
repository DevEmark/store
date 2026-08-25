import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { methodLabel, recentSales } from "@/lib/shop";
import { formatKwacha } from "@/lib/money";

export const metadata: Metadata = { title: "Sales", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

/**
 * Every sale, newest first.
 *
 * Grouped by day rather than paged, because the question a merchant brings to
 * this screen is nearly always "what happened on Saturday" — and because a
 * running total per day is the thing they would otherwise work out on paper.
 */
export default async function SalesPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  const counter = await currentStore(session.accessToken);
  if (!counter) redirect("/setup");

  const sales = await recentSales(session.accessToken, counter.store.id, 100);

  const days = new Map<string, typeof sales>();
  for (const sale of sales) {
    const day = new Date(sale.createdAt).toDateString();
    days.set(day, [...(days.get(day) ?? []), sale]);
  }

  return (
    <div className="mx-auto max-w-[820px] px-5 py-7 lg:px-8">
      <h1 className="text-[26px] leading-tight font-extrabold tracking-[-0.03em]">Sales</h1>
      <p className="mt-1 text-[14px] text-ink-3">
        The last {sales.length} recorded at {counter.store.name}
      </p>

      {sales.length === 0 ? (
        <p className="mt-8 max-w-[52ch] text-[15px] leading-relaxed text-ink-3">
          No sales yet. Every payment you take lands here, and in Books, the moment it is recorded.
        </p>
      ) : (
        [...days.entries()].map(([day, rows]) => (
          <section key={day} className="mt-8">
            <div className="flex items-baseline justify-between border-b border-line pb-2">
              <span className="label">{dayLabel(day)}</span>
              <span className="tnum text-[13.5px] font-bold text-ink-2">
                {formatKwacha(rows.reduce((n, r) => n + r.total, 0))}
              </span>
            </div>
            <ul className="divide-y divide-line">
              {rows.map((s) => (
                <li key={s.id}>
                  <Link
                    href={`/sales/${s.id}`}
                    className="flex items-center gap-4 py-3.5 transition hover:opacity-70"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] leading-tight font-semibold">
                        {s.customerName || "Walk-in"}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2.5 text-[12.5px] text-ink-3">
                        <span className="tnum">{clock(s.createdAt)}</span>
                        {s.method && <span>{methodLabel(s.method)}</span>}
                        <span className="tnum">{s.number}</span>
                      </div>
                    </div>
                    {s.paymentStatus !== "paid" && (
                      <span className="shrink-0 text-[11.5px] font-bold tracking-[0.05em] text-mango uppercase">
                        {s.paymentStatus}
                      </span>
                    )}
                    <span className="tnum shrink-0 text-[15.5px] font-bold">
                      {formatKwacha(s.total)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function dayLabel(day: string): string {
  const date = new Date(day);
  const today = new Date().toDateString();
  const yesterday = new Date(Date.now() - 86_400_000).toDateString();
  if (day === today) return "Today";
  if (day === yesterday) return "Yesterday";
  return date.toLocaleDateString("en-ZM", { weekday: "short", day: "numeric", month: "long" });
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-ZM", { hour: "2-digit", minute: "2-digit" });
}
