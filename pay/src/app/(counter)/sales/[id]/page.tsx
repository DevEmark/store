import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { methodLabel, receipt } from "@/lib/shop";
import { formatKwacha } from "@/lib/money";

export const metadata: Metadata = { title: "Sale", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

/**
 * One sale, as a receipt.
 *
 * Drawn like the paper it replaces, because that is the thing both sides of the
 * counter already know how to read — and because a merchant showing this to a
 * customer who disputes a charge should not have to explain a dashboard.
 *
 * RLS is what decides whether this sale is visible; a sale belonging to another
 * merchant's shop simply comes back empty, which is a 404 here.
 */
export default async function SalePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const session = await getSession();
  if (!session) redirect("/signin");

  const counter = await currentStore(session.accessToken);
  if (!counter) redirect("/setup");

  const found = await receipt(session.accessToken, id);
  if (!found) notFound();

  const { sale, lines, payments, subtotal, tax } = found;
  const owing = sale.total - sale.amountPaid;

  return (
    <div className="mx-auto max-w-[460px] px-5 py-7">
      <Link href="/sales" className="text-[14px] font-semibold text-ink-3 transition hover:text-ink">
        ← All sales
      </Link>

      <article className="mt-5 rounded-3xl border border-line bg-paper p-6 shadow-card">
        <header className="border-b border-dashed border-line pb-5 text-center">
          <div className="text-[15px] font-extrabold tracking-[-0.02em]">{counter.store.name}</div>
          {counter.store.city && (
            <div className="text-[12.5px] text-ink-3">{counter.store.city}</div>
          )}
          <div className="tnum mt-3 text-[12.5px] text-ink-3">
            {new Date(sale.createdAt).toLocaleString("en-ZM", {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </div>
          <div className="tnum text-[12.5px] text-ink-3">Sale {sale.number}</div>
        </header>

        {lines.length > 0 ? (
          <ul className="divide-y divide-line py-2">
            {lines.map((line, i) => (
              <li key={`${line.name}-${i}`} className="flex items-baseline gap-3 py-2.5">
                <span className="tnum w-7 shrink-0 text-[13px] text-ink-3">×{line.quantity}</span>
                <span className="min-w-0 flex-1 text-[14.5px] font-semibold">{line.name}</span>
                <span className="tnum text-[14.5px]">{formatKwacha(line.total)}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-5 text-center text-[13.5px] text-ink-3">
            The line detail for this sale lives in Books.
          </p>
        )}

        <div className="border-t border-dashed border-line pt-4">
          {tax > 0 && (
            <>
              <Line label="Subtotal" value={formatKwacha(subtotal)} />
              <Line label="VAT (included)" value={formatKwacha(tax)} muted />
            </>
          )}
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-[15px] font-bold">Total</span>
            <span className="tnum text-[26px] leading-none font-extrabold tracking-[-0.03em]">
              {formatKwacha(sale.total)}
            </span>
          </div>
        </div>

        <div className="mt-5 border-t border-dashed border-line pt-4">
          {payments.length === 0 ? (
            <Line label="Payment" value="—" muted />
          ) : (
            payments.map((p, i) => (
              <Line
                key={`${p.method}-${i}`}
                label={methodLabel(p.method)}
                value={formatKwacha(p.amount)}
              />
            ))
          )}
          {owing > 0 && (
            <div className="mt-3 rounded-xl border border-mango/30 bg-paper-2 px-4 py-2.5 text-[13px] font-semibold text-mango">
              {formatKwacha(owing)} still owing on this sale.
            </div>
          )}
        </div>

        {sale.customerName && (
          <p className="mt-5 border-t border-dashed border-line pt-4 text-center text-[13px] text-ink-3">
            {sale.customerName}
          </p>
        )}
      </article>

      <p className="mt-5 text-center text-[12.5px] leading-relaxed text-ink-3">
        Recorded in E-MARK Books. Refunds and edits are done there, so a till at a busy counter can
        never quietly rewrite a settled sale.
      </p>
    </div>
  );
}

function Line({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className="flex items-baseline justify-between py-1">
      <span className={`text-[13.5px] ${muted ? "text-ink-3" : "text-ink-2"}`}>{label}</span>
      <span className="tnum text-[14px] font-semibold">{value}</span>
    </div>
  );
}
