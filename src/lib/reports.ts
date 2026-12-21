/**
 * Safety reports for any period: a week, month, quarter, year, financial year, or two dates the user picks.
 * Pure functions over plain records, so the same code can run on a server later.
 * Dates are "yyyy-mm-dd" strings (anything longer is cut to its first ten characters), compared as text.
 */

import type {
  Action,
  Defect,
  DiaryEntry,
  Drawing,
  FormRun,
  Rfi,
  Submittal,
  InductionRecord,
  Incident,
  Inspection,
  Permit,
  Project,
  Swms,
  Talk,
  Visitor,
  Worker,
} from "./data";
import { fmtDate } from "./format";
import { failedFields } from "./form-engine";
import { submittalCourt } from "./submittals";
import { isRecordable } from "./incidents";

/* ---------- periods ---------- */

export type PeriodKind = "week" | "month" | "quarter" | "year" | "fy" | "custom";

export const PERIODS: { id: PeriodKind; label: string; note: string }[] = [
  { id: "week", label: "Weekly", note: "Monday to Sunday" },
  { id: "month", label: "Monthly", note: "A calendar month" },
  { id: "quarter", label: "Quarterly", note: "Jan to Mar, Apr to Jun, Jul to Sep, Oct to Dec" },
  { id: "year", label: "Yearly", note: "1 January to 31 December" },
  { id: "fy", label: "Financial year", note: "1 July to 30 June" },
  { id: "custom", label: "Between two dates", note: "Pick any start and end" },
];

export type Range = { from: string; to: string };

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const day = (v: string) => v.slice(0, 10);
const utc = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
const iso = (d: Date) => d.toISOString().slice(0, 10);
export const addDaysTo = (v: string, n: number) => {
  const d = utc(day(v));
  d.setUTCDate(d.getUTCDate() + n);
  return iso(d);
};
const mk = (y: number, m: number, d: number) => iso(new Date(Date.UTC(y, m, d)));

/** Whole days from a to b, counting both ends. */
export const daysIn = (r: Range) => Math.round((utc(r.to).getTime() - utc(r.from).getTime()) / 86_400_000) + 1;

/** The period that contains `anchor`, moved `offset` periods (negative is earlier). */
export function periodRange(kind: Exclude<PeriodKind, "custom">, anchor: string, offset = 0): Range {
  const a = utc(day(anchor));
  const y = a.getUTCFullYear();
  const m = a.getUTCMonth();
  switch (kind) {
    case "week": {
      const back = (a.getUTCDay() + 6) % 7; // Monday is 0
      const from = addDaysTo(iso(a), -back + offset * 7);
      return { from, to: addDaysTo(from, 6) };
    }
    case "month": {
      const first = new Date(Date.UTC(y, m + offset, 1));
      return { from: iso(first), to: mk(first.getUTCFullYear(), first.getUTCMonth() + 1, 0) };
    }
    case "quarter": {
      const q = Math.floor(m / 3) + offset;
      const first = new Date(Date.UTC(y, q * 3, 1));
      return { from: iso(first), to: mk(first.getUTCFullYear(), first.getUTCMonth() + 3, 0) };
    }
    case "year":
      return { from: mk(y + offset, 0, 1), to: mk(y + offset, 11, 31) };
    case "fy": {
      const start = (m >= 6 ? y : y - 1) + offset;
      return { from: mk(start, 6, 1), to: mk(start + 1, 5, 30) };
    }
  }
}

/** The stretch of the same length straight before this one, for "compared with". */
export const previousRange = (r: Range): Range => {
  const n = daysIn(r);
  return { from: addDaysTo(r.from, -n), to: addDaysTo(r.from, -1) };
};

export const inRange = (date: string | null | undefined, r: Range) => {
  if (!date) return false;
  const d = day(date);
  return d >= r.from && d <= r.to;
};

