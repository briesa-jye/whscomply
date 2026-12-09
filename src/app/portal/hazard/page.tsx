"use client";

import { useState, type FormEvent } from "react";
import {
  emptyObservation,
  ObservationFields,
  observationFromValues,
  observationProblems,
  type ObservationValues,
} from "@/components/app/ObservationFields";
import { usePortal } from "@/components/portal/usePortal";
import {
  btnDark,
  Card,
  CardHead,
  EmptyState,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { isLeading } from "@/lib/incidents";
import { fmtDate, nowLocal, todayISO } from "@/lib/format";

export default function PortalHazard() {
  const p = usePortal();
  const reporter = p.sub
    ? `${p.sub.contact || "Site contact"}, ${p.sub.name}`
    : "Subcontractor";
  const fresh = () =>
    emptyObservation(
      p.myProjects.length === 1 ? p.myProjects[0].id : "",
      reporter,
      todayISO(),
      nowLocal().slice(11),
    );
  const [v, setV] = useState<ObservationValues>(fresh);
  const [sent, setSent] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const patch = (x: Partial<ObservationValues>) =>
    setV((o) => ({ ...o, ...x }));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const problems = observationProblems(v);
    setMissing(problems);
    if (problems.length) return;
    p.reportIncident(observationFromValues(v));
    setV(fresh());
    setSent(true);
    window.setTimeout(() => setSent(false), 4000);
  }

  const mine = p.myIncidents.filter(isLeading);

  return (
    <>
      <PageHeading
        title="Report a hazard or near miss"
        sub="Something unsafe you noticed, or something that nearly caused harm. Tell the builder early, before it hurts someone."
      />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHead
            title="New report"
            sub="Goes straight to the site manager"
          />
          {p.myProjects.length ? (
            <form onSubmit={submit} className="space-y-5 p-5">
              <ObservationFields v={v} set={patch} projects={p.myProjects} />
              {missing.length > 0 && (
                <div
                  role="alert"
                  className="rounded-xl border border-accent/60 bg-accent/10 px-4 py-3 text-sm"
                >
                  <p className="font-semibold">Not quite finished</p>
                  <ul className="mt-1 list-disc pl-5 text-xs">
                    {missing.map((m) => (
                      <li key={m}>{m}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex items-center gap-3">
                <button type="submit" className={btnDark}>
                  Send report
                </button>
                {sent && (
                  <span role="status" className="text-sm text-ink-soft">
                    Sent to the site manager
                  </span>
                )}
              </div>
            </form>
          ) : (
            <EmptyState
              title="No projects yet"
              body="Accept an invitation to a project before reporting on it."
            />
          )}
        </Card>

        <Card>
          <CardHead title="Your reports" />
          {mine.length ? (
            <ul className="divide-y divide-line">
              {mine.map((i) => (
                <li key={i.id} className="px-5 py-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-semibold">{i.title}</p>
                    <Pill tone={i.status === "Closed" ? "ok" : "owed"}>
                      {i.status}
                    </Pill>
                  </div>
                  <p className="text-xs text-ink-soft">
                    {i.type} ·{" "}
                    {p.projects.find((x) => x.id === i.projectId)?.name} ·{" "}
                    {fmtDate(i.date)}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="No reports yet" />
          )}
        </Card>
      </div>
    </>
  );
}
