import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { catalogue } from "@/lib/shop";
import { ItemLibrary } from "@/components/ItemLibrary";

export const metadata: Metadata = { title: "Items", robots: { index: false, follow: false } };

export const dynamic = "force-dynamic";

/**
 * What the shop sells.
 *
 * The reason this screen exists in Pay at all — rather than being left to Books
 * — is that the moment a merchant most wants to add an item is the moment they
 * are asked for something that has no button. That is at the counter, on a
 * phone, with someone waiting.
 */
export default async function ItemsPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  const counter = await currentStore(session.accessToken);
  if (!counter) redirect("/setup");

  const shelf = await catalogue(session.accessToken, counter.store.id);

  return <ItemLibrary items={shelf} />;
}
