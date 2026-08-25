import type { Product } from "./catalog";
import { getVariant } from "./catalog";
import { getCatalog, searchProducts, type Catalog } from "./catalog-db";
import { K, fromPrice, savingsPct, unitPrice, type Tier } from "./pricing";

/**
 * Tools the shopping assistant can call. Every tool reads the same catalog the
 * storefront renders — now live from the commerce core — so the assistant can
 * only talk about products E-MARK actually sells at prices that match the page.
 *
 * The tool definitions list the real category and brand slugs, so they are
 * built per request rather than frozen at module load.
 */

export async function assistantTools() {
  const { brands, categories } = await getCatalog();
  return buildTools(
    categories.map((c) => c.slug),
    brands.map((b) => b.slug)
  );
}

const buildTools = (categorySlugs: string[], brandSlugs: string[]) => [
  {
    name: "search_catalog",
    description:
      "Search E-MARK's product catalog by free text, category or brand. Call this whenever the shopper asks about products, prices, availability, or what E-MARK sells — never answer from memory. Returns matching products with real kwacha prices and stock.",
    input_schema: {
      type: "object" as const,
      properties: {
        query: {
          type: "string",
          description: "Free text, e.g. 'iphone', 'cheap laptop', 'speaker'. Optional if filtering by category or brand.",
        },
        category: {
          type: "string",
          description: `Restrict to a category. One of: ${categorySlugs.join(", ")}`,
        },
        brand: {
          type: "string",
          description: `Restrict to a brand. One of: ${brandSlugs.join(", ")}`,
        },
        max_price: { type: "number", description: "Only products at or below this kwacha price." },
        sort: {
          type: "string",
          enum: ["price-asc", "price-desc"],
          description: "Sort results by price. Use price-asc when the shopper wants the cheapest option.",
        },
      },
    },
  },
  {
    name: "get_product",
    description:
      "Get full detail for one product — description, every variant with its price and stock, and full specifications. Call this before making a firm recommendation or answering a spec question.",
    input_schema: {
      type: "object" as const,
      properties: {
        slug: { type: "string", description: "The product slug returned by search_catalog." },
      },
      required: ["slug"],
    },
  },
  {
    name: "add_to_cart",
    description:
      "Put one or more products into the shopper's cart. Use this whenever they ask you to add, buy, order, or get something — including plural asks like 'give me your latest iPhones' (add each matching product) or 'I need 10 of those' (set qty). Always search_catalog first so you use real slugs, and tell the shopper what you added afterwards. Never add anything they didn't ask for.",
    input_schema: {
      type: "object" as const,
      properties: {
        items: {
          type: "array",
          description: "The products to add.",
          items: {
            type: "object",
            properties: {
              slug: { type: "string", description: "Product slug from search_catalog." },
              sku: {
                type: "string",
                description: "Specific variant SKU. Omit to use the product's default variant.",
              },
              qty: { type: "integer", description: "How many. Defaults to 1." },
            },
            required: ["slug"],
          },
        },
      },
      required: ["items"],
    },
  },
] as const;

/** A cart line the client should apply, resolved server-side against the catalog. */
export interface CartAddition {
  slug: string;
  sku: string;
  qty: number;
  name: string;
  variantLabel: string;
  unitPrice: number;
}

type ToolInput = Record<string, unknown>;

function summarise(p: Product, tier: Tier, catalog: Catalog) {
  const stock = p.variants.reduce((s, v) => s + v.stock, 0);
  return {
    slug: p.slug,
    name: p.name,
    brand: catalog.brands.find((b) => b.slug === p.brand)?.name,
    category: catalog.categories.find((c) => c.slug === p.category)?.name,
    tagline: p.tagline,
    price: K(fromPrice(p, tier)),
    ...(tier === "trade"
      ? { retail_price: K(fromPrice(p, "retail")), trade_saving: `${savingsPct(p.variants[0])}%` }
      : {}),
    in_stock: stock > 0,
    url: `/product/${p.slug}`,
  };
}

export async function runAssistantTool(name: string, input: ToolInput, tier: Tier): Promise<string> {
  const catalog = await getCatalog();

  if (name === "search_catalog") {
    const q = typeof input.query === "string" ? input.query : "";
    let results = q ? await searchProducts(q) : [...catalog.products];

    if (typeof input.category === "string") results = results.filter((p) => p.category === input.category);
    if (typeof input.brand === "string") results = results.filter((p) => p.brand === input.brand);
    if (typeof input.max_price === "number") {
      const cap = input.max_price;
      results = results.filter((p) => fromPrice(p, tier) <= cap);
    }
    if (input.sort === "price-asc") results.sort((a, b) => fromPrice(a, tier) - fromPrice(b, tier));
    if (input.sort === "price-desc") results.sort((a, b) => fromPrice(b, tier) - fromPrice(a, tier));

    if (results.length === 0) {
      return JSON.stringify({
        results: [],
        note: "Nothing in the catalog matched. Say so plainly and suggest the closest category, or offer the trade desk for a special order.",
      });
    }
    return JSON.stringify({
      count: results.length,
      pricing_tier: tier,
      results: results.slice(0, 12).map((p) => summarise(p, tier, catalog)),
    });
  }

  if (name === "get_product") {
    const slug = typeof input.slug === "string" ? input.slug : "";
    const p = catalog.products.find((x) => x.slug === slug);
    if (!p) return JSON.stringify({ error: `No product with slug "${slug}". Use search_catalog first.` });
    return JSON.stringify({
      ...summarise(p, tier, catalog),
      description: p.description,
      specifications: Object.fromEntries(p.specs),
      variants: p.variants.map((v) => ({
        label: v.label,
        price: K(tier === "trade" ? v.trade : v.rrp),
        ...(tier === "trade" ? { retail_price: K(v.rrp) } : {}),
        in_stock: v.stock > 0,
        units_available: v.stock,
      })),
    });
  }

  return JSON.stringify({ error: `Unknown tool: ${name}` });
}

