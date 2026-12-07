"use client";

import { useState, type FormEvent } from "react";
import {
  emptyIncident,
  IncidentFields,
  incidentFromValues,
  incidentProblems,
  type IncidentValues,
} from "@/components/app/IncidentFields";
import { usePortal } from "@/components/portal/usePortal";
import {
  btnDark,
  Card,
  CardHead,
  EmptyState,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { fmtDate, nowLocal, todayISO } from "@/lib/format";
import { isLeading } from "@/lib/incidents";

export default function PortalReport() {
  const p = usePortal();
  const reporter = p.sub
    ? `${p.sub.contact || "Site contact"}, ${p.sub.name}`
    : "Subcontractor";
  const fresh = () =>
    emptyIncident(
      p.myProjects.length === 1 ? p.myProjects[0].id : "",
      reporter,
      todayISO(),
      nowLocal().slice(11),
    );
  const [v, setV] = useState<IncidentValues>(fresh);
  const [sent, setSent] = useState(false);
  const [missing, setMissing] = useState<string[]>([]);
  const patch = (x: Partial<IncidentValues>) => setV((o) => ({ ...o, ...x }));

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const problems = incidentProblems(v);
    setMissing(problems);
    if (problems.length) return;
    p.reportIncident(incidentFromValues(v));
    setV(fresh());
    setSent(true);
    window.setTimeout(() => setSent(false), 4000);
  }

  const crew = p.crew
    .filter((w) => !v.projectId || w.projects.includes(v.projectId))
    .map((w) => ({
      id: w.id,
      name: w.name,
      role: w.role,
      employer: p.sub?.name ?? "Your company",
    }));

  return (
    <>
      <PageHeading
        title="Report an incident"
        sub="Tell the builder straight away about an injury, damage or other incident on their site. A near miss or a hazard has its own report."
      />
      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHead
            title="New report"
            sub="Goes straight to the site manager"
          />
          {p.myProjects.length ? (
            <form onSubmit={submit} className="space-y-5 p-5">
              <IncidentFields
                v={v}
                set={patch}
                projects={p.myProjects}
                workers={crew}
                plant={p.plant.filter((x) => p.projectIds.has(x.projectId))}
              />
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
          {p.myIncidents.filter((i) => !isLeading(i)).length ? (
            <ul className="divide-y divide-line">
              {p.myIncidents
                .filter((i) => !isLeading(i))
                .map((i) => (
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
