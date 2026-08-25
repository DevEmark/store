"use client";

import { useEffect, useState } from "react";
import type { Address } from "@/lib/customer";
import { TOWNS } from "@/lib/towns";

/**
 * The address book.
 *
 * Zambian addresses are directions more often than they are house numbers, so
 * this asks for a town and one free-text line rather than the street/city/
 * postcode grid a European form would. The label ("Home", "the shop") is what
 * makes the list usable at checkout.
 */

const EMPTY = { label: "Home", recipient: "", phone: "", town: "Lusaka", street: "", notes: "" };

export default function AddressBook({ initial }: { initial: Address[] }) {
  const [addresses, setAddresses] = useState<Address[]>(initial);
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(initial.length === 0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const field = (k: keyof typeof form) => ({
    value: form[k],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
      setForm({ ...form, [k]: e.target.value }),
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/addresses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not save that address");
      setAddresses(data.addresses);
      setForm(EMPTY);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that address");
    } finally {
      setBusy(false);
    }
  };

  const mutate = async (init: RequestInit, url: string) => {
    setError(null);
    try {
      const res = await fetch(url, init);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "That didn't work");
      setAddresses(data.addresses);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work");
    }
  };

  return (
    <div>
      {addresses.length > 0 && (
        <div className="mb-5 grid gap-3.5 sm:grid-cols-2">
          {addresses.map((a) => (
            <div
              key={a.id}
              className={`rounded-md border p-4 transition-colors ${
                a.isDefault ? "border-brand bg-brand-wash" : "border-line bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <b className="text-[14px] font-bold">{a.label}</b>
                {a.isDefault && <span className="acc-brand chip">Default</span>}
              </div>
              <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2">
                {a.recipient}
                <br />
                {a.street}
                <br />
                {a.town}
              </p>
              <p className="mt-1 text-[12.5px] text-ink-3">{a.phone}</p>
              {a.notes && <p className="mt-1 text-[12.5px] text-ink-3 italic">{a.notes}</p>}
              <div className="mt-3 flex gap-3 text-[12px]">
                {!a.isDefault && (
                  <button
                    onClick={() =>
                      mutate(
                        {
                          method: "PATCH",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({ id: a.id }),
                        },
                        "/api/addresses"
                      )
                    }
                    className="font-semibold text-brand hover:underline"
                  >
                    Make default
                  </button>
                )}
                <button
                  onClick={() =>
                    mutate({ method: "DELETE" }, `/api/addresses?id=${encodeURIComponent(a.id)}`)
                  }
                  className="text-ink-4 transition-colors hover:text-sale"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="mb-4 rounded-sm border border-sale/30 bg-coral-wash px-3.5 py-2.5 text-[13px] font-semibold text-coral">
          {error}
        </p>
      )}

      {open ? (
        <form onSubmit={submit} className="rounded-md border border-line bg-paper-2 p-5">
          <h2 className="label mb-3.5">Add an address</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <input required placeholder="Label — Home, the shop…" aria-label="Label" className="field" {...field("label")} />
            <input required placeholder="Who receives it" aria-label="Recipient" className="field" {...field("recipient")} />
            <input required type="tel" placeholder="Phone / WhatsApp" aria-label="Phone" className="field" {...field("phone")} />
            <select aria-label="Town" className="field" {...field("town")}>
              {TOWNS.map((t) => (
                <option key={t}>{t}</option>
              ))}
              <option value="Other">Somewhere else</option>
            </select>
          </div>
          <input
            required
            placeholder="Area, street, or the directions you'd give a driver"
            aria-label="Address"
            className="field mt-3"
            {...field("street")}
          />
          <input
            placeholder="Anything else the driver should know (optional)"
            aria-label="Notes"
            className="field mt-3"
            {...field("notes")}
          />
          <div className="mt-4 flex gap-2.5">
            <button disabled={busy} className="btn btn-brand">
              {busy ? "Saving…" : "Save address"}
            </button>
            {addresses.length > 0 && (
              <button type="button" onClick={() => setOpen(false)} className="btn btn-ghost">
                Cancel
              </button>
            )}
          </div>
        </form>
      ) : (
        <button onClick={() => setOpen(true)} className="btn btn-ghost">
          + Add another address
        </button>
      )}
    </div>
  );
}
