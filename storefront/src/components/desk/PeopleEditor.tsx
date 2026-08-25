"use client";

import { useActionState, useState } from "react";
import { saveStaff, toggleStaff } from "@/app/desk/people/actions";
import type { DeskResult } from "@/app/desk/actions";
// from @/lib/roles, never @/lib/ops: the latter reaches the database, and
// importing a runtime value from it here puts the Postgres driver in the
// browser bundle
import { ROLES, ROLE_COPY, type Staff } from "@/lib/roles";

/**
 * The staff list, and the one form that adds to it.
 *
 * Deliberately two fields and a dropdown. Onboarding a colleague competes with
 * a customer waiting at the counter, so it has to be finishable in the time
 * that allows — anything that asks for a job title, a start date or a branch is
 * a form somebody abandons and goes back to asking an engineer.
 *
 * The name is optional and says so. An email is all that grants access; making
 * the name required would mean the manager who only knows "Chanda's work
 * address" cannot add Chanda.
 */

const date = (iso: string) =>
  iso ? new Date(iso).toLocaleDateString("en-ZM", { day: "numeric", month: "short", year: "numeric" }) : "";

export default function PeopleEditor({
  staff,
  me,
  mayManage,
}: {
  staff: Staff[];
  me: string;
  mayManage: boolean;
}) {
  return (
    <>
      {mayManage && <AddForm />}

      <section className="overflow-hidden rounded-md border border-line bg-white">
        <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-4">
          <h2 className="text-[15px] font-bold tracking-[-0.02em]">
            {staff.length} {staff.length === 1 ? "person" : "people"}
          </h2>
          {!mayManage && (
            <span className="text-[12.5px] text-ink-3">Only an owner can change this list</span>
          )}
        </div>
        <div className="divide-y divide-line">
          {staff.map((s) => (
            <PersonRow key={s.email} person={s} isMe={s.email === me} mayManage={mayManage} />
          ))}
        </div>
      </section>
    </>
  );
}

function AddForm() {
  const [state, act, busy] = useActionState<DeskResult | null, FormData>(saveStaff, null);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");

  // clear the boxes once the server confirms, so the next colleague can be
  // typed straight in without reaching for the mouse
  const justAdded = state?.ok && state.field === email.trim().toLowerCase();

  return (
    <section className="rounded-md border border-line bg-white p-5">
      <h2 className="text-[15px] font-bold tracking-[-0.02em]">Add someone</h2>
      <form action={act} className="mt-3 flex flex-wrap items-end gap-3">
        <label className="min-w-[220px] flex-1">
          <span className="block text-[11px] font-bold tracking-[0.1em] text-ink-3 uppercase">
            Work email
          </span>
          <input
            name="email"
            type="email"
            required
            value={justAdded ? "" : email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="chanda@emarkzm.com"
            className="field mt-1 w-full"
          />
        </label>
        <label className="min-w-[160px] flex-1">
          <span className="block text-[11px] font-bold tracking-[0.1em] text-ink-3 uppercase">
            Name <span className="font-medium tracking-normal lowercase">(optional)</span>
          </span>
          <input
            name="name"
            value={justAdded ? "" : name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Chanda"
            className="field mt-1 w-full"
          />
        </label>
        <label className="min-w-[150px]">
          <span className="block text-[11px] font-bold tracking-[0.1em] text-ink-3 uppercase">
            Role
          </span>
          <select name="role" defaultValue="staff" className="field mt-1 w-full">
            {ROLES.map((r) => (
              <option key={r} value={r}>
                {ROLE_COPY[r].label}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={busy} className="btn btn-brand h-[42px] px-5 text-[13.5px]">
          {busy ? "Adding…" : "Add"}
        </button>
      </form>
      {state && (
        <p className={`mt-3 text-[13px] ${state.ok ? "font-semibold text-brand" : "text-[#8a4b00]"}`}>
          {state.message}
        </p>
      )}
    </section>
  );
}

function PersonRow({
  person: s,
  isMe,
  mayManage,
}: {
  person: Staff;
  isMe: boolean;
  mayManage: boolean;
}) {
  const [roleState, saveRole, savingRole] = useActionState<DeskResult | null, FormData>(
    saveStaff,
    null
  );
  const [statusState, toggle, toggling] = useActionState<DeskResult | null, FormData>(
    toggleStaff,
    null
  );
  const message = roleState ?? statusState;
  const suspended = s.status === "suspended";

  // Bootstrap owners come from OPS_EMAILS, and a row cannot outrank an
  // environment variable — editing them here would appear to work and then be
  // silently overruled on the next read.
  const locked = Boolean(s.fromEnv) || isMe || !mayManage;

  return (
    <div className={`px-5 py-4 ${suspended ? "bg-paper-2" : ""}`}>
      <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-3">
        <div className="min-w-[200px] flex-1">
          <b className="text-[14px] font-semibold">
            {s.name || s.email}
            {isMe && <span className="ml-2 text-[12px] font-medium text-ink-3">you</span>}
            {suspended && (
              <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[10.5px] font-semibold text-ink-3">
                no access
              </span>
            )}
          </b>
          <span className="block text-[12.5px] text-ink-3">
            {s.name ? `${s.email} · ` : ""}
            {s.fromEnv
              ? "set in OPS_EMAILS"
              : s.addedBy
                ? `added by ${s.addedBy}${s.addedAt ? ` · ${date(s.addedAt)}` : ""}`
                : ""}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {locked ? (
            <span className="rounded-full bg-paper-2 px-3 py-1.5 text-[12.5px] font-semibold text-ink-2">
              {ROLE_COPY[s.role].label}
            </span>
          ) : (
            <form action={saveRole} className="flex items-center gap-2">
              <input type="hidden" name="email" value={s.email} />
              <input type="hidden" name="name" value={s.name} />
              <input type="hidden" name="wasRole" value={s.role} />
              <select
                name="role"
                defaultValue={s.role}
                disabled={savingRole}
                aria-label={`Role for ${s.email}`}
                className="field h-9 py-0 text-[13px]"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {ROLE_COPY[r].label}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={savingRole}
                className="btn btn-ghost h-9 px-3 text-[12.5px]"
              >
                {savingRole ? "…" : "Apply"}
              </button>
            </form>
          )}

          {!locked && (
            <form action={toggle}>
              <input type="hidden" name="email" value={s.email} />
              <input type="hidden" name="status" value={suspended ? "active" : "suspended"} />
              <button
                type="submit"
                disabled={toggling}
                className="text-[12.5px] font-semibold text-ink-3 hover:text-ink disabled:opacity-40"
              >
                {toggling ? "…" : suspended ? "Restore access" : "Remove access"}
              </button>
            </form>
          )}
        </div>
      </div>

      {message && message.field === s.email && (
        <p className={`mt-2 text-[12.5px] ${message.ok ? "font-semibold text-brand" : "text-[#8a4b00]"}`}>
          {message.message}
        </p>
      )}
    </div>
  );
}
