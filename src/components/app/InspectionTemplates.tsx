"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { FormBuilder } from "@/components/app/FormBuilder";
import { FormImport } from "@/components/app/FormImport";
import { btnDark, btnLight, Card, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { allFields, archive, draftOf, unarchive, type FormDefinition } from "@/lib/form-engine";
import { copyOf, newInspectionDraft } from "@/lib/form-library";
import { canManageForms, FORMS_ADMIN_ONLY } from "@/lib/roles";

type View = { kind: "list" } | { kind: "import" } | { kind: "build"; initial: FormDefinition; published?: FormDefinition };

/**
 * Each client decides what an inspection checks, using the same form builder as Forms. An inspection keeps the
 * checklist as it was when it started, so changing one never rewrites past inspections.
 */
export function InspectionTemplates() {
  const s = useScope();
  const can = canManageForms(s);
  const [view, setView] = useState<View>({ kind: "list" });
  const [showArchived, setShowArchived] = useState(false);
  const back = () => setView({ kind: "list" });

  const mine = s.formDefs.filter((d) => d.purpose === "inspection");
  const live = mine.filter((d) => d.status !== "archived");
  const archived = mine.filter((d) => d.status === "archived");
  const shown = showArchived ? [...live, ...archived] : live;
  const usable = mine.filter((d) => d.status === "published");

  if (can && view.kind === "import")
    return (
      <>
        <PageHeading title="Import a checklist" sub="Bring in an inspection form your company already uses. Each check becomes a pass, fail or N/A item." />
        <FormImport purpose="inspection" backLabel="Back to checklists" onClose={back} onDraft={(d) => setView({ kind: "build", initial: d })} />
      </>
    );
  if (can && view.kind === "build")
    return (
      <>
        <PageHeading title={view.published ? "Edit checklist" : view.initial.name ? "Edit draft checklist" : "New checklist"} sub="The same builder as Forms. Inspections keep the version they started on." />
        <FormBuilder key={view.initial.id} initial={view.initial} published={view.published} backLabel="Back to checklists" takenNames={usable.filter((d) => d.id !== view.initial.id).map((d) => d.name)} onClose={back} />
      </>
    );

  return (
    <>
      <Link href="/dashboard/inspections" className="mb-3 inline-block text-xs font-semibold underline">Back to inspections</Link>
      <PageHeading
        title="Inspection checklists"
        sub="Decide what each inspection checks. Add pass or fail items, and anything else you need to record such as readings, photos or a sign-off. A failed item raises a corrective action."
        actions={
          !can ? null : <>
            <button type="button" onClick={() => setView({ kind: "import" })} className={btnLight}>Import a checklist</button>
            <button type="button" onClick={() => setView({ kind: "build", initial: newInspectionDraft() })} className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> New checklist
            </button>
          </>
        }
      />
      {!can && <p className="mb-3 text-sm text-ink-soft">{FORMS_ADMIN_ONLY}</p>}
      {shown.length === 0 ? (
        <EmptyState title="No checklists yet." body="Start a new checklist to decide what is checked." />
      ) : (
        <Card>
          <ul>
            {shown.map((d) => {
              const n = allFields(d.sections).filter((f) => f.type !== "heading").length;
              const ok = d.status === "published";
              const onlyOne = ok && usable.length < 2;
              return (
                <li key={d.id} className={`flex flex-wrap items-center gap-3 border-b border-line px-5 py-4 last:border-0 ${d.status === "archived" ? "opacity-70" : ""}`}>
                  <span className="min-w-0 flex-1 basis-60">
                    <span className="block truncate font-semibold">{d.name}</span>
                    <span className="block truncate text-xs text-ink-soft">{n} item{n === 1 ? "" : "s"}{ok && d.version > 1 ? ` \u00b7 version ${d.version}` : ""}</span>
                  </span>
                  {d.status === "draft" && <Pill tone="amber">Draft</Pill>}
                  {d.status === "archived" && <Pill tone="neutral">Archived</Pill>}
                  {can && <div className="flex flex-wrap items-center gap-2">
                    {ok && <button type="button" onClick={() => setView({ kind: "build", initial: draftOf(d), published: d })} className={btnLight}>Edit</button>}
                    {d.status === "draft" && <button type="button" onClick={() => setView({ kind: "build", initial: d })} className={btnDark}>Continue editing</button>}
                    {d.status === "archived" && <button type="button" onClick={() => s.saveFormDef(unarchive(d), "restored")} className={btnLight}>Restore</button>}
                    {d.status !== "draft" && <button type="button" onClick={() => s.saveFormDef(copyOf(d), "copied")} className={btnLight}>Duplicate</button>}
                    {ok && !onlyOne && <button type="button" onClick={() => window.confirm("Archive this checklist? It stops being offered. Past inspections keep their copy, and you can restore it.") && s.saveFormDef(archive(d), "archived")} className={btnLight}>Archive</button>}
                    <button
                      type="button"
                      disabled={onlyOne}
                      title={onlyOne ? "Keep at least one checklist" : ""}
                      onClick={() => window.confirm(`Delete "${d.name}"? Past inspections keep their copy.`) && s.removeFormDef(d.id)}
                      className={`${btnLight} disabled:cursor-not-allowed disabled:opacity-40`}
                    >
                      Delete
                    </button>
                  </div>}
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {archived.length > 0 && (
        <button type="button" onClick={() => setShowArchived(!showArchived)} className="mt-4 text-sm font-semibold underline">{showArchived ? "Hide archived checklists" : `Show archived checklists (${archived.length})`}</button>
      )}
    </>
  );
}
