"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachField } from "@/components/app/Attachments";
import { Select } from "@/components/app/Select";
import { SignatureView } from "@/components/app/SignaturePad";
import { SignatureCapture } from "@/components/app/SignatureCapture";
import { Card, field } from "@/components/app/ui";
import { me } from "@/lib/data";
import { answerText, noteAllowed, visibleFields, type Answer, type Answers, type FormField, type FormSection, type RunProblem, type TableColumn } from "@/lib/form-engine";

const CHOICES: Record<string, [string, string][]> = {
  passfail: [["pass", "Pass"], ["fail", "Fail"], ["na", "N/A"]],
  yesno: [["yes", "Yes"], ["no", "No"], ["na", "N/A"]],
};

const tick = "h-5 w-5 accent-[var(--accent)]";

function Cell({ c, value, set }: { c: TableColumn; value: string; set: (v: string) => void }) {
  if (c.type === "choice")
    return (
      <Select aria-label={c.label} value={value} onChange={(e) => set(e.target.value)} className={`${field} !py-2`}>
        <option value="">Choose</option>
        {(c.options ?? []).map((o) => <option key={o}>{o}</option>)}
      </Select>
    );
  if (c.type === "yesno")
    return (
      <Select aria-label={c.label} value={value} onChange={(e) => set(e.target.value)} className={`${field} !py-2`}>
        <option value="">Choose</option>
        <option value="Yes">Yes</option>
        <option value="No">No</option>
        <option value="N/A">N/A</option>
      </Select>
    );
  return <input aria-label={c.label} type={c.type === "number" ? "number" : c.type === "date" ? "date" : "text"} inputMode={c.type === "number" ? "decimal" : undefined} className={`${field} !py-2`} value={value} onChange={(e) => set(e.target.value)} />;
}

