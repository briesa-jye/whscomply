"use client";

import { AssigneeField } from "@/components/app/AssigneeField";
import { useState } from "react";
import { AttachField } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { LocationField } from "@/components/app/LocationField";
import { Select } from "@/components/app/Select";
import { SignatureView } from "@/components/app/SignaturePad";
import { SignatureCapture } from "@/components/app/SignatureCapture";
import { btnDark, btnLight, Card, field, Field } from "@/components/app/ui";
import { addDays, me, type FormAnswer, type FormField, type FormRun, type FormTemplate } from "@/lib/data";
import { failedFields, runProblems } from "@/lib/forms";
import { todayISO } from "@/lib/format";

const CHOICES: Record<string, [string, string][]> = {
  passfail: [["pass", "Pass"], ["fail", "Fail"], ["na", "N/A"]],
  yesno: [["yes", "Yes"], ["no", "No"], ["na", "N/A"]],
};

function Input({ f, a, set }: { f: FormField; a: FormAnswer; set: (a: FormAnswer) => void }) {
  const [signing, setSigning] = useState(false);
  if (f.type === "passfail" || f.type === "yesno")
    return (
      <div className="space-y-2.5">
        <div role="group" aria-label={f.label} className="flex flex-wrap gap-2">
          {CHOICES[f.type].map(([v, label]) => (
            <button key={v} type="button" aria-pressed={a.value === v} onClick={() => set({ ...a, value: a.value === v ? "" : v })} className={`rounded-full px-4 py-2 text-sm font-semibold ${a.value === v ? (v === "fail" || v === "no" && f.type === "passfail" ? "bg-red-600 text-white" : "bg-ink text-surface") : "bg-tint text-ink-soft hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </div>
        {f.type === "passfail" && (a.value === "fail" || a.note || a.files?.length) ? (
          <div className="space-y-2">
            <input aria-label={`Note for ${f.label}`} className={field} value={a.note ?? ""} onChange={(e) => set({ ...a, note: e.target.value })} placeholder="What is wrong?" />
            <AttachField compact label={f.photoOnFail && a.value === "fail" ? "Photo of the fail (needed)" : "Add a photo"} files={a.files ?? []} onChange={(files) => set({ ...a, files })} />
          </div>
        ) : null}
      </div>
    );
  if (f.type === "tick")
    return (
      <label className="flex cursor-pointer items-center gap-2.5 text-sm">
        <input type="checkbox" checked={a.value === "yes"} onChange={(e) => set({ ...a, value: e.target.checked ? "yes" : "" })} className="h-5 w-5 accent-[var(--accent)]" /> Done
      </label>
    );
  if (f.type === "text") return <textarea aria-label={f.label} rows={2} className={field} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} />;
  if (f.type === "number") return <input aria-label={f.label} type="number" inputMode="decimal" className={field} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} />;
  if (f.type === "date") return <input aria-label={f.label} type="date" className={field} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} />;
  if (f.type === "choice")
    return (
      <Select aria-label={f.label} value={a.value} onChange={(e) => set({ ...a, value: e.target.value })} className={field}>
        <option value="">Choose one</option>
        {(f.options ?? []).map((o) => <option key={o}>{o}</option>)}
      </Select>
    );
  if (f.type === "photo") return <AttachField compact label="Add a photo" files={a.files ?? []} onChange={(files) => set({ ...a, files })} />;
  // signature
  return a.signature && !signing ? (
    <div className="flex items-center gap-4"><SignatureView path={a.signature} /><button type="button" onClick={() => setSigning(true)} className="text-sm font-semibold underline">Sign again</button></div>
  ) : (
    <SignatureCapture name={me.name} signerKey="user" onSign={(path) => { set({ ...a, signature: path, value: "" }); setSigning(false); }} onCancel={a.signature ? () => setSigning(false) : undefined} />
  );
}

/** Fill in a form: save it part way, or complete it. Failed items can be raised as actions. */
export function Fill({ template, run, onClose }: { template?: FormTemplate; run?: FormRun; onClose: () => void }) {
  const s = useScope();
  const sections = run?.snapshot ?? template!.sections;
  const name = template?.name ?? s.forms.find((x) => x.id === run?.templateId)?.name ?? run?.title ?? "Form";
  const [runId, setRunId] = useState(run?.id ?? "");
  const [projectId, setProjectId] = useState(run?.projectId ?? (s.all ? "" : s.scopeId));
  const [title, setTitle] = useState(run?.title ?? "");
  const [location, setLocation] = useState(run?.location ?? "");
  const [answers, setAnswers] = useState<Record<string, FormAnswer>>(run?.answers ?? {});
  const [problems, setProblems] = useState<{ id: string; message: string }[]>([]);
  const [error, setError] = useState("");
  const [raise, setRaise] = useState(true);
  const [owner, setOwner] = useState(me.name);

  const get = (id: string): FormAnswer => answers[id] ?? { value: "" };
  const open = projects().filter((p) => !p.closedAt);
  function projects() { return s.projects; }

  const write = (status: "In progress" | "Complete", raised?: number) => {
    const rec = { projectId, templateId: template?.id ?? run!.templateId, title: title.trim() || name, snapshot: sections, location, by: run?.by ?? me.name, date: run?.date ?? todayISO(), status, answers, ...(status === "Complete" ? { completedAt: new Date().toISOString().slice(0, 16).replace("T", " "), raised } : {}) };
    if (runId) {
      s.patch("formRuns", runId, rec, { area: "Forms", projectId, act: `${status === "Complete" ? "completed" : "saved"} ${rec.title}`, to: status });
      return runId;
    }
    const made = s.add("formRuns", rec, { area: "Forms", projectId, act: `${status === "Complete" ? "completed" : "started"} ${rec.title}`, to: status });
    setRunId(made);
    return made;
  };

  const saveDraft = () => {
    if (!projectId) return setError("Choose the project first.");
    setError("");
    write("In progress");
    onClose();
  };

  const complete = () => {
    if (!projectId) return setError("Choose the project first.");
    const p = runProblems(sections, answers);
    setProblems(p);
    if (p.length) return setError(`${p.length} thing${p.length === 1 ? "" : "s"} still to do before this can be completed.`);
    setError("");
    const fails = failedFields(sections, answers);
    const raised = raise ? fails.length : 0;
    if (raise && fails.length && !owner.trim()) return setError("Say who owns the actions for the failed items.");
    const doneId = write("Complete", raised);
    if (raise)
      for (const f of fails)
        s.addAction({ projectId, title: `${title.trim() || name}: ${f.label}`, source: "Inspection", sourceLabel: name, sourceId: doneId, owner: owner.trim(), due: addDays(7), location: location || undefined, files: answers[f.id]?.files });
    onClose();
  };

  const fails = failedFields(sections, answers).length;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onClose} className="text-sm font-semibold underline">Back to forms</button>
        <div className="flex gap-2">
          <button type="button" className={btnLight} onClick={saveDraft}>Save and finish later</button>
          <button type="button" className={btnDark} onClick={complete}>Complete</button>
        </div>
      </div>
      {error && <p role="alert" className="mb-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 dark:text-red-300">{error}</p>}
      <Card>
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Project">
            <Select aria-label="Project" value={projectId} onChange={(e) => { setProjectId(e.target.value); setLocation(""); }} className={field} disabled={!!runId}>
              {!projectId && <option value="" disabled>Choose a project</option>}
              {open.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Where on site"><LocationField projectId={projectId} value={location} onChange={setLocation} /></Field>
          <Field label="Name for this one (optional)" className="sm:col-span-2"><input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder={`${name}, ${new Date().toLocaleDateString("en-AU", { day: "numeric", month: "short" })}`} /></Field>
        </div>
      </Card>
      <div className="mt-4 space-y-4">
        {sections.map((sec) => (
          <Card key={sec.id}>
            <p className="border-b border-line px-5 py-3 font-bold">{sec.title}</p>
            <ul className="divide-y divide-line">
              {sec.fields.map((f) => {
                const bad = problems.find((p) => p.id === f.id);
                return (
                  <li key={f.id} className={`px-5 py-4 ${bad ? "bg-red-500/[0.06]" : ""}`}>
                    <p className="mb-2 text-sm font-semibold">{f.label}{f.required && <span className="text-red-600"> *</span>}</p>
                    <Input f={f} a={get(f.id)} set={(a) => setAnswers({ ...answers, [f.id]: a })} />
                    {bad && <p className="mt-1.5 text-xs font-semibold text-red-600">{bad.message}</p>}
                  </li>
                );
              })}
            </ul>
          </Card>
        ))}
      </div>
      {fails > 0 && (
        <Card className="mt-4">
          <div className="space-y-3 p-5">
            <label className="flex cursor-pointer items-center gap-2.5 text-sm font-semibold"><input type="checkbox" checked={raise} onChange={(e) => setRaise(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Raise an action for each failed item ({fails})</label>
            {raise && <Field label="Owner of the actions"><AssigneeField value={owner} onChange={setOwner} /></Field>}
          </div>
        </Card>
      )}
    </div>
  );
}
