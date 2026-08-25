"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import {
  COSMETICS,
  FAMILIES,
  GRADE_COPY,
  OWNERSHIP,
  grade,
  type Condition,
  type Cosmetic,
  type Estimate,
} from "@/lib/tradein";
import { K } from "@/lib/pricing";
import { track } from "@/lib/analytics";

/**
 * The trade-in form.
 *
 * ---- 2026-08-17: this is Emmanuel's form ----
 *
 * Emmanuel had been running trade-ins by hand, pasting a numbered list into
 * WhatsApp and asking the customer to fill it in and send it back. Then he sent
 * a mock of the page he wanted, and it is that list as one screen: five numbered
 * cards, every field visible at once, photos as an optional block near the end,
 * one button at the bottom.
 *
 * So this is no longer a two-step wizard, which is what "revert to the form
 * system we had a few deployments ago" was asking for. The steps were the thing
 * he was working around: a person filling in a trade-in wants to see what is
 * being asked before they start typing, and a wizard hides half of it behind a
 * Next button. There is nothing to reveal here — the whole ask is on the page.
 *
 *   01 Your device       brand & model, storage, how long, bought from us,
 *                        battery health
 *   02 Device condition   physical condition, any faults, and what they are
 *   03 Your next device   what they want to move to, and at what storage
 *   04 Device photos      optional. Front, back, and anything damaged.
 *   05 Your details       name, mobile, email
 *
 * Two of those the website had never asked at all: whether E-MARK sold the
 * device in the first place (a yes means the original sale is on record and the
 * assessment is half done) and what the customer wants to move to — which is the
 * actual point, since a trade-in is the first half of a sale.
 *
 * Photos are optional, in his words on v1, and that is enforced here rather than
 * written on the page: nothing in this form blocks on an upload. The photo route
 * with the assistant is still there for someone who does not know their model
 * number — see <TradeInIntake>.
 *
 * The grade updates live as the condition is answered, because that is the part
 * we can be honest about without a valuation table. What we will not do is show
 * a number the desk has not agreed to — see src/lib/tradein.ts.
 */

const COSMETIC_COPY: Record<Cosmetic, string> = {
  excellent: "Excellent — like new, barely a mark",
  good: "Good — light scuffs from normal use",
  fair: "Fair — visible wear, scratches or dents",
  poor: "Poor — cracked, badly dented or faulty",
};

/** Emmanuel's mock offers storage as a picker rather than free text. */
const STORAGE = ["64GB", "128GB", "256GB", "512GB", "1TB", "Not sure"];

/**
 * ---- three slots, not four sides, 2026-08-17 ----
 *
 * This was Front / Back / Left side / Right side. Njavwa, on v1: having all four
 * angles on the image upload isn't necessary — just a few.
 *
 * Four dashed boxes read as four required photos, and a grid with two empty
 * squares in it looks unfinished however clearly the legend says "optional" — so
 * the ask itself was quietly discouraging the upload it exists to collect. Front
 * and back grade the body; the third slot is where the customer points at
 * whatever they would have mentioned in the faults field anyway, which is worth
 * more than a photograph of an undamaged left edge.
 *
 * The desk sees whatever arrives, in order, and the assistant route asks for the
 * same two-plus-one — see the guidance in src/lib/tradein-intake.ts.
 */
const PHOTO_SLOTS = [
  { id: "front", label: "Front" },
  { id: "back", label: "Back" },
  { id: "detail", label: "Any damage" },
] as const;

type PhotoId = (typeof PHOTO_SLOTS)[number]["id"];

/** 4MB — the assist route's per-image ceiling, checked before it is sent. */
const MAX_PHOTO_BYTES = 4_000_000;

const card = "rounded-md border border-line bg-white p-5 sm:p-6";
const legend = "flex items-center gap-2.5 text-[16px] font-bold tracking-[-0.02em]";
const num =
  "grid h-6 w-6 flex-none place-items-center rounded-full bg-brand text-[11px] font-bold text-white tnum";
const lab = "block text-[13px] font-bold tracking-[-0.005em] text-ink-2";
const grid = "mt-4 grid gap-4 min-[560px]:grid-cols-2";

