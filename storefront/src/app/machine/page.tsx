import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { isOps, opsConfigured } from "@/lib/ops";
import MachineDiagram, { FlowGap } from "@/components/MachineDiagram";
import {
  kwacha,
  layers,
  readMachine,
  revenue,
  trialBalance,
  flow,
  STATE_LABEL,
  type Layer,
  type LayerState,
} from "@/lib/machine";

export const metadata: Metadata = {
  title: "The machine",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/**
 * The machine — E-MARK's merchant-banking thesis, drawn against what exists.
 *
 * This is an internal page. It says out loud which licences E-MARK does not
 * hold and which layers are not built, which is exactly the right thing to show
 * a CEO and exactly the wrong thing to leave on the public internet — so it is
 * behind the same OPS_EMAILS allowlist as the till and the trade desk when
 * deployed, and open in local development so a walkthrough never dies at a
 * sign-in screen.
 *
 * Every status and figure on this page is read from the live Supabase project
 * at request time by src/lib/machine.ts. Nothing here is typed in by hand,
 * which is the only reason it is safe to put in front of someone who will make
 * decisions on it.
 */
export default async function MachinePage() {
  const open = process.env.NODE_ENV !== "production";
  if (!open) {
    const session = await getSession();
    if (!session || !(await opsConfigured()) || !(await isOps(session.email))) notFound();
  }

  const data = await readMachine();
  const stack = layers(data);
  const tb = trialBalance(data);
  const f = flow(data);
  const lines = revenue(data);

  return (
    <div className="pb-24">
      {/* ------------------------------------------------------------ thesis */}
      <section className="mesh acc-brand relative overflow-hidden border-b border-line">
        <span className="blob -top-24 -left-16 h-80 w-80 bg-brand-light" />
        <span className="blob -right-20 -bottom-24 h-96 w-96 bg-cyan-bright" />
        <div className="relative mx-auto max-w-[1080px] px-6 py-20 md:py-28">
          <span className="label acc-text">Internal · strategy</span>
          <h1 className="mt-4 max-w-[16ch] text-[44px] leading-[1.03] font-extrabold tracking-[-0.045em] md:text-[68px]">
            The machine.
          </h1>
          <p className="mt-6 max-w-[62ch] text-[17px] leading-relaxed text-ink-2 md:text-[19px]">
            Moniepoint did not begin as a bank. It began as a terminal in a merchant&apos;s hand,
            and it became infrastructure once it owned the transaction record. E-MARK is holding
            the same two things Moniepoint held at the start:{" "}
            <b className="text-ink">a distribution network that already reaches merchants</b>, and{" "}
            <b className="text-ink">software that sits where the money is counted</b>.
          </p>
          <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-ink-2 md:text-[19px]">
            What follows is the stack that turns the second into a bank, and an honest reading of
            how far up it we are. The statuses are not written by hand — they are read from the
            live database every time this page loads.
          </p>

          <dl className="mt-12 grid max-w-[720px] grid-cols-2 gap-x-10 gap-y-8 md:grid-cols-4">
            <Figure value={String(data.stores.length)} caption="merchants on the system" />
            <Figure value={String(f.saleCount)} caption="sales recorded" />
            <Figure value={kwacha(f.recorded, { decimals: false })} caption="value recorded" />
            <Figure
              value={kwacha(f.settled, { decimals: false })}
              caption="value actually settled"
              muted={f.settled === 0}
            />
          </dl>

          {!data.capabilities.reachable && (
            <p className="mt-10 max-w-[62ch] rounded-sm border border-sale/30 bg-sale/5 px-4 py-3 text-[14px] leading-relaxed text-sale">
              The Books backend could not be reached, so every figure on this page is zero. That is
              a connection problem, not a reading of the business — check{" "}
              <code className="font-mono text-[13px]">SUPABASE_URL</code> and{" "}
              <code className="font-mono text-[13px]">SUPABASE_SECRET_KEY</code>.
            </p>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------ the argument */}
      <section className="mx-auto max-w-[1080px] px-6 py-20">
        <span className="label text-ink-3">The argument</span>
        <h2 className="mt-3 max-w-[20ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
          Owning the record comes before owning the money.
        </h2>
        <div className="mt-10 grid gap-x-14 gap-y-10 md:grid-cols-3">
          <Point n="01" title="The till is the beachhead">
            A merchant who rings every sale through your software has handed you something no bank
            in Zambia has: their real revenue, line by line, daily. Not a statement — the source.
          </Point>
          <Point n="02" title="Distribution is the moat">
            Moniepoint won on agents on the ground, not features. E-MARK&apos;s counter and trade
            network already puts a person in front of thousands of businesses a year. That is the
            asset that is genuinely hard to copy.
          </Point>
          <Point n="03" title="Money movement comes last">
            Settlement, float and lending are layers you earn the right to build. Each one needs
            the record beneath it to be durable, and two of them need a licence. Sequencing this
            wrong is the common way to die.
          </Point>
        </div>
      </section>

      {/* ---------------------------------------------------------- the stack */}
      <section id="stack" className="border-y border-line bg-paper-2 scroll-mt-24">
        <div className="mx-auto max-w-[1080px] px-6 py-20">
          <span className="label text-ink-3">The stack</span>
          <h2 className="mt-3 max-w-[22ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
            Six layers. We are solid on two.
          </h2>
          <p className="mt-5 max-w-[60ch] text-[16px] leading-relaxed text-ink-2">
            Read bottom-up: each layer is only as good as the one under it. The status on the right
            is derived from the live schema and the rows in it, so this diagram cannot flatter us.
          </p>

          {/* The machine itself. Value enters at the floor and climbs until it
              reaches a layer E-MARK is not licensed to operate. */}
          <div className="mt-12">
            <MachineDiagram
              layers={stack}
              recorded={kwacha(f.recorded, { decimals: false })}
              settled={kwacha(f.settled, { decimals: false })}
            />
          </div>

          <p className="mt-8 max-w-[60ch] text-[14px] leading-relaxed text-ink-3">
            The detail behind each layer, in the same order:
          </p>

          <ol className="mt-6 border-t border-line">
            {stack.map((layer, i) => (
              <LayerRow key={layer.id} layer={layer} index={stack.length - i} />
            ))}
          </ol>
        </div>
      </section>

      {/* -------------------------------------------------------------- gap */}
      <section id="gap" className="mx-auto max-w-[1080px] px-6 py-20 scroll-mt-24">
        <span className="label text-ink-3">The gap that matters</span>
        <h2 className="mt-3 max-w-[24ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
          We see the transaction. We never touch it.
        </h2>
        <p className="mt-6 max-w-[62ch] text-[17px] leading-relaxed text-ink-2">
          {f.recorded > 0 ? (
            <>
              {kwacha(f.recorded, { decimals: false })} of sales has been recorded through the
              system. {kwacha(f.throughProvider, { decimals: false })} of it has moved through a
              payment rail we operate.
            </>
          ) : (
            <>
              No sales have settled through the system yet, so the gap below is a description of
              the design rather than of trading.
            </>
          )}{" "}
          Every layer of revenue above a subscription — take rate, float, lending — requires
          closing that gap. It is the single highest-leverage piece of work in the plan, and it is
          one aggregator integration wide.
        </p>

        <div className="mt-14">
          <FlowGap
            recorded={f.recorded}
            settled={f.throughProvider}
            recordedLabel={kwacha(f.recorded, { decimals: false })}
            settledLabel={kwacha(f.throughProvider, { decimals: false })}
          />
        </div>

        <div className="mt-16 grid gap-10 md:grid-cols-3">
          {lines.map((line) => (
            <div key={line.name} className="border-t-2 border-ink pt-5">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-[19px] font-bold tracking-[-0.02em]">{line.name}</h3>
                <StateTag state={line.state} label={line.stateLabel} />
              </div>
              <p className="mt-3 text-[15px] leading-relaxed text-ink-2">{line.detail}</p>
              {line.priced === null && (
                <p className="mt-3 text-[13.5px] leading-relaxed text-ink-3">
                  Deliberately unpriced — no rate has been negotiated, and a number here would read
                  as a forecast.
                </p>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------------ ledger */}
      <section className="border-t border-line bg-ink text-paper">
        <div className="mx-auto max-w-[1080px] px-6 py-20">
          <span className="label text-paper/50">Proof, not slideware</span>
          <h2 className="mt-3 max-w-[22ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
            The books balance right now.
          </h2>
          <p className="mt-6 max-w-[62ch] text-[17px] leading-relaxed text-paper/70">
            A projected trial balance over every real row in the system —{" "}
            {tb.sourceRows} source row{tb.sourceRows === 1 ? "" : "s"}, {kwacha(tb.debits)} of
            debits against {kwacha(tb.credits)} of credits.{" "}
            {tb.balanced ? "It balances." : "It does not balance, which is itself the finding."}{" "}
            It is also computed at read time and stored nowhere, which is precisely why the ledger
            layer is marked amber rather than green.
          </p>
          <div className="mt-10 flex flex-wrap gap-3">
            <Link href="/machine/ledger" className="btn btn-brand">
              Open the ledger
            </Link>
            <Link
              href="/till"
              className="btn border border-paper/25 text-paper hover:bg-paper/10"
            >
              Open the till
            </Link>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------------- next */}
      <section className="mx-auto max-w-[1080px] px-6 py-20">
        <span className="label text-ink-3">What to do next</span>
        <h2 className="mt-3 max-w-[20ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
          In order, and only in order.
        </h2>
        <ol className="mt-10 border-t border-line">
          {NEXT.map((step, i) => (
            <li key={step.title} className="grid gap-x-8 gap-y-2 border-b border-line py-7 md:grid-cols-[3rem_1fr_auto]">
              <span className="tnum text-[15px] font-bold text-ink-4">{String(i + 1).padStart(2, "0")}</span>
              <div>
                <h3 className="text-[19px] font-bold tracking-[-0.02em]">{step.title}</h3>
                <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-ink-2">{step.body}</p>
              </div>
              <span className="label self-start text-ink-3 md:text-right">{step.who}</span>
            </li>
          ))}
        </ol>
        <p className="mt-8 max-w-[62ch] text-[14px] leading-relaxed text-ink-3">
          Steps 1 and 2 are engineering and can start immediately. Step 3 is a conversation with a
          regulator and a bank, and it takes as long as it takes — which is the argument for
          starting it in parallel rather than after.
        </p>
      </section>
    </div>
  );
}

/* -------------------------------------------------------------- fragments -- */

const NEXT = [
  {
    title: "Make the ledger durable",
    body: "Entries written in the same transaction as the sale, in their own table, never recomputed. Until this exists nothing above it can be audited or lent against, and the projection on this page is the proof it is a small piece of work.",
    who: "Engineering",
  },
  {
    title: "Integrate one payment rail end to end",
    body: "Airtel first, through an aggregator. A payment row created by a provider callback rather than by a cashier's say-so. This closes the gap between what we record and what we move.",
    who: "Engineering",
  },
  {
    title: "Open the licensing conversation",
    body: "Bank of Zambia, or a sponsor bank arrangement. Holding merchant float is a regulated activity and it is the gate on everything above settlement. Start it now; it will not be the long pole if it starts today.",
    who: "CEO",
  },
  {
    title: "Put merchants on it",
    body: "One seeded store is a working system, not a business. The trade counter is the cheapest acquisition channel in the country for this product — every business buying a device is a merchant who needs a till.",
    who: "Commercial",
  },
];

function Figure({
  value,
  caption,
  muted = false,
}: {
  value: string;
  caption: string;
  muted?: boolean;
}) {
  return (
    <div>
      <dd
        className={`tnum text-[30px] leading-none font-extrabold tracking-[-0.04em] md:text-[36px] ${
          muted ? "text-ink-4" : ""
        }`}
      >
        {value}
      </dd>
      <dt className="mt-2 text-[13px] leading-snug text-ink-3">{caption}</dt>
    </div>
  );
}

function Point({ n, title, children }: { n: string; title: string; children: React.ReactNode }) {
  return (
    <div className="border-t-2 border-ink pt-5">
      <span className="tnum text-[13px] font-bold text-ink-4">{n}</span>
      <h3 className="mt-2 text-[21px] leading-tight font-bold tracking-[-0.025em]">{title}</h3>
      <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">{children}</p>
    </div>
  );
}

const STATE_STYLE: Record<LayerState, string> = {
  live: "border-good/30 bg-good/10 text-good",
  partial: "border-mango/40 bg-mango-wash text-mango",
  designed: "border-line bg-paper-3 text-ink-3",
  gated: "border-sale/25 bg-sale/10 text-sale",
};

function StateTag({ state, label }: { state: LayerState; label?: string }) {
  return (
    <span
      className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-bold tracking-[0.04em] uppercase ${STATE_STYLE[state]}`}
    >
      {label ?? STATE_LABEL[state]}
    </span>
  );
}

function LayerRow({ layer, index }: { layer: Layer; index: number }) {
  const body = (
    <div className="grid gap-x-8 gap-y-4 py-8 md:grid-cols-[3rem_1fr_15rem]">
      <span className="tnum text-[15px] font-bold text-ink-4">{String(index).padStart(2, "0")}</span>

      <div>
        <div className="flex flex-wrap items-baseline gap-x-4 gap-y-2">
          <h3 className="text-[22px] leading-tight font-extrabold tracking-[-0.03em]">
            {layer.name}
          </h3>
          <span className="text-[15px] text-ink-3">{layer.role}</span>
        </div>
        <p className="mt-3 max-w-[68ch] text-[15px] leading-relaxed text-ink-2">{layer.evidence}</p>
        <p className="mt-2 max-w-[68ch] text-[14px] leading-relaxed text-ink-3">
          <b className="font-semibold text-ink-2">To move up:</b> {layer.next}
        </p>
        {layer.href && (
          <span className="mt-3 inline-block text-[14px] font-semibold text-brand group-hover:underline">
            {layer.href === "/till"
              ? "Ring a real sale →"
              : layer.href === "/machine/ledger"
                ? "See the balances →"
                : "Open →"}
          </span>
        )}
      </div>

      <div className="md:text-right">
        <StateTag state={layer.state} label={layer.stateLabel} />
        {layer.figure && (
          <div className="mt-3">
            <div className="tnum text-[22px] leading-none font-extrabold tracking-[-0.03em]">
              {layer.figure.value}
            </div>
            <div className="mt-1.5 text-[12.5px] leading-snug text-ink-3">
              {layer.figure.caption}
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <li className="border-b border-line">
      {layer.href ? (
        <Link href={layer.href} className="group block transition-colors hover:bg-paper">
          {body}
        </Link>
      ) : (
        body
      )}
    </li>
  );
}
