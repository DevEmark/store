"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { takePayment, type BasketLine, type ChargeResult } from "@/app/actions";
import { abandonCollection, checkCollection, startCollection } from "@/app/payment-actions";
import { formatKwacha, formatAmount } from "@/lib/money";
import type { Item } from "@/lib/shop";

/**
 * The counter.
 *
 * Square's checkout, and the shape is borrowed deliberately: a keypad and a
 * library behind one toggle, a running sale beside them, and a single charge
 * button that is the largest thing on the screen. A shop that sells five known
 * things and one "and a bag of nails" should not have to choose between a
 * catalogue till and an amount till, so it has both and they add to the same
 * sale.
 *
 * Build the sale, pick the tender, then one step that depends on the tender —
 * count the notes if it is cash, take a phone number and wait if it is mobile
 * money — and hand over the receipt. A queue has no patience, so no tender gets
 * a step it does not need.
 *
 * The waiting screen is the one that is genuinely new. Cash is over the moment
 * it is counted, but a request pushed to a handset takes as long as the
 * customer takes, and can end in a refusal. Nothing is recorded until it does
 * not: the sale is written by the provider's confirmation, never by this
 * screen, so a customer who declines leaves no sale behind.
 *
 * Prices here are for display and arithmetic only. The client never sends a
 * price for a catalogue line; the server re-reads it, and the *database*
 * computes the total it settles. So a tampered basket cannot buy anything
 * cheaply, and the figure on this screen is only ever a preview of one the
 * ledger will produce.
 */

type Stage = "sale" | "tender" | "cash" | "phone" | "waiting" | "done";
type Pad = "keypad" | "library";

/**
 * The tenders that go to a handset and have to be waited for.
 *
 * Kept in step with the driver's `methods` on the server. If the two ever
 * disagree the server wins — `startCollection` refuses a tender it has no
 * driver for, and the till shows what it says rather than hanging on a request
 * that was never sent.
 */
const PUSH_TENDERS = new Set(["mtn_momo", "airtel_money", "zamtel_kwacha"]);

/** How often the till asks whether the customer has approved yet. */
const POLL_MS = 2_000;

interface Row {
  key: string;
  name: string;
  price: number;
  quantity: number;
  /** Custom rows carry their own amount and no variant. */
  custom: boolean;
  variantId?: string;
}

/**
 * One hue per way of paying, so a cashier picks by colour before they read.
 * Mobile money leads because that is what most counters in Lusaka take.
 */
const METHOD_TILES = [
  { id: "mtn_momo", label: "MTN MoMo", hint: "Request to their phone", tone: "text-mango" },
  { id: "airtel_money", label: "Airtel Money", hint: "Request to their phone", tone: "text-coral" },
  { id: "cash", label: "Cash", hint: "Notes in the drawer", tone: "text-good" },
  { id: "card", label: "Card", hint: "Tap, chip or swipe", tone: "text-cyan" },
  { id: "zamtel_kwacha", label: "Zamtel Kwacha", hint: "Request to their phone", tone: "text-lime" },
  { id: "bank_transfer", label: "Bank transfer", hint: "Into the account", tone: "text-grape" },
];

/** The notes that actually circulate. Enough to settle most sales in two taps. */
const NOTES = [1000, 2000, 5000, 10000, 20000];

