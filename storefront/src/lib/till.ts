/**
 * Till vocabulary shared by the browser and the server.
 *
 * Separate from ./books on purpose: that module reaches the database, and a
 * client component importing a tender label from it would drag `pg` and the
 * connection layer into the browser bundle. This file must stay free of
 * server-only imports — the same rule ./catalog follows for the same reason.
 */

export type TenderMethod = "cash" | "mobile-money" | "card" | "credit";

/** How each method is named to a cashier and on a receipt. */
export const TENDER_LABEL: Record<TenderMethod, string> = {
  cash: "Cash",
  "mobile-money": "Mobile money",
  card: "Card",
  // Not "credit": on a receipt that reads as a credit card. This is a debt.
  credit: "On account",
};

export const TENDER_METHODS: TenderMethod[] = ["cash", "mobile-money", "card", "credit"];

/** A line on a recorded sale, as the server reports it back for the receipt. */
export interface SaleLine {
  position: number;
  variant: string | null;
  name: string;
  variantLabel: string;
  qty: number;
  unitPrice: number;
  lineTotal: number;
}

export interface SalePayment {
  method: TenderMethod;
  amount: number;
  tendered: number | null;
  reference: string | null;
}

export interface SaleRecord {
  id: string;
  tenant: string;
  register: string;
  cashier: string;
  status: "completed" | "voided" | "refunded";
  subtotal: number;
  discount: number;
  total: number;
  tax: number;
  customerName: string | null;
  customerPhone: string | null;
  note: string | null;
  createdAt: string;
  items: SaleLine[];
  payments: SalePayment[];
}

/* ---------------------------------------------------------------- day close -- */

/**
 * The day close — what QuickBooks was being opened for every evening. Gross
 * takings, what was given away, the VAT portion, and the split by tender so the
 * cash in the drawer can be counted against what the till says should be there.
 *
 * Pure, and here rather than in ./books, because the Day view recomputes it in
 * the browser as sales are rung and the API returns it for a fresh load. One
 * implementation, so the two can't disagree.
 */
export function closeOut(sales: SaleRecord[]): DayClose {
  const byTender = new Map<TenderMethod, TenderLine>();
  for (const s of sales) {
    for (const p of s.payments) {
      const line = byTender.get(p.method) ?? { method: p.method, count: 0, amount: 0 };
      line.count += 1;
      line.amount += p.amount;
      byTender.set(p.method, line);
    }
  }
  return {
    sales: sales.length,
    gross: sales.reduce((a, s) => a + s.subtotal, 0),
    discount: sales.reduce((a, s) => a + s.discount, 0),
    tax: sales.reduce((a, s) => a + s.tax, 0),
    net: sales.reduce((a, s) => a + s.total, 0),
    byTender: [...byTender.values()].sort((a, b) => b.amount - a.amount),
  };
}

export interface TenderLine {
  method: TenderMethod;
  count: number;
  amount: number;
}

/** The day close — the figure a counter is reconciled against at close of day. */
export interface DayClose {
  sales: number;
  /** Line totals before any discount. */
  gross: number;
  discount: number;
  /** The VAT portion contained in `net`, not an addition to it. */
  tax: number;
  /** What was actually taken: gross less discount. */
  net: number;
  byTender: TenderLine[];
}

/**
 * VAT is quoted inclusive — the shelf price already contains it — so the tax is
 * the portion *of* the total, not an addition to it. Mirrors the same expression
 * in record_sale; the database is authoritative and this is for display only.
 */
export function vatIncludedIn(total: number, rateBp: number): number {
  if (rateBp <= 0) return 0;
  return Math.round((total * rateBp) / (10000 + rateBp));
}
