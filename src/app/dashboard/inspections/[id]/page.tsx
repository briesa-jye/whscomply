"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { FormAnswers, FormBody } from "@/components/app/FormFields";
import { btnDark, Card, CardHead, EmptyState, Pill, Progress } from "@/components/app/ui";
import { fmtDate } from "@/lib/format";
import { answerText, inspectionForm, runProblems, takesAnswer, visibleFields, type RunProblem } from "@/lib/form-engine";

export default function InspectionDetail() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  const x = s.inspections.find((i) => i.id === id);
  const [problems, setProblems] = useState<RunProblem[]>([]);

  if (!s.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading inspection</p>;
  if (!x)
    return (
      <Card>
        <EmptyState title="This inspection was not found." action={<Link href="/dashboard/inspections" className={btnDark}>Back to inspections</Link>} />
      </Card>
    );

  // the checklist this inspection was started on, whether it began before or after checklists could be customised
  const { snapshot, answers } = inspectionForm(x);
  const asked = visibleFields(snapshot.sections, answers).filter(takesAnswer);
  const answered = asked.filter((f) => answerText(f, answers[f.id]).trim() !== "").length;
  const failed = x.items.filter((i) => i.result === "fail").length;
  const project = s.projects.find((p) => p.id === x.projectId);
  const locked = x.status === "Complete";

  const complete = () => {
    const found = runProblems(snapshot.sections, answers);
    setProblems(found);
    if (!found.length) s.completeInspection(x.id);
  };

  return (
    <>
      <p className="mb-3 text-sm">
        <Link href="/dashboard/inspections" className="font-semibold text-ink-soft hover:text-ink">Inspections</Link> <span className="text-ink-soft">/</span> {x.title}
      </p>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">{x.title}</h1>
          <p className="mt-1 text-sm text-ink-soft">
            {project?.name} · {fmtDate(x.date)} · inspector {x.inspector}
          </p>
        </div>
        {!locked && (
          <button type="button" onClick={complete} className={btnDark}>
            <Icon name="check" className="h-4 w-4" /> Complete inspection
          </button>
        )}
      </div>

      <Card>
        <CardHead
          title="Checklist"
          sub={locked ? "Completed. Results are locked." : "Answer each item. A fail raises a corrective action."}
          right={
            <Pill tone={failed ? "owed" : "neutral"}>
              {answered} of {asked.length} answered
              {failed ? ` · ${failed} failed` : ""}
            </Pill>
          }
        />
        <div className="px-5 py-3">
          <Progress pct={asked.length ? Math.round((answered / asked.length) * 100) : 0} />
        </div>
      </Card>

      {locked ? (
        <div className="mt-4 space-y-4">
          <FormAnswers sections={snapshot.sections} answers={answers} />
        </div>
      ) : (
        <>
          <FormBody sections={snapshot.sections} answers={answers} setAnswers={(a) => { s.setInspectionAnswers(x.id, a); setProblems([]); }} problems={problems} />
          {problems.length > 0 && (
            <div role="alert" className="mt-4 rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700">
              {problems.length === 1 ? "One thing needs fixing:" : `${problems.length} things need fixing:`}
              <ul className="mt-1 list-disc pl-5 font-normal">{problems.map((p, i) => <li key={i}>{p.message}</li>)}</ul>
            </div>
          )}
        </>
      )}
      {failed > 0 && (
        <p className="mt-4 text-sm text-ink-soft">
          {failed} corrective action{failed === 1 ? " was" : "s were"} raised from this inspection.{" "}
          <Link href="/dashboard/actions" className="font-semibold underline">View actions</Link>
        </p>
      )}
    </>
  );
}
