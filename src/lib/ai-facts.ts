/**
 * The facts the AI writers are given. Everything here is read from the records already in WHSCOMPLY, so the
 * AI only phrases what happened and never has to guess. Pure functions over plain arrays.
 */

import type { Defect, DiaryEntry, GateEvent, Incident, Inspection, ProgTask, Project, Rfi, SitePhoto, Subcontractor, Worker } from "./data";
import { addDaysTo } from "./reports";

export type Records = {
  projects: Project[];
  tasks: ProgTask[];
  workers: Worker[];
  subs: Subcontractor[];
  gateLog: GateEvent[];
  sitePhotos: SitePhoto[];
  incidents: Incident[];
  inspections: Inspection[];
  defects: Defect[];
  rfis: Rfi[];
  diaries: DiaryEntry[];
};

const day = (at: string) => at.slice(0, 10);

/** Who signed on to a project on a day, with their company. */
export function attendance(r: Pick<Records, "gateLog" | "workers" | "subs">, projectId: string, date: string) {
  const ids = [...new Set(r.gateLog.filter((e) => e.projectId === projectId && e.kind === "on" && day(e.at) === date).map((e) => e.workerId))];
  const byCompany = new Map<string, string[]>();
  for (const id of ids) {
    const w = r.workers.find((x) => x.id === id);
    if (!w) continue;
    const company = w.company === "own" ? "Own crew" : (r.subs.find((s) => s.id === w.company)?.name ?? "Other");
    byCompany.set(company, [...(byCompany.get(company) ?? []), w.name]);
  }
  return { count: ids.length, byCompany: Object.fromEntries(byCompany) };
}

/** What the diary writer is told about one day on one project. */
export function diaryFacts(r: Records, projectId: string, date: string, weather: string, notes: string) {
  const p = r.projects.find((x) => x.id === projectId);
  return {
    project: p?.name ?? "",
    date,
    weather,
    onSite: attendance(r, projectId, date),
    tasksRunning: r.tasks
      .filter((t) => t.projectId === projectId && t.start <= date && t.end >= date && t.progress < 100)
      .map((t) => ({ task: t.name, by: t.assignee ?? t.trade, progress: `${t.progress}%` })),
    tasksFinishedToday: r.tasks.filter((t) => t.projectId === projectId && t.end === date && t.progress >= 100).map((t) => t.name),
    photos: r.sitePhotos.filter((x) => x.projectId === projectId && day(x.at) === date).map((x) => ({ tag: x.tag, where: x.location, caption: x.caption })),
    incidents: r.incidents.filter((i) => i.projectId === projectId && i.date === date).map((i) => ({ type: i.type, title: i.title, severity: i.severity })),
    inspections: r.inspections.filter((i) => i.projectId === projectId && i.date === date).map((i) => ({ title: i.title, failed: i.items.filter((x) => x.result === "fail").length })),
    notesFromTheForeman: notes,
  };
}

/** What the client report writer is told about a project over a period. */
export function clientFacts(r: Records, projectId: string, from: string, to: string, notes: string) {
  const p = r.projects.find((x) => x.id === projectId);
  const inRange = (d: string) => d >= from && d <= to;
  const mine = r.tasks.filter((t) => t.projectId === projectId);
  const overall = mine.length ? Math.round(mine.reduce((a, t) => a + t.progress, 0) / mine.length) : 0;
  const week = addDaysTo(to, 14);
  return {
    project: p?.name ?? "",
    client: p?.client ?? "",
    stage: p?.stage ?? "",
    period: { from, to },
    overallProgress: `${overall}%`,
    finishedInPeriod: mine.filter((t) => t.progress >= 100 && inRange(t.end)).map((t) => t.name),
    underway: mine.filter((t) => t.progress < 100 && t.start <= to && t.end >= from).map((t) => ({ task: t.name, by: t.assignee ?? t.trade, progress: `${t.progress}%`, due: t.end })),
    comingUp: mine.filter((t) => t.progress < 100 && t.start > to && t.start <= week).map((t) => ({ task: t.name, starts: t.start })),
    lateTasks: mine.filter((t) => t.progress < 100 && t.end < to).map((t) => ({ task: t.name, was_due: t.end })),
    safety: {
      incidentsInPeriod: r.incidents.filter((i) => i.projectId === projectId && inRange(i.date)).map((i) => ({ type: i.type, severity: i.severity })),
      inspectionsDone: r.inspections.filter((i) => i.projectId === projectId && inRange(i.date) && i.status === "Complete").length,
    },
    quality: {
      openDefects: r.defects.filter((d) => d.projectId === projectId && d.status !== "Closed").length,
      defectsRaised: r.defects.filter((d) => d.projectId === projectId && inRange(d.raised)).length,
    },
    openRfis: r.rfis.filter((x) => x.projectId === projectId && x.status === "Open").map((x) => ({ subject: x.subject, due: x.due })),
    siteDiary: r.diaries.filter((d) => d.projectId === projectId && inRange(d.date)).map((d) => ({ date: d.date, weather: d.weather, summary: d.summary, delays: d.delays })),
    photosTaken: r.sitePhotos.filter((x) => x.projectId === projectId && inRange(day(x.at))).length,
    notesFromTheBuilder: notes,
  };
}
