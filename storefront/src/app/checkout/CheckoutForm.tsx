"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { K, unitPrice } from "@/lib/pricing";
import type { Address } from "@/lib/customer";
import { track, trackRevenue, type RevenueLine } from "@/lib/analytics";
import { useCart } from "@/components/cart";
import { TOWNS } from "@/lib/towns";
import { readLastCustomer, writeLastCustomer } from "@/lib/last-customer";
import ProductMedia from "@/components/ProductMedia";

/**
 * Checkout.
 *
 * Nothing is charged on this page — a person confirms the amount by phone
 * either way. So every field here is asked *ahead* of a conversation that is
 * going to happen regardless, and the honest minimum is: who to call, and where
 * to take it. The previous pass asked a guest nine questions.
 *
 * What changed:
 *   - Three blocks that answer themselves when we already know the answer. A
 *     signed-in customer with a saved address sees no form at all: three lines
 *     of fact, each with a Change, and the button.
 *   - Payment is no longer a question. Mobile money is the default and bank
 *     transfer is behind Change, because we confirm the method on the call.
 *   - The business-name field is gone; "buying for a business?" already asks it.
 *   - Town defaults to Lusaka behind a link, saving-the-address is silent, and
 *     the notes box is a link until someone wants it.
 *
 * Kept: email. It is the receipt and the key to order history, and it costs one
 * field. Everything else that could go, went.
 */

type Method = "mobile-money" | "bank-transfer" | "quote";

const PAY: { id: Method; title: string; sub: string }[] = [
  { id: "mobile-money", title: "Mobile money", sub: "MTN or Airtel — we send the code and the amount" },
  { id: "bank-transfer", title: "Bank transfer", sub: "Invoice with our bank details, pay on receipt" },
];

const PAY_LABEL: Record<Method, string> = {
  "mobile-money": "Mobile money — we send the code and the amount",
  "bank-transfer": "Bank transfer — invoice with our bank details",
  quote: "Business quote — no payment now",
};

/** What we can honestly promise for a given town. */
function deliveryPromise(town: string): string {
  return town === "Lusaka"
    ? "Same-day in Lusaka when you order before the afternoon run."
    : `Courier to ${town} — usually 1–3 days. We confirm before dispatch.`;
}

/**
 * A question we ask only when we can't answer it ourselves. Closed, it states
 * the fact and offers a Change; open, it is the fields.
 */
function Block({
  title,
  summary,
  open,
  onOpen,
  editable = true,
  children,
}: {
  title: string;
  summary?: React.ReactNode;
  open: boolean;
  onOpen: () => void;
  /** False when the closed state carries its own way out, as the quote does. */
  editable?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-md border border-line bg-white px-5 py-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[12px] font-extrabold tracking-[0.04em] text-ink-3 uppercase">{title}</h2>
        {!open && editable && (
          <button
            type="button"
            onClick={onOpen}
            className="text-[12.5px] font-semibold text-brand hover:underline"
          >
            Change
          </button>
        )}
      </div>
      {open ? <div className="mt-3.5">{children}</div> : <div className="mt-1.5 text-[13.5px] text-ink">{summary}</div>}
    </section>
  );
}

