/**
 * The daily reminder emails: what each company's records say is due, and whether a person has already been told.
 * Pure. The route in app/api/cron/reminders does the reading and sending.
 */
import { alertSettingsOf, planAlerts, type PlannedMessage } from "./alerts";
import { attentionFor } from "./attention";
import type { Settings } from "./data";
import { inductionReminders } from "./induction";
import { fromRows, type Stored } from "./sync";

const WEEK = 7 * 86400000;

/** An outstanding thing is said when it first appears, then once a week while it is still outstanding. */
export function dueNow(keys: string[], sent: { keys: string[]; sent_at: string }[], now: Date): boolean {
  if (!sent.length) return true;
  const told = new Set(sent.flatMap((x) => x.keys));
  if (keys.some((k) => !told.has(k))) return true;
  // a few hours short of a week, so a run that starts a little early does not push it to the eighth day
  return now.getTime() - Math.max(...sent.map((x) => Date.parse(x.sent_at))) >= WEEK - 6 * 3600000;
}

/** The emails one company's records call for today. */
export function remindersFor(rows: Stored[], company: string, owner: { name: string; email: string }, today: string): PlannedMessage[] {
  const start = { settings: { company: { name: company, email: "" }, notify: { tickets: true, insurances: true, actions: true, incidents: true }, warnDays: 30 } };
  const ws = fromRows(start, rows).workspace as unknown as Record<string, never[]> & { settings: Settings; env?: { carriers?: never[] } };
  const list = (name: string): never[] => (Array.isArray(ws[name]) ? ws[name] : []);
  const settings = { ...ws.settings, user: { name: owner.name, initials: "", email: owner.email } };
  const projects = list("projects") as unknown as { id: string; name: string }[];
  const names = new Map(projects.map((p) => [p.id, p.name]));
  const people = new Map((list("workers") as unknown as { id: string; name: string }[]).map((w) => [w.id, w.name]));
  const firms = new Map((list("subs") as unknown as { id: string; name: string }[]).map((s) => [s.id, s.name]));
  const inductions = inductionReminders({ projects: list("projects"), workers: list("workers"), records: list("inductions"), inductions: list("siteInductions"), today, warnDays: settings.warnDays });
  const projectName = (id: string) => names.get(id) ?? "a project";

  // only the kinds of thing that have a reminder switch are needed; the rest of the bell is left empty
  const attention = attentionFor({
    workers: list("workers"),
    subs: list("subs"),
    swms: list("swms"),
    invites: list("invites"),
    actions: list("actions"),
    risks: [],
    incidents: list("incidents"),
    talks: [],
    permits: list("permits"),
    plant: list("plant"),
    chemicals: list("chemicals"),
    pendingChemicals: [],
    drills: [],
    docs: list("docs"),
    visitors: [],
    defects: [],
    rfis: [],
    inductionReminders: inductions,
    schedules: [],
    inspections: [],
    requests: [],
    onboardings: [],
    warnDays: settings.warnDays,
    notify: settings.notify,
    projectName,
    workerName: (id) => people.get(id) ?? "A worker",
    subName: (id) => firms.get(id) ?? "A subcontractor",
  });

  return planAlerts({
    settings: alertSettingsOf(settings),
    notify: settings.notify,
    company,
    yourName: owner.name,
    attention,
    workers: list("workers"),
    subs: list("subs"),
    swms: list("swms"),
    inductionReminders: inductions,
    projectName,
    plant: list("plant"),
    projects: list("projects"),
    docs: list("docs"),
    chemicals: list("chemicals"),
    carriers: ws.env?.carriers ?? [],
  }).messages.filter((m) => m.channel === "email" && !m.blocked);
}
