import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { isOps, opsConfigured } from "@/lib/ops";
import { kwacha, readMachine, trialBalance, flow, type Account } from "@/lib/machine";

export const metadata: Metadata = {
  title: "Ledger",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * The projected ledger.
 *
 * These are real balances over real rows — and they are computed here, at read
 * time, from a schema that has no ledger table. The page says so at the top
 * rather than in a footnote, because a trial balance shown to a CEO without
 * that caveat is a claim that the bookkeeping is done, and it is not.
 *
 * Gated like /machine: open in local development, ops-only when deployed.
 */
export default async function LedgerPage() {
  const open = process.env.NODE_ENV !== "production";
  if (!open) {
    const session = await getSession();
    if (!session || !(await opsConfigured()) || !(await isOps(session.email))) notFound();
  }

  const data = await readMachine();
  const tb = trialBalance(data);
  const f = flow(data);

  const groups: { kind: Account["kind"]; label: string }[] = [
    { kind: "asset", label: "Assets" },
    { kind: "liability", label: "Liabilities" },
    { kind: "equity", label: "Equity" },
    { kind: "income", label: "Income" },
    { kind: "expense", label: "Expenses" },
  ];

  return (
    <div className="mx-auto max-w-[900px] px-6 py-16 pb-28">
      <Link href="/machine" className="text-[14px] font-semibold text-brand hover:underline">
        ← The machine
      </Link>

      <h1 className="mt-6 text-[38px] leading-[1.05] font-extrabold tracking-[-0.04em] md:text-[52px]">
        Trial balance
      </h1>

      <p className="mt-6 max-w-[64ch] text-[16.5px] leading-relaxed text-ink-2">
        Every figure below came out of a row in the live Books database — {tb.sourceRows} of them:
        sales, the tenders against them, opening stock at cost, and recorded expenses.
      </p>

      <p className="mt-4 max-w-[64ch] rounded-sm border border-mango/40 bg-mango-wash px-4 py-3 text-[14.5px] leading-relaxed text-ink-2">
        <b className="text-mango">This ledger is projected, not stored.</b> The schema records
        commerce — a sale, its lines, its tenders — but has no ledger table, so these entries are
        derived when the page loads and vanish when it closes. Derived is not durable: it cannot be
        audited, and it cannot be lent against. Writing entries in the same transaction as the sale
        is the next piece of work, and it is what turns the transaction record into an asset.
      </p>

      {/* --------------------------------------------------------- headline */}
      <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-8 border-y border-line py-8 md:grid-cols-4">
        <Stat label="Total debits" value={kwacha(tb.debits)} />
        <Stat label="Total credits" value={kwacha(tb.credits)} />
        <Stat
          label="Difference"
          value={kwacha(Math.abs(tb.debits - tb.credits))}
          tone={tb.balanced ? "good" : "bad"}
        />
        <Stat
          label="Recorded vs settled"
          value={`${kwacha(f.recorded, { decimals: false })} / ${kwacha(f.settled, {
            decimals: false,
          })}`}
          tone={f.settled < f.recorded ? "warn" : "good"}
        />
      </dl>

      {tb.accounts.length === 0 ? (
        <p className="mt-12 text-[16px] leading-relaxed text-ink-3">
          No accounts yet — nothing has been recorded that would produce an entry. Ring a sale on{" "}
          <Link href="/till" className="font-semibold text-brand hover:underline">
            the till
          </Link>{" "}
          and it will appear here.
        </p>
      ) : (
        <div className="mt-12 overflow-x-auto">
          <table className="w-full min-w-[560px] border-collapse text-[15px]">
            <thead>
              <tr className="border-b-2 border-ink text-left">
                <th className="py-3 pr-4 text-[12px] font-bold tracking-[0.06em] text-ink-3 uppercase">
                  Account
                </th>
                <th className="py-3 pr-4 text-right text-[12px] font-bold tracking-[0.06em] text-ink-3 uppercase">
                  Debit
                </th>
                <th className="py-3 text-right text-[12px] font-bold tracking-[0.06em] text-ink-3 uppercase">
                  Credit
                </th>
              </tr>
            </thead>
            {groups.map((g) => {
              const accounts = tb.accounts.filter((a) => a.kind === g.kind);
              if (accounts.length === 0) return null;
              return (
                <tbody key={g.kind}>
                  <tr>
                    <td colSpan={3} className="pt-7 pb-2">
                      <span className="label text-ink-3">{g.label}</span>
                    </td>
                  </tr>
                  {accounts.map((a) => (
                    <tr key={a.code} className="border-b border-line">
                      <td className="py-3 pr-4">
                        <span className="tnum mr-3 text-[13px] text-ink-4">{a.code}</span>
                        {a.name}
                      </td>
                      <td className="tnum py-3 pr-4 text-right">
                        {a.debit ? kwacha(a.debit) : <span className="text-ink-4">—</span>}
                      </td>
                      <td className="tnum py-3 text-right">
                        {a.credit ? kwacha(a.credit) : <span className="text-ink-4">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              );
            })}
            <tfoot>
              <tr className="border-t-2 border-ink font-extrabold">
                <td className="py-4 pr-4">Total</td>
                <td className="tnum py-4 pr-4 text-right">{kwacha(tb.debits)}</td>
                <td className="tnum py-4 text-right">{kwacha(tb.credits)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* ----------------------------------------------------------- method */}
      <section className="mt-16 border-t border-line pt-10">
        <h2 className="text-[22px] font-extrabold tracking-[-0.03em]">How each entry is derived</h2>
        <p className="mt-3 max-w-[64ch] text-[15px] leading-relaxed text-ink-2">
          Nothing here is estimated. Each rule maps rows that exist onto the two sides of an entry.
        </p>
        <dl className="mt-8 space-y-5">
          {RULES.map((r) => (
            <div key={r.when} className="grid gap-x-8 gap-y-1 border-b border-line pb-5 md:grid-cols-[16rem_1fr]">
              <dt className="text-[15px] font-bold">{r.when}</dt>
              <dd className="text-[15px] leading-relaxed text-ink-2">{r.entry}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-8 max-w-[64ch] text-[14px] leading-relaxed text-ink-3">
          One rule is worth saying aloud: a payment row still marked{" "}
          <code className="font-mono text-[13px]">pending</code>{" "}
          is an intention to pay, not money.
          It is excluded from the tender accounts and left sitting in receivables. Counting it as
          cash is the specific error that makes a point-of-sale system&apos;s numbers untrustworthy,
          and it is the difference between the two figures at the top of this page.
        </p>
      </section>
    </div>
  );
}

const RULES = [
  { when: "Sale, settled", entry: "Debit the tender it came in on — cash, Airtel, MTN, card, bank. Credit sales revenue." },
  { when: "Sale, not yet settled", entry: "Debit accounts receivable. Credit sales revenue. The customer owes it." },
  { when: "Tax on a sale", entry: "Split out of revenue and credited to VAT payable. Prices are VAT-inclusive, so the tax is a portion of the total, not an addition to it." },
  { when: "Cost of what sold", entry: "Debit cost of goods sold, credit inventory, using the cost price snapshotted on the sale line." },
  { when: "Opening stock", entry: "Debit inventory at cost, credit owner's capital — the stock the business started with had to be paid for." },
  { when: "Recorded expense", entry: "Debit operating expenses, credit whichever tender paid it." },
];

function Stat({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "good" | "warn" | "bad";
}) {
  const colour =
    tone === "good" ? "text-good" : tone === "bad" ? "text-sale" : tone === "warn" ? "text-mango" : "";
  return (
    <div>
      <dd className={`tnum text-[24px] leading-none font-extrabold tracking-[-0.035em] ${colour}`}>
        {value}
      </dd>
      <dt className="mt-2 text-[13px] leading-snug text-ink-3">{label}</dt>
    </div>
  );
}
