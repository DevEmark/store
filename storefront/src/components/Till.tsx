"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { K } from "@/lib/pricing";
// From ./till, never ./books — that one reaches the database.
import {
  TENDER_LABEL,
  TENDER_METHODS,
  closeOut,
  vatIncludedIn,
  type DayClose,
  type SaleRecord,
  type TenderMethod,
} from "@/lib/till";

/**
 * The till — E-Books' point of sale.
 *
 * Modelled on Square's counter: a grid of tappable items on the left, the sale
 * building on the right, one unmissable amount to charge at the bottom. That
 * shape is not decoration. A cashier is standing up, in front of a customer,
 * with a queue behind them, and the interface has to be usable by someone who
 * is looking at the customer rather than the screen. So: large targets, one
 * decision per screen, the running total always in the same place, and no
 * confirmation dialogs between the cashier and taking money.
 *
 * Prices shown here are for the cashier's eyes. The sale is priced again by
 * `record_sale` in the database and *that* is what the receipt reports — see
 * src/lib/books.ts. If the two ever differ, this screen is the one that is
 * wrong, and the receipt will say so.
 */

export interface TillVariant {
  sku: string;
  label: string;
  price: number;
  stock: number;
}

export interface TillItem {
  slug: string;
  name: string;
  category: string;
  accent: string;
  variants: TillVariant[];
}

export interface TillCategory {
  slug: string;
  name: string;
}

/** A line on the sale being built. */
interface Line {
  key: string;
  /** Catalog SKU, or undefined for a custom amount. */
  variant?: string;
  name: string;
  variantLabel: string;
  qty: number;
  unitPrice: number;
}

/** The recorded sale, exactly as the server reports it back. */
type Receipt = SaleRecord;

/**
 * The four things a counter does, in the order it does them. Square's rail, and
 * for the same reason: ringing up, taking an amount that isn't an item, looking
 * a sale back up when a customer returns, and closing the day. Everything a
 * shopkeeper opened QuickBooks for in the evening is the last one.
 */
type Mode = "library" | "keypad" | "transactions" | "day";

/**
 * Today's sales as the review screens see them. `day` is what the server
 * computed; the screens recompute it locally from `sales` so a sale rung up
 * since the fetch is included without a round trip.
 */
interface LedgerState {
  status: "idle" | "loading" | "ready" | "error";
  sales: SaleRecord[];
  day: DayClose | null;
}

interface Props {
  items: TillItem[];
  categories: TillCategory[];
  registerName: string;
  cashier: string;
  vatRateBp: number;
  durable: boolean;
  /** False when the Books migration hasn't been applied — no sale can be recorded. */
  ready: boolean;
  today: { sales: number; total: number };
}

