"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { K } from "@/lib/pricing";
import type { OrderRecord } from "@/lib/store";
import OrderTimeline from "@/components/OrderTimeline";
import ReorderButton from "@/components/ReorderButton";

/**
 * Order / quote confirmation — "the receipt is kept".
 * Reads the order handed over at checkout (sessionStorage), falling back to
 * the API for durable lookups when Postgres is configured.
 */
export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<OrderRecord | null | "loading">("loading");

  useEffect(() => {
    try {
      const cached = sessionStorage.getItem(`emark-order-${id}`);
      if (cached) {
        setOrder(JSON.parse(cached));
        return;
      }
    } catch {}
    fetch(`/api/order/${id}`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setOrder(d.order))
      .catch(() => setOrder(null));
  }, [id]);

  if (order === "loading") {
    return <div className="mx-auto max-w-[720px] px-6 py-24 text-center text-sm text-ink-3">Loading…</div>;
  }
  if (!order) {
    return (
      <div className="mx-auto max-w-[720px] px-6 py-24 text-center">
        <h1 className="text-2xl font-extrabold">Order {id}</h1>
        <p className="mt-3 text-sm text-ink-3">
          We couldn&apos;t load this order here — but if you placed it, the trade desk has it and
          will be in touch shortly.
        </p>
        <Link href="/shop" className="btn btn-brand mt-7">Keep browsing</Link>
      </div>
    );
  }

  const isQuote = order.kind === "quote";
  return (
    <div className="mx-auto max-w-[720px] px-6 py-14">
      <div className="text-center">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-good/10">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#1E7A4D" strokeWidth="2.4">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
        <span className="label mt-4 block text-brand">{isQuote ? "Quote requested" : "Order placed"}</span>
        <h1 className="mt-1 text-[clamp(28px,4vw,40px)] font-extrabold tracking-[-0.03em]">
          {isQuote ? "The trade desk is on it." : "Zikomo — order received."}
        </h1>
        <p className="mx-auto mt-2 max-w-[46ch] text-sm text-ink-2">
          {isQuote
            ? "Your request is with a real person now. Expect your best price within 24 hours, by email or WhatsApp."
            : "We've got it. A confirmation is on its way and we'll confirm delivery before dispatch."}
        </p>
        <div className="mt-4 inline-block rounded-full border border-line bg-paper-2 px-4 py-2 text-[13px] font-bold tracking-wide">
          Reference · {order.id}
        </div>
      </div>

      <div className="mt-9">
        <h2 className="label mb-3">{isQuote ? "Progress" : "Where it is"}</h2>
        <OrderTimeline order={order} />
        {order.customer.delivery === "delivery" && order.customer.address && !isQuote && (
          <p className="mt-3 px-1 text-[12.5px] text-ink-3">
            Delivering to <b className="text-ink-2">{order.customer.address}</b> — we confirm with
            you on {order.customer.phone} before dispatch.
          </p>
        )}
      </div>

      <div className="mt-6 overflow-hidden rounded-lg border border-line">
        <div className="border-b border-line bg-paper-2 px-5 py-3.5 text-[13px] font-bold">
          {isQuote ? "Requested items" : "Your order"}
        </div>
        <div className="divide-y divide-line bg-white px-5">
          {order.items.map((i) => (
            <div key={i.sku} className="flex items-center justify-between py-3.5 text-[13.5px]">
              <span>
                <b>{i.qty} ×</b> {i.name} <span className="text-ink-3">· {i.variantLabel}</span>
              </span>
              <span className="tnum font-semibold">{K(i.qty * i.unitPrice)}</span>
            </div>
          ))}
          <div className="flex items-center justify-between py-4 text-[15px] font-extrabold">
            <span>{isQuote ? "List subtotal (before your deal)" : order.tier === "trade" ? "Trade subtotal" : "Subtotal"}</span>
            <span className="tnum">{K(order.subtotal)}</span>
          </div>
        </div>
      </div>

      {!isQuote && (
        <div className="mt-5 rounded-lg border border-line bg-paper-2 p-5 text-[13.5px] leading-relaxed text-ink-2">
          <b className="mb-1 block text-ink">
            {order.paymentMethod === "mobile-money" ? "Paying by mobile money" : "Paying by bank transfer"}
          </b>
          {order.paymentMethod === "mobile-money" ? (
            <>The trade desk will send the merchant code and exact amount to <b>{order.customer.phone}</b> to complete payment — nothing is owed until then.</>
          ) : (
            <>A pro-forma invoice with our bank details is on its way to <b>{order.customer.email}</b>. Stock is held while payment clears.</>
          )}
        </div>
      )}

      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link href="/shop" className="btn btn-brand">Keep browsing</Link>
        <Link href="/account" className="btn btn-ghost">View my orders</Link>
        {!isQuote && (
          <ReorderButton
            items={order.items.map((i) => ({ slug: i.slug, sku: i.sku, qty: i.qty }))}
            className="px-5 py-3"
          />
        )}
      </div>
      <p className="mt-5 text-center text-[11.5px] text-ink-3">
        Keep this reference — the receipt is kept on our side too.
      </p>
    </div>
  );
}
