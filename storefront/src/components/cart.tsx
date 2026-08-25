"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { getVariant, type CartProduct, type Variant } from "@/lib/catalog";
import { K, unitPrice, type Tier } from "@/lib/pricing";
import { track } from "@/lib/analytics";
import ProductMedia from "./ProductMedia";

export interface CartLine {
  slug: string;
  sku: string;
  qty: number;
}

interface CartCtx {
  tier: Tier;
  lines: CartLine[];
  count: number;
  subtotal: number;
  /** False until the stored basket has been read back off the device. */
  hydrated: boolean;
  /** Catalog lookup for client components — the server passes the snapshot in. */
  product: (slug: string) => CartProduct | undefined;
  variant: (product: CartProduct, sku?: string | null) => Variant;
  add: (slug: string, sku: string, qty?: number, opts?: { silent?: boolean }) => void;
  setQty: (sku: string, qty: number) => void;
  remove: (sku: string) => void;
  clear: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const Ctx = createContext<CartCtx | null>(null);
const STORAGE_KEY = "emark-cart-v1";

export function useCart(): CartCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useCart outside CartProvider");
  return ctx;
}

export function CartProvider({
  tier,
  catalog,
  children,
}: {
  tier: Tier;
  catalog: CartProduct[];
  children: React.ReactNode;
}) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const bySlug = useMemo(() => new Map(catalog.map((p) => [p.slug, p])), [catalog]);
  const product = useCallback((slug: string) => bySlug.get(slug), [bySlug]);
  const [drawerOpen, setDrawerOpenState] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const [hydrated, setHydrated] = useState(false);

  // hydrate from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setLines(JSON.parse(raw));
    } catch {}
    setHydrated(true);
  }, []);
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {}
  }, [lines]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);

  /**
   * What a basket line is, in analytics terms. Kept in one place so "Product
   * Added to Cart" and "Product Removed from Cart" describe the same thing and
   * can be charted against each other.
   */
  const lineProps = useCallback(
    (slug: string, sku: string, qty: number) => {
      const p = product(slug);
      if (!p) return { slug, sku, qty, tier };
      const v = getVariant(p, sku);
      const price = unitPrice(v, tier);
      return {
        slug,
        sku,
        name: p.name,
        category: p.category,
        variant: v.label,
        qty,
        unit_price: price,
        value: price * qty,
        currency: "ZMW",
        tier,
      };
    },
    [product, tier]
  );

  const add = useCallback(
    (slug: string, sku: string, qty = 1, opts?: { silent?: boolean }) => {
      setLines((prev) => {
        const at = prev.findIndex((l) => l.sku === sku);
        if (at >= 0) {
          const next = [...prev];
          next[at] = { ...next[at], qty: next[at].qty + qty };
          return next;
        }
        return [...prev, { slug, sku, qty }];
      });
      // Bulk adds (the assistant filling a cart) summarise once themselves
      // rather than firing a toast per line.
      if (!opts?.silent) showToast(`${product(slug)?.name ?? "Item"} added`);
      // `silent` is only ever set by the assistant filling a basket, so it
      // doubles as the flag that says this add was not a shopper's own click.
      track("Product Added to Cart", { ...lineProps(slug, sku, qty), bulk: Boolean(opts?.silent) });
    },
    [showToast, product, lineProps]
  );

  // The events are fired outside the state updater on purpose: React may run an
  // updater more than once, and an event sent from inside one would be counted
  // twice.
  const setQty = useCallback(
    (sku: string, qty: number) => {
      const line = lines.find((l) => l.sku === sku);
      if (line) {
        if (qty <= 0) track("Product Removed from Cart", lineProps(line.slug, sku, line.qty));
        else if (qty !== line.qty)
          track("Cart Quantity Changed", { ...lineProps(line.slug, sku, qty), previous_qty: line.qty });
      }
      setLines((prev) =>
        qty <= 0 ? prev.filter((l) => l.sku !== sku) : prev.map((l) => (l.sku === sku ? { ...l, qty } : l))
      );
    },
    [lines, lineProps]
  );

  const remove = useCallback(
    (sku: string) => {
      const line = lines.find((l) => l.sku === sku);
      if (line) track("Product Removed from Cart", lineProps(line.slug, sku, line.qty));
      setLines((prev) => prev.filter((l) => l.sku !== sku));
    },
    [lines, lineProps]
  );

  const clear = useCallback(() => setLines([]), []);

  const { count, subtotal } = useMemo(() => {
    let count = 0;
    let subtotal = 0;
    for (const l of lines) {
      const p = product(l.slug);
      if (!p) continue;
      const v = getVariant(p, l.sku);
      count += l.qty;
      subtotal += l.qty * unitPrice(v, tier);
    }
    return { count, subtotal };
  }, [lines, tier, product]);

  /**
   * Opening the drawer is the shopper looking at their basket, wherever they
   * did it from — the nav, an add, the assistant. Tracked here so there is one
   * "Cart Viewed" rather than one per entry point.
   */
  const setDrawerOpen = useCallback(
    (open: boolean) => {
      if (open) track("Cart Viewed", { surface: "drawer", items: count, subtotal, currency: "ZMW", tier });
      setDrawerOpenState(open);
    },
    [count, subtotal, tier]
  );

  const value = useMemo(
    () => ({
      tier,
      lines,
      count,
      subtotal,
      hydrated,
      product,
      variant: getVariant,
      add,
      setQty,
      remove,
      clear,
      drawerOpen,
      setDrawerOpen,
    }),
    [tier, lines, count, subtotal, hydrated, product, add, setQty, remove, clear, drawerOpen, setDrawerOpen]
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <CartDrawer />
      <div
        aria-live="polite"
        className={`fixed left-1/2 bottom-6 z-[110] flex -translate-x-1/2 items-center gap-2 rounded-full bg-ink px-5 py-3 text-[13.5px] font-semibold text-white shadow-[var(--shadow-pop)] transition-all duration-300 ${
          toast ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
        }`}
      >
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5FE39B" strokeWidth="2.4">
          <path d="M20 6L9 17l-5-5" />
        </svg>
        {toast}
      </div>
    </Ctx.Provider>
  );
}