export default function TradeInFlow({ onSendPhotos }: { onSendPhotos?: () => void } = {}) {
  const [familyId, setFamilyId] = useState<string>("");
  const [model, setModel] = useState("");
  const [storage, setStorage] = useState("");
  const [ageIndex, setAgeIndex] = useState<number | null>(null);
  const [fromEmark, setFromEmark] = useState<boolean | null>(null);
  const [battery, setBattery] = useState("");
  const [hasFaults, setHasFaults] = useState<boolean | null>(null);
  const [faults, setFaults] = useState("");
  const [resellable, setResellable] = useState(true);
  const [condition, setCondition] = useState<Condition>({
    powersOn: true,
    screenIntact: true,
    unlocked: true,
    cosmetic: "good",
  });
  const [wants, setWants] = useState({ model: "", storage: "" });
  const [photos, setPhotos] = useState<Partial<Record<PhotoId, string>>>({});
  const [contact, setContact] = useState({ name: "", email: "", phone: "" });
  const [result, setResult] = useState<{ id: string; estimate: Estimate } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const g = grade(condition);
  const copy = GRADE_COPY[g];
  const photoCount = Object.values(photos).filter(Boolean).length;

  // Typing the model is where the form really begins — landing on the page is
  // already an autocaptured page view, and counting that as a start would make
  // the drop-off look far worse than it is.
  const started = useRef(false);
  const begin = () => {
    if (started.current) return;
    started.current = true;
    track("Trade-in Started", { intake: "form" });
  };

  /**
   * Condition is one select in Emmanuel's mock, so the two facts that actually
   * decide whether a device can be resold — it powers on, it is not locked to
   * somebody else's account — ride on one checkbox rather than three. Untick it
   * and the device is graded as needing a person to look at it, which is what a
   * dead or locked handset needs.
   */
  const setCosmetic = (c: Cosmetic) =>
    setCondition((prev) => ({ ...prev, cosmetic: c, screenIntact: c !== "poor" ? prev.screenIntact : false }));

  const setResellableBoth = (v: boolean) => {
    setResellable(v);
    setCondition((prev) => ({ ...prev, powersOn: v, unlocked: v }));
  };

  const onPhoto = async (id: PhotoId, file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_PHOTO_BYTES) {
      setError("That photo is over 4MB — take it again at a smaller size, or skip photos entirely.");
      return;
    }
    setError(null);
    const data = await new Promise<string>((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(String(r.result));
      r.onerror = () => reject(new Error("Could not read that file"));
      r.readAsDataURL(file);
    }).catch(() => "");
    if (data) setPhotos((prev) => ({ ...prev, [id]: data }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!model.trim()) return setError("Tell us the brand and model of your current device.");
    if (ageIndex === null) return setError("Let us know roughly how long you've used it.");
    setBusy(true);
    try {
      const res = await fetch("/api/trade-in", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          family: familyId || guessFamily(model),
          ageIndex,
          condition,
          model,
          storage,
          fromEmark,
          batteryHealth: battery,
          faults: hasFaults === false ? "No cracks, dents or faults reported." : faults,
          wantsModel: wants.model,
          wantsStorage: wants.storage,
          photos: PHOTO_SLOTS.map((s) => photos[s.id]).filter(Boolean),
          ...contact,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      // `quoted` records whether the desk's figures were open at the time —
      // without it, a change in that gate looks like a change in behaviour.
      track("Trade-in Submitted", {
        intake: "form",
        reference: data.id,
        family: familyId || guessFamily(model),
        age_index: ageIndex,
        grade: (data.estimate as Estimate)?.grade ?? g,
        quoted: Boolean((data.estimate as Estimate)?.range),
        withheld: (data.estimate as Estimate)?.withheld,
        has_storage: Boolean(storage),
        from_emark: fromEmark,
        wants_device: Boolean(wants.model),
        photo_count: photoCount,
        ...condition,
      });
      setResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  /* ── sent ──────────────────────────────────────────────────────────── */
  if (result) {
    const est = result.estimate;
    const done = GRADE_COPY[est.grade];
    return (
      <div className={`${done.accent} ${card} text-center`}>
        <span className="acc-wash-bg acc-text mx-auto grid h-12 w-12 place-items-center rounded-full">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
        <h2 className="mt-4 text-[clamp(19px,2.4vw,24px)] leading-tight font-bold tracking-[-0.025em]">
          Got it — that&apos;s a {done.label.toLowerCase()} one
        </h2>

        {est.range ? (
          <p className="tnum mt-3 text-[clamp(20px,2.8vw,27px)] font-extrabold acc-text">
            {K(est.range.low)} – {K(est.range.high)}
          </p>
        ) : (
          <p className="mx-auto mt-3 max-w-[46ch] text-[15px] leading-snug text-ink-2">
            {est.withheld === "needs-inspection"
              ? done.blurb
              : "We don't quote trade-in figures online — the desk values your device properly and comes back to you within 24 hours, by email or WhatsApp."}
          </p>
        )}

        <div className="mt-4 inline-block rounded-full border border-line bg-paper-2 px-3.5 py-1.5 text-[12.5px] font-bold tracking-wide">
          Reference · {result.id}
        </div>
        {/* Emmanuel's closing line, near enough verbatim. Saying it here is what
            keeps the desk from having to walk a figure back at the counter. */}
        <p className="mx-auto mt-4 max-w-[52ch] text-[14.5px] leading-snug text-ink-3">
          Your estimate is based on the information provided. The final trade-in value may vary
          following a physical and functional assessment of your device. Bring it in with its charger
          and your NRC.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <Link href="/shop" className="btn btn-brand">See what to put it towards</Link>
          <Link href="/stores" className="btn btn-ghost">Find a store</Link>
        </div>
      </div>
    );
  }

  /* ── the form ──────────────────────────────────────────────────────── */
  return (
    <form onSubmit={submit} className="space-y-4">
      {/* ── 01 · your device ──────────────────────────────────────── */}
      <fieldset className={card}>
        <legend className={legend}>
          <span className={num}>01</span> Your device
        </legend>

        <div className={grid}>
          <div>
            <label className={lab} htmlFor="ti-model">
              Brand &amp; model
            </label>
            <input
              id="ti-model"
              required
              placeholder="e.g. iPhone 16"
              className="field mt-2"
              value={model}
              onChange={(e) => {
                begin();
                setModel(e.target.value);
              }}
            />
            {onSendPhotos && (
              <p className="mt-2 text-[12.5px] leading-snug text-ink-4">
                Not sure which model?{" "}
                <button
                  type="button"
                  onClick={onSendPhotos}
                  className="font-semibold text-brand underline underline-offset-2"
                >
                  Send photos instead
                </button>{" "}
                and we&apos;ll read it off the device.
              </p>
            )}
          </div>

          <div>
            <label className={lab} htmlFor="ti-storage">
              Storage capacity
            </label>
            <select
              id="ti-storage"
              className="field mt-2"
              value={storage}
              onChange={(e) => setStorage(e.target.value)}
            >
              <option value="">Select storage</option>
              {STORAGE.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={lab} htmlFor="ti-age">
              How long have you used this device?
            </label>
            <select
              id="ti-age"
              required
              className="field mt-2"
              value={ageIndex === null ? "" : String(ageIndex)}
              onChange={(e) => setAgeIndex(e.target.value === "" ? null : Number(e.target.value))}
            >
              <option value="">Select a length of time</option>
              {OWNERSHIP.map((a, i) => (
                <option key={a} value={i}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className={lab}>Was this device purchased from E-MARK?</span>
            <div className="mt-2 flex gap-2">
              {([["Yes", true], ["No", false]] as const).map(([text, val]) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => setFromEmark(val)}
                  aria-pressed={fromEmark === val}
                  className={`flex-1 rounded-sm border px-4 py-2.5 text-[14.5px] font-semibold transition-colors ${
                    fromEmark === val
                      ? "border-brand bg-brand-wash text-brand"
                      : "border-line bg-white hover:border-ink-4"
                  }`}
                >
                  {text}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className={lab} htmlFor="ti-battery">
              Battery health <span className="font-medium text-ink-4">(% if available)</span>
            </label>
            <input
              id="ti-battery"
              type="number"
              inputMode="numeric"
              min={1}
              max={100}
              placeholder="e.g. 100"
              className="field mt-2"
              value={battery}
              onChange={(e) => setBattery(e.target.value)}
            />
          </div>

          <div>
            <label className={lab} htmlFor="ti-family">
              Device type
            </label>
            <select
              id="ti-family"
              className="field mt-2"
              value={familyId}
              onChange={(e) => setFamilyId(e.target.value)}
            >
              <option value="">Select a type</option>
              {FAMILIES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      {/* ── 02 · condition ────────────────────────────────────────── */}
      <fieldset className={card}>
        <legend className={legend}>
          <span className={num}>02</span> Device condition
        </legend>

        <div className={grid}>
          <div>
            <label className={lab} htmlFor="ti-cosmetic">
              Physical condition
            </label>
            <select
              id="ti-cosmetic"
              className="field mt-2"
              value={condition.cosmetic}
              onChange={(e) => setCosmetic(e.target.value as Cosmetic)}
            >
              {COSMETICS.map((c) => (
                <option key={c} value={c}>
                  {COSMETIC_COPY[c]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={lab} htmlFor="ti-faults">
              Any cracks, dents or faults?
            </label>
            <select
              id="ti-faults"
              className="field mt-2"
              value={hasFaults === null ? "" : hasFaults ? "yes" : "no"}
              onChange={(e) => {
                const v = e.target.value;
                setHasFaults(v === "" ? null : v === "yes");
                // A cracked screen is the one fault that changes the grade on
                // its own, so the answer here feeds the grading rather than
                // sitting in a note nobody reads until the counter.
                setCondition((prev) => ({ ...prev, screenIntact: v !== "yes" }));
              }}
            >
              <option value="">Select an option</option>
              <option value="no">No — nothing to report</option>
              <option value="yes">Yes — I&apos;ll describe it</option>
            </select>
          </div>
        </div>

        {hasFaults && (
          <div className="mt-4">
            <label className={lab} htmlFor="ti-specify">
              Please specify
            </label>
            <textarea
              id="ti-specify"
              rows={3}
              placeholder="Describe any damage or functional issues…"
              className="field mt-2"
              value={faults}
              onChange={(e) => setFaults(e.target.value)}
            />
          </div>
        )}

        <label className="mt-4 flex cursor-pointer items-start gap-2.5 rounded-sm border border-line bg-paper-2 px-3.5 py-3">
          <input
            type="checkbox"
            checked={resellable}
            onChange={(e) => setResellableBoth(e.target.checked)}
            className="mt-0.5 h-4 w-4 flex-none accent-[var(--color-brand)]"
          />
          <span className="text-[13.5px] leading-snug font-semibold">
            It switches on and holds charge, and it isn&apos;t locked to an iCloud or Google account.
            <span className="mt-0.5 block font-medium text-ink-3">
              Untick this if either one isn&apos;t true — a dead or locked device can&apos;t be
              resold as it is, so it has to be looked at in person.
            </span>
          </span>
        </label>

        {/* live grade — the one honest read-out we can give before a person
            sees the device */}
        <div className={`${copy.accent} mt-4 rounded-md border p-3.5 acc-border acc-wash-bg`}>
          <b className="acc-text text-[14px] font-bold">{copy.label}</b>
          <p className="mt-1 text-[13.5px] leading-snug text-ink-2">{copy.blurb}</p>
        </div>
      </fieldset>

      {/* ── 03 · next device ──────────────────────────────────────── */}
      <fieldset className={card}>
        <legend className={legend}>
          <span className={num}>03</span> Your next device
        </legend>
        <div className={grid}>
          <div>
            <label className={lab} htmlFor="ti-wants">
              Device you&apos;re interested in
            </label>
            <input
              id="ti-wants"
              placeholder="e.g. iPhone 17 Pro Max"
              className="field mt-2"
              value={wants.model}
              onChange={(e) => setWants({ ...wants, model: e.target.value })}
            />
          </div>
          <div>
            <label className={lab} htmlFor="ti-wants-storage">
              Preferred storage option
            </label>
            <select
              id="ti-wants-storage"
              className="field mt-2"
              value={wants.storage}
              onChange={(e) => setWants({ ...wants, storage: e.target.value })}
            >
              <option value="">Select storage</option>
              {STORAGE.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      {/* ── 04 · photos, optional ─────────────────────────────────── */}
      <fieldset className={card}>
        <legend className={legend}>
          <span className={num}>04</span> Device photos{" "}
          <span className="font-semibold text-ink-4">(optional)</span>
        </legend>
        <p className="mt-2 text-[13.5px] leading-snug text-ink-3">
          Two clear photos help us assess your device faster — the front and the back. Nothing here
          is required: send the form without them and the desk will still come back to you.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2.5 min-[560px]:grid-cols-3">
          {PHOTO_SLOTS.map((slot) => {
            const src = photos[slot.id];
            return (
              <label
                key={slot.id}
                className={`relative flex cursor-pointer flex-col items-center justify-center gap-1.5 overflow-hidden rounded-sm border-2 border-dashed px-3 py-5 text-center transition-colors ${
                  src ? "border-brand bg-brand-wash" : "border-line bg-paper-2 hover:border-ink-4"
                }`}
              >
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(e) => onPhoto(slot.id, e.target.files?.[0])}
                />
                {src ? (
                  // eslint-disable-next-line @next/next/no-img-element -- a
                  // local data: URL from the file picker; next/image cannot
                  // optimise it and would only add a layout wrapper.
                  <img src={src} alt="" className="h-14 w-14 rounded-xs object-cover" />
                ) : (
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    className="text-brand"
                    aria-hidden
                  >
                    <rect x="6" y="2.5" width="12" height="19" rx="2.5" />
                    <path d="M10.5 5.5h3" />
                  </svg>
                )}
                <b className="text-[13px] font-bold">{slot.label}</b>
                <span className="text-[11.5px] font-semibold text-ink-4">
                  {src ? "Replace" : "Upload photo"}
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* ── 05 · details ──────────────────────────────────────────── */}
      <fieldset className={card}>
        <legend className={legend}>
          <span className={num}>05</span> Your details
        </legend>
        <div className="mt-4 grid gap-4 min-[720px]:grid-cols-3">
          <div>
            <label className={lab} htmlFor="ti-name">
              Full name
            </label>
            <input
              id="ti-name"
              required
              placeholder="Enter your full name"
              className="field mt-2"
              value={contact.name}
              onChange={(e) => setContact({ ...contact, name: e.target.value })}
            />
          </div>
          <div>
            <label className={lab} htmlFor="ti-phone">
              Mobile number
            </label>
            <input
              id="ti-phone"
              required
              type="tel"
              inputMode="tel"
              placeholder="e.g. +260 97 123 4567"
              className="field mt-2"
              value={contact.phone}
              onChange={(e) => setContact({ ...contact, phone: e.target.value })}
            />
          </div>
          <div>
            <label className={lab} htmlFor="ti-email">
              Email address
            </label>
            <input
              id="ti-email"
              required
              type="email"
              placeholder="e.g. name@email.com"
              className="field mt-2"
              value={contact.email}
              onChange={(e) => setContact({ ...contact, email: e.target.value })}
            />
          </div>
        </div>
      </fieldset>

      {error && (
        <p
          role="alert"
          className="rounded-sm border border-sale/30 bg-coral-wash px-3.5 py-2.5 text-[13px] font-semibold text-coral"
        >
          {error}
        </p>
      )}

      {/* Emmanuel's note, in his words. It is the sentence that keeps a written
          estimate from reading as a promise. */}
      <p className="flex gap-2.5 rounded-md bg-paper-2 px-4 py-3.5 text-[13px] leading-snug text-ink-3">
        <span aria-hidden className="mt-px font-bold text-brand">
          i
        </span>
        <span>
          <b className="font-bold text-ink-2">Please note:</b> your initial estimate is based on the
          information provided. The final trade-in value may vary following a physical and functional
          assessment of your device.
        </span>
      </p>

      <button disabled={busy} className="btn btn-brand group w-full justify-center py-3.5 text-[16px]">
        {busy ? "Sending…" : "Get my estimate"}
        {!busy && (
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            className="ml-2 transition-transform duration-300 group-hover:translate-x-1"
            aria-hidden
          >
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        )}
      </button>
    </form>
  );
}

/**
 * The family is a select now, so it can be left blank — and it still has to be
 * one of five ids for the estimate to run. Read it off the model instead of
 * rejecting the form over a field the customer had no reason to fill in.
 */
function guessFamily(model: string): string {
  const m = model.toLowerCase();
  if (m.includes("iphone")) return "iphone";
  if (m.includes("ipad") || m.includes("tab")) return "tablet";
  if (m.includes("galaxy") || m.includes("samsung")) return "samsung";
  if (m.includes("book") || m.includes("laptop") || m.includes("thinkpad") || m.includes("hp"))
    return "laptop";
  return "android";
}
