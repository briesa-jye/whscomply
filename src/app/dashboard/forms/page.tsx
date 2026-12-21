"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { ExportButtons } from "@/components/app/ExportButtons";
import { btnDark, btnLight, Card, EmptyState, PageHeading, Pill, TabBar } from "@/components/app/ui";
import type { FormRun } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { allFields, answerText, archive, draftOf, isUsable, runReport, runSummary, unarchive, visibleFields, type FormDefinition } from "@/lib/form-engine";
import { copyOf, newDraft, startFrom, STARTERS } from "@/lib/form-library";
import { canManageForms, FORMS_ADMIN_ONLY } from "@/lib/roles";
import { FormBuilder } from "@/components/app/FormBuilder";
import { FormImport } from "@/components/app/FormImport";
import { Fill } from "./Fill";

type View =
  | { kind: "home" }
  | { kind: "choose" }
  | { kind: "import" }
  | { kind: "build"; initial: FormDefinition; published?: FormDefinition }
  | { kind: "fill"; template?: FormDefinition; run?: FormRun };

const round = "flex h-10 w-10 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink";

/** What a finished form said, in words, for the list of completed forms. */
function RunDetail({ r }: { r: FormRun }) {
  const shown = new Set(visibleFields(r.snapshot, r.answers).map((f) => f.id));
  return (
    <>
      {r.snapshot.map((sec) => (
        <div key={sec.id}>
          <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{sec.title}</p>
          <ul className="space-y-1">
            {sec.fields.filter((f) => shown.has(f.id) && f.type !== "heading").map((f) => {
              const a = r.answers[f.id];
              const text = answerText(f, a);
              const rows = f.type === "table" ? (a?.rows ?? []).filter((x) => Object.values(x).some((v) => v.trim() !== "")) : [];
              return (
                <li key={f.id} className="border-b border-line/60 py-1.5 last:border-0">
                  <div className="flex justify-between gap-4">
                    <span>{f.label}</span>
                    <span className={`shrink-0 font-semibold ${a?.value === "fail" ? "text-red-600" : ""}`}>{text || "—"}{a?.note && <span className="block text-xs font-normal text-ink-soft">{a.note}</span>}</span>
                  </div>
                  {rows.length > 0 && (
                    <ul className="mt-1 space-y-0.5 text-xs text-ink-soft">
                      {rows.map((x, i) => <li key={i}>{(f.columns ?? []).map((c) => x[c.id]).filter(Boolean).join(" · ")}</li>)}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </>
  );
}

export default function FormsPage() {
  const s = useScope();
  const [view, setView] = useState<View>({ kind: "home" });
  const [tab, setTab] = useState<"Forms" | "Completed">("Forms");
  const [open, setOpen] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const home = () => setView({ kind: "home" });
  const runs = [...s.formRunsIn].sort((a, b) => (b.completedAt ?? b.date).localeCompare(a.completedAt ?? a.date));
  const project = (id: string) => s.projects.find((p) => p.id === id)?.name ?? "";
  const defs = s.formDefs.filter((d) => d.purpose === "form");
  const live = defs.filter((d) => d.status !== "archived");
  const archived = defs.filter((d) => d.status === "archived");
  const shown = showArchived ? [...live, ...archived] : live;
  const can = canManageForms(s);

  if (can && view.kind === "choose")
    return (
      <>
        <PageHeading title="Build a form" sub="Start from a blank form or from a starter, then change anything." />
        <div className="mb-5"><button type="button" onClick={home} className="text-sm font-semibold underline">Back to forms</button></div>
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <li className="flex flex-col rounded-2xl border border-dashed border-line bg-surface p-5">
            <p className="font-bold">Blank form</p>
            <p className="mt-1 flex-1 text-sm text-ink-soft">Start empty and add your own questions.</p>
            <div className="mt-4"><button type="button" onClick={() => setView({ kind: "build", initial: newDraft() })} className={btnDark}>Start blank</button></div>
          </li>
          <li className="flex flex-col rounded-2xl border border-line bg-surface p-5">
            <div className="mb-2 flex items-center gap-2"><Pill tone="neutral">Import</Pill></div>
            <p className="font-bold">Bring in your own form</p>
            <p className="mt-1 flex-1 text-sm text-ink-soft">Upload a Word file, a PDF or a photo, or paste the text. It is rebuilt as a form you can change.</p>
            <div className="mt-4"><button type="button" onClick={() => setView({ kind: "import" })} className={btnLight}>Import a form</button></div>
          </li>
          {STARTERS.map((st) => (
            <li key={st.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
              <div className="mb-2 flex items-center gap-2"><Pill tone="neutral">Starter</Pill></div>
              <p className="font-bold">{st.name}</p>
              <p className="mt-1 flex-1 text-sm text-ink-soft">{st.description}</p>
              <div className="mt-4"><button type="button" onClick={() => setView({ kind: "build", initial: startFrom(st) })} className={btnLight}>Use this starter</button></div>
            </li>
          ))}
        </ul>
      </>
    );
  if (can && view.kind === "import")
    return (
      <>
        <PageHeading title="Import a form" sub="Bring in a form your company already uses, as a Word file, a PDF, a photo or pasted text." />
        <FormImport purpose="form" backLabel="Back to forms" onClose={home} onDraft={(d) => setView({ kind: "build", initial: d })} />
      </>
    );
  if (can && view.kind === "build")
    return (
      <>
        <PageHeading title={view.published ? "Edit form" : view.initial.name ? "Edit draft" : "Build a form"} sub="Questions in sections, each with the kind of answer it needs." />
        <FormBuilder key={view.initial.id} initial={view.initial} published={view.published} onClose={home} />
      </>
    );
  if (view.kind === "fill")
    return (
      <>
        <PageHeading title={view.template?.name ?? view.run?.title ?? "Form"} sub={view.template?.description ?? "Pick up where you left off."} />
        <Fill key={view.run?.id ?? view.template?.id} template={view.template} run={view.run} onClose={home} />
      </>
    );

  return (
    <>
      <PageHeading
        title="Forms"
        sub="Checklists and inspections you build yourself. Add pass or fail checks, required photos and signatures, and failed items become actions."
        actions={
          !can ? null : <>
            <button type="button" onClick={() => setView({ kind: "import" })} className={btnLight}>Import a form</button>
            <button type="button" onClick={() => setView({ kind: "choose" })} className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> Build a form
            </button>
          </>
        }
      />
      {!can && <p className="mb-3 text-sm text-ink-soft">{FORMS_ADMIN_ONLY}</p>}
      <TabBar label="Forms view" options={["Forms", "Completed"] as const} value={tab} onChange={setTab} />
      {tab === "Forms" ? (
        <>
          {shown.length === 0 ? (
            <EmptyState title="No forms yet." body="Build the first one, such as a pre-pour checklist or a scaffold inspection." />
          ) : (
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {shown.map((t) => {
                const n = allFields(t.sections).filter((f) => f.type !== "heading").length;
                const usable = isUsable(t);
                return (
                  <li key={t.id} className={`flex flex-col rounded-2xl border border-line bg-surface p-5 ${t.status === "archived" ? "opacity-70" : ""}`}>
                    <div className="mb-2 flex flex-wrap items-center gap-2">
                      <Pill tone="neutral">{t.category}</Pill>
                      {t.status === "draft" && <Pill tone="amber">Draft</Pill>}
                      {t.status === "archived" && <Pill tone="neutral">Archived</Pill>}
                      {usable && t.version > 1 && <span className="text-xs text-ink-soft">Version {t.version}</span>}
                      <span className="text-xs text-ink-soft">{n} question{n === 1 ? "" : "s"}</span>
                    </div>
                    <p className="font-bold">{t.name}</p>
                    <p className="mt-1 flex-1 text-sm text-ink-soft">{t.description}</p>
                    {t.source.kind === "template" && <p className="mt-1 text-xs text-ink-soft">Started from {t.source.name}</p>}
                    {t.source.kind === "ai-import" && <p className="mt-1 text-xs text-ink-soft">Imported{t.source.fileName ? ` from ${t.source.fileName}` : ""} and checked</p>}
                    <div className="mt-4 flex items-center gap-2">
                      {usable && <button type="button" onClick={() => setView({ kind: "fill", template: t })} className={btnDark}>Fill in</button>}
                      {can && t.status === "draft" && <button type="button" onClick={() => setView({ kind: "build", initial: t })} className={btnDark}>Continue editing</button>}
                      {can && t.status === "archived" && <button type="button" onClick={() => s.saveFormDef(unarchive(t), "restored")} className={btnLight}>Restore</button>}
                      {can && usable && <button type="button" aria-label={`Edit ${t.name}`} onClick={() => setView({ kind: "build", initial: draftOf(t), published: t })} className={round}><Icon name="pencil" className="h-4 w-4" /></button>}
                      {can && t.status !== "draft" && <button type="button" aria-label={`Copy ${t.name}`} onClick={() => s.saveFormDef(copyOf(t), "copied")} className={round}><Icon name="clip" className="h-4 w-4" /></button>}
                      {can && usable && <button type="button" aria-label={`Archive ${t.name}`} title="Archive: kept for forms already filled in, but not offered" onClick={() => window.confirm("Archive this form? It stops being offered. Forms already filled in are kept, and you can restore it.") && s.saveFormDef(archive(t), "archived")} className={round}><Icon name="close" className="h-4 w-4" /></button>}
                      {can && <button type="button" aria-label={`Delete ${t.name}`} onClick={() => window.confirm("Delete this form? Forms already filled in are kept.") && s.removeFormDef(t.id)} className={`ml-auto ${round}`}><Icon name="trash" className="h-4 w-4" /></button>}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
          {archived.length > 0 && (
            <button type="button" onClick={() => setShowArchived(!showArchived)} className="mt-4 text-sm font-semibold underline">{showArchived ? "Hide archived forms" : `Show archived forms (${archived.length})`}</button>
          )}
        </>
      ) : (
        <Card className="mt-4">
          {runs.length === 0 ? (
            <EmptyState title="Nothing filled in yet." body="Fill in a form and it appears here, with its answers and a PDF to print." />
          ) : (
            <ul>
              {runs.map((r) => {
                const sum = runSummary(r.snapshot, r.answers);
                const name = s.formDefs.find((x) => x.id === r.templateId)?.name ?? r.title;
                const isOpen = open === r.id;
                return (
                  <li key={r.id} className="border-b border-line last:border-0">
                    <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                      <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)} className="min-w-0 flex-1 basis-60 text-left">
                        <span className="block truncate font-semibold">{r.title}</span>
                        <span className="block truncate text-xs text-ink-soft">{name}{r.version ? ` v${r.version}` : ""} · {project(r.projectId)}{r.location && ` · ${r.location}`} · {fmtDate(r.date)} by {r.by}</span>
                      </button>
                      {sum.checks > 0 && <Pill tone={sum.fail ? "owed" : "ok"}>{sum.fail ? `${sum.fail} failed` : "All passed"}</Pill>}
                      <Pill tone={r.status === "Complete" ? "ok" : "neutral"}>{r.status}</Pill>
                      {r.status === "In progress" ? (
                        <button type="button" onClick={() => setView({ kind: "fill", run: r })} className={btnLight}>Continue</button>
                      ) : (
                        <ExportButtons build={() => runReport({ title: r.title, name, location: r.location, date: r.date, by: r.by, sections: r.snapshot, answers: r.answers, raised: r.raised }, project(r.projectId))} name={r.title} />
                      )}
                    </div>
                    {isOpen && (
                      <div className="space-y-3 border-t border-line bg-bg px-5 py-4 text-sm">
                        <RunDetail r={r} />
                        <button type="button" onClick={() => window.confirm("Delete this record?") && s.remove("formRuns", r.id)} className="text-xs font-semibold text-ink-soft underline hover:text-ink">Delete record</button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      )}
    </>
  );
}
