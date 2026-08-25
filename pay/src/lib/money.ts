/**
 * Money.
 *
 * The `shop_*` tables hold **ngwee** — a K180 tote bag is `18000`. Nothing in
 * this app is allowed to hold kwacha in a variable, because the moment both
 * units exist someone adds them together. Convert at the edges only: parse on
 * the way in, format on the way out.
 */

/** Ngwee. Always an integer. */
export type Ngwee = number;

const NGWEE_PER_KWACHA = 100;

/** "12.50" → 1250. Rejects anything that is not a plain positive number. */
export function parseKwacha(input: string): Ngwee | null {
  const cleaned = input.replace(/[\s,]/g, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Math.round(Number(cleaned) * NGWEE_PER_KWACHA);
}

/** 1250 → "K 12.50". Whole amounts drop the decimals: K 500, not K 500.00. */
export function formatKwacha(ngwee: Ngwee): string {
  const whole = ngwee % NGWEE_PER_KWACHA === 0;
  return `K ${(ngwee / NGWEE_PER_KWACHA).toLocaleString("en-ZM", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

/** Same, without the currency mark — for a figure that already sits under one. */
export function formatAmount(ngwee: Ngwee): string {
  const whole = ngwee % NGWEE_PER_KWACHA === 0;
  return (ngwee / NGWEE_PER_KWACHA).toLocaleString("en-ZM", {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  });
}
