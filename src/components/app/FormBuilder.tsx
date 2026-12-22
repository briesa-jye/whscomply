"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { FormBody } from "@/components/app/FormFields";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, field, Field, Pill } from "@/components/app/ui";
import type { MeetingKind } from "@/lib/data";
import {
  definitionProblems,
  FIELD_TYPE_LIST,
  isMeetingPurpose,
  noteAllowed,
  publish,
  purposeForKind,
  runProblems,
  type Answers,
  type ColumnType,
  type FieldType,
  type FormDefinition,
  type FormField,
  type FormSection,
  type RunProblem,
  type TableColumn,
} from "@/lib/form-engine";
import { blankField, changeType, dependentsOf, FORM_CATEGORIES, moveItem, newId, removeField, showIfChoices, testableAnswers, tidy } from "@/lib/form-library";

const COLUMN_TYPES: { id: ColumnType; label: string }[] = [
  { id: "text", label: "Written answer" },
  { id: "number", label: "Number" },
  { id: "date", label: "Date" },
  { id: "choice", label: "Pick from a list" },
  { id: "yesno", label: "Yes, no or N/A" },
];

const NOTE_TYPES: FieldType[] = ["passfail", "yesno", "tick", "text", "number", "choice"];
const small = "h-4 w-4 accent-[var(--accent)]";
const iconBtn = "flex h-9 w-9 items-center justify-center rounded-full hover:bg-tint disabled:opacity-30";
const lines = (v: string) => v.split("\n");
const num = (v: string) => (v.trim() === "" || !Number.isFinite(Number(v)) ? undefined : Number(v));

function Columns({ f, set }: { f: FormField; set: (cols: TableColumn[]) => void }) {
  const cols = f.columns ?? [];
  const setCol = (i: number, p: Partial<TableColumn>) => set(cols.map((c, j) => (j === i ? { ...c, ...p } : c)));
  return (
    <div className="space-y-2 rounded-xl border border-line bg-bg p-3">
      <p className="text-xs font-semibold text-ink-soft">Columns. Each row of the table has one answer per column.</p>
      {cols.map((c, i) => (
        <div key={c.id} className="space-y-2 rounded-lg border border-line bg-surface p-2.5">
          <div className="flex items-center gap-2">
            <input aria-label={`Column ${i + 1} heading`} className={`${field} min-w-0 flex-1 !py-2`} value={c.label} onChange={(e) => setCol(i, { label: e.target.value })} placeholder="Column heading" />
            <div className="flex shrink-0 items-center gap-0.5">
              <button type="button" aria-label="Move column left" disabled={i === 0} onClick={() => set(moveItem(cols, i, -1))} className={iconBtn}><Icon name="arrow" className="h-4 w-4 rotate-180" /></button>
              <button type="button" aria-label="Move column right" disabled={i === cols.length - 1} onClick={() => set(moveItem(cols, i, 1))} className={iconBtn}><Icon name="arrow" className="h-4 w-4" /></button>
              <button type="button" aria-label={`Remove column ${i + 1}`} disabled={cols.length < 2} onClick={() => set(cols.filter((_, j) => j !== i))} className={iconBtn}><Icon name="trash" className="h-4 w-4" /></button>
            </div>
          </div>
          <Select aria-label={`Column ${i + 1} kind of answer`} value={c.type} onChange={(e) => setCol(i, { type: e.target.value as ColumnType, options: e.target.value === "choice" ? (c.options ?? []) : undefined })} className={`${field} !py-2`}>
            {COLUMN_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
          </Select>
          {c.type === "choice" && <textarea aria-label={`Column ${i + 1} answers`} rows={3} className={field} value={(c.options ?? []).join("\n")} onChange={(e) => setCol(i, { options: lines(e.target.value) })} placeholder="One answer per line" />}
          <label className="flex cursor-pointer items-center gap-2 text-sm"><input type="checkbox" className={small} checked={!!c.required} onChange={(e) => setCol(i, { required: e.target.checked })} /> Needed in every row</label>
        </div>
      ))}
      <button type="button" onClick={() => set([...cols, { id: newId(), label: "", type: "text" }])} className="text-sm font-semibold underline">Add a column</button>
    </div>
  );
}

function ShowIf({ sections, f, set }: { sections: FormSection[]; f: FormField; set: (p: FormField["showIf"]) => void }) {
  const choices = showIfChoices(sections, f.id);
  const on = !!f.showIf;
  const ctl = choices.find((c) => c.id === f.showIf?.fieldId);
  const answers = ctl ? testableAnswers(ctl) : [];
  return (
    <div className="space-y-2 text-sm">
      <label className={`flex items-center gap-2 ${choices.length ? "cursor-pointer" : "opacity-50"}`}>
        <input type="checkbox" className={small} disabled={!choices.length} checked={on} onChange={(e) => set(e.target.checked ? { fieldId: choices[0].id, equals: testableAnswers(choices[0])[0]?.value ?? "" } : undefined)} />
        Show only if an earlier question has a certain answer
      </label>
      {!choices.length && <p className="text-xs text-ink-soft">There is no earlier pass or fail, yes or no, tick or pick-from-a-list question to depend on.</p>}
      {on && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Select aria-label="Depends on" value={f.showIf?.fieldId ?? ""} onChange={(e) => { const c = choices.find((x) => x.id === e.target.value); set({ fieldId: e.target.value, equals: c ? (testableAnswers(c)[0]?.value ?? "") : "" }); }} className={`${field} !py-2`}>
            {!ctl && <option value={f.showIf?.fieldId ?? ""} disabled>Choose a question</option>}
            {choices.map((c) => <option key={c.id} value={c.id}>{c.label || "(no wording yet)"}</option>)}
          </Select>
          <Select aria-label="Has the answer" value={f.showIf?.equals ?? ""} onChange={(e) => set({ fieldId: f.showIf!.fieldId, equals: e.target.value })} className={`${field} !py-2`}>
            {!answers.some((a) => a.value === f.showIf?.equals) && <option value={f.showIf?.equals ?? ""} disabled>Choose an answer</option>}
            {answers.map((a) => <option key={a.value} value={a.value}>{a.label}</option>)}
          </Select>
        </div>
      )}
    </div>
  );
}

