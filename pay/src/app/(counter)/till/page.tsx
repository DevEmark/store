import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { items } from "@/lib/shop";
import { Till } from "@/components/Till";

export const metadata: Metadata = { title: "Checkout", robots: { index: false, follow: false } };

/** Never cached: a till showing a stale shelf is worse than a slow one. */
export const dynamic = "force-dynamic";

export default async function TillPage() {
  const session = await getSession();
  if (!session) redirect("/signin");

  const counter = await currentStore(session.accessToken);
  if (!counter) redirect("/setup");

  const shelf = await items(session.accessToken, counter.store.id);

  return <Till items={shelf} storeName={counter.store.name} />;
}
