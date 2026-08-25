import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { withheldMessage } from "@/lib/accounts";
import { currentAccount, getSession } from "@/lib/session";
import { ordersForEmail } from "@/lib/store";
import { listAddresses } from "@/lib/customer";
import { statusLabel, track } from "@/lib/tracking";
import { isOps } from "@/lib/ops";
import { K } from "@/lib/pricing";
import AccountNav from "@/components/AccountNav";
import ReorderButton from "@/components/ReorderButton";
import SignOutButton from "./SignOutButton";

export const metadata: Metadata = { title: "My account" };

const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-ZM", { day: "numeric", month: "short", year: "numeric" });

export default async function AccountPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  const [orders, account, addresses] = await Promise.all([
    ordersForEmail(session.email),
    currentAccount(),
    listAddresses(session.email),
  ]);
  const onTrade = account.tier === "trade";
  // The pricing notice matters to a business buyer and is noise to everyone
  // else, so it only appears when there is actually something withheld.
  const notice = onTrade ? null : withheldMessage(account.withheld);

  // What a consumer opens this page for: where is my stuff. The most recent
  // order that has neither been delivered nor closed floats to the top.
  const latest = orders.find((o) => {
    const t = track(o);
    if (t.ended) return false;
    const at = t.steps.findIndex((s) => s.state === "current");
    return at >= 0 && at < t.steps.length - 1;
  });

  return (
    <div className="mx-auto max-w-[900px] px-6 py-12">
      <span className={`label ${onTrade ? "text-brand" : "text-ink-3"}`}>
        {onTrade ? "Trade account" : "Your account"}
      </span>
      <h1 className="mt-2 text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em]">
        {account.account?.name || session.business || session.email.split("@")[0]}
      </h1>
      <p className="mt-1 mb-8 flex items-center gap-2 text-sm text-ink-3">
        <span className={`h-2 w-2 rounded-full ${onTrade ? "bg-good" : "bg-ink-4"}`} />
        {session.email}
        {onTrade && " · trade pricing active on every product"}
      </p>

      {/* How someone who works here finds the internal tools. It is a plain
          link on their own account page rather than a tab in the nav, because
          the nav is customer chrome and staff are customers here too. */}
      {(await isOps(session.email)) && (
        <Link
          href="/desk"
          className="mb-6 inline-flex items-center gap-2 rounded-full bg-brand-wash px-4 py-2 text-[13px] font-semibold text-brand"
        >
          You work here — open the desk →
        </Link>
      )}

      <AccountNav active="/account" />

      {/* the live order, if there is one */}
      {latest && (
        <Link
          href={`/order/${latest.id}`}
          className="acc-cyan mb-6 block overflow-hidden rounded-lg border border-line bg-white transition-shadow hover:shadow-[var(--shadow-card)]"
        >
          <div className="acc-grad px-5 py-3 text-[12px] font-bold tracking-[0.04em] text-white uppercase">
            {latest.kind === "quote" ? "Quote in progress" : "Order in progress"}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4">
            <div>
              <b className="text-[15px] font-extrabold">{statusLabel(latest)}</b>
              <span className="block text-[12.5px] text-ink-3">
                {latest.id} · {date(latest.createdAt)} ·{" "}
                {latest.items.reduce((s, i) => s + i.qty, 0)} items
              </span>
            </div>
            <span className="text-[13px] font-semibold text-brand">Track it ›</span>
          </div>
        </Link>
      )}

      {notice && (
        <p className="mb-6 rounded-sm border border-line bg-paper-2 px-4 py-3 text-[13.5px] text-ink-2">
          {notice}{" "}
          <Link href="/checkout?method=quote" className="font-semibold text-brand underline underline-offset-2">
            Ask for a business price
          </Link>{" "}
          any time — a real person quotes it by hand.
        </p>
      )}

      {/* shortcuts */}
      <div className="mb-6 grid gap-3.5 sm:grid-cols-2">
        <Link
          href="/account/saved"
          className="acc-pink group flex items-center gap-3.5 rounded-md border border-line bg-white p-4 transition-colors hover:[border-color:var(--acc)]"
        >
          <span className="acc-wash-bg acc-text grid h-10 w-10 flex-none place-items-center rounded-full">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
              <path d="M12 20.2l-1.5-1.4C5.7 14.5 3 12 3 8.9 3 6.4 5 4.5 7.5 4.5c1.5 0 2.9.7 3.7 1.8l.8 1 .8-1c.8-1.1 2.2-1.8 3.7-1.8C19 4.5 21 6.4 21 8.9c0 3.1-2.7 5.6-7.5 9.9z" />
            </svg>
          </span>
          <span>
            <b className="block text-[14px] font-bold">Saved items</b>
            <span className="text-[12.5px] text-ink-3">The list you keep coming back to</span>
          </span>
        </Link>
        <Link
          href="/account/addresses"
          className="acc-cyan group flex items-center gap-3.5 rounded-md border border-line bg-white p-4 transition-colors hover:[border-color:var(--acc)]"
        >
          <span className="acc-wash-bg acc-text grid h-10 w-10 flex-none place-items-center rounded-full">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round">
              <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" />
              <circle cx="12" cy="10" r="2.5" />
            </svg>
          </span>
          <span>
            <b className="block text-[14px] font-bold">
              {addresses.length ? `${addresses.length} saved address${addresses.length > 1 ? "es" : ""}` : "Delivery addresses"}
            </b>
            <span className="text-[12.5px] text-ink-3">
              {addresses.length ? "Checkout fills itself in" : "Save one and skip the typing"}
            </span>
          </span>
        </Link>
      </div>

      <div className="overflow-hidden rounded-lg border border-line">
        <div className="border-b border-line bg-paper-2 px-5 py-3.5 text-[13px] font-bold">
          Orders &amp; quotes
        </div>
        {orders.length === 0 ? (
          <div className="bg-white px-5 py-12 text-center text-sm text-ink-3">
            No orders yet — everything you buy shows up here, with a receipt.
            <div className="mt-5">
              <Link href="/shop" className="btn btn-brand">Browse the range</Link>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-line bg-white">
            {orders.map((o) => (
              <div key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-4">
                <Link href={`/order/${o.id}`} className="min-w-0 flex-1">
                  <b className="text-[13.5px] font-bold">{o.id}</b>
                  <span className="ml-2 rounded-xs bg-paper-3 px-1.5 py-0.5 text-[10.5px] font-bold tracking-[0.05em] text-ink-3 uppercase">
                    {statusLabel(o)}
                  </span>
                  <span className="block text-[12px] text-ink-3">
                    {date(o.createdAt)} · {o.items.reduce((s, i) => s + i.qty, 0)} items
                  </span>
                </Link>
                <span className="tnum text-[14px] font-extrabold">{K(o.subtotal)}</span>
                {o.kind === "order" && (
                  <ReorderButton
                    items={o.items.map((i) => ({ slug: i.slug, sku: i.sku, qty: i.qty }))}
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="mt-8">
        <SignOutButton />
      </div>
    </div>
  );
}
