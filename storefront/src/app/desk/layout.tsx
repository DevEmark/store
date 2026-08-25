import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { ROLE_COPY, opsConfigured, roleCan, staffMember, type Capability } from "@/lib/ops";
import { storageMode } from "@/lib/db";
import DeskTabs from "@/components/desk/DeskTabs";

export const metadata: Metadata = {
  title: "Desk — E-MARK",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * The internal desk: where people who work at E-MARK change the site and see
 * what it is doing.
 *
 * It exists because everything the shop needed to change day to day needed an
 * engineer. Prices moved into the database in 0002 and still needed a SQL
 * client. The homepage headline was a string literal in page.tsx and needed a
 * pull request. Orders and trade-ins were only visible to whoever had the
 * database open. None of that is a tooling problem, it is a staffing one: it
 * put a developer in the path of every ordinary decision about the shop.
 *
 * Gated on the staff list (src/lib/ops.ts): the `staff` table, plus whoever is
 * named in `OPS_EMAILS` as the un-loseable bootstrap. The gate is repeated
 * inside every server action (see ./actions.ts and ./people/actions.ts),
 * because this layout controls what renders, not what can be POSTed.
 */
export default async function DeskLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/signin?next=/desk");

  if (!(await opsConfigured())) {
    return (
      <Shell>
        <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">The desk isn&apos;t set up</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
          Nobody has access yet. Set <code className="font-mono text-[13px]">OPS_EMAILS</code> to
          the email address of whoever should be the first owner, then sign in with it — everyone
          after that can be added from the People tab.
        </p>
      </Shell>
    );
  }

  const me = await staffMember(session.email);
  if (!me) {
    return (
      <Shell>
        <h1 className="text-[26px] font-extrabold tracking-[-0.03em]">Not your desk</h1>
        <p className="mt-3 text-[14.5px] leading-relaxed text-ink-2">
          You&apos;re signed in as <b className="text-ink">{session.email}</b>, which isn&apos;t on
          the staff list. If that&apos;s wrong, anyone with an owner account can add you from the
          People tab in seconds.
        </p>
        <Link href="/" className="mt-6 inline-block text-[14px] font-semibold text-brand hover:underline">
          Back to the store
        </Link>
      </Shell>
    );
  }

  const mode = storageMode();
  const allowed: Capability[] = (["desk", "website", "pricing", "people"] as Capability[]).filter(
    (c) => roleCan(me.role, c)
  );

  return (
    <div className="min-h-screen bg-paper-2">
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex max-w-[1100px] flex-wrap items-center justify-between gap-3 px-6 py-4">
          <div className="flex items-baseline gap-3">
            <Link href="/desk" className="text-[17px] font-extrabold tracking-[-0.03em]">
              Desk
            </Link>
            <span className="text-[12.5px] text-ink-3">
              {me.name || session.email} · {ROLE_COPY[me.role].label}
            </span>
          </div>
          <div className="flex items-center gap-4 text-[12.5px]">
            {/* Not decoration: in memory mode every save is lost when the server
                restarts, and someone rewriting the homepage deserves to know
                that before they do it, not after. */}
            {mode === "memory" ? (
              <span className="rounded-full bg-[#fdf0e3] px-2.5 py-1 font-semibold text-[#8a4b00]">
                No database — changes won&apos;t stick
              </span>
            ) : (
              <span className="text-ink-3">Connected · {mode}</span>
            )}
            <Link href="/" className="font-semibold text-brand hover:underline">
              View store
            </Link>
          </div>
        </div>
        <DeskTabs allowed={allowed} />
      </header>
      <main className="mx-auto max-w-[1100px] px-6 py-9">{children}</main>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[620px] px-6 py-16">{children}</div>;
}
