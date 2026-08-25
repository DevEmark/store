import Link from "next/link";
import { recentOrders, type OrderRecord } from "@/lib/store";
import { salesToday } from "@/lib/books";
import { closeOut } from "@/lib/till";
import { listEnquiries, isOpen } from "@/lib/tradein-store";
import { deskCatalog } from "@/lib/catalog-write";
import { copyOverrides } from "@/lib/copy";
import { K } from "@/lib/pricing";

/**
 * Today — the page a person on the desk leaves open.
 *
 * Everything on it is something someone has to *do*: money taken, orders that
 * nobody has touched, trade-ins waiting on a person, variants that will sell out
 * this week. Deliberately no charts and no week-on-week percentages — this
 * screen is for the shop floor, and a trend line is not an instruction.
 *
 * Every panel degrades on its own. A trade-in read that fails must not take the
 * day's takings down with it, because the two have nothing to do with each
 * other and the desk still needs the half that works.
 */

export const dynamic = "force-dynamic";

const LOW_STOCK = 3;

async function safe<T>(work: Promise<T>, fallback: T, what: string): Promise<T> {
  try {
    return await work;
  } catch (e) {
    console.error(`[emark] desk: ${what} failed:`, e);
    return fallback;
  }
}

const sameDay = (iso: string, day: Date) => new Date(iso).toDateString() === day.toDateString();

export default async function DeskToday() {
  const now = new Date();
  const [orders, sales, tradeIns, catalog, overrides] = await Promise.all([
    safe(recentOrders(40), [] as OrderRecord[], "recent orders"),
    safe(salesToday(), [], "till sales"),
    safe(listEnquiries(200), [], "trade-ins"),
    safe(deskCatalog(), null, "catalog"),
    safe(copyOverrides(), {}, "copy overrides"),
  ]);

  const day = closeOut(sales);
  const ordersToday = orders.filter((o) => sameDay(o.createdAt, now));
  const onlineToday = ordersToday.reduce((a, o) => a + o.subtotal, 0);
  const quotes = orders.filter((o) => o.kind === "quote" && o.status === "quote_requested");
  const openTradeIns = tradeIns.filter(isOpen);

  const lowStock = (catalog ?? [])
    .filter((p) => p.status === "active")
    .flatMap((p) => p.variants.map((v) => ({ product: p.name, ...v })))
    .filter((v) => v.available <= LOW_STOCK)
    .sort((a, b) => a.available - b.available);

  const unpriced = (catalog ?? [])
    .filter((p) => p.status === "active")
    .flatMap((p) => p.variants.filter((v) => v.retail === null || v.retail === 0).map((v) => ({ product: p.name, ...v })));

  return (
    <div className="space-y-8">
      <section>
        <h1 className="text-[24px] font-extrabold tracking-[-0.03em]">Today</h1>
        <p className="mt-1 text-[13.5px] text-ink-3">
          {now.toLocaleDateString("en-ZM", { weekday: "long", day: "numeric", month: "long" })}
        </p>
      </section>

      <section className="grid gap-4 min-[601px]:grid-cols-2 min-[861px]:grid-cols-4">
        <Stat label="Taken at the counter" value={K(day.net)} note={`${day.sales} sale${day.sales === 1 ? "" : "s"}`} />
        <Stat
          label="Ordered online"
          value={K(onlineToday)}
          note={`${ordersToday.length} order${ordersToday.length === 1 ? "" : "s"}`}
        />
        <Stat label="Quotes waiting" value={String(quotes.length)} note="requested, not yet answered" href="/desk#quotes" />
        <Stat
          label="Trade-ins open"
          value={String(openTradeIns.length)}
          note="waiting on the desk"
          href="/trade-desk"
        />
      </section>

      {/* Quotes are the one thing on this page with a customer waiting at the
          other end of it, so they come before the shelf work. */}
      <Panel id="quotes" title="Quotes to answer" empty="No quotes waiting." count={quotes.length}>
        {quotes.slice(0, 8).map((o) => (
          <Row
            key={o.id}
            head={o.customer.business || o.customer.name}
            sub={`${o.id} · ${o.items.length} line${o.items.length === 1 ? "" : "s"} · ${o.customer.email}`}
            right={K(o.subtotal)}
            href={`/order/${o.id}`}
          />
        ))}
      </Panel>

      <Panel title="Latest orders" empty="No orders yet." count={orders.length}>
        {orders.slice(0, 8).map((o) => (
          <Row
            key={o.id}
            head={o.customer.name}
            sub={`${o.id} · ${new Date(o.createdAt).toLocaleString("en-ZM", {
              day: "numeric",
              month: "short",
              hour: "2-digit",
              minute: "2-digit",
            })} · ${o.customer.delivery === "pickup" ? "Collection" : "Delivery"}`}
            right={K(o.subtotal)}
            href={`/order/${o.id}`}
          />
        ))}
      </Panel>

      {catalog === null ? (
        <p className="rounded-md border border-line bg-white p-5 text-[13.5px] text-ink-3">
          Stock and pricing checks need a database connection. The rest of this page still works.
        </p>
      ) : (
        <>
          <Panel
            title="Running out"
            empty="Nothing is low on stock."
            count={lowStock.length}
            note={`${LOW_STOCK} or fewer on the shelf`}
          >
            {lowStock.slice(0, 10).map((v) => (
              <Row
                key={v.sku}
                head={`${v.product} · ${v.label}`}
                sub={v.sku}
                right={`${v.available} left`}
                href="/desk/catalog"
                warn={v.available === 0}
              />
            ))}
          </Panel>

          {unpriced.length > 0 && (
            <Panel
              title="Listed with no price"
              empty=""
              count={unpriced.length}
              note="these show as K0 on the store"
            >
              {unpriced.slice(0, 10).map((v) => (
                <Row key={v.sku} head={`${v.product} · ${v.label}`} sub={v.sku} right="No price" href="/desk/catalog" warn />
              ))}
            </Panel>
          )}
        </>
      )}

      <section className="rounded-md border border-line bg-white p-6">
        <h2 className="text-[15px] font-bold tracking-[-0.02em]">Website copy</h2>
        <p className="mt-2 text-[13.5px] leading-relaxed text-ink-3">
          {Object.keys(overrides).length === 0
            ? "Every heading on the home page is the wording we shipped."
            : `${Object.keys(overrides).length} field${
                Object.keys(overrides).length === 1 ? " has" : "s have"
              } been edited away from the original wording.`}
        </p>
        <Link
          href="/desk/content"
          className="mt-4 inline-block text-[13.5px] font-semibold text-brand hover:underline"
        >
          Edit the website →
        </Link>
      </section>
    </div>
  );
}

