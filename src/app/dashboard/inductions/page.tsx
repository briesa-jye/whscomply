"use client";

import Link from "next/link";
import { useScope } from "@/components/app/DemoStore";
import { ExportButtons } from "@/components/app/ExportButtons";
import { InductionSummary } from "@/components/app/induction/InductionSummary";
import { CopyLink, inductionLink, useOrigin } from "@/components/app/induction/WorkerLink";
import { Avatar, btnDark, btnLight, Card, CardHead, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { inductionRegister, workerInductionState } from "@/lib/induction";
import { canDo } from "@/lib/roles";

const WHY = { none: "Not inducted yet", redo: "The induction changed, so they redo it", expired: "Their induction has expired", valid: "" } as const;

export default function InductionsPage() {
  const s = useScope();
  const origin = useOrigin();
  const today = todayISO();
  const canRun = canDo(s.members, "approve");

  return (
    <>
      <PageHeading
        title="Inductions"
        sub="Every worker is inducted to each site before they sign on. They do it on their own phone from the site's link or QR code, or with a supervisor here. Build what it covers from the link on each site."
      />
      {s.projectsIn.length === 0 ? (
        <Card>
          <EmptyState title="No projects yet." />
        </Card>
      ) : (
        <div className="space-y-6">
          {s.projectsIn.map((p) => {
            const crew = s.workers.filter((w) => w.projects.includes(p.id));
            const pending = crew.filter((w) => !w.inducted.includes(p.id));
            const records = s.inductions.filter((r) => r.projectId === p.id).sort((a, b) => b.date.localeCompare(a.date));
            return (
              <Card key={p.id}>
                <CardHead
                  title={p.name}
                  sub={`${crew.length - pending.length} of ${crew.length} workers inducted`}
                  right={
                    <span className="flex flex-wrap items-center gap-2">
                      {pending.length > 0 ? <Pill tone="owed">{pending.length} to induct</Pill> : <Pill tone="ok">All inducted</Pill>}
                      <ExportButtons
                        name={`site-induction-register-${p.name}`}
                        build={() => inductionRegister({ projectId: p.id, projectName: p.name, workers: s.workers, records: s.inductions, induction: s.siteInductions?.find((x) => x.projectId === p.id), today })}
                      />
                    </span>
                  }
                />
                <div className="grid gap-0 lg:grid-cols-2 lg:divide-x lg:divide-line">
                  <div className="p-5">
                    <InductionSummary projectId={p.id} />
                  </div>

                  <div>
                    {pending.length > 0 && (
                      <div className="border-b border-line p-5">
                        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">Waiting for induction</p>
                        <ul className="space-y-2">
                          {pending.map((w, i) => {
                            const why = WHY[workerInductionState(s, w.id, p.id, today)];
                            return (
                              <li key={w.id} className="flex flex-wrap items-center gap-3">
                                <Avatar
                                  initials={w.name
                                    .split(" ")
                                    .map((x) => x[0])
                                    .join("")}
                                  tone={(i % 3) as 0 | 1 | 2}
                                />
                                <span className="min-w-0 flex-1">
                                  <span className="block truncate text-sm font-semibold">{w.name}</span>
                                  <span className="block truncate text-xs text-ink-soft">
                                    {w.role}
                                    {why && ` · ${why}`}
                                  </span>
                                </span>
                                <CopyLink url={inductionLink(origin, p.id, w.id)} className={`${btnLight} !px-3 !py-1.5 text-xs`} />
                                {canRun && (
                                  <Link href={`/dashboard/inductions/${p.id}/run/${w.id}`} className={`${btnDark} !px-3 !py-1.5 text-xs`}>
                                    Induct
                                  </Link>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                      </div>
                    )}
                    <div className="p-5">
                      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">Signed records</p>
                      {records.length === 0 ? (
                        <p className="text-sm text-ink-soft">No inductions recorded yet.</p>
                      ) : (
                        <ul className="divide-y divide-line">
                          {records.map((r) => (
                            <li key={r.id} className="flex items-center gap-3 py-2 text-sm">
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold">{s.workers.find((w) => w.id === r.workerId)?.name ?? "Unknown"}</span>
                                <span className="block truncate text-xs text-ink-soft">
                                  {fmtDate(r.date)} · {r.mode === "self" ? "on their own phone" : `by ${r.by}`}
                                  {r.version ? ` · version ${r.version}` : ""}
                                  {r.score !== undefined ? ` · ${r.score}%` : ""} · signed as {r.signedAs}
                                </span>
                              </span>
                              <Pill tone="ok">{r.topics} topics</Pill>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
