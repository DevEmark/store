import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { isOps, opsConfigured } from "@/lib/ops";
import { isOpen, listEnquiries } from "@/lib/tradein-store";
import { historyCoverage } from "@/lib/tradein-history";
import { valuesApproved } from "@/lib/tradein";
import DeskQueue from "@/components/DeskQueue";

export const metadata: Metadata = { title: "Trade desk", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * The internal trade desk.
 *
 * This page exists because the learning loop dies without it. Trade-in is meant
 * to earn the right to quote by recording what real trades settled at, and the
 * only other way to record one was a curl command at the bottom of an email —
 * which nobody on a shop floor is going to run. An estimate strategy that
 * depends on a colleague using curl is not a strategy.
 */
export default async function TradeDeskPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  if (!(await opsConfigured())) {
    return (
      <div className="mx-auto max-w-[620px] px-6 py-16">
        <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">Trade desk isn&apos;t set up</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
          No one is on the internal allowlist yet. Set <code className="font-mono text-[13px]">OPS_EMAILS</code>{" "}
          to a comma-separated list of the email addresses that should have access, then sign in with
          one of them.
        </p>
      </div>
    );
  }

  if (!(await isOps(session.email))) {
    return (
      <div className="mx-auto max-w-[620px] px-6 py-16">
        <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">Not your desk</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
          You&apos;re signed in as <b className="text-ink">{session.email}</b>, which isn&apos;t on the
          trade desk allowlist. If that&apos;s wrong, ask for it to be added to{" "}
          <code className="font-mono text-[13px]">OPS_EMAILS</code>.
        </p>
        <Link href="/account" className="btn btn-ghost mt-6">Go to my account</Link>
      </div>
    );
  }

  const [enquiries, coverage] = await Promise.all([listEnquiries(60), historyCoverage()]);
  // Open by status, not by whether a figure exists: an enquiry the desk declined
  // or the customer withdrew is finished without ever having a settled figure.
  const open = enquiries.filter(isOpen);

  return (
    <div className="mx-auto max-w-[1080px] px-6 py-12">
      <div className="flex items-baseline gap-3">
        <span className="label text-brand">Internal</span>
        <Link href="/desk" className="text-[12.5px] font-semibold text-ink-3 hover:text-brand">
          ← Desk
        </Link>
      </div>
      <h1 className="mt-2 text-[clamp(26px,3.6vw,38px)] leading-[1.05] font-extrabold tracking-[-0.03em]">
        Trade desk
      </h1>
      <p className="mt-3 max-w-[64ch] text-[14.5px] leading-relaxed text-ink-2">
        Value each device and record what it settled at. The settled figure is the only thing that
        teaches the estimate — an enquiry closed without one tells us nothing next time.
      </p>

      <div className="mt-7 grid gap-3 sm:grid-cols-3">
        {(
          [
            ["Open", String(open.length), "waiting on a figure"],
            ["Completed trades", String(coverage.settled), "on record, all time"],
            [
              "Ready to quote",
              String(coverage.quotableCombos),
              valuesApproved() ? "live on the storefront" : "awaiting sign-off",
            ],
          ] as const
        ).map(([label, value, sub], i) => (
          <div
            key={label}
            className={`${["acc-teal", "acc-cyan", "acc-lime"][i]} rounded-md border border-line bg-white p-4`}
          >
            <span className="label text-ink-3">{label}</span>
            <b className="tnum mt-1 block text-[26px] font-extrabold tracking-[-0.02em] acc-text">
              {value}
            </b>
            <span className="text-[12px] text-ink-3">{sub}</span>
          </div>
        ))}
      </div>

      {coverage.quotableCombos > 0 && !valuesApproved() && (
        <div className="mt-5 rounded-md border border-line bg-paper-2 p-5">
          <b className="text-[14px] font-extrabold">
            Enough history to start quoting — needs your sign-off
          </b>
          <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
            These are the exact bands a customer would be shown. Once you&apos;re happy with them, set{" "}
            <code className="font-mono text-[12.5px]">TRADEIN_VALUES_APPROVED=true</code>. Until then
            the assistant keeps quoting nothing.
          </p>
          <ul className="mt-3 space-y-1.5">
            {coverage.ready.map((r) => (
              <li key={`${r.model}-${r.grade}`} className="text-[13px]">
                <b className="capitalize">{r.model}</b>{" "}
                <span className="text-ink-3">· {r.grade}</span>{" "}
                <span className="tnum font-semibold">
                  K{r.low.toLocaleString()} – K{r.high.toLocaleString()}
                </span>{" "}
                <span className="text-ink-4">({r.samples} trades)</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="mt-9">
        <DeskQueue enquiries={enquiries} />
      </div>
    </div>
  );
}
