"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { createShop, type SetupState } from "@/app/actions";

export function SetupForm() {
  const [state, action] = useActionState<SetupState, FormData>(createShop, {});

  return (
    <form action={action} className="space-y-4">
      <label className="block">
        <span className="label text-ink-3">Shop name</span>
        <input name="name" autoFocus required placeholder="Kabulonga Hardware" className="field mt-2" />
      </label>
      <label className="block">
        <span className="label text-ink-3">Town</span>
        <input name="city" placeholder="Lusaka" className="field mt-2" />
      </label>

      {state.error && (
        <p className="rounded-xl border border-sale/30 bg-sale-wash px-4 py-3 text-[13.5px] text-sale">
          {state.error}
        </p>
      )}

      <Submit />
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className="btn btn-brand w-full">
      {pending ? "Opening…" : "Open the till"}
    </button>
  );
}