export function QtyStepper({ qty, onChange }: { qty: number; onChange: (q: number) => void }) {
  return (
    <div className="inline-flex items-center rounded-full border border-line bg-white">
      <button
        aria-label="Decrease quantity"
        onClick={() => onChange(qty - 1)}
        className="grid h-8 w-8 place-items-center text-ink-2 transition-colors hover:text-ink"
      >
        −
      </button>
      <span className="tnum min-w-7 text-center text-[13px] font-bold">{qty}</span>
      <button
        aria-label="Increase quantity"
        onClick={() => onChange(qty + 1)}
        className="grid h-8 w-8 place-items-center text-ink-2 transition-colors hover:text-ink"
      >
        +
      </button>
    </div>
  );
}

function CartDrawer() {
  const { tier, lines, subtotal, setQty, remove, drawerOpen, setDrawerOpen, product } = useCart();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    if (drawerOpen) window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen, setDrawerOpen]);

  return (
    <>
      <div
        onClick={() => setDrawerOpen(false)}
        className={`fixed inset-0 z-[90] bg-ink/40 backdrop-blur-[3px] transition-opacity duration-300 ${
          drawerOpen ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
      <aside
        aria-label="Your basket"
        className={`fixed top-0 right-0 z-[95] flex h-full w-[min(420px,92vw)] flex-col bg-white shadow-[var(--shadow-pop)] transition-transform duration-[420ms] [transition-timing-function:var(--ease-emark)] ${
          drawerOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <b className="text-base">Your basket</b>
          <button
            aria-label="Close cart"
            onClick={() => setDrawerOpen(false)}
            className="grid h-9 w-9 place-items-center rounded-xs transition-colors hover:bg-paper-2"
          >
            ✕
          </button>
        </div>
        <div className="flex-1 space-y-3 overflow-y-auto px-6 py-4">
          {lines.length === 0 && (
            <p className="mt-14 text-center text-sm text-ink-3">
              Your basket is empty.
              <br />
              Add something to see your {tier === "trade" ? "trade " : ""}total.
            </p>
          )}
          {lines.map((l) => {
            const p = product(l.slug);
            if (!p) return null;
            const v = getVariant(p, l.sku);
            return (
              <div key={l.sku} className="flex items-center gap-3 border-b border-line pb-3">
                <Link href={`/product/${p.slug}`} onClick={() => setDrawerOpen(false)}>
                  <ProductMedia product={p} className="h-14 w-14 rounded-xs border border-line" padding="p-1.5" sizes="56px" />
                </Link>
                <div className="min-w-0">
                  <Link
                    href={`/product/${p.slug}`}
                    onClick={() => setDrawerOpen(false)}
                    className="block truncate text-[13.5px] font-semibold"
                  >
                    {p.name}
                  </Link>
                  <div className="text-[12.5px] text-ink-3">
                    {v.label} · {K(unitPrice(v, tier))}
                  </div>
                  <div className="mt-1.5">
                    <QtyStepper qty={l.qty} onChange={(q) => setQty(l.sku, q)} />
                  </div>
                </div>
                <button
                  onClick={() => remove(l.sku)}
                  className="ml-auto text-xs text-ink-4 transition-colors hover:text-ink"
                >
                  Remove
                </button>
              </div>
            );
          })}
        </div>
        <div className="space-y-3 border-t border-line px-6 py-5">
          <div className="flex justify-between text-[15px] font-extrabold">
            <span>{tier === "trade" ? "Trade total" : "Total"}</span>
            <span className="tnum">{K(subtotal)}</span>
          </div>
          <Link
            href="/checkout"
            onClick={() => setDrawerOpen(false)}
            className={`btn btn-brand w-full ${lines.length === 0 ? "pointer-events-none opacity-50" : ""}`}
          >
            Checkout
          </Link>
          <Link
            href="/checkout?method=quote"
            onClick={() => setDrawerOpen(false)}
            className={`btn btn-ghost w-full ${lines.length === 0 ? "pointer-events-none opacity-50" : ""}`}
          >
            Ask for a business price
          </Link>
          <p className="text-center text-[11.5px] text-ink-3">
            Delivery confirmed before dispatch · receipt kept
          </p>
        </div>
      </aside>
    </>
  );
}
