"use client";

import Link from "next/link";
import { useState } from "react";
import { useScope } from "@/components/app/DemoStore";
import { InductModal } from "@/components/app/InductModal";
import {
  Avatar,
  btnDark,
  Card,
  CardHead,
  EmptyState,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import type { Project, Worker } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { hasUnpublishedChanges, latestVersion } from "@/lib/induction";
import { canBuildInductions } from "@/lib/roles";

export default function InductionsPage() {
  const s = useScope();
  const [target, setTarget] = useState<{ p: Project; w: Worker } | null>(null);

  return (
    <>
      <PageHeading
        title="Inductions"
        sub="Every worker is inducted to each site before they sign on. Set what the induction covers, then record each worker's signed acknowledgement."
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
            const records = s.inductions
              .filter((r) => r.projectId === p.id)
              .sort((a, b) => b.date.localeCompare(a.date));
            return (
              <Card key={p.id}>
                <CardHead
                  title={p.name}
                  sub={`${crew.length - pending.length} of ${crew.length} workers inducted`}
                  right={
                    pending.length > 0 ? (
                      <Pill tone="owed">{pending.length} to induct</Pill>
                    ) : (
                      <Pill tone="ok">All inducted</Pill>
                    )
                  }
                />
                <div className="grid gap-0 lg:grid-cols-2 lg:divide-x lg:divide-line">
                  <div className="p-5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <p className="font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                        Induction content
                      </p>
                      <Link
                        href={`/dashboard/inductions/${p.id}`}
                        className="text-xs font-semibold underline"
                      >
                        {canBuildInductions(s) ? "Build or edit" : "View"}
                      </Link>
                    </div>
                    {(() => {
                      const si = s.siteInductions?.find((x) => x.projectId === p.id);
                      const live = si ? latestVersion(si) : undefined;
                      if (!si) return null;
                      return (
                        <p className="mb-3 flex flex-wrap items-center gap-2 text-xs text-ink-soft">
                          {live ? <Pill tone="ok">Version {live.version} live</Pill> : <Pill tone="owed">Not published</Pill>}
                          {hasUnpublishedChanges(si) && live && <Pill tone="owed">Draft has changes</Pill>}
                          <span>
                            {(live?.content ?? si.draft).slides.length} slides, {(live?.content ?? si.draft).questions.length} questions
                          </span>
                        </p>
                      );
                    })()}
                    <ol className="space-y-1.5 text-sm">
                      {p.inductionTopics.map((t, i) => (
                        <li key={`${i}-${t}`} className="flex items-start gap-2">
                          <span className="w-5 shrink-0 font-mono text-xs text-ink-soft">
                            {i + 1}
                          </span>
                          <span className="flex-1">{t}</span>
                        </li>
                      ))}
                    </ol>
                  </div>

                  <div>
                    {pending.length > 0 && (
                      <div className="border-b border-line p-5">
                        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                          Waiting for induction
                        </p>
                        <ul className="space-y-2">
                          {pending.map((w, i) => (
                            <li key={w.id} className="flex items-center gap-3">
                              <Avatar
                                initials={w.name
                                  .split(" ")
                                  .map((x) => x[0])
                                  .join("")}
                                tone={(i % 3) as 0 | 1 | 2}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold">
                                  {w.name}
                                </span>
                                <span className="block truncate text-xs text-ink-soft">
                                  {w.role}
                                </span>
                              </span>
                              <button
                                type="button"
                                onClick={() => setTarget({ p, w })}
                                className={`${btnDark} !px-3 !py-1.5 text-xs`}
                              >
                                Induct
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    <div className="p-5">
                      <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                        Signed records
                      </p>
                      {records.length === 0 ? (
                        <p className="text-sm text-ink-soft">
                          No inductions recorded yet.
                        </p>
                      ) : (
                        <ul className="divide-y divide-line">
                          {records.map((r) => (
                            <li
                              key={r.id}
                              className="flex items-center gap-3 py-2 text-sm"
                            >
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-semibold">
                                  {s.workers.find((w) => w.id === r.workerId)
                                    ?.name ?? "Unknown"}
                                </span>
                                <span className="block truncate text-xs text-ink-soft">
                                  {fmtDate(r.date)} · by {r.by} · signed as{" "}
                                  {r.signedAs}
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
      {target && (
        <InductModal
          project={target.p}
          worker={target.w}
          onClose={() => setTarget(null)}
        />
      )}
    </>
  );
}
