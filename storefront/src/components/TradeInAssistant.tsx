"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { GRADE_COPY, type Grade } from "@/lib/tradein";
import type { Dossier } from "@/lib/tradein-intake";
import { track } from "@/lib/analytics";

/**
 * Photo-first trade-in intake.
 *
 * The shopper sends pictures, the assistant reads the specs off them and grades
 * the condition from what it can actually see, then hands a finished dossier to
 * the trade desk. No figure is ever shown — see src/lib/tradein-intake.ts.
 */

const MAX_PHOTOS_PER_TURN = 4;
/** Long edge, in pixels, after downscaling. Plenty for spotting a cracked corner. */
const RESIZE_TO = 1400;
const JPEG_QUALITY = 0.82;

interface Msg {
  role: "user" | "assistant";
  content: string;
  images?: { type: "image"; data: string }[];
}

const OPENER =
  "Hi — I'll get your trade-in sorted. The quickest way is a screenshot: on iPhone open **Settings → General → About**, on Android **Settings → About phone**, and send me that. It tells me the exact model, the storage and the serial in one go, so you don't have to type any of it.\n\nIf that's awkward, just tell me what the device is and we'll go from there.";

/** Downscale and re-encode in the browser: a modern phone photo is ~5MB of detail we don't need. */
function shrink(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, RESIZE_TO / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      const ctx = canvas.getContext("2d");
      if (!ctx) return reject(new Error("Couldn't read that image"));
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/jpeg", JPEG_QUALITY));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Couldn't read that image"));
    };
    img.src = url;
  });
}

/** Renders assistant text: paragraphs and **bold**. */
function Rendered({ text }: { text: string }) {
  return (
    <>
      {text.split("\n\n").map((para, p) => (
        <p key={p} className={p > 0 ? "mt-2.5" : undefined}>
          {para.split(/(\*\*[^*]+\*\*)/g).map((part, i) => {
            const bold = /^\*\*([^*]+)\*\*$/.exec(part);
            return bold ? <b key={i}>{bold[1]}</b> : <span key={i}>{part}</span>;
          })}
        </p>
      ))}
    </>
  );
}

