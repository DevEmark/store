"use client";

import { useState } from "react";
import { useCart } from "./cart";

/**
 * Buy that again.
 *
 * Consumers repeat-buy the small things — cables, chargers, a controller — and
 * digging back through an order to re-find them is the friction that sends
 * them somewhere else. Adds silently and reports once, rather than firing a
 * toast per line.
 */
export default function ReorderButton({
  items,
  className = "",
}: {
  items: { slug: string; sku: string; qty: number }[];
  className?: string;
}) {
  const { add, setDrawerOpen, product } = useCart();
  const [gone, setGone] = useState(false);

  const reorder = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    // Anything no longer in the catalog is skipped — a basket that silently
    // contains a discontinued SKU fails at checkout instead of here.
    const live = items.filter((i) => product(i.slug));
    if (live.length === 0) {
      setGone(true);
      return;
    }
    for (const i of live) add(i.slug, i.sku, i.qty, { silent: true });
    setDrawerOpen(true);
  };

  if (gone) {
    return <span className={`text-[12px] text-ink-4 ${className}`}>No longer in the range</span>;
  }

  return (
    <button
      onClick={reorder}
      className={`rounded-full border border-line bg-white px-3.5 py-1.5 text-[12px] font-bold transition-colors hover:border-ink ${className}`}
    >
      Buy again
    </button>
  );
}
