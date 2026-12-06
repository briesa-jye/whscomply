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

/* ---------- pending approvals ---------- */

export type Approval = {
  id: string;
  kind: string;
  title: string;
  detail: string;
  /** where to decide it. Missing means it is decided on the project's Site access tab. */
  href?: string;
};

/** Everything on this project waiting for the builder to approve or decline. */
export function projectApprovals(sc: Scope, p: Project): Approval[] {
  const out: Approval[] = [];
  const sub = (id: string) =>
    sc.subs.find((x) => x.id === id)?.name ?? "A subcontractor";
  const worker = (id: string) =>
    sc.workers.find((x) => x.id === id)?.name ?? "A worker";

  for (const x of sc.permitsIn)
    if (x.status === "Requested")
      out.push({
        id: `permit-${x.id}`,
        kind: "Permit",
        title: x.title,
        detail: `${x.kind} · requested by ${x.requestedBy}`,
        href: "/dashboard/permits",
      });
  for (const x of sc.plantIn)
    if (x.onboarding?.status === "Submitted")
      out.push({
        id: `plant-${x.id}`,
        kind: "Plant",
        title: x.name,
        detail: `Put forward by ${x.onboarding.submittedBy}`,
        href: `/dashboard/plant/onboarding/${x.id}`,
      });
  for (const x of sc.plant)
    if (x.move?.status === "Requested" && x.move.toProjectId === p.id)
      out.push({
        id: `move-${x.id}`,
        kind: "Plant move",
        title: `${x.name} coming to this site`,
        detail: `Requested by ${x.move.requestedBy}, arriving ${x.move.onSiteFrom}`,
        href: `/dashboard/plant/${x.id}`,
      });
  for (const x of sc.chemicalsPendingIn)
    if (x.onboarding?.status === "Submitted")
      out.push({
        id: `chem-${x.id}`,
        kind: "Chemical",
        title: x.name,
        detail: `Put forward by ${x.onboarding.submittedBy}`,
        href: `/dashboard/chemicals/onboarding/item/${x.id}`,
      });
  for (const o of sc.siteOnboardings)
    if (o.projectId === p.id && o.status === "Submitted")
      out.push({
        id: `onb-${o.id}`,
        kind: "Site onboarding",
        title: sub(o.subId),
        detail: `${o.swms.length} SWMS · ${o.chemicals.length} chemical${o.chemicals.length === 1 ? "" : "s"}`,
        href: `/dashboard/chemicals/onboarding/${o.id}`,
      });
  for (const r of sc.siteRequests)
    if (r.projectId === p.id && r.status === "Pending")
      out.push({
        id: `req-${r.id}`,
        kind: "Site access",
        title: worker(r.workerId),
        detail: `${sub(r.subId)} wants them on site`,
      });
  for (const i of sc.invites)
    if (i.projectId === p.id && i.finishRequested && i.status === "Accepted")
      out.push({
        id: `fin-${i.id}`,
        kind: "Finish",
        title: sub(i.subId),
        detail: "Says its work on this project is done",
        href: "/dashboard/subcontractors",
      });
  return out;
}

/* ---------- chart data ---------- */

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** The last `n` calendar months ending this month, oldest first. */
function lastMonths(n: number) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (n - 1 - i), 1);
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: MONTHS[d.getMonth()],
    };
  });
}

/** This month and the next `n - 1`. */
function nextMonths(n: number) {
  const now = new Date();
  return Array.from({ length: n }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() + i, 1);
    return {
      key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: MONTHS[d.getMonth()],
    };
  });
}

/** What the project dashboard's graphs draw. */
export function projectCharts(sc: Scope) {
  const back = lastMonths(6);
  const incidents = back.map((m) => {
    const here = sc.incidentsIn.filter((x) => x.date.slice(0, 7) === m.key);
    const lost = here.filter((x) => x.lostTime).length;
    return { label: m.label, values: { lost, other: here.length - lost } };
  });
  const inspections = back.map((m) => ({
    label: m.label,
    values: {
      done: sc.inspectionsIn.filter((x) => x.date.slice(0, 7) === m.key).length,
    },
  }));

  const open = sc.actionsIn.filter((a) => a.status === "Open");
  const dueIn = (a: (typeof open)[number]) => daysUntil(a.due);
  const actions = [
    { label: "Overdue", value: open.filter((a) => dueIn(a) < 0).length, hot: true },
    { label: "Due this week", value: open.filter((a) => dueIn(a) >= 0 && dueIn(a) <= 7).length },
    { label: "Due in 8 to 30 days", value: open.filter((a) => dueIn(a) > 7 && dueIn(a) <= 30).length },
    { label: "Due later", value: open.filter((a) => dueIn(a) > 30).length },
  ];

  const ahead = nextMonths(6);
  const rows = expiringSoon(sc.workersIn, sc.subsIn, 200);
  const expiries = [
    { label: "Past", values: { n: rows.filter((r) => r.d < 0).length } },
    ...ahead.map((m) => ({
      label: m.label,
      values: {
        n: rows.filter((r) => r.d >= 0 && r.date.slice(0, 7) === m.key).length,
      },
    })),
  ];

  const today = todayISO();
  const programme = sc.tasksIn
    .filter((t) => t.progress < 100)
    .sort((a, b) => a.end.localeCompare(b.end))
    .slice(0, 6)
    .map((t) => ({
      id: t.id,
      label: t.name,
      pct: t.progress,
      note: `${t.progress}%`,
      hot: t.end < today,
    }));

  const swms = sc.swmsIn
    .filter((x) => x.status === "Active" && x.required.length > 0)
    .map((x) => {
      const signed = x.required.filter((w) => x.signed.includes(w)).length;
      return {
        id: x.id,
        label: x.title,
        pct: Math.round((signed / x.required.length) * 100),
        note: `${signed} of ${x.required.length} signed`,
        hot: signed < x.required.length,
      };
    })
    .sort((a, b) => a.pct - b.pct)
    .slice(0, 6);

  return { incidents, inspections, actions, expiries, programme, swms };
}