export default function CheckoutForm({
  signedInEmail,
  business,
  addresses,
}: {
  signedInEmail: string | null;
  business: string | null;
  addresses: Address[];
}) {
  const { tier, lines, subtotal, hydrated, clear, product, variant } = useCart();
  const params = useSearchParams();
  const router = useRouter();
  const [method, setMethod] = useState<Method>(params.get("method") === "quote" ? "quote" : "mobile-money");
  const [delivery, setDelivery] = useState<"delivery" | "pickup">("delivery");

  // A saved address is preselected when there is one; "new" means type it out.
  const defaultAddress = addresses.find((a) => a.isDefault) ?? addresses[0];
  const [addressId, setAddressId] = useState<string>(defaultAddress?.id ?? "new");
  const chosen = addresses.find((a) => a.id === addressId);

  const [form, setForm] = useState({
    name: defaultAddress?.recipient ?? "",
    email: signedInEmail ?? "",
    phone: defaultAddress?.phone ?? "",
    town: "Lusaka",
    street: "",
    notes: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // A block opens only when we can't answer it from what we already hold.
  const knowWho = Boolean(signedInEmail && defaultAddress?.recipient && defaultAddress?.phone);
  const [openWho, setOpenWho] = useState(!knowWho);
  const [openWhere, setOpenWhere] = useState(!defaultAddress);
  const [openPay, setOpenPay] = useState(false);
  const [openTown, setOpenTown] = useState(false);
  const [openNotes, setOpenNotes] = useState(params.get("method") === "quote");

  const isQuote = method === "quote";
  const town = chosen?.town ?? form.town;

  /**
   * A guest who has ordered from this device before gets the same one-tap
   * checkout a signed-in customer gets. An account still wins when there is
   * one — it is the version that crosses devices and can be corrected.
   */
  const [recalled, setRecalled] = useState(false);
  useEffect(() => {
    if (signedInEmail) return;
    const c = readLastCustomer();
    if (!c) return;
    setForm((f) => ({ ...f, name: c.name, email: c.email, phone: c.phone, town: c.town, street: c.street }));
    setDelivery(c.delivery);
    if (params.get("method") !== "quote") setMethod(c.method);
    setOpenWho(false);
    if (c.delivery === "pickup" || c.street) setOpenWhere(false);
    setRecalled(true);
    // Restoring is a mount-time decision; after that the customer is editing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startFresh = () => {
    setForm({ name: "", email: "", phone: "", town: "Lusaka", street: "", notes: form.notes });
    setRecalled(false);
    setOpenWho(true);
    setOpenWhere(true);
  };

  /** The basket, priced, in the shape both the event and Amplitude revenue want. */
  const basket = (): RevenueLine[] =>
    lines.flatMap((l) => {
      const p = product(l.slug);
      if (!p) return [];
      const v = variant(p, l.sku);
      return [{ sku: l.sku, name: p.name, category: p.category, price: unitPrice(v, tier), qty: l.qty }];
    });

  // Reaching this page with something in the basket is the top of the funnel
  // everything below is measured against. It waits for the stored basket to be
  // read back — on the first render there is nothing in it yet — and fires once.
  const startedRef = useRef(false);
  useEffect(() => {
    if (startedRef.current || !hydrated || lines.length === 0) return;
    startedRef.current = true;
    track("Checkout Started", {
      items: lines.reduce((s, l) => s + l.qty, 0),
      subtotal,
      currency: "ZMW",
      tier,
      signed_in: Boolean(signedInEmail),
      saved_addresses: addresses.length,
      intent: params.get("method") === "quote" ? "quote" : "purchase",
      // How often the one-tap path is actually available.
      prefilled: knowWho && Boolean(defaultAddress),
    });
    // Only the arrival matters; later changes of mind are their own events.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, lines.length]);

  const field = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm({ ...form, [k]: e.target.value }),
  });

  /** One free-text line — the shape the order record and the driver both want. */
  const addressLine = (): string => {
    if (delivery !== "delivery") return "";
    if (chosen) {
      const parts = [chosen.street, chosen.town];
      if (chosen.recipient && chosen.recipient !== form.name) parts.push(`c/o ${chosen.recipient}`);
      if (chosen.notes) parts.push(chosen.notes);
      return parts.join(", ");
    }
    return form.street ? `${form.street}, ${form.town}` : "";
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          method,
          customer: {
            name: form.name,
            business: business || undefined,
            email: form.email,
            phone: form.phone,
            delivery,
            address: addressLine() || undefined,
            notes: form.notes || undefined,
          },
          lines,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");

      const priced = basket();
      const shared = {
        order_id: data.order.id as string,
        items: lines.reduce((s, l) => s + l.qty, 0),
        subtotal,
        currency: "ZMW",
        tier,
        delivery,
        town: delivery === "delivery" ? town : undefined,
        signed_in: Boolean(signedInEmail),
        products: priced.map((l) => l.sku),
      };

      if (isQuote) {
        // A quote is not a sale. It gets an event and no revenue, so it can
        // never inflate what the store looks like it took.
        track("Quote Requested", { ...shared, indicative_value: subtotal });
      } else {
        track("Order Placed", { ...shared, payment_method: method });
        trackRevenue(priced, { orderId: data.order.id, method, tier });
      }

      // A signed-in customer's own address is kept without being asked: they
      // typed it to receive this order, and the checkbox only ever added a
      // decision. Never let a failure here cost them the order.
      if (signedInEmail && delivery === "delivery" && !chosen && form.street) {
        fetch("/api/addresses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            label: "Home",
            recipient: form.name,
            phone: form.phone,
            town: form.town,
            street: form.street,
          }),
        }).catch(() => {});
      }

      // What makes the next checkout one tap, account or no account.
      if (!isQuote) {
        writeLastCustomer({
          name: form.name,
          email: form.email,
          phone: form.phone,
          town,
          street: chosen?.street ?? form.street,
          delivery,
          method: method === "bank-transfer" ? "bank-transfer" : "mobile-money",
        });
      }

      try {
        sessionStorage.setItem(`emark-order-${data.order.id}`, JSON.stringify(data.order));
      } catch {}
      clear();
      router.push(`/order/${data.order.id}`);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Something went wrong";
      // The orders that did not happen are worth as much as the ones that did.
      track("Checkout Failed", {
        reason: message,
        method,
        subtotal,
        currency: "ZMW",
        tier,
        items: lines.reduce((s, l) => s + l.qty, 0),
      });
      setError(message);
      setBusy(false);
    }
  };

  if (lines.length === 0) {
    return (
      <div className="mx-auto max-w-[640px] px-6 py-24 text-center">
        <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Your basket is empty</h1>
        <p className="mt-3 mb-7 text-sm text-ink-3">
          Add something first — then check out, or ask for a business price.
        </p>
        <Link href="/shop" className="btn btn-brand">Browse the range</Link>
      </div>
    );
  }

  const optionCls = (on: boolean) =>
    `cursor-pointer rounded-md border p-4 transition-all ${
      on ? "border-brand bg-brand-wash shadow-[0_0_0_1px_var(--color-brand)]" : "border-line bg-white hover:border-ink-4"
    }`;

  const whereSummary =
    delivery === "pickup"
      ? "Collecting in store"
      : chosen
        ? `${chosen.street}, ${chosen.town}`
        : `${form.street}, ${form.town}`;

  return (
    <div className="mx-auto max-w-[1060px] px-6 py-9">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[clamp(24px,3.2vw,34px)] leading-tight font-extrabold tracking-[-0.03em]">
            {isQuote ? "Ask for your best price" : "Almost done"}
          </h1>
          <p className="mt-1 text-[13.5px] text-ink-3">
            {isQuote
              ? "No payment now — a real person prices this and comes back to you."
              : "Nothing is charged on this page. We confirm the amount with you first."}
          </p>
        </div>
        <Link href="/cart" className="text-[13px] font-semibold text-brand hover:underline">
          Edit basket
        </Link>
      </div>

      <form onSubmit={submit} className="grid items-start gap-9 min-[861px]:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-3">
          <Block
            title="Who it's for"
            open={openWho}
            onOpen={() => setOpenWho(true)}
            summary={
              <>
                <b className="font-bold">{form.name}</b> · {form.phone}
                <div className="text-[12.5px] text-ink-3">
                  {form.email}
                  {recalled && (
                    <>
                      {" · "}
                      <button type="button" onClick={startFresh} className="font-semibold text-brand hover:underline">
                        not you?
                      </button>
                    </>
                  )}
                </div>
              </>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <input required placeholder="Full name" aria-label="Full name" className="field" {...field("name")} />
              <input required type="tel" placeholder="Phone / WhatsApp" aria-label="Phone" className="field" {...field("phone")} />
              <input
                required
                type="email"
                placeholder="Email — for your receipt"
                aria-label="Email"
                className="field sm:col-span-2"
                {...field("email")}
              />
            </div>
            {!signedInEmail && (
              <p className="mt-2.5 text-[12.5px] text-ink-3">
                Ordered before?{" "}
                <Link href="/signin" className="font-semibold text-brand underline underline-offset-2">
                  Sign in
                </Link>{" "}
                and this fills itself in.
              </p>
            )}
          </Block>

          <Block
            title="Where it goes"
            open={openWhere}
            onOpen={() => setOpenWhere(true)}
            summary={
              <>
                {whereSummary}
                {delivery === "delivery" && (
                  <div className="text-[12.5px] text-ink-3">{deliveryPromise(town)}</div>
                )}
              </>
            }
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              {(
                [
                  ["delivery", "Deliver to me", "Lusaka same-day · nationwide 1–3 days"],
                  ["pickup", "Collect in store", "Lusaka CBD · East Park · Kitwe"],
                ] as const
              ).map(([id, title, sub]) => (
                <label key={id} className={optionCls(delivery === id)}>
                  <input
                    type="radio"
                    name="delivery"
                    className="sr-only"
                    checked={delivery === id}
                    onChange={() => setDelivery(id)}
                  />
                  <b className="block text-sm font-bold">{title}</b>
                  <span className="text-[12.5px] text-ink-3">{sub}</span>
                </label>
              ))}
            </div>

            {delivery === "delivery" && (
              <div className="mt-3">
                {addresses.length > 0 && (
                  <div className="mb-3 space-y-2">
                    {addresses.map((a) => (
                      <label key={a.id} className={`${optionCls(addressId === a.id)} flex items-start gap-3`}>
                        <input
                          type="radio"
                          name="address"
                          className="mt-1 accent-[var(--color-brand)]"
                          checked={addressId === a.id}
                          onChange={() => setAddressId(a.id)}
                        />
                        <span className="text-[13px]">
                          <b className="block font-bold">{a.label}</b>
                          <span className="text-ink-3">
                            {a.street}, {a.town} · {a.phone}
                          </span>
                        </span>
                      </label>
                    ))}
                    <label
                      className={`${optionCls(addressId === "new")} flex items-center gap-3 !p-3.5 text-[13px] font-semibold`}
                    >
                      <input
                        type="radio"
                        name="address"
                        className="accent-[var(--color-brand)]"
                        checked={addressId === "new"}
                        onChange={() => setAddressId("new")}
                      />
                      Somewhere else
                    </label>
                  </div>
                )}

                {!chosen && (
                  <div className="space-y-2.5">
                    <input
                      required
                      placeholder="Area, street, or the directions you'd give a driver"
                      aria-label="Delivery address"
                      className="field"
                      {...field("street")}
                    />
                    {/* Most orders go to Lusaka. The rest ask for the list. */}
                    {openTown ? (
                      <select aria-label="Town" className="field" {...field("town")}>
                        {TOWNS.map((t) => (
                          <option key={t}>{t}</option>
                        ))}
                        <option value="Other">Somewhere else</option>
                      </select>
                    ) : (
                      <p className="text-[12.5px] text-ink-3">
                        {form.town} ·{" "}
                        <button
                          type="button"
                          onClick={() => setOpenTown(true)}
                          className="font-semibold text-brand hover:underline"
                        >
                          not {form.town}?
                        </button>
                      </p>
                    )}
                  </div>
                )}

                <p className="mt-3 text-[12.5px] text-ink-3">{deliveryPromise(town)}</p>
              </div>
            )}
          </Block>

          <Block
            title={isQuote ? "How you'd like to buy" : "How you'd like to pay"}
            open={openPay && !isQuote}
            onOpen={() => setOpenPay(true)}
            editable={!isQuote}
            summary={
              <>
                {PAY_LABEL[method]}
                {isQuote && (
                  <div className="text-[12.5px]">
                    <button
                      type="button"
                      onClick={() => setMethod("mobile-money")}
                      className="font-semibold text-brand hover:underline"
                    >
                      Actually, I&apos;ll just pay for it
                    </button>
                  </div>
                )}
              </>
            }
          >
            <div className="grid gap-2.5 sm:grid-cols-2">
              {PAY.map((m) => (
                <label key={m.id} className={optionCls(method === m.id)}>
                  <input
                    type="radio"
                    name="method"
                    className="sr-only"
                    checked={method === m.id}
                    onChange={() => {
                      setMethod(m.id);
                      setOpenPay(false);
                    }}
                  />
                  <b className="block text-sm font-bold">{m.title}</b>
                  <span className="text-[12.5px] text-ink-3">{m.sub}</span>
                </label>
              ))}
            </div>
          </Block>

          {/* The note is a link until someone has something to say. A quote is
              the exception: the target price is the whole message. */}
          {openNotes ? (
            <section className="rounded-md border border-line bg-white px-5 py-4">
              <h2 className="mb-2.5 text-[12px] font-extrabold tracking-[0.04em] text-ink-3 uppercase">
                {isQuote ? "Tell us your target price" : "Note for the driver"}
              </h2>
              <textarea
                rows={3}
                autoFocus={!isQuote}
                placeholder={
                  isQuote
                    ? "e.g. Need 10 units for staff — what's your best price with delivery to Kitwe?"
                    : "A gate code, a landmark, a better time to call…"
                }
                aria-label="Order notes"
                className="field resize-y"
                {...field("notes")}
              />
            </section>
          ) : (
            <button
              type="button"
              onClick={() => setOpenNotes(true)}
              className="px-1 text-[13px] font-semibold text-brand hover:underline"
            >
              + Add a note for the driver
            </button>
          )}

          {!isQuote && (
            <p className="px-1 pt-1 text-[12.5px] text-ink-3">
              Buying for a business?{" "}
              <button
                type="button"
                onClick={() => {
                  setMethod("quote");
                  setOpenPay(false);
                  setOpenNotes(true);
                }}
                className="font-semibold text-brand hover:underline"
              >
                Ask for a price and terms instead
              </button>{" "}
              — the desk replies within 24 hours.
            </p>
          )}
        </div>

        {/* summary */}
        <aside className="overflow-hidden rounded-lg border border-line bg-white min-[861px]:sticky min-[861px]:top-20">
          <div className="border-b border-line bg-paper-2 px-5 py-3">
            <h2 className="text-[13px] font-extrabold">
              Your basket · {lines.reduce((s, l) => s + l.qty, 0)} item
              {lines.reduce((s, l) => s + l.qty, 0) === 1 ? "" : "s"}
            </h2>
          </div>

          <div className="space-y-3.5 px-5 py-4">
            {lines.map((l) => {
              const p = product(l.slug);
              if (!p) return null;
              const v = variant(p, l.sku);
              return (
                <div key={l.sku} className="flex items-center gap-3">
                  <ProductMedia
                    product={p}
                    className="h-14 w-14 flex-none rounded-sm border border-line"
                    padding="p-1.5"
                    sizes="56px"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13.5px] font-bold">{p.name}</div>
                    <div className="text-[12px] text-ink-3">
                      {v.label} · {l.qty} × {K(unitPrice(v, tier))}
                    </div>
                  </div>
                  <div className="tnum text-[13.5px] font-bold">{K(l.qty * unitPrice(v, tier))}</div>
                </div>
              );
            })}
          </div>

          <div className="border-t border-line px-5 py-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[15px] font-extrabold">
                {tier === "trade" ? "Trade subtotal" : "Subtotal"}
              </span>
              <span className="tnum text-[19px] font-extrabold tracking-[-0.02em]">{K(subtotal)}</span>
            </div>
            <p className="mt-1 text-[11.5px] text-ink-3">
              {isQuote
                ? "Before your deal — the desk confirms the final price."
                : "Delivery confirmed with you before dispatch. VAT receipt issued."}
            </p>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-sm border border-sale/30 bg-coral-wash px-3.5 py-2.5 text-[13px] font-semibold text-coral"
              >
                {error}
              </p>
            )}

            <button disabled={busy} className="btn btn-brand mt-4 w-full">
              {busy ? "Sending…" : isQuote ? "Send quote request" : `Place order · ${K(subtotal)}`}
            </button>

            {/* The promises belong here, at the hesitation, not in the footer. */}
            <ul className="mt-4 space-y-1.5 border-t border-line pt-3.5">
              {[
                "Genuine stock, 12-month international warranty",
                isQuote ? "No obligation — it's a price, not an order" : "Nothing charged until we confirm with you",
                "Receipt kept — reorder any time from your account",
              ].map((t) => (
                <li key={t} className="flex items-start gap-2 text-[12px] text-ink-3">
                  <span className="mt-px text-good">
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <path d="M20 6L9 17l-5-5" />
                    </svg>
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </form>
    </div>
  );
}
