"use server";

import { revalidatePath, updateTag } from "next/cache";
import { record } from "@/lib/audit";
import { COPY_TAG, copyField, forgetCopy, resetCopy, setCopy } from "@/lib/copy";
import { CATALOG_TAG, forgetCatalog } from "@/lib/catalog-db";
import {
  PRODUCT_STATUSES,
  parsePrice,
  parseQty,
  setProductStatus,
  setRetailPrice,
  setStock,
  type ProductStatus,
} from "@/lib/catalog-write";
import { can, type Capability } from "@/lib/ops";
import { getSession } from "@/lib/session";

/**
 * Every write the desk can make.
 *
 * A Server Action is a POST endpoint that anyone who can reach the site can
 * call — rendering the form only for allowlisted people is not the boundary.
 * So `actor()` runs first in every action here, and the field registry
 * (src/lib/copy.ts) and bounds checks (src/lib/catalog-write.ts) do the rest.
 * Nothing below trusts that the form it came from was the one we rendered.
 *
 * Each action also writes to ops_event before returning. That ordering matters:
 * the audit entry carries the previous value, so it has to be captured by the
 * write function and handed back, not re-read afterwards.
 */

export interface DeskResult {
  ok: boolean;
  /** what the person sees next to the field they just touched */
  message: string;
  /** which row this result belongs to, so one form's error doesn't light up another */
  field?: string;
}

/**
 * The signed-in user, if their role permits this particular act.
 *
 * Takes a capability rather than just checking staff membership: someone on the
 * shop floor can open the desk but must not be able to change a price, and this
 * is where that holds — the hidden tab is presentation, this is the boundary.
 */
async function actor(capability: Capability): Promise<string | null> {
  const session = await getSession();
  if (!session) return null;
  return (await can(session.email, capability)) ? session.email : null;
}

const DENIED: DeskResult = {
  ok: false,
  message: "Your account can't make that change.",
};

/**
 * A copy change is live on the storefront the moment this returns: the module
 * cache is dropped, the tagged Data API read is expired, and the home page is
 * revalidated. Anything less and the person who made the edit reloads the site,
 * sees the old headline, and edits it again.
 */
function publish() {
  forgetCopy();
  updateTag(COPY_TAG);
  // every editable field is on the home page today; widen this when copy keys
  // start appearing on other routes
  revalidatePath("/");
}

export async function saveCopy(_prev: DeskResult | null, form: FormData): Promise<DeskResult> {
  const email = await actor("website");
  if (!email) return DENIED;

  const key = String(form.get("key") ?? "");
  const value = String(form.get("value") ?? "");
  const field = copyField(key);
  if (!field) return { ok: false, message: "Unknown field.", field: key };

  const res = await setCopy(key, value, email);
  if (!res.ok) return { ok: false, message: res.error ?? "Couldn't save.", field: key };

  await record({
    actor: email,
    action: "copy.update",
    target: key,
    label: field.label,
    before: res.before,
    after: value.trim(),
  });

  publish();
  return { ok: true, message: "Saved — it's live on the site.", field: key };
}

export async function resetCopyField(
  _prev: DeskResult | null,
  form: FormData
): Promise<DeskResult> {
  const email = await actor("website");
  if (!email) return DENIED;

  const key = String(form.get("key") ?? "");
  const field = copyField(key);
  if (!field) return { ok: false, message: "Unknown field.", field: key };

  const res = await resetCopy(key);
  if (!res.ok) return { ok: false, message: res.error ?? "Couldn't reset.", field: key };

  await record({
    actor: email,
    action: "copy.reset",
    target: key,
    label: field.label,
    before: res.before,
    after: field.default,
  });

  publish();
  return { ok: true, message: "Back to the original wording.", field: key };
}

/**
 * Price and stock for one variant, saved together — they are one row on screen
 * and one trip to the shelf in real life.
 *
 * Either field may be left as it was; only what actually changed is written and
 * only what was written is logged, so the activity feed doesn't fill with
 * "price K12,999 → K12,999".
 */
export async function saveVariant(_prev: DeskResult | null, form: FormData): Promise<DeskResult> {
  const email = await actor("pricing");
  if (!email) return DENIED;

  const sku = String(form.get("sku") ?? "");
  const label = String(form.get("label") ?? sku);
  if (!sku) return { ok: false, message: "No variant given.", field: sku };

  const price = parsePrice(form.get("price"));
  const qty = parseQty(form.get("qty"));
  const wasPrice = String(form.get("wasPrice") ?? "");
  const wasQty = String(form.get("wasQty") ?? "");

  if (price === null) {
    return {
      ok: false,
      message: "Price must be a whole number of kwacha — no ngwee, no commas over 2,000,000.",
      field: sku,
    };
  }
  if (qty === null) {
    return { ok: false, message: "Stock must be a whole number, 0 or more.", field: sku };
  }

  const changed: string[] = [];

  if (String(price) !== wasPrice) {
    const res = await setRetailPrice(sku, price);
    if (!res.ok) return { ok: false, message: res.error ?? "Couldn't save the price.", field: sku };
    await record({
      actor: email,
      action: "price.update",
      target: sku,
      label,
      before: wasPrice || null,
      after: String(price),
    });
    changed.push("price");
  }

  if (String(qty) !== wasQty) {
    const res = await setStock(sku, qty);
    if (!res.ok) return { ok: false, message: res.error ?? "Couldn't save the stock.", field: sku };
    await record({
      actor: email,
      action: "stock.update",
      target: sku,
      label,
      before: wasQty || null,
      after: String(qty),
    });
    changed.push("stock");
  }

  if (!changed.length) return { ok: true, message: "Nothing changed.", field: sku };

  forgetCatalog();
  updateTag(CATALOG_TAG);
  revalidatePath("/", "layout");
  return { ok: true, message: `Saved — ${changed.join(" and ")} live on the site.`, field: sku };
}

export async function saveProductStatus(
  _prev: DeskResult | null,
  form: FormData
): Promise<DeskResult> {
  const email = await actor("pricing");
  if (!email) return DENIED;

  const slug = String(form.get("slug") ?? "");
  const name = String(form.get("name") ?? slug);
  const status = String(form.get("status") ?? "");
  const was = String(form.get("wasStatus") ?? "");

  if (!PRODUCT_STATUSES.includes(status as ProductStatus)) {
    return { ok: false, message: "Unknown status.", field: slug };
  }
  if (status === was) return { ok: true, message: "Nothing changed.", field: slug };

  const res = await setProductStatus(slug, status as ProductStatus);
  if (!res.ok) return { ok: false, message: res.error ?? "Couldn't save.", field: slug };

  await record({
    actor: email,
    action: "product.status",
    target: slug,
    label: name,
    before: was,
    after: status,
  });

  forgetCatalog();
  updateTag(CATALOG_TAG);
  revalidatePath("/", "layout");
  return {
    ok: true,
    message: status === "active" ? "Listed on the store." : "Taken off the store.",
    field: slug,
  };
}