export default function Till({
  items,
  categories,
  registerName,
  cashier,
  vatRateBp,
  durable,
  ready,
  today,
}: Props) {
  const [lines, setLines] = useState<Line[]>([]);
  const [stage, setStage] = useState<"sell" | "tender" | "done">("sell");
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [picking, setPicking] = useState<TillItem | null>(null);
  const [custom, setCustom] = useState(false);
  const [discount, setDiscount] = useState(0);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [mode, setMode] = useState<Mode>("library");
  const [ledger, setLedger] = useState<LedgerState>({ status: "idle", sales: [], day: null });
  // Takings tick up as sales are rung, so the cashier does not have to reload
  // the page to see the day move.
  const [day, setDay] = useState(today);

  const refresh = useCallback(async () => {
    setLedger((l) => ({ ...l, status: "loading" }));
    try {
      const res = await fetch("/api/till/sales");
      if (!res.ok) throw new Error(String(res.status));
      const body = await res.json();
      setLedger({ status: "ready", sales: body.sales ?? [], day: body.day ?? null });
    } catch {
      setLedger((l) => ({ ...l, status: "error" }));
    }
  }, []);

  // Load the day the first time a review screen is opened, not on mount — the
  // cashier's first action is almost always to ring something up, and a till
  // should not spend its first request on a screen nobody asked for.
  useEffect(() => {
    if ((mode === "transactions" || mode === "day") && ledger.status === "idle") void refresh();
  }, [mode, ledger.status, refresh]);

  const subtotal = lines.reduce((a, l) => a + l.qty * l.unitPrice, 0);
  const total = Math.max(0, subtotal - discount);
  const tax = vatIncludedIn(total, vatRateBp);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((i) => {
      if (category !== "all" && i.category !== category) return false;
      if (!q) return true;
      return (
        i.name.toLowerCase().includes(q) ||
        i.variants.some((v) => v.sku.toLowerCase().includes(q) || v.label.toLowerCase().includes(q))
      );
    });
  }, [items, query, category]);

  function addVariant(item: TillItem, v: TillVariant) {
    setLines((prev) => {
      const at = prev.findIndex((l) => l.variant === v.sku);
      if (at >= 0) {
        const next = [...prev];
        next[at] = { ...next[at], qty: next[at].qty + 1 };
        return next;
      }
      return [
        ...prev,
        {
          key: v.sku,
          variant: v.sku,
          name: item.name,
          variantLabel: v.label,
          qty: 1,
          unitPrice: v.price,
        },
      ];
    });
  }

  function tap(item: TillItem) {
    if (item.variants.length === 1) addVariant(item, item.variants[0]);
    else setPicking(item);
  }

  function setQty(key: string, qty: number) {
    setLines((prev) =>
      qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, qty } : l))
    );
  }

  function clear() {
    setLines([]);
    setDiscount(0);
  }

  function newSale() {
    clear();
    setReceipt(null);
    setQuery("");
    setMode("library");
    setStage("sell");
  }

  return (
    // Fixed overlay rather than a page in the site layout: a till has no use for
    // the shop's nav, footer or shopping assistant, and covering them is far
    // less invasive than splitting the app into two root layouts.
    <div className="fixed inset-0 z-[100] flex flex-col bg-paper-2 print:static print:bg-white">
      <TopBar
        registerName={registerName}
        cashier={cashier}
        durable={durable}
        ready={ready}
        day={day}
        stage={stage}
      />

      {stage === "done" && receipt ? (
        <Done receipt={receipt} vatRateBp={vatRateBp} onNew={newSale} />
      ) : stage === "tender" ? (
        <Tender
          total={total}
          onBack={() => setStage("sell")}
          onDone={(r) => {
            setReceipt(r);
            setDay((d) => ({ sales: d.sales + 1, total: d.total + r.total }));
            // The review screens are now a sale behind. Rather than patch them
            // from the browser's copy, mark them stale: the next time one is
            // opened it re-reads the day from the ledger, which is the thing
            // that is actually authoritative.
            setLedger({ status: "idle", sales: [], day: null });
            setStage("done");
          }}
          lines={lines}
          discount={discount}
        />
      ) : (
        <div className="flex min-h-0 flex-1">
          <NavRail mode={mode} onMode={setMode} />

          <div className="flex min-w-0 flex-1 flex-col">
            {mode === "library" && (
              <>
                <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-5 py-3">
                  <input
                    className="field h-11 max-w-[320px] flex-1"
                    placeholder="Search or scan a barcode"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoComplete="off"
                  />
                  <button type="button" className="btn btn-ghost h-11" onClick={() => setCustom(true)}>
                    Custom amount
                  </button>
                </div>

                <div className="flex gap-2 overflow-x-auto border-b border-line bg-white px-5 py-2.5">
                  {[{ slug: "all", name: "All" }, ...categories].map((c) => (
                    <button
                      key={c.slug}
                      type="button"
                      onClick={() => setCategory(c.slug)}
                      className={`shrink-0 rounded-full px-4 py-2 text-[13.5px] font-bold transition-colors ${
                        category === c.slug
                          ? "bg-ink text-white"
                          : "bg-paper-2 text-ink-2 hover:bg-paper-3"
                      }`}
                    >
                      {c.name}
                    </button>
                  ))}
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto p-4">
                  {shown.length === 0 ? (
                    <p className="px-2 py-10 text-center text-[14px] text-ink-3">
                      Nothing matches “{query}”.
                    </p>
                  ) : (
                    <div className="grid grid-cols-[repeat(auto-fill,minmax(148px,1fr))] gap-3">
                      {shown.map((item) => (
                        <Tile key={item.slug} item={item} onTap={() => tap(item)} />
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {mode === "keypad" && (
              <KeypadView
                onAdd={(name, amount) =>
                  setLines((prev) => [
                    ...prev,
                    { key: `custom-${Date.now()}`, name, variantLabel: "", qty: 1, unitPrice: amount },
                  ])
                }
              />
            )}

            {mode === "transactions" && (
              <TransactionsView state={ledger} onRefresh={refresh} vatRateBp={vatRateBp} />
            )}

            {mode === "day" && (
              <DayView state={ledger} onRefresh={refresh} vatRateBp={vatRateBp} register={registerName} />
            )}
          </div>

          <SaleRail
            lines={lines}
            subtotal={subtotal}
            discount={discount}
            total={total}
            tax={tax}
            vatRateBp={vatRateBp}
            onQty={setQty}
            onClear={clear}
            onDiscount={setDiscount}
            onCharge={() => setStage("tender")}
          />
        </div>
      )}

      {picking && (
        <VariantSheet
          item={picking}
          onPick={(v) => {
            addVariant(picking, v);
            setPicking(null);
          }}
          onClose={() => setPicking(null)}
        />
      )}

      {custom && (
        <CustomSheet
          onAdd={(name, amount) => {
            setLines((prev) => [
              ...prev,
              {
                key: `custom-${Date.now()}`,
                name,
                variantLabel: "",
                qty: 1,
                unitPrice: amount,
              },
            ]);
            setCustom(false);
          }}
          onClose={() => setCustom(false)}
        />
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ chrome -- */

function TopBar({
  registerName,
  cashier,
  durable,
  ready,
  day,
  stage,
}: {
  registerName: string;
  cashier: string;
  durable: boolean;
  ready: boolean;
  day: { sales: number; total: number };
  stage: string;
}) {
  return (
    <div className="shrink-0 border-b border-line bg-white print:hidden">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 px-5 py-3">
        <div className="flex items-baseline gap-2.5">
          <b className="text-[15px] font-extrabold tracking-[-0.02em]">E-Books</b>
          <span className="text-[13px] text-ink-3">{registerName}</span>
        </div>
        <span className="hidden text-[12.5px] text-ink-3 sm:inline">{cashier}</span>
        <div className="ml-auto flex items-center gap-5">
          <div className="text-right">
            <span className="label text-[10px] text-ink-4">Today</span>
            <b className="tnum block text-[15px] leading-tight font-extrabold">{K(day.total)}</b>
          </div>
          <div className="text-right">
            <span className="label text-[10px] text-ink-4">Sales</span>
            <b className="tnum block text-[15px] leading-tight font-extrabold">{day.sales}</b>
          </div>
        </div>
      </div>

      {/* The one thing a cashier must not be left guessing about. Books' whole
          problem to date has been records that looked saved and were not. */}
      {stage !== "done" && !ready && (
        <div className="border-t border-sale/30 bg-coral-wash px-5 py-2 text-[12.5px] text-sale">
          <b>The till can&apos;t record sales yet.</b> The database is connected but{" "}
          <code className="font-mono text-[12px]">0006_books_pos.sql</code>{" "}
          hasn&apos;t been applied, so there is nowhere for a sale to go. Charging will fail rather
          than pretend.
        </div>
      )}
      {stage !== "done" && ready && !durable && (
        <div className="border-t border-mango-bright/40 bg-mango-wash px-5 py-2 text-[12.5px] text-mango">
          <b>Not saving anywhere.</b> No database is configured, so sales are held in memory and lost
          on restart. Don&apos;t trade on this.
        </div>
      )}
    </div>
  );
}

/**
 * A product tile.
 *
 * Deliberately not a block of colour. A wall of saturated gradient tiles is
 * Square's default, but it fights E-MARK's brand — which is one blue on paper —
 * and at forty items it reads as noise rather than as wayfinding. The category
 * accent survives as a single small marker: enough to sort phones from laptops
 * at a glance, not enough to shout. What a cashier actually reads — the name and
 * the price — gets the contrast instead.
 */
function Tile({ item, onTap }: { item: TillItem; onTap: () => void }) {
  const from = Math.min(...item.variants.map((v) => v.price));
  const many = item.variants.length > 1;
  const stock = item.variants.reduce((a, v) => a + v.stock, 0);
  return (
    <button
      type="button"
      onClick={onTap}
      className={`${item.accent} group relative flex h-[112px] flex-col justify-between rounded-md border border-line bg-white p-3 text-left shadow-[var(--shadow-card)] transition-all duration-150 [transition-timing-function:var(--ease-emark)] hover:-translate-y-0.5 hover:border-ink active:scale-[0.97]`}
    >
      <span className="flex items-start gap-2">
        <span className="acc-bg mt-[5px] h-2 w-2 shrink-0 rounded-full" />
        <span className="line-clamp-2 text-[13.5px] leading-[1.2] font-bold text-ink">
          {item.name}
        </span>
      </span>
      <span className="tnum text-[15px] font-extrabold tracking-[-0.02em] text-ink">
        {many && <span className="mr-1 text-[11px] font-semibold text-ink-4">from</span>}
        {K(from)}
      </span>
      {stock <= 0 && (
        <span className="absolute top-2.5 right-2.5 rounded-full bg-paper-3 px-1.5 py-0.5 text-[10px] font-bold text-ink-3">
          none left
        </span>
      )}
    </button>
  );
}

/* -------------------------------------------------------------- sale rail -- */

function SaleRail({
  lines,
  subtotal,
  discount,
  total,
  tax,
  vatRateBp,
  onQty,
  onClear,
  onDiscount,
  onCharge,
}: {
  lines: Line[];
  subtotal: number;
  discount: number;
  total: number;
  tax: number;
  vatRateBp: number;
  onQty: (key: string, qty: number) => void;
  onClear: () => void;
  onDiscount: (n: number) => void;
  onCharge: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");

  return (
    <aside className="flex w-[min(380px,42vw)] shrink-0 flex-col border-l border-line bg-white">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <b className="text-[14px] font-extrabold">Current sale</b>
        {lines.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="text-[12.5px] font-bold text-ink-3 hover:text-sale"
          >
            Clear
          </button>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {lines.length === 0 ? (
          <p className="px-5 py-12 text-center text-[13.5px] leading-relaxed text-ink-3">
            Tap an item to start a sale.
          </p>
        ) : (
          <ul>
            {lines.map((l) => (
              <li key={l.key} className="border-b border-line px-4 py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <b className="block truncate text-[13.5px] font-bold">{l.name}</b>
                    <span className="text-[12px] text-ink-3">
                      {l.variantLabel && `${l.variantLabel} · `}
                      {K(l.unitPrice)} each
                    </span>
                  </div>
                  <b className="tnum shrink-0 text-[14px] font-extrabold">{K(l.qty * l.unitPrice)}</b>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <Step label="−" onClick={() => onQty(l.key, l.qty - 1)} />
                  <span className="tnum w-9 text-center text-[14px] font-bold">{l.qty}</span>
                  <Step label="+" onClick={() => onQty(l.key, l.qty + 1)} />
                  <button
                    type="button"
                    onClick={() => onQty(l.key, 0)}
                    className="ml-auto text-[12px] font-bold text-ink-4 hover:text-sale"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="shrink-0 border-t border-line px-4 py-3">
        {lines.length > 0 && (
          <>
            <Row label="Subtotal" value={K(subtotal)} />
            {discount > 0 && <Row label="Discount" value={`− ${K(discount)}`} accent />}
            {/* Only when a rate is actually set. A "VAT K0" line on every receipt
                would be noise at best and a claim about tax status at worst. */}
            {vatRateBp > 0 && (
              <Row label={`VAT (${(vatRateBp / 100).toFixed(0)}%, included)`} value={K(tax)} muted />
            )}

            {editing ? (
              <div className="mt-2 flex items-center gap-2">
                <input
                  className="field h-10 flex-1"
                  inputMode="numeric"
                  placeholder="Discount in kwacha"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.replace(/[^0-9]/g, ""))}
                  autoFocus
                />
                <button
                  type="button"
                  className="btn btn-ghost h-10 px-4"
                  onClick={() => {
                    onDiscount(Math.min(subtotal, Number(draft || 0)));
                    setEditing(false);
                    setDraft("");
                  }}
                >
                  Apply
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="mt-1 text-[12.5px] font-bold text-brand hover:underline"
              >
                {discount > 0 ? "Change discount" : "Add discount"}
              </button>
            )}
          </>
        )}

        <div className="mt-3 flex items-baseline justify-between">
          <b className="text-[15px] font-extrabold">Total</b>
          <b className="tnum text-[26px] leading-none font-extrabold tracking-[-0.03em]">
            {K(total)}
          </b>
        </div>

        <button
          type="button"
          disabled={lines.length === 0}
          onClick={onCharge}
          className="btn btn-brand mt-3 h-14 w-full text-[16px]"
        >
          Charge {K(total)}
        </button>
      </div>
    </aside>
  );
}

function Step({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="grid h-9 w-9 place-items-center rounded-full border border-line text-[17px] leading-none font-bold text-ink-2 hover:border-ink hover:text-ink"
    >
      {label}
    </button>
  );
}

function Row({
  label,
  value,
  muted,
  accent,
}: {
  label: string;
  value: string;
  muted?: boolean;
  accent?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between py-0.5 text-[13px]">
      <span className={muted ? "text-ink-4" : "text-ink-3"}>{label}</span>
      <span className={`tnum font-semibold ${accent ? "text-sale" : muted ? "text-ink-4" : "text-ink-2"}`}>
        {value}
      </span>
    </div>
  );
}

/* ----------------------------------------------------------------- tender -- */

function Tender({
  total,
  lines,
  discount,
  onBack,
  onDone,
}: {
  total: number;
  lines: Line[];
  discount: number;
  onBack: () => void;
  onDone: (r: Receipt) => void;
}) {
  const [method, setMethod] = useState<TenderMethod>("cash");
  const [cash, setCash] = useState("");
  const [reference, setReference] = useState("");
  const [customer, setCustomer] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tendered = Number(cash || 0);
  const change = method === "cash" ? Math.max(0, tendered - total) : 0;
  const short = method === "cash" && cash !== "" && tendered < total;
  // On account is a debt, so it needs to be a debt owed by *someone*.
  const needsName = method === "credit" && customer.trim() === "";

  async function take() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/till/sale", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          discount,
          customerName: customer.trim() || undefined,
          items: lines.map((l) =>
            l.variant
              ? { variant: l.variant, qty: l.qty }
              : { name: l.name, qty: l.qty, unitPrice: l.unitPrice }
          ),
          payments: [
            {
              method,
              amount: total,
              // Only meaningful for cash, and only when more was handed over
              // than the sale came to.
              tendered: method === "cash" && tendered > total ? tendered : undefined,
              reference: reference.trim() || undefined,
            },
          ],
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        setError(body?.error ?? "That sale could not be recorded.");
        return;
      }
      onDone(body.sale as Receipt);
    } catch {
      // The money is in the room and the record is not. Say so plainly rather
      // than showing a receipt for a sale that was never written.
      setError("Couldn't reach the server. The sale has not been recorded — try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[560px] px-5 py-8">
        <button type="button" onClick={onBack} className="text-[13px] font-bold text-ink-3 hover:text-ink">
          ← Back to the sale
        </button>

        <div className="mt-5 rounded-md border border-line bg-white p-6 text-center">
          <span className="label">Amount due</span>
          <b className="tnum mt-1 block text-[42px] leading-none font-extrabold tracking-[-0.04em]">
            {K(total)}
          </b>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2.5">
          {TENDER_METHODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethod(m)}
              className={`h-14 rounded-md border text-[14.5px] font-bold transition-colors ${
                method === m
                  ? "border-brand bg-brand text-white"
                  : "border-line bg-white text-ink-2 hover:border-ink"
              }`}
            >
              {TENDER_LABEL[m]}
            </button>
          ))}
        </div>

        {method === "cash" && (
          <div className="mt-4 rounded-md border border-line bg-white p-4">
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] font-bold text-ink-3">Cash received</span>
              <b className="tnum text-[22px] font-extrabold">{cash ? K(tendered) : "—"}</b>
            </div>

            <div className="mt-3 flex flex-wrap gap-2">
              {quickCash(total).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => setCash(String(q))}
                  className="rounded-full border border-line px-3.5 py-2 text-[13px] font-bold text-ink-2 hover:border-ink"
                >
                  {q === total ? "Exact" : K(q)}
                </button>
              ))}
            </div>

            <Keypad value={cash} onChange={setCash} />

            <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3">
              <span className="text-[14px] font-bold">Change due</span>
              <b className={`tnum text-[24px] font-extrabold ${change > 0 ? "text-good" : ""}`}>
                {K(change)}
              </b>
            </div>
            {short && (
              <p className="mt-2 text-[12.5px] font-semibold text-sale">
                That is {K(total - tendered)} short of the total.
              </p>
            )}
          </div>
        )}

        {(method === "mobile-money" || method === "card") && (
          <div className="mt-4 rounded-md border border-line bg-white p-4">
            <label className="label" htmlFor="ref">
              {method === "mobile-money" ? "Transaction ID" : "Auth code"}{" "}
              <span className="font-semibold tracking-normal normal-case text-ink-4">(optional)</span>
            </label>
            <input
              id="ref"
              className="field mt-2 h-11"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              placeholder={method === "mobile-money" ? "MTN / Airtel reference" : "Terminal auth code"}
              autoComplete="off"
            />
            <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
              Worth capturing — it is what makes a disputed payment traceable back to the provider.
            </p>
          </div>
        )}

        {method === "credit" && (
          <div className="mt-4 rounded-md border border-line bg-white p-4">
            <label className="label" htmlFor="cust">
              Who owes it
            </label>
            <input
              id="cust"
              className="field mt-2 h-11"
              value={customer}
              onChange={(e) => setCustomer(e.target.value)}
              placeholder="Customer or business name"
              autoComplete="off"
            />
            <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
              This records a receivable, not a payment. Nothing has been collected yet.
            </p>
          </div>
        )}

        {error && (
          <p className="mt-4 rounded-md border border-sale/30 bg-coral-wash px-4 py-3 text-[13px] font-semibold text-sale">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={busy || short || needsName || (method === "cash" && cash === "")}
          onClick={take}
          className="btn btn-brand mt-5 h-16 w-full text-[17px]"
        >
          {busy
            ? "Recording…"
            : method === "cash"
              ? `Take ${K(total)} cash`
              : method === "credit"
                ? `Put ${K(total)} on account`
                : `Take ${K(total)}`}
        </button>
      </div>
    </div>
  );
}

/**
 * What a cashier is actually handed: the exact amount, or a round note above it.
 * Saves the keypad on most sales, which is where the time goes in a queue.
 */
function quickCash(total: number): number[] {
  const steps = [50, 100, 200, 500, 1000, 5000];
  const out = new Set<number>([total]);
  for (const s of steps) {
    const up = Math.ceil(total / s) * s;
    if (up > total) out.add(up);
  }
  return [...out].sort((a, b) => a - b).slice(0, 5);
}

function Keypad({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const keys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "⌫"];
  return (
    <div className="mt-3 grid grid-cols-3 gap-2">
      {keys.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() =>
            onChange(k === "⌫" ? value.slice(0, -1) : (value + k).replace(/^0+(?=\d)/, ""))
          }
          className="h-14 rounded-sm border border-line bg-white text-[19px] font-bold text-ink hover:bg-paper-2 active:scale-[0.97]"
        >
          {k}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- receipt -- */

function Done({
  receipt,
  vatRateBp,
  onNew,
}: {
  receipt: Receipt;
  vatRateBp: number;
  onNew: () => void;
}) {
  const change = changeFrom(receipt);

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[440px] px-5 py-8">
        {change > 0 && (
          <div className="rounded-md border border-good/30 bg-lime-wash p-5 text-center print:hidden">
            <span className="label text-lime">Change due</span>
            <b className="tnum mt-1 block text-[40px] leading-none font-extrabold tracking-[-0.04em] text-good">
              {K(change)}
            </b>
          </div>
        )}

        <div className={change > 0 ? "mt-4" : ""}>
          <ReceiptCard receipt={receipt} vatRateBp={vatRateBp} />
        </div>

        <div className="mt-5 flex gap-2.5 print:hidden">
          <button type="button" onClick={onNew} className="btn btn-brand h-14 flex-1 text-[16px]">
            New sale
          </button>
          <button type="button" onClick={() => window.print()} className="btn btn-ghost h-14 px-5">
            Print
          </button>
        </div>
      </div>
    </div>
  );
}

/** Change owed on a recorded sale: what was handed over, less what it came to. */
function changeFrom(sale: SaleRecord): number {
  const cash = sale.payments.find((p) => p.method === "cash");
  return cash?.tendered ? cash.tendered - sale.total : 0;
}

/**
 * The receipt itself, rendered from what the server recorded rather than from
 * what the browser sent. Shared by the screen a cashier sees straight after
 * taking money and by the copy they pull up when a customer comes back with a
 * fault six months later — those two must be the same document.
 */
function ReceiptCard({ receipt, vatRateBp }: { receipt: SaleRecord; vatRateBp: number }) {
  const cash = receipt.payments.find((p) => p.method === "cash");
  const change = changeFrom(receipt);

  return (
    <div className="rounded-md border border-line bg-white p-6">
      <div className="text-center">
        <b className="text-[16px] font-extrabold tracking-[-0.02em]">E-MARK</b>
        <p className="mt-0.5 text-[12px] text-ink-3">Receipt {receipt.id}</p>
        <p className="text-[11.5px] text-ink-4">{stamp(receipt.createdAt)}</p>
      </div>

      <ul className="mt-5 border-t border-line pt-3">
        {receipt.items.map((i) => (
          <li key={i.position} className="flex items-start justify-between gap-3 py-1.5 text-[13px]">
            <span className="min-w-0">
              <b className="font-semibold">{i.name}</b>
              {i.variantLabel && <span className="text-ink-3"> {i.variantLabel}</span>}
              <span className="tnum block text-[11.5px] text-ink-4">
                {i.qty} × {K(i.unitPrice)}
              </span>
            </span>
            <b className="tnum shrink-0 font-semibold">{K(i.lineTotal)}</b>
          </li>
        ))}
      </ul>

      <div className="mt-3 border-t border-line pt-3">
        <Row label="Subtotal" value={K(receipt.subtotal)} />
        {receipt.discount > 0 && <Row label="Discount" value={`− ${K(receipt.discount)}`} accent />}
        {vatRateBp > 0 && (
          <Row
            label={`VAT (${(vatRateBp / 100).toFixed(0)}%, included)`}
            value={K(receipt.tax)}
            muted
          />
        )}
        <div className="mt-1.5 flex items-baseline justify-between border-t border-line pt-2">
          <b className="text-[14px] font-extrabold">Total</b>
          <b className="tnum text-[20px] font-extrabold tracking-[-0.02em]">{K(receipt.total)}</b>
        </div>
        {receipt.payments.map((p, n) => (
          <Row key={n} label={`Paid — ${TENDER_LABEL[p.method]}`} value={K(p.amount)} muted />
        ))}
        {cash?.tendered ? <Row label="Cash received" value={K(cash.tendered)} muted /> : null}
        {change > 0 && <Row label="Change" value={K(change)} muted />}
        {receipt.customerName && <Row label="Customer" value={receipt.customerName} muted />}
      </div>

      <p className="mt-4 text-center text-[11px] text-ink-4">
        Served by {receipt.cashier}. Keep this receipt for warranty and returns.
      </p>
    </div>
  );
}

/** Lusaka time, always — a receipt is read where it was printed. */
function stamp(iso: string): string {
  return new Date(iso).toLocaleString("en-ZM", {
    timeZone: "Africa/Lusaka",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-ZM", {
    timeZone: "Africa/Lusaka",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* -------------------------------------------------------------- nav rail -- */

const MODES: { id: Mode; label: string }[] = [
  { id: "library", label: "Items" },
  { id: "keypad", label: "Keypad" },
  { id: "transactions", label: "Sales" },
  { id: "day", label: "Day" },
];

/**
 * The rail. Four destinations, no menu, nothing nested — a cashier should never
 * have to remember where something lives, and the sale being built stays on
 * screen whichever of them is open, so switching to look a receipt up mid-queue
 * doesn't cost the queue anything.
 */
function NavRail({ mode, onMode }: { mode: Mode; onMode: (m: Mode) => void }) {
  return (
    <nav className="flex w-[92px] shrink-0 flex-col gap-1.5 border-r border-line bg-white p-2.5">
      {MODES.map((m) => (
        <button
          key={m.id}
          type="button"
          onClick={() => onMode(m.id)}
          aria-current={mode === m.id}
          className={`rounded-md px-2 py-3.5 text-[12.5px] font-bold transition-colors ${
            mode === m.id ? "bg-ink text-white" : "text-ink-3 hover:bg-paper-2 hover:text-ink"
          }`}
        >
          {m.label}
        </button>
      ))}
    </nav>
  );
}

/* ---------------------------------------------------------------- keypad -- */

/**
 * An amount, straight onto the sale. Square's keypad tab, and the reason it
 * exists is the same here: half of what a counter sells on a given day — a
 * repair, a cable out of the drawer, a delivery — is not a tile, and if the till
 * can't take it in five seconds it gets written on paper and never reaches the
 * books.
 */
function KeypadView({ onAdd }: { onAdd: (name: string, amount: number) => void }) {
  const [amount, setAmount] = useState("");
  const [name, setName] = useState("");
  const n = Number(amount || 0);

  function add() {
    if (n <= 0) return;
    onAdd(name.trim() || "Custom amount", n);
    setAmount("");
    setName("");
  }

  return (
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="mx-auto max-w-[380px] px-5 py-6">
        <div className="rounded-md border border-line bg-white p-5 text-center">
          <span className="label">Amount</span>
          <b className="tnum mt-1 block text-[40px] leading-none font-extrabold tracking-[-0.04em]">
            {K(n)}
          </b>
        </div>

        <Keypad value={amount} onChange={setAmount} />

        <input
          className="field mt-3 h-12"
          placeholder="What it's for (optional)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="off"
        />

        <button
          type="button"
          disabled={n <= 0}
          onClick={add}
          className="btn btn-brand mt-3 h-14 w-full text-[16px]"
        >
          Add to sale
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------- transactions -- */

/**
 * Today's sales, and any one of them back in full.
 *
 * This is the screen a shopkeeper opens when a customer walks back in — with a
 * receipt, without one, or with only "I bought it last Tuesday". Searching by
 * receipt number, customer or item is what makes that a ten-second answer rather
 * than a rummage through a paper book.
 */
function TransactionsView({
  state,
  onRefresh,
  vatRateBp,
}: {
  state: LedgerState;
  onRefresh: () => void;
  vatRateBp: number;
}) {
  const [open, setOpen] = useState<SaleRecord | null>(null);
  const [q, setQ] = useState("");

  const found = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return state.sales;
    return state.sales.filter(
      (s) =>
        s.id.toLowerCase().includes(needle) ||
        (s.customerName ?? "").toLowerCase().includes(needle) ||
        s.items.some((i) => i.name.toLowerCase().includes(needle))
    );
  }, [state.sales, q]);

  if (open) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[440px] px-5 py-6">
          <button
            type="button"
            onClick={() => setOpen(null)}
            className="text-[13px] font-bold text-ink-3 hover:text-ink print:hidden"
          >
            ← All sales
          </button>
          <div className="mt-4">
            <ReceiptCard receipt={open} vatRateBp={vatRateBp} />
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn btn-ghost mt-4 h-12 w-full print:hidden"
          >
            Print a copy
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Today's sales" state={state} onRefresh={onRefresh}>
        <input
          className="field h-10 max-w-[260px] flex-1"
          placeholder="Receipt no., customer or item"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          autoComplete="off"
        />
      </ViewHeader>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <Empty state={state} empty="Nothing has been rung up yet today." none={found.length === 0}>
          <ul>
            {found.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => setOpen(s)}
                  className="flex w-full items-center gap-3 border-b border-line px-5 py-3.5 text-left hover:bg-white"
                >
                  <span className="tnum w-[52px] shrink-0 text-[12.5px] font-semibold text-ink-3">
                    {clock(s.createdAt)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <b className="block truncate text-[13.5px] font-bold">
                      {s.customerName ?? summarise(s)}
                    </b>
                    <span className="text-[11.5px] text-ink-4">
                      {s.id} · {s.payments.map((p) => TENDER_LABEL[p.method]).join(", ")}
                      {s.discount > 0 && ` · ${K(s.discount)} off`}
                    </span>
                  </span>
                  <b className="tnum shrink-0 text-[14.5px] font-extrabold">{K(s.total)}</b>
                </button>
              </li>
            ))}
          </ul>
        </Empty>
      </div>
    </div>
  );
}

/** What the sale was, in one line, for a cashier scanning a list. */
function summarise(s: SaleRecord): string {
  const first = s.items[0];
  if (!first) return "Sale";
  const rest = s.items.length - 1;
  const head = first.qty > 1 ? `${first.qty} × ${first.name}` : first.name;
  return rest > 0 ? `${head} +${rest} more` : head;
}

/* ------------------------------------------------------------------- day -- */

/**
 * Close of day — the reason this project exists.
 *
 * Everything here was, until now, an evening spent re-typing a paper book into
 * QuickBooks: what was taken, what was given away, what of it is the VAT
 * portion, and how it splits by tender so the notes in the drawer can be counted
 * against what the till says should be in there. It is a report of the ledger,
 * not a second set of arithmetic — the same rows an accountant would be shown.
 */
function DayView({
  state,
  onRefresh,
  vatRateBp,
  register,
}: {
  state: LedgerState;
  onRefresh: () => void;
  vatRateBp: number;
  register: string;
}) {
  const [counted, setCounted] = useState("");

  // Recomputed from the sales in hand rather than trusting the `day` the fetch
  // came with: identical arithmetic (same function as the server's), and it
  // stays right if this screen ever filters.
  const day = useMemo(() => closeOut(state.sales), [state.sales]);
  const cash = day.byTender.find((t) => t.method === "cash")?.amount ?? 0;
  const over = counted === "" ? null : Number(counted) - cash;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <ViewHeader title="Day" state={state} onRefresh={onRefresh} />

      <div className="min-h-0 flex-1 overflow-y-auto">
        {/* Zeroes are a claim about the day. Only make it once the ledger has
            actually been read — see Empty. */}
        <Empty state={state} empty="" none={false}>
        <div className="mx-auto max-w-[520px] px-5 py-6">
          <div className="rounded-md border border-line bg-white p-6 text-center">
            <span className="label">Taken today · {register}</span>
            <b className="tnum mt-1 block text-[42px] leading-none font-extrabold tracking-[-0.04em]">
              {K(day.net)}
            </b>
            <p className="mt-1.5 text-[12.5px] text-ink-3">
              {day.sales} {day.sales === 1 ? "sale" : "sales"} ·{" "}
              {new Date().toLocaleDateString("en-ZM", {
                timeZone: "Africa/Lusaka",
                dateStyle: "full",
              })}
            </p>
          </div>

          <Panel title="Takings">
            <Row label="Gross" value={K(day.gross)} />
            {day.discount > 0 && <Row label="Discounts given" value={`− ${K(day.discount)}`} accent />}
            {vatRateBp > 0 && (
              <Row
                label={`VAT (${(vatRateBp / 100).toFixed(0)}%, included)`}
                value={K(day.tax)}
                muted
              />
            )}
            <div className="mt-1.5 flex items-baseline justify-between border-t border-line pt-2">
              <b className="text-[14px] font-extrabold">Net taken</b>
              <b className="tnum text-[19px] font-extrabold tracking-[-0.02em]">{K(day.net)}</b>
            </div>
          </Panel>

          <Panel title="By tender">
            {day.byTender.length === 0 ? (
              <p className="py-1 text-[13px] text-ink-3">Nothing taken yet.</p>
            ) : (
              day.byTender.map((t) => (
                <Row
                  key={t.method}
                  label={`${TENDER_LABEL[t.method]} · ${t.count}`}
                  value={K(t.amount)}
                />
              ))
            )}
            {day.byTender.some((t) => t.method === "credit") && (
              <p className="mt-2 text-[11.5px] leading-relaxed text-ink-4">
                On account is money owed, not money taken — it is in the net above because the goods
                left, but none of it is in the drawer.
              </p>
            )}
          </Panel>

          <Panel title="Count the drawer">
            <div className="flex items-center gap-2.5">
              <input
                className="field h-12 flex-1"
                inputMode="numeric"
                placeholder="Cash counted, in kwacha"
                value={counted}
                onChange={(e) => setCounted(e.target.value.replace(/[^0-9]/g, ""))}
              />
              {counted !== "" && (
                <button
                  type="button"
                  onClick={() => setCounted("")}
                  className="text-[12.5px] font-bold text-ink-3 hover:text-ink"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="mt-3">
              <Row label="Cash the till says" value={K(cash)} />
              {over !== null && (
                <div className="mt-1.5 flex items-baseline justify-between border-t border-line pt-2">
                  <b className="text-[14px] font-extrabold">
                    {over === 0 ? "Balanced" : over > 0 ? "Over" : "Short"}
                  </b>
                  <b
                    className={`tnum text-[19px] font-extrabold ${
                      over === 0 ? "text-good" : "text-sale"
                    }`}
                  >
                    {over === 0 ? K(0) : `${over > 0 ? "+" : "−"} ${K(Math.abs(over))}`}
                  </b>
                </div>
              )}
            </div>
            {/* Said plainly, because a figure that looks recorded and isn't is
                exactly the failure Books exists to stop. Drawer sessions —
                opening float, a saved over/short attributable to a cashier —
                are still to come; see the end of 0006_books_pos.sql. */}
            <p className="mt-3 text-[11.5px] leading-relaxed text-ink-4">
              This count is worked out on screen and not saved. It also ignores any float the drawer
              opened with — subtract that before comparing.
            </p>
          </Panel>
        </div>
        </Empty>
      </div>
    </div>
  );
}

/* ------------------------------------------------------- shared furniture -- */

function ViewHeader({
  title,
  state,
  onRefresh,
  children,
}: {
  title: string;
  state: LedgerState;
  onRefresh: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-5 py-3">
      <b className="text-[14px] font-extrabold">{title}</b>
      {children}
      <button
        type="button"
        onClick={onRefresh}
        disabled={state.status === "loading"}
        className="ml-auto text-[12.5px] font-bold text-brand hover:underline disabled:text-ink-4 disabled:no-underline"
      >
        {state.status === "loading" ? "Reading…" : "Refresh"}
      </button>
    </div>
  );
}

function Panel({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-4 rounded-md border border-line bg-white p-5">
      <b className="text-[13px] font-extrabold">{title}</b>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

/**
 * Nothing to show, and the three reasons why are different things: still
 * reading, couldn't read, and read fine but the day is empty. A till that says
 * "no sales" when it actually failed to reach the ledger is lying about money.
 */
function Empty({
  state,
  empty,
  none,
  children,
}: {
  state: LedgerState;
  empty: string;
  none: boolean;
  children: React.ReactNode;
}) {
  if (state.status === "error") {
    return (
      <p className="px-5 py-12 text-center text-[13.5px] leading-relaxed text-sale">
        Couldn&apos;t read today&apos;s sales. This screen is blank because the ledger is out of
        reach, not because nothing was sold.
      </p>
    );
  }
  if (state.status === "loading" || state.status === "idle") {
    return <p className="px-5 py-12 text-center text-[13.5px] text-ink-3">Reading the day…</p>;
  }
  if (none) return <p className="px-5 py-12 text-center text-[13.5px] text-ink-3">{empty}</p>;
  return <>{children}</>;
}

/* ----------------------------------------------------------------- sheets -- */

function Sheet({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-[110] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[440px] rounded-t-lg border border-line bg-white p-5 sm:rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        {children}
      </div>
    </div>
  );
}

function VariantSheet({
  item,
  onPick,
  onClose,
}: {
  item: TillItem;
  onPick: (v: TillVariant) => void;
  onClose: () => void;
}) {
  return (
    <Sheet onClose={onClose}>
      <b className="text-[15px] font-extrabold">{item.name}</b>
      <p className="mt-0.5 text-[12.5px] text-ink-3">Which one?</p>
      <div className="mt-4 grid gap-2">
        {item.variants.map((v) => (
          <button
            key={v.sku}
            type="button"
            onClick={() => onPick(v)}
            className="flex items-center justify-between rounded-md border border-line px-4 py-3.5 text-left hover:border-ink"
          >
            <span>
              <b className="block text-[14px] font-bold">{v.label}</b>
              <span className="text-[11.5px] text-ink-4">
                {v.sku} · {v.stock > 0 ? `${v.stock} in stock` : "none in stock"}
              </span>
            </span>
            <b className="tnum text-[15px] font-extrabold">{K(v.price)}</b>
          </button>
        ))}
      </div>
    </Sheet>
  );
}

function CustomSheet({
  onAdd,
  onClose,
}: {
  onAdd: (name: string, amount: number) => void;
  onClose: () => void;
}) {
  const [name, setName] = useState("");
  const [amount, setAmount] = useState("");
  const n = Number(amount || 0);
  return (
    <Sheet onClose={onClose}>
      <b className="text-[15px] font-extrabold">Custom amount</b>
      <p className="mt-0.5 text-[12.5px] leading-relaxed text-ink-3">
        For something the catalog doesn&apos;t carry — a repair, a delivery charge, a part.
      </p>
      <input
        className="field mt-4 h-12"
        placeholder="What it's for"
        value={name}
        onChange={(e) => setName(e.target.value)}
        autoFocus
      />
      <input
        className="field mt-2.5 h-12"
        placeholder="Amount in kwacha"
        inputMode="numeric"
        value={amount}
        onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ""))}
      />
      <div className="mt-4 flex gap-2.5">
        <button
          type="button"
          disabled={!name.trim() || n <= 0}
          onClick={() => onAdd(name.trim(), n)}
          className="btn btn-brand h-12 flex-1"
        >
          Add {n > 0 ? K(n) : ""}
        </button>
        <button type="button" onClick={onClose} className="btn btn-ghost h-12 px-5">
          Cancel
        </button>
      </div>
    </Sheet>
  );
}
