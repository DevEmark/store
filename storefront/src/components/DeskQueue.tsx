"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { GRADE_COPY, type Grade } from "@/lib/tradein";
import type { TradeInEnquiry } from "@/lib/tradein-store";

/**
 * The desk's working list. One row per enquiry, expanding into the fields the
 * desk fills in after seeing the device.
 *
 * `settled` is the field that matters and the copy says so, because "offered"
 * is easy to type and teaches nothing — a declined offer is evidence the number
 * was wrong, not evidence of what the device is worth.
 */

const GRADES: Grade[] = ["flawless", "good", "worn", "broken"];

const date = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString("en-ZM", { day: "numeric", month: "short" }) : "—";

export default function DeskQueue({ enquiries }: { enquiries: TradeInEnquiry[] }) {
  const [openId, setOpenId] = useState<string | null>(null);

  if (enquiries.length === 0) {
    return (
      <p className="rounded-md border border-line bg-white p-6 text-[14px] text-ink-3">
        No trade-in enquiries yet.
      </p>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-line bg-white">
      {enquiries.map((e, i) => (
        <Row
          key={e.id}
          enquiry={e}
          first={i === 0}
          open={openId === e.id}
          onToggle={() => setOpenId(openId === e.id ? null : e.id)}
        />
      ))}
    </div>
  );
}

function Row({
  enquiry: e,
  first,
  open,
  onToggle,
}: {
  enquiry: TradeInEnquiry;
  first: boolean;
  open: boolean;
  onToggle: () => void;
}) {
  const router = useRouter();
  const [offered, setOffered] = useState(e.offered?.toString() ?? "");
  const [settled, setSettled] = useState(e.settled?.toString() ?? "");
  const [grade, setGrade] = useState<Grade | "">(e.gradeOnInspection ?? "");
  const [status, setStatus] = useState(e.status);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const closed = e.settled !== undefined;

  const save = async (ev: React.FormEvent) => {
    ev.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const res = await fetch(`/api/trade-in/${encodeURIComponent(e.id)}/outcome`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          offered: offered === "" ? undefined : Number(offered),
          settled: settled === "" ? undefined : Number(settled),
          grade_on_inspection: grade || undefined,
          status,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Couldn't save that");
      setSaved(true);
      // The header counts and the "ready to quote" list are server-rendered.
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save that");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={first ? "" : "border-t border-line"}>
      <button
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-paper-2"
      >
        <span className="tnum w-[86px] flex-none font-mono text-[12px] font-bold">{e.id}</span>
        <span className="min-w-0 flex-1">
          <b className="block truncate text-[14px] font-bold">
            {e.model || e.family}
            {e.storage ? <span className="text-ink-3"> · {e.storage}</span> : null}
          </b>
          <span className="block truncate text-[12px] text-ink-3">
            {e.name} · {e.phone}
          </span>
        </span>
        {e.disputed && (
          <span
            title={e.disputed}
            className="flex-none rounded-full bg-coral-wash px-2 py-0.5 text-[11px] font-bold text-coral"
          >
            disputed
          </span>
        )}
        <span className="flex-none rounded-full border border-line px-2.5 py-0.5 text-[11px] font-bold">
          {GRADE_COPY[e.gradeOnInspection ?? e.grade]?.label ?? e.grade}
        </span>
        <span className="tnum hidden w-[92px] flex-none text-right text-[13px] font-bold sm:block">
          {closed ? `K${e.settled!.toLocaleString()}` : <span className="text-ink-4">open</span>}
        </span>
        <span className="w-[52px] flex-none text-right text-[12px] text-ink-3">{date(e.createdAt)}</span>
      </button>

      {open && (
        <div className="border-t border-line bg-paper-2 px-4 py-5">
          <div className="grid gap-5 md:grid-cols-2">
            <div>
              <span className="label text-ink-3">What the intake found</span>
              <dl className="mt-2 space-y-1 text-[13px]">
                {(
                  [
                    ["Model", e.model ? `${e.model}${e.specsVerified ? " (verified)" : " (stated)"}` : e.family],
                    ["Storage", e.storage],
                    ["Battery", typeof e.batteryHealth === "number" ? `${e.batteryHealth}%` : undefined],
                    ["Serial", e.serial],
                    ["Owned", e.ageBand],
                    // A yes means the original sale is on record — model,
                    // storage and date — so start there, not from scratch.
                    [
                      "Ours?",
                      typeof e.purchasedFromEmark === "boolean"
                        ? e.purchasedFromEmark
                          ? "YES — we sold it"
                          : "no"
                        : undefined,
                    ],
                    ["Wants", [e.wantsModel, e.wantsStorage].filter(Boolean).join(" · ") || undefined],
                    ["Photos", e.photoCount ? String(e.photoCount) : undefined],
                    ["Powers on", e.condition?.powersOn ? "yes" : "NO"],
                    ["Screen", e.condition?.screenIntact ? "intact" : "damaged"],
                    ["Unlocked", e.condition?.unlocked ? "yes" : "NO — cannot be resold"],
                    ["Body", e.condition?.cosmetic],
                    ["Email", e.email],
                  ] as const
                )
                  .filter(([, v]) => v)
                  .map(([k, v]) => (
                    <div key={k} className="flex gap-2">
                      <dt className="w-[74px] flex-none text-ink-3">{k}</dt>
                      <dd className="min-w-0 break-words font-semibold">{v}</dd>
                    </div>
                  ))}
              </dl>
              {e.observations && (
                <p className="mt-3 text-[12.5px] leading-relaxed text-ink-2">
                  <b>Seen in the photos:</b> {e.observations}
                </p>
              )}
              {e.disputed && (
                <p className="mt-2 rounded-sm border border-sale/30 bg-coral-wash px-3 py-2 text-[12.5px] leading-relaxed text-coral">
                  <b>Disputed:</b> {e.disputed}
                </p>
              )}
              {e.notes && (
                <p className="mt-2 whitespace-pre-line text-[12.5px] leading-relaxed text-ink-2">{e.notes}</p>
              )}
            </div>

            <form onSubmit={save}>
              <span className="label text-ink-3">Record the outcome</span>

              <label className="mt-2 block text-[12.5px] font-semibold">
                Offered (K)
                <input
                  inputMode="decimal"
                  className="field mt-1"
                  placeholder="what you quoted them"
                  value={offered}
                  onChange={(ev) => setOffered(ev.target.value.replace(/[^\d.]/g, ""))}
                />
              </label>

              <label className="mt-3 block text-[12.5px] font-semibold">
                Settled (K)
                <input
                  inputMode="decimal"
                  className="field mt-1"
                  placeholder="what the trade actually completed at"
                  value={settled}
                  onChange={(ev) => setSettled(ev.target.value.replace(/[^\d.]/g, ""))}
                />
                <span className="mt-1 block text-[11.5px] font-normal text-ink-3">
                  Only fill this in if the trade went through. This is the figure future estimates are
                  built from, so a guess here becomes a wrong quote later.
                </span>
              </label>

              <label className="mt-3 block text-[12.5px] font-semibold">
                Grade in hand
                <select
                  className="field mt-1"
                  value={grade}
                  onChange={(ev) => setGrade(ev.target.value as Grade | "")}
                >
                  <option value="">Same as the intake ({e.grade})</option>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {GRADE_COPY[g].label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="mt-3 block text-[12.5px] font-semibold">
                Status
                <select
                  className="field mt-1"
                  value={status}
                  onChange={(ev) => setStatus(ev.target.value)}
                >
                  {["new", "offered", "completed", "declined", "withdrawn"].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>

              {error && (
                <p role="alert" className="mt-3 rounded-sm border border-sale/30 bg-coral-wash px-3 py-2 text-[12.5px] font-semibold text-coral">
                  {error}
                </p>
              )}
              {saved && !error && (
                <p className="mt-3 rounded-sm border border-line bg-white px-3 py-2 text-[12.5px] font-semibold text-good">
                  Saved.
                </p>
              )}

              <button disabled={busy} className="btn btn-brand mt-4 w-full">
                {busy ? "Saving…" : "Save outcome"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