function Stat({
  label,
  value,
  note,
  href,
}: {
  label: string;
  value: string;
  note: string;
  href?: string;
}) {
  const body = (
    <>
      <span className="block text-[11px] font-bold tracking-[0.14em] text-ink-3 uppercase">{label}</span>
      <b className="tnum mt-2 block text-[26px] leading-none font-extrabold tracking-[-0.03em]">{value}</b>
      <span className="mt-1.5 block text-[12.5px] text-ink-3">{note}</span>
    </>
  );
  const className = "block rounded-md border border-line bg-white p-5";
  return href ? (
    <Link href={href} className={`${className} transition-colors hover:border-brand`}>
      {body}
    </Link>
  ) : (
    <div className={className}>{body}</div>
  );
}

function Panel({
  id,
  title,
  note,
  count,
  empty,
  children,
}: {
  id?: string;
  title: string;
  note?: string;
  count: number;
  empty: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="overflow-hidden rounded-md border border-line bg-white">
      <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-4">
        <h2 className="text-[15px] font-bold tracking-[-0.02em]">{title}</h2>
        <span className="text-[12.5px] text-ink-3">{note ?? (count ? `${count} in total` : "")}</span>
      </div>
      {count === 0 ? <p className="px-5 py-5 text-[13.5px] text-ink-3">{empty}</p> : children}
    </section>
  );
}

function Row({
  head,
  sub,
  right,
  href,
  warn,
}: {
  head: string;
  sub: string;
  right: string;
  href: string;
  warn?: boolean;
}) {
  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5 last:border-b-0 transition-colors hover:bg-paper-2"
    >
      <span className="min-w-0">
        <b className="block truncate text-[14px] font-semibold">{head}</b>
        <span className="mt-0.5 block truncate text-[12.5px] text-ink-3">{sub}</span>
      </span>
      {/* amber, not red — the store's palette has no red in it, and this is a
          "deal with this" not an error */}
      <b className={`tnum shrink-0 text-[13.5px] font-bold ${warn ? "text-[#8a4b00]" : "text-ink-2"}`}>
        {right}
      </b>
    </Link>
  );
}
