"use client";

import { AssigneeField } from "@/components/app/AssigneeField";
import { useState } from "react";
import { useScope } from "@/components/app/DemoStore";
import { FormBody } from "@/components/app/FormFields";
import { LocationField } from "@/components/app/LocationField";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, field, Field } from "@/components/app/ui";
import { addDays, me, type FormRun } from "@/lib/data";
import { failedFields, runProblems, snapshotOf, type Answers, type FormDefinition, type RunProblem } from "@/lib/form-engine";
import { todayISO } from "@/lib/format";

/** Fill in a form: save it part way, or complete it. Failed items can be raised as actions. */
export function Fill({ template, run, onClose }: { template?: FormDefinition; run?: FormRun; onClose: () => void }) {
  const s = useScope();
  // a new one is started on a snapshot of the published form; an old one keeps the snapshot it began with
  const snap = template ? snapshotOf(template) : undefined;
  const sections = run?.snapshot ?? snap!.sections;
  const name = template?.name ?? s.formDefs.find((x) => x.id === run?.templateId)?.name ?? run?.title ?? "Form";
  const [runId, setRunId] = useState(run?.id ?? "");
  const [projectId, setProjectId] = useState(run?.projectId ?? (s.all ? "" : s.scopeId));
  const [title, setTitle] = useState(run?.title ?? "");
  const [location, setLocation] = useState(run?.location ?? "");
  const [answers, setAnswers] = useState<Answers>(run?.answers ?? {});
  const [problems, setProblems] = useState<RunProblem[]>([]);
  const [error, setError] = useState("");
  const [raise, setRaise] = useState(true);
  const [owner, setOwner] = useState(me.name);

  const open = s.projects.filter((p) => !p.closedAt);

  const write = (status: "In progress" | "Complete", raised?: number) => {
    const rec = { projectId, templateId: template?.id ?? run!.templateId, version: run ? run.version : snap!.version, title: title.trim() || name, snapshot: sections, location, by: run?.by ?? me.name, date: run?.date ?? todayISO(), status, answers, ...(status === "Complete" ? { completedAt: new Date().toISOString().slice(0, 16).replace("T", " "), raised } : {}) };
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
      <FormBody sections={sections} answers={answers} setAnswers={setAnswers} problems={problems} />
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
