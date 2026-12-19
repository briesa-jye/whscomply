/** Hours worked, worked out from who signed on and off the gate. Pure functions over the gate log. */

import type { GateEvent, TimesheetApproval } from "./data";
import { fmtDate } from "./format";

export type Shift = {
  workerId: string;
  projectId: string;
  /** "yyyy-mm-dd hh:mm" */
  start: string;
  end: string | null;
  /** hours paid, after the unpaid break. 0 while the shift is still open. */
  hours: number;
};

export type Rules = {
  /** shifts longer than this many hours lose the unpaid break */
  breakAfter: number;
  /** minutes of unpaid break */
  breakMins: number;
  /** hours in a week before overtime */
  weekHours: number;
};

export const DEFAULT_RULES: Rules = { breakAfter: 5, breakMins: 30, weekHours: 38 };

const mins = (at: string) => {
  const [d, t] = at.split(" ");
  const [y, m, dd] = d.split("-").map(Number);
  const [h, mm] = (t ?? "00:00").split(":").map(Number);
  return Date.UTC(y, m - 1, dd, h, mm) / 60000;
};

/** The Monday on or before a day. */
export function weekStart(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d));
  t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7));
  return t.toISOString().slice(0, 10);
}

export function addDay(iso: string, n: number): string {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

/** Pairs each sign-on with the sign-off after it, per person per project. A sign-on with no sign-off is an open shift. */
export function shiftsFrom(log: GateEvent[], rules: Rules = DEFAULT_RULES): Shift[] {
  const by = new Map<string, GateEvent[]>();
  for (const e of log) {
    const k = `${e.workerId}|${e.projectId}`;
    by.set(k, [...(by.get(k) ?? []), e]);
  }
  const out: Shift[] = [];
  for (const events of by.values()) {
    const sorted = [...events].sort((a, b) => a.at.localeCompare(b.at));
    let open: GateEvent | null = null;
    for (const e of sorted) {
      if (e.kind === "on") {
        if (open) out.push({ workerId: open.workerId, projectId: open.projectId, start: open.at, end: null, hours: 0 });
        open = e;
      } else if (open) {
        let worked = (mins(e.at) - mins(open.at)) / 60;
        if (worked > rules.breakAfter) worked -= rules.breakMins / 60;
        out.push({ workerId: open.workerId, projectId: open.projectId, start: open.at, end: e.at, hours: Math.max(0, Math.round(worked * 100) / 100) });
        open = null;
      }
    }
    if (open) out.push({ workerId: open.workerId, projectId: open.projectId, start: open.at, end: null, hours: 0 });
  }
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

export type Sheet = {
  workerId: string;
  week: string;
  /** hours for Monday to Sunday */
  days: number[];
  total: number;
  overtime: number;
  /** shifts still open, so the hours are not final */
  open: number;
  /** the projects worked */
  projects: string[];
  approval?: TimesheetApproval;
  /** total plus any adjustment, which is what gets paid */
  payable: number;
};

/** Everyone's week, one row each, for people who signed on at least once that week. */
export function sheetsFor(shifts: Shift[], week: string, approvals: TimesheetApproval[], rules: Rules = DEFAULT_RULES, projectId?: string): Sheet[] {
  const end = addDay(week, 6);
  const byWorker = new Map<string, Shift[]>();
  for (const s of shifts) {
    const d = s.start.slice(0, 10);
    if (d < week || d > end) continue;
    if (projectId && s.projectId !== projectId) continue;
    byWorker.set(s.workerId, [...(byWorker.get(s.workerId) ?? []), s]);
  }
  return [...byWorker.entries()].map(([workerId, list]) => {
    const days = Array(7).fill(0) as number[];
    for (const s of list) {
      const i = Math.round((mins(`${s.start.slice(0, 10)} 00:00`) - mins(`${week} 00:00`)) / 1440);
      days[i] += s.hours;
    }
    const total = Math.round(days.reduce((a, b) => a + b, 0) * 100) / 100;
    const approval = approvals.find((a) => a.workerId === workerId && a.week === week && (!projectId || a.projectId === projectId));
    const payable = Math.round((total + (approval?.adjust ?? 0)) * 100) / 100;
    return {
      workerId,
      week,
      days: days.map((h) => Math.round(h * 100) / 100),
      total,
      overtime: Math.max(0, Math.round((payable - rules.weekHours) * 100) / 100),
      open: list.filter((s) => s.end === null).length,
      projects: [...new Set(list.map((s) => s.projectId))],
      approval,
      payable,
    };
  });
}

export const hoursText = (h: number) => (h === 0 ? "" : h.toFixed(2).replace(/\.?0+$/, ""));

const q = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** A week of timesheets for payroll. */
export function timesheetCsv(rows: Sheet[], name: (id: string) => string, project: (id: string) => string): string {
  const head = ["Worker", "Project", "Week starting", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun", "Hours", "Adjustment", "Payable", "Overtime", "Approved by"];
  const lines = rows.map((r) => [name(r.workerId), r.projects.map(project).join("; "), fmtDate(r.week), ...r.days.map((d) => String(d)), String(r.total), String(r.approval?.adjust ?? 0), String(r.payable), String(r.overtime), r.approval?.approvedBy ?? ""]);
  return [head, ...lines].map((l) => l.map(q).join(",")).join("\n");
}

/**
 * One line per person per day worked, split into ordinary and overtime hours. Overtime is taken from the
 * latest days of the week first, once the week passes the overtime threshold. Payroll systems read this
 * layout with a column mapping, which is how most of them import timesheets.
 */
export function dailyLinesCsv(rows: Sheet[], name: (id: string) => string, project: (id: string) => string, rules: Rules = DEFAULT_RULES): string {
  const head = ["Employee", "Date", "Day", "Ordinary hours", "Overtime hours", "Total hours", "Project", "Approved by"];
  const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const lines: string[][] = [];
  for (const r of rows) {
    let ot = Math.max(0, Math.round((r.payable - rules.weekHours) * 100) / 100);
    const split = r.days.map(() => ({ ord: 0, ot: 0 }));
    for (let i = r.days.length - 1; i >= 0; i--) {
      const h = r.days[i];
      const take = Math.min(h, ot);
      split[i] = { ord: Math.round((h - take) * 100) / 100, ot: Math.round(take * 100) / 100 };
      ot = Math.round((ot - take) * 100) / 100;
    }
    r.days.forEach((h, i) => {
      if (h <= 0) return;
      lines.push([name(r.workerId), addDay(r.week, i), DAYS[i], String(split[i].ord), String(split[i].ot), String(h), r.projects.map(project).join("; "), r.approval?.approvedBy ?? ""]);
    });
  }
  return [head, ...lines].map((l) => l.map(q).join(",")).join("\n");
}
