import Link from "next/link";
import { COPY_GROUPS, copyOverrides, getCopy } from "@/lib/copy";
import CopyEditor from "@/components/desk/CopyEditor";
import { requireCapability } from "../guard";

/**
 * Website — the headings, body copy and button labels on the store home, each
 * one editable in place.
 *
 * The list is generated from the field registry in src/lib/copy.ts, so this
 * page never drifts from what the storefront actually reads: adding a field
 * there makes it appear here, and removing it makes it disappear from both.
 *
 * What is deliberately *not* here: nothing creates a section, moves one, or
 * changes an image. The store is a hand-built layout in the Wise-minimal
 * register, and the moment ops can add a band the design stops being a design.
 * Rewording a heading someone placed is a different act from placing one.
 */

export const dynamic = "force-dynamic";

export default async function DeskContent() {
  const denied = await requireCapability("website");
  if (denied) return denied;

  const [copy, overrides] = await Promise.all([getCopy(), copyOverrides()]);
  const edited = new Set(Object.keys(overrides));

  return (
    <div className="space-y-8">
      <header>
        <h1 className="text-[24px] font-extrabold tracking-[-0.03em]">Website</h1>
        <p className="mt-2 max-w-[62ch] text-[14px] leading-relaxed text-ink-2">
          The words on the{" "}
          <Link href="/" className="font-semibold text-brand hover:underline">
            store home page
          </Link>
          . Save puts a change live straight away — there&apos;s no publish step and no deploy. Reset
          puts a field back to the wording the site shipped with.
        </p>
        <p className="mt-2 text-[13px] text-ink-3">
          {edited.size === 0
            ? "Nothing has been edited yet."
            : `${edited.size} field${edited.size === 1 ? "" : "s"} edited.`}
        </p>
      </header>

      {COPY_GROUPS.map((group) => (
        <section key={group.id} className="overflow-hidden rounded-md border border-line bg-white">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-[15px] font-bold tracking-[-0.02em]">{group.title}</h2>
            {group.note && <p className="mt-1 text-[12.5px] leading-relaxed text-ink-3">{group.note}</p>}
          </div>
          <div className="divide-y divide-line">
            {group.fields.map((field) => (
              <CopyEditor
                key={field.key}
                field={field}
                value={copy(field.key)}
                edited={edited.has(field.key)}
              />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
