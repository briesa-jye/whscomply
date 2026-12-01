"use client";

import Link from "next/link";
import { useState } from "react";
import { CloseProjectModal } from "@/components/app/CloseProjectModal";
import { Icon } from "@/components/Icons";
import { ALL, useScope } from "@/components/app/DemoStore";
import {
  btnDark,
  btnLight,
  Card,
  EmptyState,
  PageHeading,
  Pill,
  Progress,
} from "@/components/app/ui";
import { daysUntil, expiryOf } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { checks, completeness, fullAddress } from "@/lib/projects";

export default function ProjectsPage() {
  const s = useScope();
  const [closing, setClosing] = useState<string | null>(null);
  const active = s.projects.filter((p) => !p.closedAt);
  const archived = s.projects.filter((p) => p.closedAt);

  return (
    <>
      <PageHeading
        title="Projects"
        sub="Every record belongs to a project. Switch between them from the top bar, or manage the gate list here."
        actions={
          <Link href="/dashboard/projects/new" className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> New project
          </Link>
        }
      />

      {active.length === 0 ? (
        <Card>
          <EmptyState
            title={archived.length ? "No active projects." : "No projects yet."}
            body="Create one to start recording SWMS, inductions and inspections."
          />
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {active.map((p) => {
            const crew = s.workers.filter((w) => w.projects.includes(p.id));
            const swms = s.swms.filter(
              (x) => x.projectId === p.id && x.status === "Active",
            );
            const owed = swms.reduce(
              (n, x) =>
                n + x.required.filter((w) => !x.signed.includes(w)).length,
              0,
            );
            const open = s.actions.filter(
              (a) => a.projectId === p.id && a.status === "Open",
            ).length;
            const lapsed = crew.filter((w) =>
              w.tickets.some((t) => expiryOf(t.expires, 0) === "expired"),
            ).length;
            const visitorsOn = s.visitors.filter(
              (v) => v.projectId === p.id && !v.outAt,
            ).length;
            const awaiting = crew.filter(
              (w) => !w.inducted.includes(p.id),
            ).length;
            const requestsOpen = s.siteRequests.filter(
              (r) => r.projectId === p.id && r.status === "Pending",
            ).length;
            const selected = s.projectId === p.id;
            return (
              <Card key={p.id} className={selected ? "ring-2 ring-accent" : ""}>
                <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-lg font-extrabold tracking-tight">
                      <Link
                        href={`/dashboard/projects/${p.id}`}
                        className="hover:underline"
                      >
                        {p.name}
                      </Link>
                    </h2>
                    <p className="truncate text-xs text-ink-soft">
                      {p.details?.number ? `${p.details.number} · ` : ""}
                      {fullAddress(p)}
                    </p>
                  </div>
                  <Pill tone={p.status === "Live" ? "owed" : "neutral"}>
                    {p.status}
                  </Pill>
                </div>
                <dl className="grid grid-cols-3 divide-x divide-line border-b border-line text-center">
                  {[
                    ["On site", p.onSite.length],
                    ["SWMS owed", owed],
                    ["Open actions", open],
                  ].map(([k, v]) => (
                    <div key={k} className="px-2 py-3">
                      <dt className="text-[11px] text-ink-soft">{k}</dt>
                      <dd className="font-display text-xl font-extrabold tabular-nums">
                        {v}
                      </dd>
                    </div>
                  ))}
                </dl>
                <p className="px-5 pt-3 text-xs text-ink-soft">
                  {p.client} · {p.stage} · started {fmtDate(p.start)} · manager{" "}
                  {p.manager}
                </p>
                {(() => {
                  const sc = completeness(checks(p, todayISO()));
                  return (
                    <div className="px-5 pt-3">
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="text-ink-soft">Project file</span>
                        <span className="font-semibold tabular-nums">{sc.pct}% complete</span>
                      </div>
                      <Progress pct={sc.pct} />
                    </div>
                  );
                })()}
                {lapsed > 0 && (
                  <p className="mx-5 mt-3 rounded-lg bg-accent/15 px-3 py-2 text-xs font-medium">
                    {lapsed} worker{lapsed === 1 ? "" : "s"} with an expired
                    ticket on this project.
                  </p>
                )}

                <div className="px-5 pt-4">
                  <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                    Locations
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {p.locations.map((l) => (
                      <span
                        key={l}
                        className="inline-flex items-center gap-1 rounded-full bg-tint px-2.5 py-1 text-xs font-medium"
                      >
                        {l}
                        <button
                          type="button"
                          aria-label={`Remove ${l}`}
                          onClick={() =>
                            s.updateProject(p.id, {
                              locations: p.locations.filter((x) => x !== l),
                            })
                          }
                          className="text-ink-soft hover:text-ink"
                        >
                          <Icon name="close" className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const f = e.currentTarget;
                        const v = String(
                          new FormData(f).get("loc") ?? "",
                        ).trim();
                        if (v && !p.locations.includes(v))
                          s.updateProject(p.id, {
                            locations: [...p.locations, v],
                          });
                        f.reset();
                      }}
                    >
                      <input
                        name="loc"
                        aria-label={`Add a location to ${p.name}`}
                        placeholder="Add level or area"
                        className="w-32 rounded-full border border-dashed border-ink-soft/50 bg-transparent px-3 py-1 text-xs"
                      />
                    </form>
                  </div>
                </div>

                <div className="px-5 pb-4 pt-4">
                  <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                    Site access
                  </p>
                  <p className="text-sm text-ink-soft">
                    {p.onSite.length} worker{p.onSite.length === 1 ? "" : "s"} and{" "}
                    {visitorsOn} visitor{visitorsOn === 1 ? "" : "s"} on site
                    {awaiting > 0 && ` · ${awaiting} awaiting induction`}
                    {requestsOpen > 0 &&
                      ` · ${requestsOpen} access request${requestsOpen === 1 ? "" : "s"} to review`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Link
                      href={`/dashboard/projects/${p.id}`}
                      className={`${btnDark} !px-3 !py-1.5 text-xs`}
                    >
                      Open project
                    </Link>
                    <Link
                      href={`/dashboard/projects/${p.id}`}
                      className={`${btnLight} !px-3 !py-1.5 text-xs`}
                    >
                      Manage site access
                    </Link>
                  </div>
                </div>
                                <div className="flex items-center justify-between border-t border-line bg-bg px-5 py-3">
                  <button
                    type="button"
                    onClick={() => s.setProject(selected ? ALL : p.id)}
                    className="text-xs font-semibold underline"
                  >
                    {selected
                      ? "Showing this project. Show all"
                      : "Switch to this project"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setClosing(p.id)}
                    className="text-xs font-semibold underline"
                  >
                    Close project
                  </button>
                  <span className="text-xs text-ink-soft">
                    {daysUntil(p.start) > 0
                      ? `Starts in ${daysUntil(p.start)} days`
                      : `Day ${-daysUntil(p.start)}`}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {archived.length > 0 && (
        <section className="mt-10">
          <h2 className="font-display text-xl font-extrabold tracking-tight">Archived projects</h2>
          <p className="mb-4 text-sm text-ink-soft">
            Finished and stored. Read-only history: every record stays, and the audit log is kept.
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {archived.map((p) => {
              const swms = s.swms.filter((x) => x.projectId === p.id).length;
              const inc = s.incidents.filter((x) => x.projectId === p.id).length;
              const insp = s.inspections.filter((x) => x.projectId === p.id).length;
              const subsDone = s.invites.filter((i) => i.projectId === p.id && i.status === "Finished");
              return (
                <Card key={p.id}>
                  <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                    <div className="min-w-0">
                      <h3 className="truncate font-display text-lg font-extrabold tracking-tight">{p.name}</h3>
                      <p className="text-xs text-ink-soft">
                        {p.client} · {fmtDate(p.start)} to {fmtDate(p.closedAt!)}
                      </p>
                    </div>
                    <Pill>Archived</Pill>
                  </div>
                  <dl className="grid grid-cols-4 divide-x divide-line border-b border-line text-center">
                    {[
                      ["SWMS", swms],
                      ["Inspections", insp],
                      ["Incidents", inc],
                      ["Subcontractors", subsDone.length],
                    ].map(([k, v]) => (
                      <div key={k} className="px-1 py-3">
                        <dt className="text-[11px] text-ink-soft">{k}</dt>
                        <dd className="font-display text-xl font-extrabold tabular-nums">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  {p.closeNote && <p className="px-5 pt-3 text-sm text-ink-soft">{p.closeNote}</p>}
                  {subsDone.length > 0 && (
                    <p className="px-5 pt-3 text-xs text-ink-soft">
                      Subcontractors: {subsDone.map((i) => s.subs.find((x) => x.id === i.subId)?.name).filter(Boolean).join(", ")}
                    </p>
                  )}
                  <div className="flex items-center justify-between gap-3 px-5 py-4">
                    <Link
                      href="/dashboard/audit"
                      onClick={() => s.setProject(p.id)}
                      className="text-xs font-semibold underline"
                    >
                      View its records
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Reopen ${p.name}? It returns to your active projects. Subcontractors stay marked as finished and need inviting again.`))
                          s.reopenProject(p.id);
                      }}
                      className={`${btnLight} !px-3 !py-1.5 text-xs`}
                    >
                      Reopen
                    </button>
                  </div>
                </Card>
              );
            })}
          </div>
        </section>
      )}

      {closing && <CloseProjectModal projectId={closing} onClose={() => setClosing(null)} />}
    </>
  );
}
