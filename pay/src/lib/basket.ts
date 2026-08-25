import "server-only";

import { customAmountVariant, type Line } from "@/lib/shop";

/**
 * What the till posts, and how it becomes sale lines.
 *
 * A catalogue line names a variant and a quantity and nothing else — the price
 * comes from the database, so a tampered form cannot sell a phone for one
 * ngwee. Only the custom line carries an amount, because that is the entire
 * point of it.
 *
 * Lives here rather than beside either caller because both the cash path and
 * the mobile-money path need exactly this, and two copies would drift.
 */

export type BasketLine =
  | { kind: "item"; variantId: string; quantity: number }
  | { kind: "custom"; amount: number; quantity: number };

export type Resolved = { ok: true; lines: Line[] } | { ok: false; message: string };

export async function resolveLines(
  token: string,
  storeId: string,
  basket: BasketLine[],
): Promise<Resolved> {
  if (basket.length === 0) return { ok: false, message: "Nothing to charge." };

  const lines: Line[] = [];

  for (const line of basket) {
    const quantity = Math.max(1, Math.min(999, Math.round(line.quantity)));

    if (line.kind === "custom") {
      const amount = Math.round(line.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, message: "That amount is not a number." };
      }
      const variantId = await customAmountVariant(token, storeId);
      if (!variantId) return { ok: false, message: "Could not record a custom amount." };
      lines.push({ variantId, quantity, unitPrice: amount });
    } else {
      lines.push({ variantId: line.variantId, quantity });
    }
  }

  return { ok: true, lines };
}