/** A readable name: "Week of 4 Jan 2026", "March 2026", "Q1 2026", "2026", "FY2025-26", or "1 Jan 2026 to 31 Mar 2026". */
export function rangeLabel(kind: PeriodKind, r: Range) {
  const y = Number(r.from.slice(0, 4));
  const m = Number(r.from.slice(5, 7)) - 1;
  switch (kind) {
    case "week":
      return `Week of ${fmtDate(r.from)}`;
    case "month":
      return `${MONTHS[m]} ${y}`;
    case "quarter":
      return `Q${Math.floor(m / 3) + 1} ${y}`;
    case "year":
      return String(y);
    case "fy":
      return `FY${y}-${String(y + 1).slice(2)}`;
    default:
      return r.from === r.to ? fmtDate(r.from) : `${fmtDate(r.from)} to ${fmtDate(r.to)}`;
  }
}

/** Why two dates cannot make a report, or null when they can. */
export function rangeProblem(r: Range): string | null {
  const ok = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(utc(v).getTime());
  if (!ok(r.from) || !ok(r.to)) return "Choose both dates.";
  if (r.to < r.from) return "The end date is before the start date.";
  if (daysIn(r) > 3660) return "Choose a stretch of ten years or less.";
  return null;
}

/* ---------- what can go on a report ---------- */

export type SectionId =
  | "summary"
  | "incidents"
  | "inspections"
  | "actions"
  | "swms"
  | "talks"
  | "permits"
  | "inductions"
  | "visitors"
  | "diary"
  | "defects"
  | "rfis"
  | "submittals"
  | "forms"
  | "drawings"
  | "tickets";

export const SECTIONS: { id: SectionId; label: string; note: string; on: boolean }[] = [
  { id: "summary", label: "Summary with last period", note: "The headline numbers, beside the period before", on: true },
  { id: "incidents", label: "Incidents, near misses and hazards", note: "Every report made in the period", on: true },
  { id: "inspections", label: "Inspections", note: "Done in the period, with passes and fails", on: true },
  { id: "actions", label: "Corrective actions", note: "Due in the period, plus any still overdue at the end", on: true },
  { id: "swms", label: "SWMS", note: "Written or changed in the period, and who has signed", on: false },
  { id: "talks", label: "Toolbox talks and meetings", note: "Held in the period, with attendance", on: true },
  { id: "permits", label: "Permits to work", note: "Starting in the period", on: false },
  { id: "inductions", label: "Inductions", note: "Workers inducted in the period", on: false },
  { id: "visitors", label: "Visitors", note: "Signed in during the period", on: false },
  { id: "diary", label: "Site diary", note: "Entries for the period", on: false },
  { id: "defects", label: "Defects", note: "Raised in the period", on: false },
  { id: "rfis", label: "RFIs", note: "Raised in the period, with answers and who is waiting", on: false },
  { id: "submittals", label: "Submittals", note: "Raised in the period, plus any still with a reviewer", on: false },
  { id: "forms", label: "Forms and inspections", note: "Forms completed in the period, with failed items", on: false },
  { id: "drawings", label: "Drawings issued", note: "Revisions issued in the period", on: false },
  { id: "tickets", label: "Tickets and licences", note: "Expired by the end of the period, or expiring within 30 days after", on: true },
];

/* ---------- building it ---------- */

export type Block =
  | { kind: "text"; text: string }
  | { kind: "table"; heading: string; columns: string[]; rows: string[][]; foot?: string };

export type Report = { title: string; subtitle: string; blocks: Block[] };

export type ReportData = {
  projects: Pick<Project, "id" | "name">[];
  incidents: Incident[];
  inspections: Inspection[];
  actions: Action[];
  swms: Swms[];
  talks: Talk[];
  permits: Permit[];
  inductions: InductionRecord[];
  visitors: Visitor[];
  diaries: DiaryEntry[];
  defects: Defect[];
  workers: Worker[];
  /** optional so a report can be built without them */
  rfis?: Rfi[];
  submittals?: Submittal[];
  formRuns?: FormRun[];
  drawings?: Drawing[];
};

export type ReportOptions = {
  range: Range;
  kind: PeriodKind;
  sections: SectionId[];
  /** the project shown, or "all" */
  scopeLabel: string;
  /** true when more than one project is covered, which adds a Project column */
  all: boolean;
  title?: string;
  preparedBy?: string;
  notes?: string;
};