/** Rows of columns. A row is added with the button and taken out with its bin. */
function TableInput({ f, a, set }: { f: FormField; a: Answer; set: (a: Answer) => void }) {
  const cols = f.columns ?? [];
  const rows = a.rows?.length ? a.rows : [{}];
  const write = (next: Record<string, string>[]) => set({ ...a, value: "", rows: next });
  return (
    <div className="space-y-3">
      <ul className="space-y-3">
        {rows.map((r, i) => (
          <li key={i} className="rounded-xl border border-line bg-bg p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-mono text-[11px] uppercase tracking-widest text-ink-soft">Row {i + 1}</span>
              {rows.length > 1 && (
                <button type="button" aria-label={`Remove row ${i + 1}`} onClick={() => write(rows.filter((_, j) => j !== i))} className="text-ink-soft hover:text-ink"><Icon name="trash" className="h-4 w-4" /></button>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {cols.map((c) => (
                <label key={c.id} className="block text-xs font-semibold text-ink-soft">
                  {c.label}{c.required && <span className="text-red-600"> *</span>}
                  <span className="mt-1 block font-normal"><Cell c={c} value={r[c.id] ?? ""} set={(v) => write(rows.map((x, j) => (j === i ? { ...x, [c.id]: v } : x)))} /></span>
                </label>
              ))}
            </div>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => write([...rows, {}])} className="text-sm font-semibold underline">Add a row</button>
    </div>
  );
}

/** The input for one question, whatever its kind. Shared by filling in a form and the builder's preview. */
export function FieldInput({ f, a, set }: { f: FormField; a: Answer; set: (a: Answer) => void }) {
  const [signing, setSigning] = useState(false);
  const note =
    noteAllowed(f) && (f.type !== "passfail" || a.value === "fail" || a.note) ? (
      <input aria-label={`Note for ${f.label}`} className={field} value={a.note ?? ""} onChange={(e) => set({ ...a, note: e.target.value })} placeholder={f.type === "passfail" ? "What is wrong?" : "Add a note"} />
    ) : null;

  if (f.type === "passfail" || f.type === "yesno")
    return (
      <div className="space-y-2.5">
        <div role="group" aria-label={f.label} className="flex flex-wrap gap-2">
          {CHOICES[f.type].map(([v, label]) => (
            <button key={v} type="button" aria-pressed={a.value === v} onClick={() => set({ ...a, value: a.value === v ? "" : v })} className={`rounded-full px-4 py-2 text-sm font-semibold ${a.value === v ? (v === "fail" ? "bg-red-600 text-white" : "bg-ink text-surface") : "bg-tint text-ink-soft hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </div>
        {f.type === "passfail" && (a.value === "fail" || a.note || a.files?.length) ? (
          <div className="space-y-2">
            {note}
            <AttachField compact label={f.photoOnFail && a.value === "fail" ? "Photo of the fail (needed)" : "Add a photo"} files={a.files ?? []} onChange={(files) => set({ ...a, files })} />
          </div>
        ) : (
          note
        )}
      </div>
    );
  if (f.type === "tick")
    return (
      <div className="space-y-2.5">
        <label className="flex cursor-pointer items-center gap-2.5 text-sm">
          <input type="checkbox" checked={a.value === "yes"} onChange={(e) => set({ ...a, value: e.target.checked ? "yes" : "" })} className={tick} /> Done
        </label>
        {note}
      </div>
    );
  if (f.type === "multichoice")
    return (
      <div role="group" aria-label={f.label} className="space-y-2">
        {(f.options ?? []).map((o) => {
          const on = !!a.values?.includes(o);
          return (
            <label key={o} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" checked={on} onChange={(e) => set({ ...a, value: "", values: e.target.checked ? [...(a.values ?? []), o] : (a.values ?? []).filter((x) => x !== o) })} className={tick} /> {o}
            </label>
          );
        })}
      </div>
    );
  if (f.type === "table") return <TableInput f={f} a={a} set={set} />;
  if (f.type === "text")
    return (
      <div className="space-y-2.5">
        <textarea aria-label={f.label} rows={2} className={field} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} />
        {note}
      </div>
    );
  if (f.type === "number")
    return (
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <input aria-label={f.label} type="number" inputMode="decimal" min={f.min} max={f.max} className={field} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} />
          {f.unit && <span className="shrink-0 text-sm text-ink-soft">{f.unit}</span>}
        </div>
        {note}
      </div>
    );
  if (f.type === "date") return <input aria-label={f.label} type="date" className={field} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} />;
  if (f.type === "time") return <input aria-label={f.label} type="time" className={field} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} />;
  if (f.type === "choice")
    return (
      <div className="space-y-2.5">
        <Select aria-label={f.label} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} className={field}>
          <option value="">Choose one</option>
          {(f.options ?? []).map((o) => <option key={o}>{o}</option>)}
        </Select>
        {note}
      </div>
    );
  if (f.type === "photo") return <AttachField compact label="Add a photo" files={a.files ?? []} onChange={(files) => set({ ...a, files })} />;
  if (f.type === "heading") return null;
  // signature
  return a.signature && !signing ? (
    <div className="flex items-center gap-4"><SignatureView path={a.signature} /><button type="button" onClick={() => setSigning(true)} className="text-sm font-semibold underline">Sign again</button></div>
  ) : (
    <SignatureCapture name={me.name} signerKey="user" onSign={(path) => { set({ ...a, signature: path, value: "" }); setSigning(false); }} onCancel={a.signature ? () => setSigning(false) : undefined} />
  );
}

/** The sections and questions of a form. Questions hidden by "show only if" are left out. Used to fill in a form and to preview one. */
export function FormBody({ sections, answers, setAnswers, problems = [] }: { sections: FormSection[]; answers: Answers; setAnswers: (a: Answers) => void; problems?: RunProblem[] }) {
  const shown = new Set(visibleFields(sections, answers).map((f) => f.id));
  return (
    <div className="mt-4 space-y-4">
      {sections.map((sec) => {
        const fields = sec.fields.filter((f) => shown.has(f.id));
        if (!fields.length) return null;
        return (
          <Card key={sec.id}>
            <p className="border-b border-line px-5 py-3 font-bold">{sec.title}</p>
            <ul className="divide-y divide-line">
              {fields.map((f) => {
                if (f.type === "heading")
                  return (
                    <li key={f.id} className="px-5 py-4">
                      <p className="text-sm font-bold">{f.label}</p>
                      {f.help && <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{f.help}</p>}
                    </li>
                  );
                const bad = problems.filter((p) => p.id === f.id);
                return (
                  <li key={f.id} className={`px-5 py-4 ${bad.length ? "bg-red-500/[0.06]" : ""}`}>
                    <p className="mb-1 text-sm font-semibold">{f.label}{f.required && <span className="text-red-600"> *</span>}</p>
                    {f.help && <p className="mb-2 text-xs text-ink-soft">{f.help}</p>}
                    <FieldInput f={f} a={answers[f.id] ?? { value: "" }} set={(a) => setAnswers({ ...answers, [f.id]: a })} />
                    {bad.map((p, i) => <p key={i} className="mt-1.5 text-xs font-semibold text-red-600">{p.message}</p>)}
                  </li>
                );
              })}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

/** What was answered, as read-only text. Questions hidden by "show only if" are left out, and tables list their rows. */
export function FormAnswers({ sections, answers }: { sections: FormSection[]; answers: Answers }) {
  const shown = new Set(visibleFields(sections, answers).map((f) => f.id));
  return (
    <>
      {sections.map((sec) => {
        const fields = sec.fields.filter((f) => shown.has(f.id));
        if (!fields.length) return null;
        return (
          <Card key={sec.id}>
            <p className="border-b border-line px-5 py-3 font-bold">{sec.title}</p>
            <dl className="divide-y divide-line">
              {fields.map((f) => {
                if (f.type === "heading")
                  return (
                    <div key={f.id} className="px-5 py-3 text-sm">
                      <dt className="font-bold">{f.label}</dt>
                      {f.help && <dd className="mt-0.5 whitespace-pre-line text-ink-soft">{f.help}</dd>}
                    </div>
                  );
                const a = answers[f.id];
                const rows = f.type === "table" ? (a?.rows ?? []).filter((r) => Object.values(r).some((v) => v.trim() !== "")) : [];
                return (
                  <div key={f.id} className="grid gap-1 px-5 py-3 text-sm sm:grid-cols-[1fr_1.2fr]">
                    <dt className="text-ink-soft">{f.label}</dt>
                    <dd className="whitespace-pre-wrap font-semibold">
                      {answerText(f, a) || "No answer"}
                      {a?.note && <span className="block text-xs font-normal text-ink-soft">{a.note}</span>}
                      {(a?.files?.length ?? 0) > 0 && <span className="mt-1 block font-normal"><AttachField compact disabled label="Photos" files={a!.files!} onChange={() => {}} /></span>}
                      {rows.length > 0 && (
                        <ul className="mt-1 space-y-0.5 text-xs font-normal text-ink-soft">
                          {rows.map((r, i) => <li key={i}>{(f.columns ?? []).map((c) => r[c.id]).filter(Boolean).join(" · ")}</li>)}
                        </ul>
                      )}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </Card>
        );
      })}
    </>
  );
}
