import { submittalCourt } from "./submittals";
import type { Action, Defect, ProgTask, Rfi, Submittal } from "./data";

export type WorkKind = "Task" | "Defect" | "Action" | "RFI" | "Submittal";

export type WorkItem = {
  id: string;
  kind: WorkKind;
  title: string;
  /** the project, then any detail */
  where: string;
  projectId: string;
  /** yyyy-mm-dd */
  due: string;
  late: boolean;
  href: string;
};

type Data = {
  tasks: ProgTask[];
  defects: Defect[];
  actions: Action[];
  rfis: Rfi[];
  submittals: Submittal[];
  today: string;
  project: (id: string) => string;
};

/**
 * Everything given to a person, or to a company and its people, that is still to do.
 * `names` holds every name that counts as them: their own, and for a subcontractor its company, contact and crew.
 * Names are how work is assigned, so this is exactly what shows in their portal.
 */
export function workFor(names: Iterable<string>, d: Data): WorkItem[] {
  const mine = new Set([...names].map((n) => n.trim().toLowerCase()).filter(Boolean));
  const has = (n?: string) => !!n && mine.has(n.trim().toLowerCase());
  const out: WorkItem[] = [];
  for (const t of d.tasks)
    if (has(t.assignee) && t.progress < 100)
      out.push({ id: `t-${t.id}`, kind: "Task", title: t.name, where: d.project(t.projectId), projectId: t.projectId, due: t.end, late: t.end < d.today, href: "/dashboard/programme" });
  for (const x of d.defects)
    if (has(x.assignee) && x.status !== "Closed")
      out.push({ id: `d-${x.id}`, kind: "Defect", title: x.title, where: `${d.project(x.projectId)} · ${x.location}`, projectId: x.projectId, due: x.due, late: x.due < d.today, href: "/dashboard/defects" });
  for (const a of d.actions)
    if (has(a.owner) && a.status === "Open")
      out.push({ id: `a-${a.id}`, kind: "Action", title: a.title, where: d.project(a.projectId), projectId: a.projectId, due: a.due, late: a.due < d.today, href: "/dashboard/actions" });
  for (const r of d.rfis)
    if (has(r.to) && r.status === "Open")
      out.push({ id: `r-${r.id}`, kind: "RFI", title: `${r.number}: ${r.subject}`, where: d.project(r.projectId), projectId: r.projectId, due: r.due, late: r.due < d.today, href: "/dashboard/rfis" });
  for (const s of d.submittals) {
    const c = submittalCourt(s);
    if (c.side !== "none" && has(c.who))
      out.push({ id: `s-${s.id}`, kind: "Submittal", title: `${s.number}: ${s.title}`, where: `${d.project(s.projectId)} · ${c.side === "reviewer" ? "to review" : "to send or fix"}`, projectId: s.projectId, due: s.due, late: c.side === "reviewer" && s.due < d.today, href: "/dashboard/submittals" });
  }
  return out.sort((a, b) => Number(b.late) - Number(a.late) || a.due.localeCompare(b.due));
}