const pct = (n: number, d: number) => (d ? `${Math.round((n / d) * 100)}%` : "n/a");
const names = (data: ReportData) => new Map(data.projects.map((p) => [p.id, p.name]));
const bySevere = ["Extreme", "High", "Medium", "Low"];

/** The headline measures for one range. Exported so tests can pin them. */
export function measures(data: ReportData, r: Range) {
  const inc = data.incidents.filter((i) => inRange(i.date, r));
  const insp = data.inspections.filter((i) => inRange(i.date, r));
  const items = insp.flatMap((i) => i.items);
  const pass = items.filter((x) => x.result === "pass").length;
  const fail = items.filter((x) => x.result === "fail").length;
  const due = data.actions.filter((a) => inRange(a.due, r));
  const talks = data.talks.filter((t) => inRange(t.date, r));
  const exp = talks.reduce((n, t) => n + t.expected.length, 0);
  const att = talks.reduce((n, t) => n + t.attended.length, 0);
  return {
    incidents: inc.length,
    injuries: inc.filter((i) => i.type === "Injury").length,
    recordable: inc.filter(isRecordable).length,
    lostTime: inc.filter((i) => i.lostTime).length,
    leading: inc.filter((i) => i.type === "Near miss" || i.type === "Hazard").length,
    notifiable: inc.filter((i) => i.notifiable).length,
    inspections: insp.length,
    inspectionPass: pct(pass, pass + fail),
    actionsDue: due.length,
    actionsDone: due.filter((a) => a.status === "Done").length,
    talks: talks.length,
    attendance: pct(att, exp),
    permits: data.permits.filter((p) => inRange(p.from, r)).length,
    inductions: data.inductions.filter((i) => inRange(i.date, r)).length,
    visitors: data.visitors.filter((v) => inRange(v.inAt, r)).length,
    defects: data.defects.filter((d) => inRange(d.raised, r)).length,
    diary: data.diaries.filter((d) => inRange(d.date, r)).length,
  };
}

