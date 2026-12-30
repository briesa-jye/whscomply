/**
 * The daily check: what in a company's records needs someone today. Ordinary code, no AI, so it costs nothing and
 * never makes anything up. Pure.
 */
import { attentionFor } from "./attention";
import type { Settings } from "./data";
import { todayISO } from "./format";
import { inductionReminders } from "./induction";
import { fromRows, type Stored } from "./sync";

export type Finding = { id: string; title: string; where: string; due: string; href: string; urgent: boolean };
export type DailyCheck = { day: string; total: number; items: Finding[] };

/** The most urgent are listed; the rest are only counted. */
export const LISTED = 8;

export function dailyCheck(rows: Stored[], company: string, zone = "Australia/Sydney"): DailyCheck {
  // the app works dates out in the clock it runs in; on the server that has to be the builder's, not the data centre's.
  // Nothing here waits for anything, so no other request sees the change.
  const before = process.env.TZ;
  process.env.TZ = zone;
  try {
    return check(rows, company);
  } finally {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  }
}

function check(rows: Stored[], company: string): DailyCheck {
  const today = todayISO();
  const start = { settings: { company: { name: company, email: "" }, notify: { tickets: true, insurances: true, actions: true, incidents: true }, warnDays: 30 } };
  const ws = fromRows(start, rows).workspace as unknown as Record<string, never[]> & { settings: Settings };
  const list = (name: string): never[] => (Array.isArray(ws[name]) ? ws[name] : []);
  const settings = ws.settings;
  const named = (name: string) => new Map((list(name) as unknown as { id: string; name: string }[]).map((x) => [x.id, x.name]));
  const projects = named("projects");
  const workers = named("workers");
  const subs = named("subs");

  const all = attentionFor({
    workers: list("workers"),
    subs: list("subs"),
    swms: list("swms"),
    invites: list("invites"),
    actions: list("actions"),
    risks: list("risks"),
    incidents: list("incidents"),
    talks: list("talks"),
    permits: list("permits"),
    plant: list("plant"),
    chemicals: list("chemicals"),
    pendingChemicals: list("pendingChemicals"),
    drills: list("drills"),
    docs: list("docs"),
    visitors: list("visitors"),
    defects: list("defects"),
    rfis: list("rfis"),
    tasks: list("tasks"),
    submittals: list("submittals"),
    formRuns: list("formRuns"),
    schedules: list("schedules"),
    inspections: list("inspections"),
    requests: list("requests"),
    onboardings: list("onboardings"),
    inductionReminders: inductionReminders({ projects: list("projects"), workers: list("workers"), records: list("inductions"), inductions: list("siteInductions"), today, warnDays: settings.warnDays }),
    warnDays: settings.warnDays,
    notify: settings.notify,
    projectName: (id) => projects.get(id) ?? "a project",
    workerName: (id) => workers.get(id) ?? "A worker",
    subName: (id) => subs.get(id) ?? "A subcontractor",
  }).sort((a, b) => a.rank - b.rank);

  return {
    day: today,
    total: all.length,
    items: all.slice(0, LISTED).map((x) => ({ id: x.id, title: x.title, where: x.where, due: x.due, href: x.href, urgent: x.tone === "owed" })),
  };
}

/** Today's date where the builder is. */
export const sydneyDay = (now = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(now);
