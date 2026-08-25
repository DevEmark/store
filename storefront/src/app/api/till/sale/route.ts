import { NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { isOps } from "@/lib/ops";
import { recordSale, SaleRejected, type SaleInput, type TenderInput } from "@/lib/books";
import { TENDER_METHODS, type TenderMethod } from "@/lib/till";

/**
 * Takes a payment at the counter.
 *
 * The gate is the same allowlist as /till itself, checked again here: a route
 * that writes money must not rely on the page having checked, because a request
 * does not have to come from the page.
 *
 * Note what this handler does *not* accept — a price for a catalog line, or a
 * total. Those come from `record_sale` in the database (see
 * supabase/migrations/0006_books_pos.sql), so a crafted request cannot sell a
 * laptop for one kwacha or record a payment larger than the sale.
 */

const MAX_LINES = 100;
/** A single line, in whole kwacha. High enough for any real sale, low enough to make a typo obvious. */
const MAX_CUSTOM = 10_000_000;

const int = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isInteger(n) ? n : null;
};

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!(await isOps(session.email))) {
    return NextResponse.json({ error: "Not allowed to take payments" }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  /* ---- lines ---- */

  const rawItems = Array.isArray(body.items) ? body.items : null;
  if (!rawItems || rawItems.length === 0) {
    return NextResponse.json({ error: "A sale needs at least one line" }, { status: 400 });
  }
  if (rawItems.length > MAX_LINES) {
    return NextResponse.json({ error: `A sale cannot have more than ${MAX_LINES} lines` }, { status: 400 });
  }

  const items: SaleInput["items"] = [];
  for (const raw of rawItems as Record<string, unknown>[]) {
    const qty = int(raw.qty);
    if (qty === null || qty <= 0) {
      return NextResponse.json({ error: "Every line needs a whole, positive quantity" }, { status: 400 });
    }

    const variant = str(raw.variant, 64);
    if (variant) {
      // Catalog line: SKU and quantity only. The price is the database's to say.
      items.push({ variant, qty });
      continue;
    }

    // Custom line: it carries its own price, because there is nothing to look up.
    const name = str(raw.name, 120);
    const unitPrice = int(raw.unitPrice);
    if (!name) {
      return NextResponse.json({ error: "A custom line needs a description" }, { status: 400 });
    }
    if (unitPrice === null || unitPrice <= 0 || unitPrice > MAX_CUSTOM) {
      return NextResponse.json({ error: "A custom line needs a sensible amount" }, { status: 400 });
    }
    items.push({ name, qty, unitPrice });
  }

  /* ---- tender ---- */

  const rawPayments = Array.isArray(body.payments) ? body.payments : null;
  if (!rawPayments || rawPayments.length === 0) {
    return NextResponse.json({ error: "A sale needs a payment" }, { status: 400 });
  }

  const payments: TenderInput[] = [];
  for (const raw of rawPayments as Record<string, unknown>[]) {
    const method = TENDER_METHODS.find((m) => m === raw.method) as TenderMethod | undefined;
    if (!method) return NextResponse.json({ error: "Unknown payment method" }, { status: 400 });

    const amount = int(raw.amount);
    if (amount === null || amount <= 0) {
      return NextResponse.json({ error: "A payment needs a positive amount" }, { status: 400 });
    }

    const tendered = raw.tendered === undefined || raw.tendered === null ? null : int(raw.tendered);
    if (tendered !== null && (tendered < amount || method !== "cash")) {
      return NextResponse.json(
        { error: "Cash received can only be recorded on a cash payment, and cannot be less than the amount" },
        { status: 400 }
      );
    }

    payments.push({
      method,
      amount,
      tendered: tendered ?? undefined,
      reference: str(raw.reference, 120) || undefined,
    });
  }

  const discount = int(body.discount) ?? 0;
  if (discount < 0) {
    return NextResponse.json({ error: "A discount cannot be negative" }, { status: 400 });
  }

  /* ---- record ---- */

  try {
    const sale = await recordSale({
      cashier: session.email,
      discount,
      customerName: str(body.customerName, 160) || undefined,
      customerPhone: str(body.customerPhone, 40) || undefined,
      note: str(body.note, 500) || undefined,
      items,
      payments,
    });
    return NextResponse.json({ sale });
  } catch (e) {
    // The sale itself was wrong — the cashier can fix it and try again.
    if (e instanceof SaleRejected) {
      return NextResponse.json({ error: e.message }, { status: 400 });
    }
    // Nothing took the write. Never answer 200 here: the cashier is about to
    // hand over goods on the strength of this response.
    console.error("[emark] till: sale not recorded:", e);
    return NextResponse.json(
      { error: "The sale could not be saved. Nothing has been recorded — try again." },
      { status: 503 }
    );
  }
}
