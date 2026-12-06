import {
  chemicalSds,
  daysUntil,
  expiryOf,
  rating,
  type Project,
  type RiskLevel,
  type Subcontractor,
  type Worker,
} from "@/lib/data";
import { todayISO } from "@/lib/format";
import type { Scope } from "./DemoStore";

export type ExpiryRow = {
  id: string;
  who: string;
  what: string;
  date: string;
  d: number;
};

/** Worker tickets and subcontractor documents that have expired or expire within `days`, soonest first. */
export function expiringSoon(
  workers: Worker[],
  subs: Subcontractor[],
  days = 60,
): ExpiryRow[] {
  const rows: ExpiryRow[] = [];
  for (const w of workers)
    for (const t of w.tickets) {
      const e = expiryOf(t.expires, days);
      if ((e === "soon" || e === "expired") && t.expires)
        rows.push({
          id: t.id,
          who: w.name,
          what: t.kind,
          date: t.expires,
          d: daysUntil(t.expires),
        });
    }
  for (const sub of subs)
    for (const d of sub.docs) {
      const e = expiryOf(d.expires, days);
      if ((e === "soon" || e === "expired") && d.expires)
        rows.push({
          id: d.id,
          who: sub.name,
          what: d.kind,
          date: d.expires,
          d: daysUntil(d.expires),
        });
    }
  return rows.sort((a, b) => a.d - b.d);
}

const LEVELS: RiskLevel[] = ["Extreme", "High", "Medium", "Low"];

/**
 * The numbers one project's dashboard and the projects list are drawn from. `sc` must be the
 * store narrowed to this project (`useScope(project.id)` or `scopeOf`).
 */
export function projectSummary(sc: Scope, p: Project) {
  const crewOnSite = p.onSite.length;
  const visitorsOn = sc.visitorsIn.filter((v) => !v.outAt).length;
  const awaitingInduction = sc.workersIn.filter(
    (w) => !w.inducted.includes(p.id),
  ).length;

  const swmsActive = sc.swmsIn.filter((x) => x.status === "Active");
  const swmsDraft = sc.swmsIn.filter((x) => x.status === "Draft").length;
  const unsigned = swmsActive.reduce(
    (n, x) => n + x.required.filter((w) => !x.signed.includes(w)).length,
    0,
  );

  const expiring = expiringSoon(sc.workersIn, sc.subsIn);
  const lapsed = sc.workersIn.filter((w) =>
    w.tickets.some((t) => expiryOf(t.expires, 0) === "expired"),
  ).length;

  const openActions = sc.actionsIn.filter((a) => a.status === "Open");
  const overdueActions = openActions.filter((a) => daysUntil(a.due) < 0).length;
  const incidentsOpen = sc.incidentsIn.filter(
    (i) => i.status !== "Closed",
  ).length;

  const risk: Record<RiskLevel, number> = {
    Extreme: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  };
  for (const r of sc.risksIn)
    if (r.status !== "Closed") risk[rating(r.resL, r.resC)]++;
  const riskOpen = LEVELS.reduce((n, l) => n + risk[l], 0);

  const permitsLive = sc.permitsIn.filter((x) => x.status === "Approved").length;
  const permitsRequested = sc.permitsIn.filter(
    (x) => x.status === "Requested",
  ).length;

  const plantIn = sc.plantIn.filter((x) => x.status === "In service").length;
  const plantOut = sc.plantIn.filter(
    (x) => x.status === "Out of service",
  ).length;
  const plantWaiting = sc.plantIn.filter(
    (x) => x.onboarding?.status === "Submitted",
  ).length;

  const chemUse = sc.chemicalsIn.filter((c) => c.status === "In use");
  const chemAttention = chemUse.filter((c) => chemicalSds(c) !== "ok").length;
  const chemDg = chemUse.filter((c) => c.dg?.dg === true).length;
  const chemSilica = chemUse.filter((c) => c.dg?.silica?.contains === true).length;
  const chemWaiting = sc.chemicalsPendingIn.filter(
    (c) => c.onboarding?.status === "Submitted",
  ).length;

  const pendingInvites = sc.invites.filter(
    (i) => i.projectId === p.id && i.status === "Pending",
  ).length;
  const siteOnboardingsWaiting = sc.siteOnboardings.filter(
    (o) => o.projectId === p.id && o.status === "Submitted",
  ).length;
  const accessRequests = sc.siteRequests.filter(
    (r) => r.projectId === p.id && r.status === "Pending",
  ).length;

  const defectsOpen = sc.defectsIn.filter((d) => d.status !== "Closed").length;
  const rfisOpen = sc.rfisIn.filter((r) => r.status === "Open").length;

  const today = todayISO();
  const tasks = sc.tasksIn;
  const progress = tasks.length
    ? Math.round(tasks.reduce((n, t) => n + t.progress, 0) / tasks.length)
    : null;
  const lateTasks = tasks.filter(
    (t) => t.end < today && t.progress < 100,
  ).length;

  const lastInspection = sc.inspectionsIn
    .map((i) => i.date)
    .sort()
    .at(-1);

  const day = daysUntil(p.start);

  return {
    crewOnSite,
    visitorsOn,
    awaitingInduction,
    swmsActive: swmsActive.length,
    swmsDraft,
    unsigned,
    expiring,
    lapsed,
    openActions: openActions.length,
    overdueActions,
    incidentsOpen,
    risk,
    riskOpen,
    permitsLive,
    permitsRequested,
    plantIn,
    plantOut,
    plantWaiting,
    plantTotal: sc.plantIn.length,
    chemInUse: chemUse.length,
    chemAttention,
    chemDg,
    chemSilica,
    chemWaiting,
    subs: sc.subsIn.length,
    pendingInvites,
    siteOnboardingsWaiting,
    accessRequests,
    defectsOpen,
    rfisOpen,
    progress,
    taskCount: tasks.length,
    lateTasks,
    inspections: sc.inspectionsIn.length,
    lastInspection,
    /** days since the project started, or null before it starts */
    dayNumber: day > 0 ? null : -day,
    startsIn: day > 0 ? day : null,
  };
}

export type ProjectSummary = ReturnType<typeof projectSummary>;
export { LEVELS as RISK_LEVELS };