/** One question in the builder. `types` limits the kinds of answer offered (the induction builder leaves out signature, pass or fail and table). */
export function Question({ sections, f, k, last, onChange, onMove, onRemove, types }: { sections: FormSection[]; f: FormField; k: number; last: boolean; onChange: (f: FormField) => void; onMove: (by: -1 | 1) => void; onRemove: () => void; types?: FieldType[] }) {
  const set = (p: Partial<FormField>) => onChange({ ...f, ...p });
  const heading = f.type === "heading";
  return (
    <li className="space-y-2.5 px-5 py-4">
      <input aria-label={heading ? "Heading" : "Question"} className={`${field} ${heading ? "font-bold" : ""}`} value={f.label} onChange={(e) => set({ label: e.target.value })} placeholder={heading ? "Heading, such as Before work starts" : "What is being checked or asked"} />
      <div className="flex items-center gap-2">
        <Select aria-label="Kind of answer" value={f.type} onChange={(e) => onChange(changeType(f, e.target.value as FieldType))} className={`${field} !py-2 w-full max-w-[16rem]`}>
          {FIELD_TYPE_LIST.filter((t) => !types || types.includes(t.id)).map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
        </Select>
        <div className="ml-auto flex items-center gap-1">
          <button type="button" aria-label="Move up" disabled={k === 0} onClick={() => onMove(-1)} className={iconBtn}><Icon name="arrow" className="h-4 w-4 -rotate-90" /></button>
          <button type="button" aria-label="Move down" disabled={last} onClick={() => onMove(1)} className={iconBtn}><Icon name="arrow" className="h-4 w-4 rotate-90" /></button>
          <button type="button" aria-label={heading ? "Remove heading" : "Remove question"} onClick={onRemove} className={`${iconBtn} text-ink-soft hover:text-ink`}><Icon name="trash" className="h-4 w-4" /></button>
        </div>
      </div>
      {heading ? (
        <textarea aria-label="Instruction text" rows={2} className={field} value={f.help ?? ""} onChange={(e) => set({ help: e.target.value })} placeholder="Instruction text shown under the heading (optional)" />
      ) : (
        <input aria-label="Hint under the question" className={`${field} !py-2`} value={f.help ?? ""} onChange={(e) => set({ help: e.target.value })} placeholder="Hint under the question (optional)" />
      )}
      {(f.type === "choice" || f.type === "multichoice") && <textarea aria-label="Answers to pick from" rows={3} className={field} value={(f.options ?? []).join("\n")} onChange={(e) => set({ options: lines(e.target.value) })} placeholder="One answer per line" />}
      {f.type === "number" && (
        <div className="grid gap-2 sm:grid-cols-3">
          <input aria-label="Unit" className={`${field} !py-2`} value={f.unit ?? ""} onChange={(e) => set({ unit: e.target.value })} placeholder="Unit, such as m or kPa" />
          <input aria-label="Lowest number" type="number" className={`${field} !py-2`} value={f.min ?? ""} onChange={(e) => set({ min: num(e.target.value) })} placeholder="Lowest" />
          <input aria-label="Highest number" type="number" className={`${field} !py-2`} value={f.max ?? ""} onChange={(e) => set({ max: num(e.target.value) })} placeholder="Highest" />
        </div>
      )}
      {f.type === "table" && <Columns f={f} set={(columns) => set({ columns })} />}
      {!heading && (
        <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
          <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className={small} checked={f.required} onChange={(e) => set({ required: e.target.checked })} /> Required</label>
          {f.type === "passfail" && <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className={small} checked={!!f.photoOnFail} onChange={(e) => set({ photoOnFail: e.target.checked })} /> Photo needed if it fails</label>}
          {NOTE_TYPES.includes(f.type) && <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" className={small} checked={noteAllowed(f)} onChange={(e) => set({ allowNote: e.target.checked })} /> Note box</label>}
        </div>
      )}
      <ShowIf sections={sections} f={f} set={(showIf) => { const next = { ...f }; if (showIf) next.showIf = showIf; else delete next.showIf; onChange(next); }} />
    </li>
  );
}

/**
 * Build a form: sections of questions, each with a kind of answer. A new form is saved as a draft until it is
 * published. Editing a published form makes the next version when it is published; forms already started keep
 * the version they began on.
 */
export function FormBuilder({ initial, published, onClose, kinds, backLabel = "Back to forms", takenNames }: { initial: FormDefinition; /** the published form being edited, if any */ published?: FormDefinition; onClose: () => void; /** for a pre-start, toolbox talk or meeting template: the types it can be */ kinds?: MeetingKind[]; backLabel?: string; /** names already used by other published templates of the same kind, which this one cannot share */ takenNames?: string[] }) {
  const s = useScope();
  const [def, setDef] = useState<FormDefinition>(initial);
  const [problems, setProblems] = useState<string[]>([]);
  const [preview, setPreview] = useState(false);
  const [answers, setAnswers] = useState<Answers>({});
  const [checked, setChecked] = useState<RunProblem[] | null>(null);

  const setSection = (i: number, patch: Partial<FormSection>) => setDef({ ...def, sections: def.sections.map((x, j) => (j === i ? { ...x, ...patch } : x)) });
  const setField = (i: number, k: number, f: FormField) => setSection(i, { fields: def.sections[i].fields.map((x, j) => (j === k ? f : x)) });

  const dropField = (i: number, k: number) => {
    const f = def.sections[i].fields[k];
    const n = dependentsOf(def.sections, f.id).length;
    if (n && !window.confirm(`${n} other question${n === 1 ? " is" : "s are"} shown only because of this one. ${n === 1 ? "It" : "They"} will always show. Remove anyway?`)) return;
    setDef({ ...def, sections: removeField(def.sections, f.id) });
  };

  const saveDraft = () => {
    const d = tidy({ ...def, status: "draft" });
    if (!d.name) return setProblems(["Give the form a name."]);
    s.saveFormDef(d, "saved a draft of");
    onClose();
  };

  const doPublish = () => {
    const res = publish(tidy(def), published);
    if (!res.ok) return setProblems(res.problems);
    if (takenNames?.some((n) => n.trim().toLowerCase() === res.def.name.trim().toLowerCase())) return setProblems(["Another checklist already has this name. Inspections and schedules find a checklist by its name."]);
    s.saveFormDef(res.def, published ? (res.def.version === published.version ? "saved" : `published version ${res.def.version} of`) : "published");
    onClose();
  };

  const livePreview = tidy(def);
  const editing = !!published;
  const stillWrong = definitionProblems(livePreview).length;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="text-sm font-semibold underline">{backLabel}</button>
        <div className="flex flex-wrap items-center gap-2">
          {def.source.kind === "template" && <Pill tone="neutral">Started from {def.source.name}</Pill>}
          {def.source.kind === "ai-import" && <Pill tone="neutral">Imported{def.source.fileName ? ` from ${def.source.fileName}` : ""}</Pill>}
          <Pill tone={published ? "ok" : "neutral"}>{published ? `Version ${published.version}, in use` : "Draft"}</Pill>
          <button type="button" className={btnLight} onClick={() => { setPreview(!preview); setChecked(null); setAnswers({}); }}>{preview ? "Back to editing" : "Preview"}</button>
          {!editing && <button type="button" className={btnLight} onClick={saveDraft}>Save draft</button>}
          <button type="button" className={btnDark} onClick={doPublish}>{editing ? "Publish changes" : "Publish"}</button>
        </div>
      </div>
      {published && <p className="mb-4 rounded-xl bg-tint px-4 py-3 text-sm">You are changing version {published.version}. It stays in use until you publish. Publishing makes version {published.version + 1}, and forms already started keep the version they began on.</p>}
      {problems.length > 0 && (
        <div role="alert" className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <p className="font-semibold">{problems.length > 1 ? "Fix these before publishing:" : "Fix this before publishing:"}</p>
          <ul className="mt-1 list-disc pl-5">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>
        </div>
      )}

      {preview ? (
        <div>
          <p className="rounded-xl bg-tint px-4 py-3 text-sm">This is how the form looks when filled in. Nothing here is saved.</p>
          <FormBody sections={livePreview.sections} answers={answers} setAnswers={(a) => { setAnswers(a); setChecked(null); }} problems={checked ?? []} />
          <div className="mt-4 flex items-center gap-3">
            <button type="button" className={btnLight} onClick={() => setChecked(runProblems(livePreview.sections, answers))}>Check the answers</button>
            {checked && <span className="text-sm font-semibold">{checked.length ? `${checked.length} thing${checked.length === 1 ? "" : "s"} still to do.` : "Ready to complete."}</span>}
          </div>
        </div>
      ) : (
        <>
          <Card>
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Field label="Form name" className="sm:col-span-2"><input className={field} value={def.name} onChange={(e) => setDef({ ...def, name: e.target.value })} placeholder="Pre-pour concrete checklist" /></Field>
              {isMeetingPurpose(def.purpose) ? (
                <Field label="Type">
                  <Select value={def.meetingKind ?? kinds?.[0] ?? ""} disabled={(kinds?.length ?? 0) < 2} onChange={(e) => { const k = e.target.value as MeetingKind; setDef({ ...def, meetingKind: k, category: k, purpose: purposeForKind(k) }); }} className={field}>{(kinds ?? (def.meetingKind ? [def.meetingKind] : [])).map((k) => <option key={k}>{k}</option>)}</Select>
                </Field>
              ) : (
                <Field label="Category">
                  <Select value={def.category} onChange={(e) => setDef({ ...def, category: e.target.value })} className={field}>{[...new Set([...FORM_CATEGORIES, def.category])].map((c) => <option key={c}>{c}</option>)}</Select>
                </Field>
              )}
              <Field label="What it is for"><input className={field} value={def.description} onChange={(e) => setDef({ ...def, description: e.target.value })} placeholder="One line shown on the card" /></Field>
            </div>
          </Card>
          <div className="mt-4 space-y-4">
            {def.sections.map((sec, i) => (
              <Card key={sec.id}>
                <div className="flex items-center gap-2 border-b border-line px-5 py-3">
                  <input aria-label="Section title" className={`${field} !py-2 font-semibold`} value={sec.title} onChange={(e) => setSection(i, { title: e.target.value })} />
                  <button type="button" aria-label="Move section up" disabled={i === 0} onClick={() => setDef({ ...def, sections: moveItem(def.sections, i, -1) })} className={iconBtn}><Icon name="arrow" className="h-4 w-4 -rotate-90" /></button>
                  <button type="button" aria-label="Move section down" disabled={i === def.sections.length - 1} onClick={() => setDef({ ...def, sections: moveItem(def.sections, i, 1) })} className={iconBtn}><Icon name="arrow" className="h-4 w-4 rotate-90" /></button>
                  {def.sections.length > 1 && (
                    <button type="button" aria-label={`Remove section ${sec.title}`} onClick={() => { if (!window.confirm("Remove this section and its questions?")) return; setDef({ ...def, sections: sec.fields.reduce((acc, f) => removeField(acc, f.id), def.sections).filter((_, j) => j !== i) }); }} className={`${iconBtn} text-ink-soft hover:text-ink`}><Icon name="trash" className="h-4 w-4" /></button>
                  )}
                </div>
                <ul className="divide-y divide-line">
                  {sec.fields.map((f, k) => (
                    <Question key={f.id} sections={def.sections} f={f} k={k} last={k === sec.fields.length - 1} onChange={(nf) => setField(i, k, nf)} onMove={(by) => setSection(i, { fields: moveItem(sec.fields, k, by) })} onRemove={() => dropField(i, k)} />
                  ))}
                </ul>
                <div className="flex flex-wrap gap-x-5 gap-y-1 border-t border-line px-5 py-3">
                  <button type="button" onClick={() => setSection(i, { fields: [...sec.fields, blankField("passfail")] })} className="text-sm font-semibold underline">Add a question</button>
                  <button type="button" onClick={() => setSection(i, { fields: [...sec.fields, blankField("heading")] })} className="text-sm font-semibold underline">Add a heading or instruction</button>
                </div>
              </Card>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" onClick={() => setDef({ ...def, sections: [...def.sections, { id: newId(), title: "New section", fields: [blankField("passfail")] }] })} className={btnLight}>
              <Icon name="plus" className="h-4 w-4" /> Add a section
            </button>
            {stillWrong > 0 && <span className="text-xs text-ink-soft">{stillWrong} thing{stillWrong === 1 ? "" : "s"} to fix before this can be published.</span>}
          </div>
        </>
      )}
    </div>
  );
}