export function buildReport(data: ReportData, o: ReportOptions): Report {
  const { range: r } = o;
  const proj = names(data);
  const pn = (id: string) => proj.get(id) ?? "";
  const withProject = (cols: string[], rows: (string[] & { pid?: string })[]) =>
    o.all ? { columns: [...cols, "Project"], rows: rows.map((x) => [...x, pn(x.pid ?? "")]) } : { columns: cols, rows };
  const row = (pid: string, ...cells: string[]) => Object.assign(cells, { pid });
  const want = (id: SectionId) => o.sections.includes(id);
  const blocks: Block[] = [];

  const label = rangeLabel(o.kind, r);
  const subtitle = `${o.scopeLabel}. ${fmtDate(r.from)} to ${fmtDate(r.to)} (${daysIn(r)} day${daysIn(r) === 1 ? "" : "s"})${o.preparedBy?.trim() ? `. Prepared by ${o.preparedBy.trim()}` : ""}`;
  if (o.notes?.trim()) blocks.push({ kind: "text", text: o.notes.trim() });

  const table = (heading: string, cols: string[], rows: ReturnType<typeof row>[], empty: string, foot?: string) => {
    if (!rows.length) return blocks.push({ kind: "text", text: `${heading}: ${empty}` });
    const t = withProject(cols, rows);
    blocks.push({ kind: "table", heading, columns: t.columns, rows: t.rows, foot });
  };

  if (want("summary")) {
    const now = measures(data, r);
    const before = measures(data, previousRange(r));
    const m: [string, string | number, string | number][] = [
      ["Incidents, near misses and hazards", now.incidents, before.incidents],
      ["Injuries", now.injuries, before.injuries],
      ["Recordable injuries and illnesses", now.recordable, before.recordable],
      ["Lost time injuries", now.lostTime, before.lostTime],
      ["Near misses and hazards reported", now.leading, before.leading],
      ["Notifiable incidents", now.notifiable, before.notifiable],
      ["Inspections done", now.inspections, before.inspections],
      ["Inspection items passed", now.inspectionPass, before.inspectionPass],
      ["Corrective actions due", now.actionsDue, before.actionsDue],
      ["Of those, closed", now.actionsDone, before.actionsDone],
      ["Toolbox talks and meetings", now.talks, before.talks],
      ["Attendance", now.attendance, before.attendance],
      ["Permits to work started", now.permits, before.permits],
      ["Inductions", now.inductions, before.inductions],
      ["Visitors", now.visitors, before.visitors],
      ["Defects raised", now.defects, before.defects],
    ];
    const prev = previousRange(r);
    blocks.push({
      kind: "table",
      heading: "Summary",
      columns: ["Measure", label, `Before (${fmtDate(prev.from)} to ${fmtDate(prev.to)})`],
      rows: m.map(([k, a, b]) => [k, String(a), String(b)]),
      foot: "Injury frequency rates (LTIFR and TRIFR) need hours worked in the period, which are kept per project rather than per week, so they stay on the Safety performance tab.",
    });
  }

  if (want("incidents")) {
    const list = data.incidents.filter((i) => inRange(i.date, r)).sort((a, b) => a.date.localeCompare(b.date));
    table(
      "Incidents, near misses and hazards",
      ["Date", "Type", "What happened", "Severity", "Status", "Notifiable"],
      list.map((i) => row(i.projectId, fmtDate(i.date), i.type, i.title, i.severity, i.status, i.notifiable === null ? "Not assessed" : i.notifiable ? "Yes" : "No")),
      "none reported in this period.",
    );
    const sev = bySevere.map((s) => `${s} ${list.filter((i) => i.severity === s).length}`).join(", ");
    if (list.length) blocks.push({ kind: "text", text: `By severity: ${sev}.` });
  }

  if (want("inspections")) {
    const list = data.inspections.filter((i) => inRange(i.date, r)).sort((a, b) => a.date.localeCompare(b.date));
    table(
      "Inspections",
      ["Date", "Inspection", "Inspector", "Passed", "Failed", "Status"],
      list.map((i) =>
        row(
          i.projectId,
          fmtDate(i.date),
          i.title,
          i.inspector,
          String(i.items.filter((x) => x.result === "pass").length),
          String(i.items.filter((x) => x.result === "fail").length),
          i.status,
        ),
      ),
      "none done in this period.",
    );
  }

  if (want("actions")) {
    const list = data.actions
      .filter((a) => inRange(a.due, r) || (a.status === "Open" && day(a.due) < r.from))
      .sort((a, b) => a.due.localeCompare(b.due));
    table(
      "Corrective actions",
      ["Due", "Action", "Owner", "From", "Status"],
      list.map((a) => row(a.projectId, fmtDate(a.due), a.title, a.owner, a.sourceLabel || a.source, a.status === "Done" ? "Done" : day(a.due) < r.to ? "Overdue" : "Open")),
      "nothing due in this period.",
      "Overdue means still open after its due date, as at the end of the period. Earlier actions are listed only while they are still open.",
    );
  }

  if (want("swms")) {
    const list = data.swms.filter((s) => inRange(s.updated, r)).sort((a, b) => a.updated.localeCompare(b.updated));
    table(
      "SWMS",
      ["Updated", "SWMS", "Version", "Status", "Signed"],
      list.map((s) => row(s.projectId, fmtDate(s.updated), s.title, `v${s.version}`, s.status, `${s.required.filter((w) => s.signed.includes(w)).length} of ${s.required.length}`)),
      "none written or changed in this period.",
      "Signatures are as they stand today.",
    );
  }

  if (want("talks")) {
    const list = data.talks.filter((t) => inRange(t.date, r)).sort((a, b) => a.date.localeCompare(b.date));
    table(
      "Toolbox talks and meetings",
      ["Date", "Kind", "Topic", "Presented by", "Attended"],
      list.map((t) => row(t.projectId, fmtDate(t.date), t.kind ?? "Toolbox talk", t.topic, t.presenter, `${t.attended.length} of ${t.expected.length}`)),
      "none held in this period.",
    );
  }

  if (want("permits")) {
    const list = data.permits.filter((p) => inRange(p.from, r)).sort((a, b) => a.from.localeCompare(b.from));
    table(
      "Permits to work",
      ["From", "Permit", "Kind", "Issued to", "Status"],
      list.map((p) => row(p.projectId, fmtDate(p.from), p.title, p.kind, p.issuedTo, p.status)),
      "none started in this period.",
    );
  }

  if (want("inductions")) {
    const who = new Map(data.workers.map((w) => [w.id, w.name]));
    const list = data.inductions.filter((i) => inRange(i.date, r)).sort((a, b) => a.date.localeCompare(b.date));
    table(
      "Inductions",
      ["Date", "Worker", "Inducted by", "Version", "How", "Score"],
      list.map((i) => row(i.projectId, fmtDate(i.date), who.get(i.workerId) ?? "Unknown worker", i.by, i.version ? String(i.version) : "Before versions", i.mode === "self" ? "Own phone" : i.mode === "supervised" ? "With a supervisor" : "Before versions", i.score !== undefined ? `${i.score}%` : "No questions")),
      "none in this period.",
    );
  }

  if (want("visitors")) {
    const list = data.visitors.filter((v) => inRange(v.inAt, r)).sort((a, b) => a.inAt.localeCompare(b.inAt));
    table(
      "Visitors",
      ["Date", "Visitor", "Company", "Purpose", "Host", "Inducted"],
      list.map((v) => row(v.projectId, fmtDate(v.inAt), v.name, v.company, v.purpose, v.host, v.inducted ? "Yes" : "No")),
      "none signed in during this period.",
    );
  }

  if (want("diary")) {
    const list = data.diaries.filter((d) => inRange(d.date, r)).sort((a, b) => a.date.localeCompare(b.date));
    table(
      "Site diary",
      ["Date", "Weather", "Summary", "Delays", "Safety"],
      list.map((d) => row(d.projectId, fmtDate(d.date), d.weather, d.summary, d.delays || "None", d.safety || "Nothing noted")),
      "no entries in this period.",
    );
  }

  if (want("defects")) {
    const list = data.defects.filter((d) => inRange(d.raised, r)).sort((a, b) => a.raised.localeCompare(b.raised));
    table(
      "Defects",
      ["Raised", "Defect", "Priority", "Assigned to", "Due", "Status"],
      list.map((d) => row(d.projectId, fmtDate(d.raised), d.title, d.priority, d.assignee, fmtDate(d.due), d.status)),
      "none raised in this period.",
    );
  }

  if (want("rfis")) {
    const list = (data.rfis ?? []).filter((x) => inRange(x.raisedOn ?? x.due, r)).sort((a, b) => a.number.localeCompare(b.number));
    table(
      "RFIs",
      ["No.", "Subject", "Raised by", "Directed to", "Due", "Status"],
      list.map((x) => row(x.projectId, x.number, x.subject, x.raisedBy, x.to, fmtDate(x.due), x.status)),
      "none raised in this period.",
    );
  }

  if (want("submittals")) {
    const list = (data.submittals ?? []).filter((x) => inRange(x.raisedOn, r) || submittalCourt(x).side === "reviewer").sort((a, b) => a.number.localeCompare(b.number));
    table(
      "Submittals",
      ["No.", "Title", "Spec", "Status", "With", "Rev", "Review by"],
      list.map((x) => row(x.projectId, x.number, x.title, x.spec, x.status, submittalCourt(x).who, String(x.revision), fmtDate(x.due))),
      "none raised in this period.",
    );
  }

  if (want("forms")) {
    const list = (data.formRuns ?? []).filter((x) => x.status === "Complete" && inRange(x.date, r)).sort((a, b) => a.date.localeCompare(b.date));
    table(
      "Forms and inspections",
      ["Date", "Form", "By", "Where", "Failed items", "Actions raised"],
      list.map((x) => row(x.projectId, fmtDate(x.date), x.title, x.by, x.location || "Not set", String(failedFields(x.snapshot, x.answers).length), String(x.raised ?? 0))),
      "none completed in this period.",
    );
  }

  if (want("drawings")) {
    const rows = (data.drawings ?? []).flatMap((d) => d.revisions.filter((v) => inRange(v.date, r)).map((v) => row(d.projectId, fmtDate(v.date), d.number, d.title, `Rev ${v.rev}`, v.note)));
    table("Drawings issued", ["Date", "Number", "Title", "Revision", "Note"], rows, "none issued in this period.");
  }

  if (want("tickets")) {
    const soon = addDaysTo(r.to, 30);
    const found: { e: string; r: ReturnType<typeof row> }[] = [];
    for (const w of data.workers)
      for (const tk of w.tickets) {
        if (!tk.expires) continue;
        const e = day(tk.expires);
        if (e <= soon) found.push({ e, r: row(w.projects[0] ?? "", w.name, tk.kind, fmtDate(e), e < r.to ? "Expired" : "Expires within 30 days") });
      }
    const rows = found.sort((x, y) => x.e.localeCompare(y.e)).map((x) => x.r);
    table("Tickets and licences", ["Worker", "Ticket", "Expires", "State at end of period"], rows, "none expired or close to expiring.");
  }

  return { title: o.title?.trim() || `Safety report, ${label}`, subtitle, blocks };
}