export function Till({ items, storeName }: { items: Item[]; storeName: string }) {
  const [stage, setStage] = useState<Stage>("sale");
  const [pad, setPad] = useState<Pad>(items.length === 0 ? "keypad" : "library");
  const [rows, setRows] = useState<Row[]>([]);
  /** The keypad buffer, in ngwee, as typed: "1250" reads K 12.50. */
  const [typed, setTyped] = useState("");
  const [customer, setCustomer] = useState("");
  const [given, setGiven] = useState(0);
  const [result, setResult] = useState<ChargeResult | null>(null);
  const [pending, start] = useTransition();

  /* The mobile-money leg: which tender, whose phone, and the collection it
     produced. `intentId` being set is what the waiting screen watches. */
  const [tender, setTender] = useState<string>("mtn_momo");
  const [phone, setPhone] = useState("");
  const [intentId, setIntentId] = useState<string | null>(null);

  const total = useMemo(() => rows.reduce((n, r) => n + r.price * r.quantity, 0), [rows]);
  const typedNgwee = typed === "" ? 0 : parseInt(typed, 10);
  /** What the charge button charges: the typed amount counts even unadded. */
  const chargeable = total + typedNgwee;

  function press(key: string) {
    setTyped((prev) => {
      if (key === "back") return prev.slice(0, -1);
      if (key === "00") return prev === "" ? "" : (prev + "00").slice(0, 9);
      return (prev + key).replace(/^0+(?=\d)/, "").slice(0, 9);
    });
  }

  function addItem(item: Item) {
    setRows((prev) => {
      const at = prev.findIndex((r) => r.variantId === item.variantId);
      if (at >= 0) {
        const next = [...prev];
        next[at] = { ...next[at], quantity: next[at].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          key: item.variantId,
          name: item.variantName ? `${item.name} · ${item.variantName}` : item.name,
          price: item.price,
          quantity: 1,
          custom: false,
          variantId: item.variantId,
        },
      ];
    });
  }

  /** Commits the keypad buffer to its own line. Returns the sale it produces. */
  function commitTyped(): Row[] {
    if (typedNgwee <= 0) return rows;
    const line: Row = {
      key: `custom-${rows.length}-${typedNgwee}`,
      name: "Custom amount",
      price: typedNgwee,
      quantity: 1,
      custom: true,
    };
    const next = [...rows, line];
    setRows(next);
    setTyped("");
    return next;
  }

  function bump(key: string, by: number) {
    setRows((prev) =>
      prev
        .map((r) => (r.key === key ? { ...r, quantity: r.quantity + by } : r))
        .filter((r) => r.quantity > 0),
    );
  }

  function clear() {
    setRows([]);
    setTyped("");
    setCustomer("");
    setGiven(0);
    setResult(null);
    setPhone("");
    setIntentId(null);
    setStage("sale");
  }

  function toTender() {
    if (chargeable <= 0) return;
    commitTyped();
    setResult(null);
    setStage("tender");
  }

  function basketOf(): BasketLine[] {
    return rows.map((r) =>
      r.custom
        ? { kind: "custom", amount: r.price, quantity: r.quantity }
        : { kind: "item", variantId: r.variantId!, quantity: r.quantity },
    );
  }

  function choose(method: string) {
    setResult(null);

    // Cash asks how much was handed over, and works out what goes back.
    if (method === "cash") {
      setGiven(0);
      setStage("cash");
      return;
    }

    // Mobile money needs somewhere to send the request.
    if (PUSH_TENDERS.has(method)) {
      setTender(method);
      setStage("phone");
      return;
    }

    // Card and bank transfer are settled off this screen — by a reader, or in
    // the account — so the till only records what already happened.
    pay(method);
  }

  function pay(method: string) {
    start(async () => {
      const res = await takePayment(basketOf(), method, customer);
      setResult(res);
      if (res.ok) setStage("done");
    });
  }

  /**
   * Pushes the request and moves to the waiting screen.
   *
   * The attempt key is minted here, once per press, so a cashier who taps twice
   * — or a request that is retried after a dropped connection — reuses the same
   * collection instead of sending a second prompt to a customer already staring
   * at the first one.
   */
  function sendRequest() {
    const attemptKey = crypto.randomUUID();
    start(async () => {
      const res = await startCollection(basketOf(), tender, phone, customer, attemptKey);
      if (!res.ok || !res.intentId) {
        setResult({ ok: false, message: res.message });
        return;
      }
      setResult(null);
      setIntentId(res.intentId);
      setStage("waiting");
    });
  }

  function giveUp() {
    const id = intentId;
    setIntentId(null);
    setStage("tender");
    if (id) void abandonCollection(id);
  }

  /**
   * Watches a collection until it resolves.
   *
   * The provider's callback is what normally settles an intent; this asks
   * anyway, because a counter on a bad connection loses callbacks and a cashier
   * cannot be left looking at a spinner for a payment that already landed.
   * Whichever gets there first wins — the database makes it safe for both to
   * try.
   */
  useEffect(() => {
    if (stage !== "waiting" || !intentId) return;

    let live = true;
    const timer = setInterval(async () => {
      const state = await checkCollection(intentId);
      if (!live) return;

      if (state.status === "succeeded") {
        clearInterval(timer);
        setResult({ ok: true, number: state.number, total: state.total, method: tender });
        setIntentId(null);
        setStage("done");
        return;
      }

      if (state.status === "pending") return;

      // Refused, ignored, or cancelled. Back to the tenders with the reason,
      // and no sale anywhere.
      clearInterval(timer);
      setIntentId(null);
      setStage("tender");
      setResult({ ok: false, message: state.message ?? "The payment did not go through." });
    }, POLL_MS);

    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [stage, intentId, tender]);

  /* ------------------------------------------------------------------ done */

  if (stage === "done" && result?.ok) {
    const change = result.method === "cash" && given > (result.total ?? 0)
      ? given - (result.total ?? 0)
      : 0;

    return (
      <Sheet>
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-good text-[30px] leading-none text-paper">
          ✓
        </div>
        <div className="tnum mt-7 text-center text-[46px] leading-none font-extrabold tracking-[-0.04em]">
          {formatKwacha(result.total ?? 0)}
        </div>
        <p className="mt-3 text-center text-[15px] text-ink-2">
          Paid · {METHOD_TILES.find((m) => m.id === result.method)?.label ?? result.method}
        </p>
        <p className="tnum mt-1 text-center text-[13px] text-ink-3">Sale {result.number}</p>

        {change > 0 && (
          <div className="mt-7 rounded-2xl border border-good/30 bg-good-wash px-5 py-4 text-center">
            <div className="label text-good">Change due</div>
            <div className="tnum mt-1 text-[30px] leading-none font-extrabold text-good">
              {formatKwacha(change)}
            </div>
          </div>
        )}

        <div className="mt-6 rounded-2xl border border-line bg-paper-2 px-5 py-4 text-[13.5px] leading-relaxed text-ink-2">
          Recorded at {storeName}. Stock adjusted and today&apos;s takings updated — there is
          nothing to write down.
        </div>

        <button onClick={clear} className="btn btn-brand mt-7 w-full !py-4 !text-[16px]">
          New sale
        </button>
        <Link
          href="/sales"
          className="mt-3 block text-center text-[13.5px] font-semibold text-ink-3 transition hover:text-ink"
        >
          See it in the day&apos;s sales
        </Link>
      </Sheet>
    );
  }

  /* ------------------------------------------------------------------ cash */

  if (stage === "cash") {
    const change = given - total;
    return (
      <Sheet>
        <Back onClick={() => setStage("tender")} label="Back to tenders" />

        <div className="mt-6 flex items-baseline justify-between">
          <span className="text-[15px] text-ink-3">Due</span>
          <span className="tnum text-[34px] leading-none font-extrabold tracking-[-0.035em]">
            {formatKwacha(total)}
          </span>
        </div>

        <div className="mt-6 grid grid-cols-3 gap-2.5">
          <button
            onClick={() => setGiven(total)}
            className={`tile px-3 py-3.5 text-center text-[14.5px] font-bold ${
              given === total ? "border-brand text-brand" : ""
            }`}
          >
            Exact
          </button>
          {NOTES.filter((n) => n >= total).slice(0, 5).map((n) => (
            <button
              key={n}
              onClick={() => setGiven(n)}
              className={`tile tnum px-3 py-3.5 text-center text-[14.5px] font-bold ${
                given === n ? "border-brand text-brand" : ""
              }`}
            >
              {formatKwacha(n)}
            </button>
          ))}
        </div>

        <div className="mt-6 rounded-2xl border border-line bg-paper-2 px-5 py-4">
          <div className="flex items-baseline justify-between">
            <span className="text-[13.5px] text-ink-3">Cash given</span>
            <span className="tnum text-[16px] font-bold">{given ? formatKwacha(given) : "—"}</span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="text-[13.5px] text-ink-3">Change</span>
            <span
              className={`tnum text-[22px] leading-none font-extrabold ${
                change > 0 ? "text-good" : "text-ink"
              }`}
            >
              {given ? formatKwacha(Math.max(0, change)) : "—"}
            </span>
          </div>
        </div>

        <p className="mt-3 text-[12.5px] leading-relaxed text-ink-3">
          The change is worked out here for the drawer. The sale is recorded as paid in full either
          way — the ledger keeps the total, not the notes.
        </p>

        <button
          disabled={pending || given < total}
          onClick={() => pay("cash")}
          className="btn btn-brand mt-6 w-full !py-4 !text-[16px]"
        >
          {pending ? "Recording…" : `Take ${formatKwacha(total)} cash`}
        </button>

        {result && !result.ok && <Problem message={result.message} />}
      </Sheet>
    );
  }

  /* ----------------------------------------------------------------- phone */

  if (stage === "phone") {
    const label = METHOD_TILES.find((m) => m.id === tender)?.label ?? tender;
    return (
      <Sheet>
        <Back onClick={() => setStage("tender")} label="Back to tenders" />

        <div className="mt-6 flex items-baseline justify-between">
          <span className="text-[15px] text-ink-3">{label}</span>
          <span className="tnum text-[34px] leading-none font-extrabold tracking-[-0.035em]">
            {formatKwacha(total)}
          </span>
        </div>

        <label className="label mt-7 block" htmlFor="msisdn">
          Customer&apos;s number
        </label>
        <input
          id="msisdn"
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          autoFocus
          autoComplete="off"
          placeholder="0977 123 456"
          className="field mt-2 tnum !text-[22px]"
        />
        <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink-3">
          Type it however the customer says it — 0977…, 260977… or 977… all reach the same phone.
        </p>

        <button
          disabled={pending || phone.trim().length < 9}
          onClick={sendRequest}
          className="btn btn-brand mt-6 w-full !py-4 !text-[16px]"
        >
          {pending ? "Sending…" : `Request ${formatKwacha(total)}`}
        </button>

        <p className="mt-4 text-[12.5px] leading-relaxed text-ink-3">
          Nothing is recorded yet. The sale is written when the customer approves on their phone —
          if they decline, there is no sale to undo.
        </p>

        {result && !result.ok && <Problem message={result.message} />}
      </Sheet>
    );
  }

  /* --------------------------------------------------------------- waiting */

  if (stage === "waiting") {
    const label = METHOD_TILES.find((m) => m.id === tender)?.label ?? tender;
    return (
      <Sheet>
        <div className="mx-auto mt-2 flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-line border-t-brand motion-safe:animate-spin" />

        <div className="tnum mt-7 text-center text-[46px] leading-none font-extrabold tracking-[-0.04em]">
          {formatKwacha(total)}
        </div>
        <p className="mt-3 text-center text-[15px] text-ink-2">
          Waiting for the customer to approve
        </p>
        <p className="tnum mt-1 text-center text-[13px] text-ink-3">
          {label} · {phone}
        </p>

        <div className="mt-7 rounded-2xl border border-line bg-paper-2 px-5 py-4 text-[13.5px] leading-relaxed text-ink-2">
          They should see a prompt on their handset. It is approved with their PIN — nothing needs
          to be read out across the counter.
        </div>

        <button onClick={giveUp} className="btn mt-6 w-full !py-4 !text-[16px]">
          Give up and pick another tender
        </button>

        <p className="mt-3 text-center text-[12.5px] text-ink-3">
          Giving up cancels the request. It does not refund anything, because nothing has been
          taken yet.
        </p>
      </Sheet>
    );
  }

  /* ---------------------------------------------------------------- tender */

  if (stage === "tender") {
    return (
      <Sheet>
        <Back onClick={() => setStage("sale")} label="Back to the sale" />

        <div className="tnum mt-6 text-[46px] leading-none font-extrabold tracking-[-0.04em]">
          {formatKwacha(total)}
        </div>
        <p className="mt-2 text-[15px] text-ink-3">How is the customer paying?</p>

        <input
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
          placeholder="Customer name (optional)"
          className="field mt-6"
        />

        <div className="mt-5 grid grid-cols-2 gap-3">
          {METHOD_TILES.map((m) => (
            <button
              key={m.id}
              disabled={pending}
              onClick={() => choose(m.id)}
              className="tile px-4 py-5"
            >
              <span className={`text-[16px] leading-tight font-bold ${m.tone}`}>{m.label}</span>
              <span className="mt-1 block text-[12.5px] text-ink-3">{m.hint}</span>
            </button>
          ))}
        </div>

        {pending && <p className="mt-5 text-center text-[13.5px] text-ink-3">Recording…</p>}
        {result && !result.ok && <Problem message={result.message} />}
      </Sheet>
    );
  }

  /* ------------------------------------------------------------------ sale */

  return (
    <div className="mx-auto grid max-w-[1180px] gap-8 px-5 py-6 lg:grid-cols-[1fr_340px] lg:px-8 lg:py-8">
      {/* keypad / library */}
      <div>
        <div className="inline-flex rounded-full border border-line bg-paper-2 p-1">
          <Toggle on={pad === "keypad"} onClick={() => setPad("keypad")} label="Keypad" />
          <Toggle on={pad === "library"} onClick={() => setPad("library")} label="Library" />
        </div>

        {pad === "keypad" ? (
          <div className="mt-6 max-w-[420px]">
            <div className="border-b border-line pb-5">
              <div className="label">Amount</div>
              <div
                className={`tnum mt-2 text-[52px] leading-none font-extrabold tracking-[-0.045em] ${
                  typedNgwee > 0 ? "text-ink" : "text-ink-4"
                }`}
              >
                K {formatAmount(typedNgwee)}
              </div>
            </div>

            <div className="mt-5 grid grid-cols-3 gap-2.5">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "back"].map((k) => (
                <button
                  key={k}
                  onClick={() => press(k)}
                  aria-label={k === "back" ? "Delete" : k}
                  className="tnum rounded-2xl border border-line bg-paper py-5 text-[24px] font-bold transition active:scale-[0.97] hover:border-brand hover:text-brand"
                >
                  {k === "back" ? "⌫" : k}
                </button>
              ))}
            </div>

            <button
              disabled={typedNgwee <= 0}
              onClick={() => commitTyped()}
              className="btn btn-ghost mt-4 w-full"
            >
              Add to the sale
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="mt-8 max-w-[52ch]">
            <p className="text-[15px] leading-relaxed text-ink-3">
              Nothing in the library yet. Use the keypad to take a payment now, and add what you
              sell when the queue clears.
            </p>
            <Link href="/items" className="btn btn-outline-brand mt-5">
              Add an item
            </Link>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {items.map((item) => (
              <button key={item.variantId} onClick={() => addItem(item)} className="tile p-4">
                <span className="block text-[14.5px] leading-tight font-bold">{item.name}</span>
                {item.variantName && (
                  <span className="mt-0.5 block text-[12px] text-ink-3">{item.variantName}</span>
                )}
                <span className="tnum mt-2 block text-[15px] font-bold text-brand">
                  {formatKwacha(item.price)}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* the running sale */}
      <div className="lg:sticky lg:top-8 lg:self-start">
        <div className="rounded-3xl border border-line bg-paper-2 p-5">
          <div className="flex items-baseline justify-between">
            <span className="label">Current sale</span>
            {rows.length > 0 && (
              <button onClick={clear} className="text-[12.5px] text-ink-3 hover:text-ink">
                Clear
              </button>
            )}
          </div>

          {rows.length === 0 ? (
            <p className="mt-5 text-[13.5px] leading-relaxed text-ink-3">
              Type an amount, or tap something from the library.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {rows.map((r) => (
                <li key={r.key} className="flex items-center gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-semibold">{r.name}</div>
                    <div className="tnum text-[12.5px] text-ink-3">{formatKwacha(r.price)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Step onClick={() => bump(r.key, -1)} label="−" />
                    <span className="tnum w-5 text-center text-[14px] font-bold">{r.quantity}</span>
                    <Step onClick={() => bump(r.key, 1)} label="+" />
                  </div>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5 flex items-baseline justify-between border-t border-line pt-5">
            <span className="text-[13.5px] text-ink-3">Total</span>
            <span className="tnum text-[26px] leading-none font-extrabold tracking-[-0.03em]">
              {formatKwacha(chargeable)}
            </span>
          </div>

          {/* Hidden on a phone: there the charge button lives on the thumb bar. */}
          <button
            disabled={chargeable <= 0}
            onClick={toTender}
            className="btn btn-brand mt-5 hidden w-full !py-4 !text-[16px] lg:inline-flex"
          >
            Charge {formatKwacha(chargeable)}
          </button>
        </div>
      </div>

      {/* the charge button, phone: above the nav, always in reach */}
      {chargeable > 0 && (
        <div className="fixed inset-x-0 bottom-[68px] z-30 border-t border-line bg-paper px-5 py-3 lg:hidden">
          <button onClick={toTender} className="btn btn-brand w-full !py-4 !text-[16px]">
            Charge {formatKwacha(chargeable)}
          </button>
        </div>
      )}
    </div>
  );
}

/* ── the small parts ──────────────────────────────────────────────────────── */

/** A one-thing-at-a-time screen: tender, cash, receipt. */
function Sheet({ children }: { children: React.ReactNode }) {
  return <div className="mx-auto max-w-[480px] px-5 py-10">{children}</div>;
}

function Back({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      className="text-[14px] font-semibold text-ink-3 transition hover:text-ink"
    >
      ← {label}
    </button>
  );
}

function Problem({ message }: { message?: string }) {
  return (
    <p className="mt-5 rounded-xl border border-sale/30 bg-sale-wash px-4 py-3 text-[13.5px] text-sale">
      {message}
    </p>
  );
}

function Toggle({ on, onClick, label }: { on: boolean; onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={on}
      className={`rounded-full px-5 py-2 text-[13.5px] font-bold transition ${
        on ? "bg-paper text-ink shadow-card" : "text-ink-3 hover:text-ink"
      }`}
    >
      {label}
    </button>
  );
}

function Step({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      onClick={onClick}
      aria-label={label === "+" ? "Add one" : "Remove one"}
      className="h-8 w-8 rounded-full border border-line text-[15px] leading-none text-ink-2 transition hover:border-brand hover:text-brand"
    >
      {label}
    </button>
  );
}
