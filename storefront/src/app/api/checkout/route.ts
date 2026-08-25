import { NextResponse } from "next/server";
import { getVariant } from "@/lib/catalog";
import { getProduct } from "@/lib/catalog-db";
import { unitPrice } from "@/lib/pricing";
import { currentTier } from "@/lib/session";
import { makeId, saveOrder, type OrderItem, type OrderRecord } from "@/lib/store";
import { notifyOps } from "@/lib/notify";

interface CheckoutBody {
  method: "mobile-money" | "bank-transfer" | "quote";
  customer: {
    name: string;
    business?: string;
    email: string;
    phone: string;
    delivery: "delivery" | "pickup";
    address?: string;
    notes?: string;
  };
  lines: { slug: string; sku: string; qty: number }[];
}

export async function POST(req: Request) {
  let body: CheckoutBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }

  const { method, customer, lines } = body;
  if (!["mobile-money", "bank-transfer", "quote"].includes(method))
    return NextResponse.json({ error: "Unknown payment method" }, { status: 400 });
  if (!customer?.name?.trim() || !customer?.phone?.trim() || !/.+@.+\..+/.test(customer?.email ?? ""))
    return NextResponse.json({ error: "Name, valid email and phone are required" }, { status: 400 });
  if (!Array.isArray(lines) || lines.length === 0)
    return NextResponse.json({ error: "Your order is empty" }, { status: 400 });
  if (customer.delivery === "delivery" && !customer.address?.trim())
    return NextResponse.json({ error: "Delivery address is required" }, { status: 400 });

  // Server-side price resolution — the client never sets a price.
  const tier = await currentTier();
  const items: OrderItem[] = [];
  for (const l of lines) {
    const p = await getProduct(l.slug);
    if (!p) return NextResponse.json({ error: `Unknown product: ${l.slug}` }, { status: 400 });
    const v = getVariant(p, l.sku);
    const qty = Math.max(1, Math.min(500, Math.floor(Number(l.qty) || 1)));
    items.push({
      slug: p.slug,
      sku: v.sku,
      name: p.name,
      variantLabel: v.label,
      qty,
      unitPrice: unitPrice(v, tier),
    });
  }
  const subtotal = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  const kind = method === "quote" ? "quote" : "order";
  const order: OrderRecord = {
    id: makeId(kind),
    kind,
    status: kind === "quote" ? "quote_requested" : "placed",
    paymentMethod: method,
    tier,
    customer: {
      name: customer.name.trim().slice(0, 120),
      business: customer.business?.trim().slice(0, 120) || undefined,
      email: customer.email.trim().toLowerCase().slice(0, 160),
      phone: customer.phone.trim().slice(0, 40),
      delivery: customer.delivery === "pickup" ? "pickup" : "delivery",
      address: customer.address?.trim().slice(0, 300) || undefined,
      notes: customer.notes?.trim().slice(0, 1000) || undefined,
    },
    items,
    subtotal,
    createdAt: new Date().toISOString(),
  };

  await saveOrder(order);
  await notifyOps(order);

  return NextResponse.json({ order });
}
