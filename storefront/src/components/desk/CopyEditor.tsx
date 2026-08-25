"use client";

import { useActionState, useEffect, useState } from "react";
import { resetCopyField, saveCopy, type DeskResult } from "@/app/desk/actions";
import type { CopyField } from "@/lib/copy";

/**
 * One editable field.
 *
 * Save is only enabled once the text differs from what is live, and Reset only
 * appears once the field has actually been edited away from the default — so
 * the row reads as "this is how it is" until you make it something else. The
 * character count turns amber before the limit rather than truncating on save:
 * being told a headline is too long while you are writing it is help, being
 * told after you press Save is a scolding.
 *
 * `useActionState` rather than a fetch: the same request that writes the change
 * re-renders the page, so the "Saved" state and the fresh value arrive together
 * and there is no window where the box shows something the site doesn't.
 */
export default function CopyEditor({
  field,
  value,
  edited,
}: {
  field: CopyField;
  value: string;
  edited: boolean;
}) {
  const [saveState, save, saving] = useActionState<DeskResult | null, FormData>(saveCopy, null);
  const [resetState, reset, resetting] = useActionState<DeskResult | null, FormData>(
    resetCopyField,
    null
  );
  const [draft, setDraft] = useState(value);

  // the server is the source of truth: after a save or a reset the page
  // re-renders with the stored value, and the box follows it
  useEffect(() => setDraft(value), [value]);

  const dirty = draft.trim() !== value.trim();
  const over = draft.length > field.max;
  const near = !over && draft.length > field.max * 0.85;
  const busy = saving || resetting;
  const result = saveState ?? resetState;
  const message = result && result.field === field.key ? result : null;

  return (
    <div className="px-5 py-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <label htmlFor={field.key} className="text-[13.5px] font-bold tracking-[-0.01em]">
          {field.label}
          {edited && (
            <span className="ml-2 rounded-full bg-brand-wash px-2 py-0.5 text-[10.5px] font-semibold tracking-normal text-brand">
              edited
            </span>
          )}
        </label>
        <span
          className={`tnum text-[11.5px] ${
            over ? "font-semibold text-[#8a4b00]" : near ? "text-[#8a4b00]" : "text-ink-3"
          }`}
        >
          {draft.length}/{field.max}
        </span>
      </div>
      {field.help && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">{field.help}</p>}

      <form action={save} className="mt-2.5">
        <input type="hidden" name="key" value={field.key} />
        {field.lines === 1 ? (
          <input
            id={field.key}
            name="value"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={busy}
            className="field w-full"
          />
        ) : (
          <textarea
            id={field.key}
            name="value"
            rows={field.lines ?? 3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            disabled={busy}
            className="field w-full resize-y"
          />
        )}

        <div className="mt-2.5 flex flex-wrap items-center gap-3">
          <button
            type="submit"
            disabled={!dirty || over || busy}
            className="btn btn-brand h-9 px-4 text-[13px] disabled:opacity-40"
          >
            {saving ? "Saving…" : "Save"}
          </button>
          {dirty && !busy && (
            <button
              type="button"
              onClick={() => setDraft(value)}
              className="text-[12.5px] font-semibold text-ink-3 hover:text-ink"
            >
              Discard
            </button>
          )}
          {message && (
            <span
              className={`text-[12.5px] ${message.ok ? "font-semibold text-brand" : "text-[#8a4b00]"}`}
            >
              {message.message}
            </span>
          )}
        </div>
      </form>

      {edited && (
        <form action={reset} className="mt-3 border-t border-line pt-3">
          <input type="hidden" name="key" value={field.key} />
          <p className="text-[12px] leading-relaxed text-ink-3">
            Originally: <span className="text-ink-2">{field.default}</span>
          </p>
          <button
            type="submit"
            disabled={busy}
            className="mt-1.5 text-[12.5px] font-semibold text-brand hover:underline disabled:opacity-40"
          >
            {resetting ? "Resetting…" : "Put the original back"}
          </button>
        </form>
      )}
    </div>
  );
}
