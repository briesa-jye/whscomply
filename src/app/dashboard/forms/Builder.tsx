"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, field, Field } from "@/components/app/ui";
import type { FormField, FormSection, FormTemplate } from "@/lib/data";
import { fieldId, FIELD_TYPES } from "@/lib/forms";

const CATEGORIES = ["Safety", "Quality", "Environment", "Plant", "General"];
const blankField = (): FormField => ({ id: fieldId(), label: "", type: "passfail", required: true });
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Build a form: sections of questions, each with a kind of answer, and whether it is needed or needs a photo. */
export function Builder({ template, onClose }: { template?: FormTemplate; onClose: () => void }) {
  const s = useScope();
  const [name, setName] = useState(template?.name ?? "");
  const [category, setCategory] = useState(template?.category ?? "Safety");
  const [description, setDescription] = useState(template?.description ?? "");
  const [sections, setSections] = useState<FormSection[]>(template ? clone(template.sections) : [{ id: fieldId(), title: "Checks", fields: [blankField()] }]);
  const [error, setError] = useState("");

  const setSection = (i: number, patch: Partial<FormSection>) => setSections(sections.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setField = (i: number, k: number, patch: Partial<FormField>) => setSection(i, { fields: sections[i].fields.map((f, j) => (j === k ? { ...f, ...patch } : f)) });
  const moveField = (i: number, k: number, by: -1 | 1) => {
    const fields = [...sections[i].fields];
    const to = k + by;
    if (to < 0 || to >= fields.length) return;
    [fields[k], fields[to]] = [fields[to], fields[k]];
    setSection(i, { fields });
  };

  const save = () => {
    if (!name.trim()) return setError("Give the form a name.");
    const cleaned = sections
      .map((x) => ({ ...x, title: x.title.trim() || "Checks", fields: x.fields.filter((f) => f.label.trim()).map((f) => ({ ...f, label: f.label.trim(), options: f.type === "choice" ? (f.options ?? []).map((o) => o.trim()).filter(Boolean) : undefined })) }))
      .filter((x) => x.fields.length);
    if (!cleaned.length) return setError("Add at least one question.");
    const bad = cleaned.flatMap((x) => x.fields).find((f) => f.type === "choice" && (f.options?.length ?? 0) < 2);
    if (bad) return setError(`"${bad.label}" needs at least two choices, separated by commas.`);
    const rec = { name: name.trim(), category, description: description.trim(), sections: cleaned };
    if (template) s.patch("forms", template.id, rec, { area: "Forms", projectId: "all", act: `changed the form ${rec.name}`, to: "Saved" });
    else s.add("forms", rec, { area: "Forms", projectId: "all", act: `built the form ${rec.name}`, to: "Saved" });
    onClose();
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="text-sm font-semibold underline">Back to forms</button>
        <div className="flex gap-2">
          <button type="button" className={btnLight} onClick={onClose}>Cancel</button>
          <button type="button" className={btnDark} onClick={save}>Save form</button>
        </div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>}
      <Card>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Form name" className="sm:col-span-2"><input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Pre-pour concrete checklist" /></Field>
          <Field label="Category">
            <Select value={category} onChange={(e) => setCategory(e.target.value)} className={field}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</Select>
          </Field>
          <Field label="What it is for"><input className={field} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="One line shown on the card" /></Field>
        </div>
      </Card>
      <div className="mt-4 space-y-4">
        {sections.map((sec, i) => (
          <Card key={sec.id}>
            <div className="flex items-center gap-3 border-b border-line px-5 py-3">
              <input aria-label="Section title" className={`${field} !py-2 font-semibold`} value={sec.title} onChange={(e) => setSection(i, { title: e.target.value })} />
              {sections.length > 1 && (
                <button type="button" aria-label={`Remove section ${sec.title}`} onClick={() => window.confirm("Remove this section and its questions?") && setSections(sections.filter((_, j) => j !== i))} className="text-ink-soft hover:text-ink"><Icon name="trash" className="h-4 w-4" /></button>
              )}
            </div>
            <ul className="divide-y divide-line">
              {sec.fields.map((f, k) => (
                <li key={f.id} className="grid gap-3 px-5 py-4 md:grid-cols-[1fr_12rem_auto]">
                  <div className="space-y-2">
                    <input aria-label="Question" className={field} value={f.label} onChange={(e) => setField(i, k, { label: e.target.value })} placeholder="What is being checked or asked" />
                    {f.type === "choice" && <input aria-label="Choices" className={field} value={(f.options ?? []).join(", ")} onChange={(e) => setField(i, k, { options: e.target.value.split(",") })} placeholder="Choices, separated by commas" />}
                    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-sm">
                      <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={f.required} onChange={(e) => setField(i, k, { required: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" /> Required</label>
                      {f.type === "passfail" && <label className="flex cursor-pointer items-center gap-2"><input type="checkbox" checked={!!f.photoOnFail} onChange={(e) => setField(i, k, { photoOnFail: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" /> Photo needed if it fails</label>}
                    </div>
                  </div>
                  <Select aria-label="Kind of answer" value={f.type} onChange={(e) => setField(i, k, { type: e.target.value as FormField["type"], photoOnFail: e.target.value === "passfail" ? f.photoOnFail : undefined })} className={field}>
                    {FIELD_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </Select>
                  <div className="flex items-start gap-1">
                    <button type="button" aria-label="Move up" disabled={k === 0} onClick={() => moveField(i, k, -1)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-tint disabled:opacity-30"><Icon name="arrow" className="h-4 w-4 -rotate-90" /></button>
                    <button type="button" aria-label="Move down" disabled={k === sec.fields.length - 1} onClick={() => moveField(i, k, 1)} className="flex h-9 w-9 items-center justify-center rounded-full hover:bg-tint disabled:opacity-30"><Icon name="arrow" className="h-4 w-4 rotate-90" /></button>
                    <button type="button" aria-label="Remove question" onClick={() => setSection(i, { fields: sec.fields.filter((_, j) => j !== k) })} className="flex h-9 w-9 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink"><Icon name="trash" className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
            <div className="border-t border-line px-5 py-3">
              <button type="button" onClick={() => setSection(i, { fields: [...sec.fields, blankField()] })} className="text-sm font-semibold underline">Add a question</button>
            </div>
          </Card>
        ))}
      </div>
      <button type="button" onClick={() => setSections([...sections, { id: fieldId(), title: "New section", fields: [blankField()] }])} className={`${btnLight} mt-4`}>
        <Icon name="plus" className="h-4 w-4" /> Add a section
      </button>
    </div>
  );
}
