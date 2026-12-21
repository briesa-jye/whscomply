"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { FormBuilder } from "@/components/app/FormBuilder";
import { FormImport } from "@/components/app/FormImport";
import { btnDark, btnLight, Card, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import type { MeetingKind } from "@/lib/data";
import { allFields, archive, draftOf, isMeetingPurpose, toMeetingTemplate, unarchive, type FormDefinition } from "@/lib/form-engine";
import { copyOf, newMeetingDraft } from "@/lib/form-library";
import { canManageForms, FORMS_ADMIN_ONLY } from "@/lib/roles";

const kindOf = (d: FormDefinition): MeetingKind => d.meetingKind ?? toMeetingTemplate(d).template.kind;

type View = { kind: "list" } | { kind: "import" } | { kind: "build"; initial: FormDefinition; published?: FormDefinition };

/**
 * Each client decides what a pre-start, toolbox talk or meeting records, using the same form builder as the Forms
 * page. A meeting keeps a copy of the template from when it started, so edits never change past records.
 */
export function TemplateEditor({ kinds, base, noun }: { kinds: MeetingKind[]; base: string; noun: string }) {
  const s = useScope();
  const can = canManageForms(s);
  const [view, setView] = useState<View>({ kind: "list" });
  const [showArchived, setShowArchived] = useState(false);
  const back = () => setView({ kind: "list" });

  const mine = s.formDefs.filter((d) => isMeetingPurpose(d.purpose) && kinds.includes(kindOf(d)));
  const live = mine.filter((d) => d.status !== "archived");
  const archived = mine.filter((d) => d.status === "archived");
  const shown = showArchived ? [...live, ...archived] : live;
  const publishedOf = (d: FormDefinition) => mine.filter((x) => x.status === "published" && kindOf(x) === kindOf(d));
  const title = `${noun[0].toUpperCase()}${noun.slice(1)} templates`;

  if (can && view.kind === "import")
    return (
      <>
        <PageHeading title="Import a template" sub={`Bring in a ${noun} form your company already uses.`} />
        <FormImport purpose="meeting" kinds={kinds} backLabel={`Back to ${noun} templates`} onClose={back} onDraft={(d) => setView({ kind: "build", initial: d })} />
      </>
    );
  if (can && view.kind === "build")
    return (
      <>
        <PageHeading title={view.published ? "Edit template" : view.initial.name ? "Edit draft template" : "New template"} sub="The same builder as Forms. Meetings keep the version they started on." />
        <FormBuilder key={view.initial.id} initial={view.initial} published={view.published} kinds={kinds} backLabel={`Back to ${noun} templates`} onClose={back} />
      </>
    );

  const defaultFor = (k: MeetingKind) => publishedOf({ meetingKind: k } as FormDefinition).find((d) => d.isDefault) ?? publishedOf({ meetingKind: k } as FormDefinition)[0];

  return (
    <>
      <Link href={base} className="mb-3 inline-block text-xs font-semibold underline">Back to {noun}s</Link>
      <PageHeading
        title={title}
        sub="Decide what your crews record and answer. Add as many templates as you need, such as one per trade or project, and choose the default."
        actions={
          !can ? null : <>
            <button type="button" onClick={() => setView({ kind: "import" })} className={btnLight}>Import a template</button>
            <button type="button" onClick={() => setView({ kind: "build", initial: newMeetingDraft(kinds[0]) })} className={btnLight}>Blank template</button>
            <button
              type="button"
              onClick={() => {
                const from = defaultFor(kinds[0]);
                setView({ kind: "build", initial: from ? { ...copyOf(from), name: "New template" } : newMeetingDraft(kinds[0]) });
              }}
              className={btnDark}
            >
              <Icon name="plus" className="h-4 w-4" /> New template
            </button>
          </>
        }
      />
      {!can && <p className="mb-3 text-sm text-ink-soft">{FORMS_ADMIN_ONLY}</p>}
      {shown.length === 0 ? (
        <EmptyState title="No templates yet." body="Start a new template to decide what is recorded." />
      ) : (
        <Card>
          <ul>
            {shown.map((d) => {
              const n = allFields(d.sections).filter((f) => f.type !== "heading").length;
              const usable = d.status === "published";
              const onlyOne = usable && publishedOf(d).length < 2;
              return (
                <li key={d.id} className={`flex flex-wrap items-center gap-3 border-b border-line px-5 py-4 last:border-0 ${d.status === "archived" ? "opacity-70" : ""}`}>
                  <span className="min-w-0 flex-1 basis-60">
                    <span className="block truncate font-semibold">{d.name}</span>
                    <span className="block truncate text-xs text-ink-soft">{kinds.length > 1 ? `${kindOf(d)} \u00b7 ` : ""}{n} item{n === 1 ? "" : "s"}{usable && d.version > 1 ? ` \u00b7 version ${d.version}` : ""}</span>
                  </span>
                  {d.isDefault && usable && <Pill tone="ok">Default</Pill>}
                  {d.status === "draft" && <Pill tone="amber">Draft</Pill>}
                  {d.status === "archived" && <Pill tone="neutral">Archived</Pill>}
                  {can && <div className="flex flex-wrap items-center gap-2">
                    {usable && <button type="button" onClick={() => setView({ kind: "build", initial: draftOf(d), published: d })} className={btnLight}>Edit</button>}
                    {d.status === "draft" && <button type="button" onClick={() => setView({ kind: "build", initial: d })} className={btnDark}>Continue editing</button>}
                    {d.status === "archived" && <button type="button" onClick={() => s.saveFormDef(unarchive(d), "restored")} className={btnLight}>Restore</button>}
                    {usable && !d.isDefault && <button type="button" onClick={() => s.setDefaultFormDef(d.id)} className={btnLight}>Make default</button>}
                    {d.status !== "draft" && <button type="button" onClick={() => s.saveFormDef(copyOf(d), "copied")} className={btnLight}>Duplicate</button>}
                    {usable && !d.isDefault && <button type="button" onClick={() => window.confirm("Archive this template? It stops being offered. Past records keep their copy, and you can restore it.") && s.saveFormDef(archive(d), "archived")} className={btnLight}>Archive</button>}
                    <button
                      type="button"
                      disabled={onlyOne}
                      title={onlyOne ? "Keep at least one template for each type" : ""}
                      onClick={() => window.confirm(`Delete "${d.name}"? Past records keep their copy.`) && s.removeFormDef(d.id)}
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
        <button type="button" onClick={() => setShowArchived(!showArchived)} className="mt-4 text-sm font-semibold underline">{showArchived ? "Hide archived templates" : `Show archived templates (${archived.length})`}</button>
      )}
    </>
  );
}
