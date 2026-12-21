"use client";

import { useMemo } from "react";
import { attentionFor, type Attention } from "@/lib/attention";
import { envAttention } from "@/lib/env/attention";
import { addDay, shiftsFrom, sheetsFor, weekStart } from "@/lib/timesheets";
import { todayISO } from "@/lib/format";
import { inductionReminders } from "@/lib/induction";
import { tally } from "@/lib/tenders";
import { useScope, type Scope } from "./DemoStore";

/** earlier weeks with every shift closed that nobody has approved yet */
function pendingTimesheets(s: Scope): { week: string; count: number }[] {
  const shifts = shiftsFrom(s.gateLog);
  const thisWeek = weekStart(todayISO());
  const out: { week: string; count: number }[] = [];
  for (let k = 1; k <= 4; k++) {
    const week = addDay(thisWeek, -7 * k);
    const rows = sheetsFor(shifts, week, s.timesheets, undefined, s.all ? undefined : s.scopeId);
    const count = rows.filter((r) => !r.approval && r.open === 0).length;
    if (count) out.push({ week, count });
  }
  return out;
}

/** What needs action in one scope (a project, or all of them). Empty until the browser has loaded. */
export function attentionOfScope(s: Scope): Attention[] {
  {
    if (!s.ready) return [];
    const names = new Map(s.projects.map((p) => [p.id, p.name]));
    const people = new Map(s.workers.map((w) => [w.id, w.name]));
    const companies = new Map(s.subs.map((x) => [x.id, x.name]));
    const base = attentionFor({
      workers: s.workersIn,
      subs: s.subsIn,
      swms: s.swmsIn,
      invites: s.all
        ? s.invites
        : s.invites.filter((i) => i.projectId === s.scopeId),
      actions: s.actionsIn,
      risks: s.risksIn,
      incidents: s.incidentsIn,
      talks: s.talksIn,
      permits: s.permitsIn,
      plant: s.plantIn,
      chemicals: s.chemicalsIn,
      pendingChemicals: s.chemicalsPendingIn,
      drills: s.drillsIn,
      docs: s.docsIn,
      visitors: s.visitorsIn,
      defects: s.defectsIn,
      rfis: s.rfisIn,
      tasks: s.tasksIn,
      submittals: s.submittalsIn,
      formRuns: s.formRunsIn,
      timesheetsToApprove: pendingTimesheets(s),
      inductionReminders: inductionReminders({
        projects: s.projectsIn,
        workers: s.workersIn,
        records: s.inductions,
        inductions: s.siteInductions ?? [],
        today: todayISO(),
        warnDays: s.settings.warnDays,
      }),
      schedules: s.schedulesIn,
      inspections: s.inspections,
      onboardings: s.all
        ? s.siteOnboardings
        : s.siteOnboardings.filter((o) => o.projectId === s.scopeId),
      requests: s.all
        ? s.siteRequests
        : s.siteRequests.filter((r) => r.projectId === s.scopeId),
      warnDays: s.settings.warnDays,
      notify: s.settings.notify,
      projectName: (id) => names.get(id) ?? "Project",
      workerName: (id) => people.get(id) ?? "A worker",
      subName: (id) => companies.get(id) ?? "A subcontractor",
    });
    // prices in from trades and not yet used; jobs are not projects yet, so these show across all projects only
    const priced: Attention[] = !s.all
      ? []
      : s.tenders
          .filter((t) => !t.awardedSubId && t.invites.some((i) => i.status === "Priced"))
          .map((t) => ({ id: `tender-${t.id}`, kind: "tender", title: `${t.trade} price in`, where: t.title, due: `${tally(t).priced} of ${tally(t).asked}`, href: `/dashboard/quotes/tenders/${t.id}`, tone: "neutral", rank: 50, who: t.trade.slice(0, 2).toUpperCase() }));
    const all = priced.length ? [...base, ...priced] : base;
    if (!s.settings.modules?.environment) return all.sort((x, y) => x.rank - y.rank);
    const env = envAttention(s.env, {
      projects: s.projects,
      subs: s.subs,
      warnDays: s.settings.warnDays || 30,
      inScope: (pid) => s.all || pid === s.scopeId,
    });
    return [...all, ...env].sort((x, y) => x.rank - y.rank);
  }
}

/**
 * What needs action across the current project selection, or across the project given.
 * Empty until the browser has loaded.
 */
export function useAttention(projectId?: string): Attention[] {
  const s = useScope(projectId);
  return useMemo(() => attentionOfScope(s), [s]);
}
