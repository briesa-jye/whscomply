"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { ExportButtons } from "@/components/app/ExportButtons";
import { btnDark, btnLight, Card, EmptyState, PageHeading, Pill, TabBar } from "@/components/app/ui";
import type { FormRun, FormTemplate } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { runReport, runSummary } from "@/lib/forms";
import { Builder } from "./Builder";
import { Fill } from "./Fill";

type View = { kind: "home" } | { kind: "build"; template?: FormTemplate } | { kind: "fill"; template?: FormTemplate; run?: FormRun };

export default function FormsPage() {
  const s = useScope();
  const [view, setView] = useState<View>({ kind: "home" });
  const [tab, setTab] = useState<"Forms" | "Completed">("Forms");
  const [open, setOpen] = useState<string | null>(null);
  const home = () => setView({ kind: "home" });
  const runs = [...s.formRunsIn].sort((a, b) => (b.completedAt ?? b.date).localeCompare(a.completedAt ?? a.date));
  const project = (id: string) => s.projects.find((p) => p.id === id)?.name ?? "";

  if (view.kind === "build")
    return (
      <>
        <PageHeading title={view.template ? "Edit form" : "Build a form"} sub="Questions in sections, each with the kind of answer it needs." />
        <Builder template={view.template} onClose={home} />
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
          <button type="button" onClick={() => setView({ kind: "build" })} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> Build a form
          </button>
        }
      />
      <TabBar label="Forms view" options={["Forms", "Completed"] as const} value={tab} onChange={setTab} />
      {tab === "Forms" ? (
        s.forms.length === 0 ? (
          <EmptyState title="No forms yet." body="Build the first one, such as a pre-pour checklist or a scaffold inspection." />
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {s.forms.map((t) => {
              const n = t.sections.reduce((a, x) => a + x.fields.length, 0);
              return (
                <li key={t.id} className="flex flex-col rounded-2xl border border-line bg-surface p-5">
                  <div className="mb-2 flex items-center gap-2"><Pill tone="neutral">{t.category}</Pill><span className="text-xs text-ink-soft">{n} question{n === 1 ? "" : "s"}</span></div>
                  <p className="font-bold">{t.name}</p>
                  <p className="mt-1 flex-1 text-sm text-ink-soft">{t.description}</p>
                  <div className="mt-4 flex items-center gap-2">
                    <button type="button" onClick={() => setView({ kind: "fill", template: t })} className={btnDark}>Fill in</button>
                    <button type="button" aria-label={`Edit ${t.name}`} onClick={() => setView({ kind: "build", template: t })} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink"><Icon name="pencil" className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Copy ${t.name}`} onClick={() => s.add("forms", { name: `${t.name} (copy)`, category: t.category, description: t.description, sections: JSON.parse(JSON.stringify(t.sections)) }, { area: "Forms", projectId: "all", act: `copied the form ${t.name}`, to: "Saved" })} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink"><Icon name="clip" className="h-4 w-4" /></button>
                    <button type="button" aria-label={`Delete ${t.name}`} onClick={() => window.confirm("Delete this form? Forms already filled in are kept.") && s.remove("forms", t.id)} className="ml-auto flex h-10 w-10 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink"><Icon name="trash" className="h-4 w-4" /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )
      ) : (
        <Card className="mt-4">
          {runs.length === 0 ? (
            <EmptyState title="Nothing filled in yet." body="Fill in a form and it appears here, with its answers and a PDF to print." />
          ) : (
            <ul>
              {runs.map((r) => {
                const sum = runSummary(r.snapshot, r.answers);
                const name = s.forms.find((x) => x.id === r.templateId)?.name ?? r.title;
                const isOpen = open === r.id;
                return (
                  <li key={r.id} className="border-b border-line last:border-0">
                    <div className="flex flex-wrap items-center gap-3 px-5 py-4">
                      <button type="button" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)} className="min-w-0 flex-1 basis-60 text-left">
                        <span className="block truncate font-semibold">{r.title}</span>
                        <span className="block truncate text-xs text-ink-soft">{name} · {project(r.projectId)}{r.location && ` · ${r.location}`} · {fmtDate(r.date)} by {r.by}</span>
                      </button>
                      {sum.checks > 0 && <Pill tone={sum.fail ? "owed" : "ok"}>{sum.fail ? `${sum.fail} failed` : "All passed"}</Pill>}
                      <Pill tone={r.status === "Complete" ? "ok" : "neutral"}>{r.status}</Pill>
                      {r.status === "In progress" ? (
                        <button type="button" onClick={() => setView({ kind: "fill", run: r })} className={btnLight}>Continue</button>
                      ) : (
                        <ExportButtons build={() => runReport(r, name, project(r.projectId))} name={r.title} />
                      )}
                    </div>
                    {isOpen && (
                      <div className="space-y-3 border-t border-line bg-bg px-5 py-4 text-sm">
                        {r.snapshot.map((sec) => (
                          <div key={sec.id}>
                            <p className="mb-1 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{sec.title}</p>
                            <ul className="space-y-1">
                              {sec.fields.map((f) => {
                                const a = r.answers[f.id];
                                const text = f.type === "signature" ? (a?.signature ? "Signed" : "") : f.type === "photo" ? (a?.files?.length ? `${a.files.length} photo(s)` : "") : (a?.value ?? "");
                                return (
                                  <li key={f.id} className="flex justify-between gap-4 border-b border-line/60 py-1.5 last:border-0">
                                    <span>{f.label}</span>
                                    <span className={`shrink-0 font-semibold ${a?.value === "fail" ? "text-red-600" : ""}`}>{text || "—"}{a?.note && <span className="block text-xs font-normal text-ink-soft">{a.note}</span>}</span>
                                  </li>
                                );
                              })}
                            </ul>
                          </div>
                        ))}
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