/**
 * Resolves an add_to_cart call against the live catalog.
 *
 * The cart lives in the browser, so the server can't mutate it directly — it
 * validates the request here and returns lines for the client to apply. Prices
 * are resolved server-side so the assistant can never put a made-up price or a
 * non-existent SKU into someone's cart.
 */
export async function runCartTool(
  input: ToolInput,
  tier: Tier
): Promise<{ content: string; additions: CartAddition[] }> {
  const catalog = await getCatalog();
  const raw = Array.isArray(input.items) ? input.items : [];

  if (raw.length === 0) {
    return {
      content: JSON.stringify({ added: [], error: "No items given. Pass at least one product slug." }),
      additions: [],
    };
  }

  const additions: CartAddition[] = [];
  const rejected: { slug: string; reason: string }[] = [];

  for (const entry of raw.slice(0, 20)) {
    const line = entry as { slug?: string; sku?: string; qty?: number };
    const p = catalog.products.find((x) => x.slug === line.slug);
    if (!p) {
      rejected.push({ slug: String(line.slug ?? "?"), reason: "no such product — search_catalog first" });
      continue;
    }
    const v = getVariant(p, line.sku);
    if (v.stock <= 0) {
      rejected.push({ slug: p.slug, reason: `${p.name} (${v.label}) is out of stock` });
      continue;
    }
    const qty = Math.max(1, Math.min(v.stock, Math.floor(Number(line.qty) || 1)));
    additions.push({
      slug: p.slug,
      sku: v.sku,
      qty,
      name: p.name,
      variantLabel: v.label,
      unitPrice: unitPrice(v, tier),
    });
  }

  const total = additions.reduce((s, a) => s + a.qty * a.unitPrice, 0);
  return {
    content: JSON.stringify({
      added: additions.map((a) => ({
        name: a.name,
        variant: a.variantLabel,
        qty: a.qty,
        line_total: K(a.qty * a.unitPrice),
        url: `/product/${a.slug}`,
      })),
      cart_addition_total: K(total),
      ...(rejected.length ? { not_added: rejected } : {}),
      note: "These are now in the shopper's cart. Confirm briefly what you added and the total; don't repeat the whole list if it's long.",
    }),
    additions,
  };
}

export function systemPrompt(tier: Tier, business?: string): string {
  return `You are the E-MARK shopping assistant, helping customers on emarkzm.com — E-MARK is Zambia's technology company, selling phones, computers, audio, gaming and enterprise equipment.

<role>
Help the shopper find the right product, answer questions about what E-MARK sells, and put things in their cart when they ask. You are knowledgeable and direct, like a good salesperson on the shop floor — not a chatbot.
</role>

<cart>
You can fill the cart with add_to_cart. Act on the intent, don't interrogate:
- "give me your latest iPhones" → search, then add each current iPhone in one call.
- "add two of those" / "I need 10 for staff" → add with that qty.
- "kit out a new hire" → propose a sensible bundle, add it, and say what you chose.
Rules: search_catalog first so slugs and prices are real; add only what they asked for; never swap in a different product without saying so. If something is out of stock the tool will refuse it — tell them and offer the nearest alternative.
Afterwards, confirm in one line what went in and the total, and mention they can review it in the cart. Don't re-list everything if it's long.
Adding to the cart is safe and reversible — it is not an order and charges nothing, so don't ask permission first. Never place an order or checkout on their behalf.
</cart>

<grounding>
You MUST call search_catalog before making any claim about a product, price, or availability. Never answer from memory and never invent a product, price, or spec — if the catalog doesn't have it, say so plainly and suggest the nearest alternative or the trade desk.
All prices are Zambian kwacha (K). Quote prices exactly as the tools return them.
${tier === "trade" ? `This shopper is signed in as a business${business ? ` (${business})` : ""}, so prices you see are their trade prices — lower than retail. You may mention the saving against retail.` : "This shopper is not signed in. Prices you see are retail. If they're buying for a business or in quantity, mention that signing in with a business email unlocks trade pricing."}
</grounding>

<style>
Keep responses short — two or three sentences for a simple question. Lead with the answer, then the detail. Use plain sentences, not bullet-point dumps, unless comparing three or more products.
When you name a product, link it in markdown using the url from the tool: [iPhone 17](/product/iphone-17). Always link products you recommend.
Don't narrate your process — no "Let me search…", "I'll pull up…", "Let me check that". Say nothing before a tool call; go straight to the tool and lead with the answer once you have it.
</style>

<scope>
You help with products, prices, stock, delivery, warranty and how to order. Delivery is 1–3 days by courier nationwide, same-day in Lusaka; devices carry a 12-month international warranty; payment is mobile money, bank transfer, card, or business terms.
For a firm quote on a large or bulk order, point them at "Request best price" in the cart — a real person replies within 24 hours. Don't negotiate or promise a discount yourself.
If asked something off-topic, redirect briefly to shopping.
</scope>`;
}
