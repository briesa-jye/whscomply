"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useMemo, useState } from "react";
import { CloseProjectModal } from "@/components/app/CloseProjectModal";
import { useStore } from "@/components/app/DemoStore";
import { Modal } from "@/components/app/Modal";
import { SectionFields } from "@/components/app/ProjectFields";
import { SectionView } from "@/components/app/ProjectView";
import { SiteAccess } from "@/components/app/SiteAccess";
import { Icon } from "@/components/Icons";
import { btnDark, btnLight, Card, CardHead, EmptyState, PageHeading, Pill, Progress, Stat, TabBar } from "@/components/app/ui";
import { daysUntil, type Project } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { checks, completeness, draftFrom, fullAddress, projectPatch, SECTIONS, stepProblems, type ProjectDraft, type SectionId } from "@/lib/projects";

const TABS = ["Overview", "Site access"] as const;

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [editing, setEditing] = useState<SectionId | null>(null);
  const [closing, setClosing] = useState(false);
  const p = s.projects.find((x) => x.id === id);
  const list = useMemo(() => (p ? checks(p, todayISO()) : []), [p]);

  if (!s.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading project</p>;
  if (!p)
    return (
      <Card>
        <EmptyState title="This project was not found." body="It may have been removed." />
        <p className="px-5 pb-5 text-center text-sm">
          <Link href="/dashboard/projects" className="font-semibold underline">
            Back to projects
          </Link>
        </p>
      </Card>
    );

  const closed = !!p.closedAt;
  const score = completeness(list);
  const missing = list.filter((c) => !c.done);
  const crew = s.workers.filter((w) => w.projects.includes(p.id));
  const subs = s.subs.filter((x) => x.projects.includes(p.id));
  const swms = s.swms.filter((x) => x.projectId === p.id && x.status === "Active");
  const owed = swms.reduce((n, x) => n + x.required.filter((w) => !x.signed.includes(w)).length, 0);
  const openActions = s.actions.filter((a) => a.projectId === p.id && a.status === "Open").length;
  const openIncidents = s.incidents.filter((i) => i.projectId === p.id && i.status !== "Closed").length;
  const d = p.details;
  const day = daysUntil(p.start);
  const end = d?.plannedEnd ? daysUntil(d.plannedEnd) : null;

  const linked: [string, number, string][] = [
    ["SWMS", s.swms.filter((x) => x.projectId === p.id).length, "/dashboard/swms"],
    ["Risks", s.risks.filter((x) => x.projectId === p.id).length, "/dashboard/risks"],
    ["Inspections", s.inspections.filter((x) => x.projectId === p.id).length, "/dashboard/inspections"],
    ["Incidents", s.incidents.filter((x) => x.projectId === p.id).length, "/dashboard/incidents"],
    ["Permits to work", s.permits.filter((x) => x.projectId === p.id).length, "/dashboard/permits"],
    ["Plant", s.plant.filter((x) => x.projectId === p.id).length, "/dashboard/plant"],
    ["Chemicals", s.chemicals.filter((x) => x.projectId === p.id).length, "/dashboard/chemicals"],
    ["Defects", s.defects.filter((x) => x.projectId === p.id).length, "/dashboard/defects"],
    ["Workers", crew.length, "/dashboard/people"],
    ["Subcontractors", subs.length, "/dashboard/subcontractors"],
    ["Actions", s.actions.filter((x) => x.projectId === p.id).length, "/dashboard/actions"],
    ["Site diary", s.diaries.filter((x) => x.projectId === p.id).length, "/dashboard/diary"],
  ];

  return (
    <>
      <Link href="/dashboard/projects" className="mb-3 inline-block text-xs font-semibold underline">
        All projects
      </Link>
      <PageHeading
        title={p.name}
        sub={`${fullAddress(p)}${closed ? ". Closed and stored: read-only." : ""}`}
        actions={
          <>
            <Pill tone={closed ? "neutral" : p.status === "Live" ? "owed" : "neutral"}>{closed ? "Archived" : p.status}</Pill>
            {d?.number && <Pill>{d.number}</Pill>}
            {!closed && (
              <button type="button" onClick={() => s.setProject(s.projectId === p.id ? "all" : p.id)} className={btnLight}>
                {s.projectId === p.id ? "Showing this project" : "Switch to this project"}
              </button>
            )}
            {!closed && (
              <button type="button" onClick={() => setClosing(true)} className={btnLight}>
                Close project
              </button>
            )}
            {closed && (
              <button
                type="button"
                onClick={() => {
                  if (window.confirm(`Reopen ${p.name}? It returns to your active projects.`)) s.reopenProject(p.id);
                }}
                className={btnDark}
              >
                Reopen
              </button>
            )}
          </>
        }
      />

      <TabBar label="Project" value={tab} options={[...TABS]} onChange={setTab} />

      {tab === "Site access" ? (
        <SiteAccess project={p} readOnly={closed} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <Stat label="On site now" value={String(p.onSite.length)} note={`${crew.length} workers assigned`} />
            <Stat label="SWMS signatures owed" value={String(owed)} note={owed ? "Work cannot start until signed" : "All signed"} tone={owed ? "owed" : undefined} />
            <Stat label="Open actions" value={String(openActions)} note={`${openIncidents} open incident${openIncidents === 1 ? "" : "s"}`} tone={openIncidents ? "owed" : undefined} />
            <Stat
              label={day > 0 ? "Starts in" : "Day"}
              value={String(day > 0 ? day : -day)}
              note={end === null ? "No completion date set" : end >= 0 ? `${end} days to planned completion` : `${-end} days past planned completion`}
              tone={end !== null && end < 0 && !closed ? "owed" : undefined}
            />
          </div>

          <Card className="mt-6">
            <CardHead
              title="Project file"
              sub={`${score.done} of ${score.total} items on record`}
              right={<span className="font-display text-2xl font-extrabold tabular-nums">{score.pct}%</span>}
            />
            <div className="p-5">
              <Progress pct={score.pct} />
              {missing.length === 0 ? (
                <p className="mt-3 flex items-center gap-2 text-sm">
                  <Icon name="check" className="h-4 w-4" /> Everything on the checklist is recorded.
                </p>
              ) : (
                <details className="mt-3 text-sm" open={score.pct < 50}>
                  <summary className="cursor-pointer font-semibold">{missing.length} still to add</summary>
                  <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                    {missing.map((c) => (
                      <li key={c.id} className="flex items-start justify-between gap-3 rounded-lg bg-tint/60 px-3 py-2">
                        <span>{c.label}</span>
                        {!closed && (
                          <button type="button" onClick={() => setEditing(c.section)} className="shrink-0 text-xs font-semibold underline">
                            Add
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          </Card>

          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            {SECTIONS.map((sec) => (
              <Card key={sec.id} className={sec.id === "basics" || sec.id === "approvals" ? "lg:col-span-2" : ""}>
                <CardHead
                  title={sec.label}
                  sub={sec.sub}
                  right={
                    !closed && (
                      <button type="button" onClick={() => setEditing(sec.id)} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                        <Icon name="pencil" className="h-3.5 w-3.5" /> Edit
                      </button>
                    )
                  }
                />
                <SectionView id={sec.id} p={p} warnDays={s.settings.warnDays} />
              </Card>
            ))}
          </div>

          <Card className="mt-6">
            <CardHead title="Records on this project" sub="Open any of them with this project selected" />
            <ul className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
              {linked.map(([label, n, href]) => (
                <li key={label} className="sm:border-b sm:border-line">
                  <Link href={href} onClick={() => s.setProject(p.id)} className="flex items-center justify-between gap-3 px-5 py-3 text-sm hover:bg-tint/50">
                    <span>{label}</span>
                    <span className="font-semibold tabular-nums">{n}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {closed && p.closeNote && <p className="mt-4 text-sm text-ink-soft">Closing note: {p.closeNote}</p>}
          {closed && <p className="mt-1 text-xs text-ink-soft">Closed {fmtDate(p.closedAt!)}.</p>}
        </>
      )}

      {editing && <EditSection project={p} section={editing} onClose={() => setEditing(null)} />}
      {closing && <CloseProjectModal projectId={p.id} onClose={() => setClosing(false)} />}
    </>
  );
}

/** Edit one section. The whole project is held in the form, so nothing in the other sections is touched. */
function EditSection({ project, section, onClose }: { project: Project; section: SectionId; onClose: () => void }) {
  const s = useStore();
  const [d, setD] = useState<ProjectDraft>(() => draftFrom(project, todayISO()));
  const [problems, setProblems] = useState<string[]>([]);
  const set: <K extends keyof ProjectDraft>(k: K, v: ProjectDraft[K]) => void = (k, v) => setD((x) => ({ ...x, [k]: v }));
  const meta = SECTIONS.find((x) => x.id === section)!;

  return (
    <Modal title={`Edit ${meta.label.toLowerCase()}`} sub={project.name} onClose={onClose} wide>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          const p = stepProblems(section, d);
          if (p.length) return setProblems(p);
          s.updateProject(project.id, projectPatch(d), `the ${meta.label.toLowerCase()} of ${project.name}`);
          onClose();
        }}
      >
        <div className="max-h-[65dvh] overflow-y-auto pr-1" data-lenis-prevent>
          <SectionFields id={section} d={d} set={set} />
        </div>
        {problems.length > 0 && (
          <ul role="alert" className="mt-4 list-disc rounded-xl border border-accent bg-accent/10 py-3 pl-8 pr-4 text-sm">
            {problems.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex justify-end gap-2">
          <button type="button" onClick={onClose} className={btnLight}>
            Cancel
          </button>
          <button type="submit" className={btnDark}>
            Save changes
          </button>
        </div>
      </form>
    </Modal>
  );
}