const q = (s: string) => `"${s.replace(/"/g, '""')}"`;
export function reportCsv(rep: Report) {
  const lines: string[] = [q(rep.title), q(rep.subtitle), ""];
  for (const b of rep.blocks) {
    if (b.kind === "text") lines.push(q(b.text), "");
    else lines.push(q(b.heading), b.columns.map(q).join(","), ...b.rows.map((x) => x.map(q).join(",")), "");
  }
  return lines.join("\n");
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** A complete, standalone page for printing or saving as PDF: A4, black on white, tables that break cleanly between pages. */
export function reportHtml(rep: Report, madeOn: string) {
  const body = rep.blocks
    .map((b) =>
      b.kind === "text"
        ? `<p class="note">${esc(b.text)}</p>`
        : `<section><h2>${esc(b.heading)}</h2><table><thead><tr>${b.columns.map((c) => `<th>${esc(c)}</th>`).join("")}</tr></thead><tbody>${b.rows
            .map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join("")}</tr>`)
            .join("")}</tbody></table>${b.foot ? `<p class="foot">${esc(b.foot)}</p>` : ""}</section>`,
    )
    .join("");
  return `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${esc(rep.title)}</title><style>
@page{size:A4;margin:16mm 14mm}
*{box-sizing:border-box}
body{margin:0;font:11pt/1.45 -apple-system,"Segoe UI",Helvetica,Arial,sans-serif;color:#1a1d24;background:#fff;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.brand{font-size:9pt;letter-spacing:.14em;font-weight:700;color:#e8622c;text-transform:uppercase;margin:0 0 6mm}
h1{font-size:22pt;line-height:1.15;margin:0 0 2mm;letter-spacing:-.01em}
.sub{margin:0 0 6mm;color:#555b66;font-size:10.5pt}
h2{font-size:13pt;margin:7mm 0 2.5mm;break-after:avoid}
table{width:100%;border-collapse:collapse;font-size:9.5pt}
thead{display:table-header-group}
th{background:#f1ece4;text-align:left;font-weight:700;padding:2mm 2.5mm;border-bottom:1.5px solid #cfc7ba}
td{padding:2mm 2.5mm;border-bottom:1px solid #e4dfd6;vertical-align:top;overflow-wrap:anywhere}
tr{break-inside:avoid}
.note{margin:4mm 0;padding:3mm 4mm;background:#f7f4ef;border-left:3px solid #e8622c;font-style:italic}
.foot{font-size:8.5pt;color:#555b66;margin:2mm 0 0}
.made{margin-top:10mm;font-size:8.5pt;color:#777}
</style></head><body><p class="brand">WHSCOMPLY</p><h1>${esc(rep.title)}</h1><p class="sub">${esc(rep.subtitle)}</p>${body}<p class="made">Made on ${esc(madeOn)} from WHSCOMPLY.</p></body></html>`;
}
