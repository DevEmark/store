import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getSession } from "@/lib/session";
import { isOps, opsConfigured } from "@/lib/ops";
import { PayTerminal } from "@/components/PayTerminal";

export const metadata: Metadata = {
  title: "E-MARK Pay — the machine",
  robots: { index: false, follow: false },
};

/**
 * E-MARK Pay — the terminal, and the development path read backwards from it.
 *
 * This is a **planning surface, not a product page**. It lives in the storefront
 * repo because the design tokens and the Books backend are already here, but it
 * imports nothing from the shop and is written to be lifted onto emarkpay.com
 * when that site exists. Keep it that way: no catalog, no cart, no nav.
 *
 * Internal. It names services E-MARK is not licensed to offer and hardware that
 * does not exist, so it sits behind the OPS_EMAILS allowlist when deployed and
 * is open in local development.
 */
export default async function EmarkPayPage() {
  const open = process.env.NODE_ENV !== "production";
  if (!open) {
    const session = await getSession();
    if (!session || !(await opsConfigured()) || !(await isOps(session.email))) notFound();
  }

  return (
    <div className="bg-ink pb-24 text-paper">
      {/* ------------------------------------------------------------- hero */}
      <section className="relative overflow-hidden">
        <span className="blob -top-32 -left-24 h-[520px] w-[520px] bg-brand opacity-40" />
        <span className="blob -right-32 bottom-0 h-[560px] w-[560px] bg-cyan-bright opacity-20" />

        <div className="relative mx-auto grid max-w-[1180px] items-center gap-16 px-6 py-20 md:grid-cols-[1.05fr_0.95fr] md:py-24">
          <div>
            <span className="label text-paper/45">E-MARK Pay · industrial design</span>
            <h1 className="mt-4 text-[46px] leading-[1.0] font-extrabold tracking-[-0.045em] md:text-[76px]">
              The machine.
            </h1>
            <p className="mt-7 max-w-[54ch] text-[17.5px] leading-relaxed text-paper/70 md:text-[19px]">
              One terminal on a shop counter, doing everything a Zambian shopper walks in for:
              airtime, electricity, a bill, cash in, cash out, money to someone else. This is the
              product. Everything behind it — the float, the ledger, the licence — exists to keep
              this screen answering in under three seconds.
            </p>
            <p className="mt-5 max-w-[54ch] text-[15.5px] leading-relaxed text-paper/50">
              Kazang won this market by putting a box in shops until it became the thing a
              shopkeeper reaches for without thinking. You do not beat that with a better app. You
              beat it with better economics for the shopkeeper and a distribution network already
              visiting those counters — which E-MARK has and a terminal-only competitor does not.
            </p>

            <div className="mt-9 flex flex-wrap gap-3">
              <Link href="#services" className="btn btn-brand">
                What it does
              </Link>
              <Link
                href="#backwards"
                className="btn border border-paper/25 text-paper hover:bg-paper/10"
              >
                How we build it
              </Link>
            </div>
          </div>

          <div className="relative">
            <PayTerminal className="mx-auto w-full max-w-[330px] drop-shadow-[0_40px_80px_rgba(0,0,0,0.55)]" />
            <p className="mt-8 text-center text-[13px] leading-relaxed text-paper/40">
              Design proposal. No hardware has been built, sourced or quoted — this is a drawing,
              not a product shot, and it should never be shown as one.
            </p>
          </div>
        </div>
      </section>

      {/* --------------------------------------------------------- hardware */}
      <section className="border-y border-paper/10 bg-paper/[0.03]">
        <div className="mx-auto max-w-[1180px] px-6 py-20">
          <span className="label text-paper/45">The box</span>
          <h2 className="mt-3 max-w-[22ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
            Every part of it is a constraint from the counter.
          </h2>
          <p className="mt-5 max-w-[62ch] text-[16px] leading-relaxed text-paper/60">
            Nothing here is styling. Each decision comes from how these shops actually run — power
            that goes off, sunlight, one free hand, and a customer who does not leave without paper.
          </p>

          <dl className="mt-14 grid gap-x-12 gap-y-10 md:grid-cols-3">
            {HARDWARE.map((h) => (
              <div key={h.part} className="border-t-2 border-paper/25 pt-5">
                <dt className="text-[19px] font-bold tracking-[-0.02em]">{h.part}</dt>
                <dd className="mt-3 text-[15px] leading-relaxed text-paper/60">{h.why}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* --------------------------------------------------------- services */}
      <section id="services" className="scroll-mt-20">
        <div className="mx-auto max-w-[1180px] px-6 py-20">
          <span className="label text-paper/45">The screen</span>
          <h2 className="mt-3 max-w-[24ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
            Six tiles. That is the whole product.
          </h2>
          <p className="mt-5 max-w-[62ch] text-[16px] leading-relaxed text-paper/60">
            An agent should never need training. Every tile is one tap from the home screen, and the
            column on the right is the honest part: what has to exist behind each one before it can
            be tapped.
          </p>

          <div className="mt-14 grid gap-12 lg:grid-cols-[380px_1fr]">
            {/* The screen, blown up so the type is legible. */}
            <div className="rounded-lg border border-paper/15 bg-[#0a1226] p-6 shadow-[0_30px_70px_-20px_rgba(0,0,0,0.7)]">
              <div className="flex items-center justify-between text-[11.5px] font-bold tracking-[0.08em] text-paper/50">
                <span>AGENT · LUSAKA</span>
                <span className="text-[#4ade80]">▮▮▮ 4G</span>
              </div>
              <div className="mt-7">
                <div className="text-[11.5px] font-bold tracking-[0.08em] text-paper/45">
                  FLOAT BALANCE
                </div>
                {/* No figure: there is no float account, and a plausible-looking
                    balance on a mockup is how a demo becomes a promise. */}
                <div className="mt-1 text-[34px] leading-none font-extrabold tracking-[-0.03em]">
                  K —
                </div>
                <div className="mt-2 text-[12px] text-paper/35">No float account exists yet</div>
              </div>
              <div className="mt-7 grid grid-cols-2 gap-3">
                {SERVICES.map((s) => (
                  <div
                    key={s.name}
                    className="rounded-sm border border-paper/15 bg-paper/[0.08] px-3 py-5 text-center text-[14px] font-bold"
                  >
                    {s.name}
                  </div>
                ))}
              </div>
              <div className="mt-6 text-center text-[11.5px] tracking-[0.06em] text-paper/35">
                E-MARK PAY · v0 CONCEPT
              </div>
            </div>

            {/* What sits behind each tile. */}
            <ol className="border-t border-paper/12">
              {SERVICES.map((s) => (
                <li
                  key={s.name}
                  className="grid gap-x-8 gap-y-2 border-b border-paper/12 py-6 md:grid-cols-[13rem_1fr]"
                >
                  <div>
                    <h3 className="text-[19px] font-bold tracking-[-0.02em]">{s.name}</h3>
                    <span
                      className={`mt-2 inline-block rounded-full border px-2.5 py-1 text-[10.5px] font-bold tracking-[0.05em] uppercase ${
                        s.gate === "licence"
                          ? "border-sale/40 bg-sale/15 text-[#ff8a7a]"
                          : "border-mango/40 bg-mango/15 text-[#ffc768]"
                      }`}
                    >
                      {s.gate === "licence" ? "Needs a licence" : "Needs a partner"}
                    </span>
                  </div>
                  <p className="text-[15px] leading-relaxed text-paper/60">{s.behind}</p>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* -------------------------------------------------------- backwards */}
      <section id="backwards" className="scroll-mt-20 border-t border-paper/10 bg-paper/[0.03]">
        <div className="mx-auto max-w-[1180px] px-6 py-20">
          <span className="label text-paper/45">Working backwards</span>
          <h2 className="mt-3 max-w-[26ch] text-[32px] leading-[1.08] font-extrabold tracking-[-0.035em] md:text-[44px]">
            The hardware is the last thing we build, not the first.
          </h2>
          <p className="mt-6 max-w-[64ch] text-[16.5px] leading-relaxed text-paper/65">
            The box above is the destination, and building it first is the expensive way to find out
            the service catalogue is wrong. Everything the terminal does can run on an Android phone
            an agent already owns — same screen, same float, same ledger, no capex, no import, no
            certification. Ship that, learn which tiles actually get tapped, then commit to hardware
            for the agents whose volume justifies it.
          </p>

          <ol className="mt-14 border-t border-paper/12">
            {BACKWARDS.map((step, i) => (
              <li
                key={step.title}
                className="grid gap-x-8 gap-y-3 border-b border-paper/12 py-8 md:grid-cols-[3.5rem_1fr_11rem]"
              >
                <span className="tnum text-[15px] font-bold text-paper/35">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <div>
                  <h3 className="text-[21px] leading-tight font-bold tracking-[-0.025em]">
                    {step.title}
                  </h3>
                  <p className="mt-2.5 max-w-[66ch] text-[15px] leading-relaxed text-paper/60">
                    {step.body}
                  </p>
                </div>
                <span className="label self-start text-paper/40 md:text-right">{step.gate}</span>
              </li>
            ))}
          </ol>

          <p className="mt-10 max-w-[64ch] text-[15px] leading-relaxed text-paper/45">
            Steps 1 and 2 need nobody&apos;s permission and can start this week. Step 3 is the long
            pole and it is not an engineering problem — it is a Bank of Zambia conversation, and it
            should be opened in parallel with step 1 rather than after step 4.
          </p>

          <div className="mt-12">
            <Link href="/machine" className="btn btn-brand">
              See what already runs
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ data -- */

const HARDWARE = [
  {
    part: "Thermal printer",
    why: "A customer paying ZESCO through a third party does not leave without paper. The receipt is what makes the transaction trustworthy, and it is the single feature an app on a phone cannot replace.",
  },
  {
    part: "Physical keypad",
    why: "Meter numbers and PINs get keyed one-handed, in sunlight, across a counter, often by someone who does not want to hand over their phone. Glass is slower and, for a PIN, harder to certify.",
  },
  {
    part: "Colour screen, six tiles",
    why: "Every service one tap from home. A menu tree is how a terminal ends up needing training, and an agent network you have to train is an agent network you cannot grow quickly.",
  },
  {
    part: "Card reader — chip, stripe, contactless",
    why: "All three still carry real volume here. Dropping the magstripe for a cleaner face would cut off cards that are still in wallets across the country.",
  },
  {
    part: "Battery that outlasts a load-shedding block",
    why: "A terminal that dies when the power does is a terminal the shop stops relying on. This is a hard requirement, not a spec-sheet number.",
  },
  {
    part: "4G with a fallback",
    why: "Sign-off has to survive a network that comes and goes: queue the transaction, hold the customer's money nowhere, and reconcile when the bar comes back.",
  },
];

const SERVICES: { name: string; gate: "licence" | "partner"; behind: string }[] = [
  {
    name: "Cash out",
    gate: "licence",
    behind:
      "The agent hands over cash and their float is debited. This is deposit-taking-adjacent and cannot be offered without a licence or a sponsor bank — it is the tile that decides whether this is a real business or a bill-pay app.",
  },
  {
    name: "Cash in",
    gate: "licence",
    behind:
      "The mirror image: cash into the agent's drawer, value into a wallet. Same licensing gate, and the two together are what makes an agent network worth visiting.",
  },
  {
    name: "Airtime",
    gate: "partner",
    behind:
      "Airtel, MTN and Zamtel, through an aggregator with a commission split. The highest-frequency, lowest-risk service on the screen — which is exactly why it should be the first one built end to end.",
  },
  {
    name: "Electricity",
    gate: "partner",
    behind:
      "ZESCO prepaid tokens. A biller integration and a settlement account. This is the tile that gets a shopper through the door every month whether or not they buy anything else.",
  },
  {
    name: "Pay a bill",
    gate: "partner",
    behind:
      "DStv, water, council rates, school fees. Each is its own integration and its own commission negotiation; the catalogue grows one biller at a time and never arrives all at once.",
  },
  {
    name: "Send money",
    gate: "licence",
    behind:
      "Money transfer between wallets and to bank accounts. Regulated, and it also requires KYC on the sender — which means an identity layer the machine does not have yet.",
  },
];

const BACKWARDS = [
  {
    title: "Put the screen on a phone",
    body: "The full six-tile agent app on Android, running against the Books backend that already exists. No hardware, no import duty, no certification. This is how we find out in weeks — not after a container arrives — which tiles agents actually tap and which ones we imagined.",
    gate: "This week",
  },
  {
    title: "One service, end to end",
    body: "Airtime first: highest frequency, smallest ticket, no licence needed, and it proves the whole chain — agent taps, aggregator responds, commission is earned, ledger is written, receipt prints. Every service after it is the same shape with a different biller.",
    gate: "Engineering",
  },
  {
    title: "Float, and the licence that lets us hold it",
    body: "Every tile on the screen draws down a float balance, and there is nowhere to hold one today. This is the gate on cash in, cash out and send money — three of the six tiles — and it is a Bank of Zambia or sponsor-bank conversation, not a sprint.",
    gate: "CEO",
  },
  {
    title: "Make the ledger durable",
    body: "Agent commissions, float movements and biller settlements all have to be entries written with the transaction, not recomputed afterwards. This already exists as a projection and needs to become a table — the same piece of work the Books side needs.",
    gate: "Engineering",
  },
  {
    title: "Then, and only then, the box",
    body: "Commit to hardware once the catalogue is proven and the volume per agent justifies the capex. Buy a certified reference terminal and skin it rather than designing a device from scratch — the drawing at the top of this page is a target, not a manufacturing brief.",
    gate: "Later, deliberately",
  },
];
