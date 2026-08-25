"use client";

import { useState } from "react";
import type { EnquiryKind } from "@/lib/enquiry";
import { track } from "@/lib/analytics";

/**
 * "Talk to us" for the two lines that have no basket — enterprise software and
 * Books. Deliberately short: an institution evaluating a build will not fill in
 * eleven fields to start a conversation, and everything else can be asked on
 * the call.
 */
export default function EnquiryForm({
  kind,
  accent,
  heading,
  blurb,
  placeholder,
  cta,
}: {
  kind: EnquiryKind;
  accent: string;
  heading: string;
  blurb: string;
  placeholder: string;
  cta: string;
}) {
  const [form, setForm] = useState({ name: "", organisation: "", email: "", phone: "", message: "" });
  const [sent, setSent] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [k]: e.target.value }),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/enquiry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ kind, ...form }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Something went wrong");
      // The lines without a basket only have this. No message contents — the
      // reference is enough to find the enquiry itself.
      track("Enquiry Submitted", {
        kind,
        reference: data.id,
        has_organisation: Boolean(form.organisation),
        message_length: form.message.length,
      });
      setSent(data.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <div className={`${accent} rounded-lg border border-line bg-white p-7 text-center`}>
        <span className="acc-wash-bg acc-text mx-auto grid h-12 w-12 place-items-center rounded-full">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4">
            <path d="M20 6L9 17l-5-5" />
          </svg>
        </span>
        <p className="mt-4 text-[17px] font-extrabold tracking-[-0.02em]">That&apos;s with us.</p>
        <p className="mx-auto mt-2 max-w-[44ch] text-[13.5px] leading-relaxed text-ink-3">
          Someone who can actually answer your questions will be in touch — not a form reply.
        </p>
        <div className="mt-4 inline-block rounded-full border border-line bg-paper-2 px-4 py-2 text-[13px] font-bold tracking-wide">
          Reference · {sent}
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className={`${accent} rounded-lg border border-line bg-paper-2 p-6 sm:p-7`}>
      <h2 className="text-lg font-extrabold tracking-[-0.02em]">{heading}</h2>
      <p className="mt-1.5 mb-5 text-[13.5px] leading-relaxed text-ink-3">{blurb}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <input required placeholder="Your name" aria-label="Your name" className="field" {...field("name")} />
        <input placeholder="Organisation" aria-label="Organisation" className="field" {...field("organisation")} />
        <input required type="email" placeholder="Email" aria-label="Email" className="field" {...field("email")} />
        <input required type="tel" placeholder="Phone / WhatsApp" aria-label="Phone" className="field" {...field("phone")} />
      </div>
      <textarea
        rows={4}
        placeholder={placeholder}
        aria-label="Message"
        className="field mt-3 resize-y"
        {...field("message")}
      />
      {error && (
        <p role="alert" className="mt-3 rounded-sm border border-sale/30 bg-coral-wash px-3.5 py-2.5 text-[13px] font-semibold text-coral">
          {error}
        </p>
      )}
      <button disabled={busy} className="btn btn-acc mt-4 w-full sm:w-auto">
        {busy ? "Sending…" : cta}
      </button>
    </form>
  );
}
