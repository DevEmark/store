import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { currentStore } from "@/lib/current-store";
import { CounterShell } from "@/components/CounterShell";

/**
 * Everything behind the till door.
 *
 * The two guards live here rather than in each page: no session sends you to
 * sign in, no shop sends you to setup. A page inside this group can therefore
 * assume both, and only re-reads the store because it needs the id — a second
 * membership read is one indexed query, and it is the price of not passing
 * server state through the client boundary.
 */
export default async function CounterLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/signin");

  const counter = await currentStore(session.accessToken);
  if (!counter) redirect("/setup");

  return (
    <CounterShell store={counter.store} all={counter.all}>
      {children}
    </CounterShell>
  );
}
