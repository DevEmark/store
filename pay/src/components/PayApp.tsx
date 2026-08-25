"use client";

import { useState } from "react";
import { METHODS, type Method } from "@/lib/methods";

/**
 * Take a payment — the whole app, on a phone.
 *
 * Three screens, because that is all a counter has patience for: type the
 * amount, pick how they are paying, done. Everything else a merchant needs
 * (what sold, what is left, what the day came to) lives in Books; Pay's only
 * job is the thirty seconds while a customer is standing there.
 *
 * This runs entirely in the browser and is wired to nothing — the frame says
 * DEMO for that reason. Amounts are whatever gets typed.
 */

type Step = "amount" | "tender" | "prompt" | "done";

export function PayApp() {
  const [step, setStep] = useState<Step>("amount");
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState<Method | null>(null);

  const kwacha = Number(amount || 0);

  function reset() {
    setAmount("");
    setMethod(null);
    setStep("amount");
  }

  function choose(m: Method) {
    setMethod(m);
    setStep(m.id === "cash" ? "done" : "prompt");
  }

  return (
    <div className="mx-auto w-full max-w-[360px]">
      <div className="rounded-[40px] border border-white/12 bg-[#05080f] p-3 shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)]">
        <div className="relative flex min-h-[620px] flex-col rounded-[30px] bg-ink-2 p-5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold tracking-[0.12em] text-white/40">
              E-MARK PAY
            </span>
            <span className="rounded-full border border-white/15 px-2 py-0.5 text-[9.5px] font-bold tracking-[0.14em] text-white/40">
              DEMO
            </span>
          </div>

          {step === "amount" && (
            <Amount value={amount} onChange={setAmount} onNext={() => setStep("tender")} />
          )}
          {step === "tender" && (
            <Tender kwacha={kwacha} onBack={() => setStep("amount")} onChoose={choose} />
          )}
          {step === "prompt" && method && (
            <Prompt
              kwacha={kwacha}
              method={method}
              onBack={() => setStep("tender")}
              onDone={() => setStep("done")}
            />
          )}
          {step === "done" && method && <Done kwacha={kwacha} method={method} onNew={reset} />}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- amount -- */

function Amount({
  value,
  onChange,
  onNext,
}: {
  value: string;
  onChange: (v: string) => void;
  onNext: () => void;
}) {
  function press(key: string) {
    if (key === "del") return onChange(value.slice(0, -1));
    if (value.length >= 7) return;
    if (key === "0" && value === "") return;
    onChange(value + key);
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col justify-center py-8">
        <div className="text-[11px] font-bold tracking-[0.12em] text-white/40">AMOUNT</div>
        <div className="tnum mt-2 text-[52px] leading-none font-extrabold tracking-[-0.04em]">
          <span className="text-white/40">K</span>{" "}
          {value ? Number(value).toLocaleString("en-ZM") : <span className="text-white/25">0</span>}
        </div>
      </div>

      <NumberPad onPress={press} />

      <button disabled={Number(value) <= 0} onClick={onNext} className="btn btn-brand mt-4 w-full">
        Charge
      </button>
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "00", "0", "del"];

function NumberPad({ onPress }: { onPress: (key: string) => void }) {
  return (
    <div className="grid grid-cols-3 gap-2.5">
      {KEYS.map((k) => (
        <button
          key={k}
          onClick={() => onPress(k)}
          aria-label={k === "del" ? "Delete" : k}
          className="tnum rounded-2xl bg-white/[0.07] py-4 text-[21px] font-bold transition hover:bg-white/[0.14] active:scale-95"
        >
          {k === "del" ? "←" : k}
        </button>
      ))}
    </div>
  );
}

/* ---------------------------------------------------------------- tender -- */

function Tender({
  kwacha,
  onBack,
  onChoose,
}: {
  kwacha: number;
  onBack: () => void;
  onChoose: (m: Method) => void;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <Header title={`K ${kwacha.toLocaleString("en-ZM")}`} onBack={onBack} />
      <p className="mt-2 text-[13px] text-white/45">How is the customer paying?</p>

      <div className="mt-6 grid flex-1 grid-cols-2 gap-3">
        {METHODS.map((m) => (
          <button
            key={m.id}
            onClick={() => onChoose(m)}
            className="flex flex-col justify-end rounded-2xl border border-white/12 bg-white/[0.07] p-4 text-left transition hover:border-white/30 hover:bg-white/[0.13]"
          >
            <span className={`text-[16.5px] leading-tight font-bold ${m.tone}`}>{m.name}</span>
            <span className="mt-1.5 text-[12px] leading-snug text-white/45">{m.tile}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- prompt -- */

/** The wait: the request is on the customer's phone and the merchant watches. */
function Prompt({
  kwacha,
  method,
  onBack,
  onDone,
}: {
  kwacha: number;
  method: Method;
  onBack: () => void;
  onDone: () => void;
}) {
  return (
    <div className="flex flex-1 flex-col">
      <Header title={method.name} onBack={onBack} />

      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="h-16 w-16 animate-pulse rounded-full border-4 border-brand-light/30 border-t-brand-light" />
        <div className="tnum mt-8 text-[34px] leading-none font-extrabold tracking-[-0.03em]">
          K {kwacha.toLocaleString("en-ZM")}
        </div>
        <p className="mt-4 max-w-[26ch] text-[14px] leading-relaxed text-white/55">
          {method.instruction}
        </p>
      </div>

      <button onClick={onDone} className="btn btn-brand w-full">
        Customer approved
      </button>
      <p className="mt-3 text-center text-[11px] text-white/30">
        On a live account this screen clears itself
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ done -- */

function Done({ kwacha, method, onNew }: { kwacha: number; method: Method; onNew: () => void }) {
  return (
    <div className="flex flex-1 flex-col">
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <div className="flex h-16 w-16 items-center justify-center rounded-full bg-good text-[30px] leading-none">
          ✓
        </div>
        <div className="tnum mt-7 text-[40px] leading-none font-extrabold tracking-[-0.035em]">
          K {kwacha.toLocaleString("en-ZM")}
        </div>
        <div className="mt-3 text-[14px] text-white/50">Paid · {method.name}</div>
        <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.05] px-4 py-3 text-[12.5px] leading-relaxed text-white/45">
          Recorded in Books. Stock adjusted, day&apos;s total updated.
        </div>
      </div>

      <button onClick={onNew} className="btn btn-brand w-full">
        New sale
      </button>
    </div>
  );
}

/* ---------------------------------------------------------------- shared -- */

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div className="mt-6 flex items-center gap-3">
      <button
        onClick={onBack}
        aria-label="Back"
        className="rounded-full border border-white/15 px-3 py-1 text-[15px] leading-none text-white/60 transition hover:border-white/40 hover:text-white"
      >
        ←
      </button>
      <h2 className="tnum text-[24px] font-extrabold tracking-[-0.03em]">{title}</h2>
    </div>
  );
}