export default function TradeInAssistant() {
  const [messages, setMessages] = useState<Msg[]>([{ role: "assistant", content: OPENER }]);
  const [dossier, setDossier] = useState<Dossier>({});
  const [input, setInput] = useState("");
  const [pending, setPending] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<{ id: string; grade: Grade } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const photosSent = useRef(0);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  /**
   * There are no steps here to count, so the dossier stands in for them: the
   * device being identified and the condition being graded are the two things
   * that have to happen before the desk has anything to price. `intake` labels
   * every event so this path and the form fallback can be compared.
   */
  const reached = useRef<Set<string>>(new Set());
  const milestone = (key: string, props: Record<string, unknown>) => {
    if (reached.current.has(key)) return;
    reached.current.add(key);
    track("Trade-in Step Completed", { intake: "assistant", ...props });
  };
  useEffect(() => {
    if (dossier.model)
      milestone("device", { step: 1, step_name: "device", specs_verified: Boolean(dossier.specsVerified) });
    if (dossier.condition?.cosmetic) milestone("condition", { step: 2, step_name: "condition" });
    // `milestone` is stable in effect — it only reads a ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dossier]);

  const addFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setError(null);
    const room = MAX_PHOTOS_PER_TURN - pending.length;
    if (room <= 0) return;
    try {
      const shrunk = await Promise.all(Array.from(files).slice(0, room).map(shrink));
      setPending((p) => [...p, ...shrunk]);
    } catch {
      setError("Couldn't read one of those images — try a different photo.");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if ((!text && pending.length === 0) || busy) return;

    const outgoing: Msg = {
      role: "user",
      content: text,
      ...(pending.length ? { images: pending.map((data) => ({ type: "image" as const, data })) } : {}),
    };
    // Sending anything at all is the start — landing on the page is already an
    // autocaptured page view and is not the same as engaging with the intake.
    if (!reached.current.has("started")) {
      reached.current.add("started");
      track("Trade-in Started", { intake: "assistant", opened_with_photo: pending.length > 0 });
    }
    photosSent.current += pending.length;

    const next = [...messages, outgoing];
    setMessages([...next, { role: "assistant", content: "" }]);
    setInput("");
    setPending([]);
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/trade-in/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, dossier }),
      });
      if (!res.ok || !res.body) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Couldn't reach the trade desk");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let acc = "";

      for (;;) {
        const { done: finished, value } = await reader.read();
        if (finished) break;
        buffer += decoder.decode(value, { stream: true });
        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const ev = /^event: (.+)$/m.exec(frame)?.[1];
          const raw = /^data: (.*)$/m.exec(frame)?.[1];
          if (!ev || raw === undefined) continue;
          let data: unknown;
          try {
            data = JSON.parse(raw);
          } catch {
            continue;
          }

          if (ev === "text" && typeof data === "string") {
            acc += data;
            setMessages((m) => {
              const copy = [...m];
              copy[copy.length - 1] = { role: "assistant", content: acc };
              return copy;
            });
          } else if (ev === "dossier") {
            setDossier(data as Dossier);
          } else if (ev === "submitted") {
            const sub = data as { id: string; grade: Grade };
            track("Trade-in Submitted", {
              intake: "assistant",
              reference: sub.id,
              grade: sub.grade,
              // No figure is ever quoted on this path — recorded so the two
              // intakes stay comparable rather than looking like a regression.
              quoted: false,
              photos: photosSent.current,
              turns: messages.filter((m) => m.role === "user").length + 1,
              specs_verified: Boolean(dossier.specsVerified),
            });
            setDone(sub);
          } else if (ev === "error") {
            setError((data as { message: string }).message);
          }
        }
      }

      // A turn that produced only tool calls leaves an empty bubble behind.
      setMessages((m) => (m[m.length - 1]?.content ? m : m.slice(0, -1)));
    } catch (err) {
      setMessages((m) => m.slice(0, -1));
      setError(err instanceof Error ? err.message : "Couldn't reach the trade desk");
    } finally {
      setBusy(false);
    }
  };

  /* ── captured so far ─────────────────────────────────────────────────── */
  const captured = [
    dossier.model && ["Device", dossier.model + (dossier.specsVerified ? " ✓" : "")],
    dossier.storage && ["Storage", dossier.storage],
    typeof dossier.batteryHealth === "number" && ["Battery", `${dossier.batteryHealth}%`],
    dossier.serial && ["Serial", "on file"],
    dossier.condition?.cosmetic && ["Body", dossier.condition.cosmetic],
    typeof dossier.condition?.unlocked === "boolean" && [
      "Lock",
      dossier.condition.unlocked ? "unlocked" : "still locked",
    ],
  ].filter(Boolean) as [string, string][];

  if (done) {
    const copy = GRADE_COPY[done.grade];
    return (
      <div className={`${copy.accent} rounded-lg border border-line bg-white p-7 text-center`}>
        <span className="acc-wash-bg acc-text mx-auto grid h-14 w-14 place-items-center rounded-full">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
        <h2 className="mt-4 text-[clamp(22px,3vw,30px)] font-extrabold tracking-[-0.03em]">
          Sent to the trade desk
        </h2>
        <p className="mx-auto mt-3 max-w-[46ch] text-[16px] leading-snug text-ink-2">
          Graded <b>{copy.label.toLowerCase()}</b> from your photos. The desk sets the figure and
          comes back to you within 24 hours, by email or WhatsApp.
        </p>
        <div className="mt-4 inline-block rounded-full border border-line bg-paper-2 px-4 py-2 text-[13px] font-bold tracking-wide">
          Reference · {done.id}
        </div>
        <p className="mx-auto mt-4 max-w-[48ch] text-[15px] leading-snug text-ink-3">
          Bring the device, its charger and your NRC when you come in — the final figure is set once
          someone has it in their hands.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/shop" className="btn btn-brand">See what to put it towards</Link>
          <Link href="/stores" className="btn btn-ghost">Find a store</Link>
        </div>
      </div>
    );
  }

  return (
    <div>
      {captured.length > 0 && (
        <div className="mb-5 flex flex-wrap gap-2">
          {captured.map(([k, v]) => (
            <span
              key={k}
              className="rounded-full border border-line bg-white px-3 py-1.5 text-[12px] font-semibold"
            >
              <span className="text-ink-3">{k}</span> <span className="text-ink">{v}</span>
            </span>
          ))}
        </div>
      )}

      <div
        ref={scrollRef}
        className="max-h-[440px] min-h-[280px] overflow-y-auto rounded-md border border-line bg-white p-4"
      >
        {messages.map((m, i) => (
          <div key={i} className={`${i > 0 ? "mt-4" : ""} flex ${m.role === "user" ? "justify-end" : ""}`}>
            <div
              className={`max-w-[85%] rounded-md px-4 py-3 text-[15.5px] leading-relaxed ${
                m.role === "user" ? "bg-brand text-white" : "bg-paper-2 text-ink"
              }`}
            >
              {m.images && m.images.length > 0 && (
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {m.images.map((img, k) => (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      key={k}
                      src={img.data}
                      alt="Device photo you sent"
                      className="h-16 w-16 rounded-xs object-cover"
                    />
                  ))}
                </div>
              )}
              {m.role === "assistant" ? <Rendered text={m.content} /> : m.content}
              {m.role === "assistant" && !m.content && busy && (
                <span className="text-ink-3">Looking…</span>
              )}
            </div>
          </div>
        ))}
      </div>

      {pending.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {pending.map((data, i) => (
            <div key={i} className="relative">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={data} alt="Photo ready to send" className="h-14 w-14 rounded-xs object-cover" />
              <button
                type="button"
                aria-label="Remove photo"
                onClick={() => setPending((p) => p.filter((_, k) => k !== i))}
                className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center rounded-full bg-ink text-[11px] font-bold text-white"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={send} className="mt-3 flex gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(e) => addFiles(e.target.files)}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={busy || pending.length >= MAX_PHOTOS_PER_TURN}
          aria-label="Add a photo"
          className="grid h-11 w-11 flex-none place-items-center rounded-sm border border-line bg-white text-ink-2 transition-colors hover:border-ink disabled:opacity-40"
        >
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
            <path d="M3 8a2 2 0 0 1 2-2h2l1.5-2h7L17 6h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <circle cx="12" cy="12.5" r="3.2" />
          </svg>
        </button>
        <input
          className="field flex-1"
          placeholder="Send a photo, or type here…"
          aria-label="Message the trade desk assistant"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={busy}
        />
        <button
          disabled={busy || (!input.trim() && pending.length === 0)}
          className="btn btn-brand flex-none px-5"
        >
          {busy ? "…" : "Send"}
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-3 rounded-sm border border-sale/30 bg-coral-wash px-3.5 py-2.5 text-[13px] font-semibold text-coral">
          {error}
        </p>
      )}

      <p className="mt-4 text-[13.5px] leading-snug text-ink-3">
        Photos stay with your enquiry and go to the trade desk. We don&apos;t quote figures here —
        the desk values your device and replies within 24 hours.
      </p>
    </div>
  );
}
