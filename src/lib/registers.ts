/** Rules and printable reports for RFIs, corrective actions, site diaries and photos. Pure functions over plain records. */

import type { Action, DiaryEntry, Rfi, Worker } from "./data";
import { fmtDate } from "./format";
import type { PhotoItem } from "./photos";
import type { Report } from "./reports";
import { addDaysTo } from "./reports";

const day = (v: string) => v.slice(0, 10);
const gap = (a: string, b: string) => {
  const [y1, m1, d1] = day(a).split("-").map(Number);
  const [y2, m2, d2] = day(b).split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

/* ---------- RFIs ---------- */

/** Whose turn it is. An open RFI waits on whoever it was sent to; an answer waits on the person who asked. */
export function ballInCourt(r: Pick<Rfi, "status" | "to" | "raisedBy">): { who: string; side: "them" | "us" | "none" } {
  if (r.status === "Open") return { who: r.to, side: "them" };
  if (r.status === "Answered") return { who: r.raisedBy, side: "us" };
  return { who: "Closed", side: "none" };
}

/** Days since it was raised, or null on an older record that never noted the day. */
export const rfiAge = (r: Pick<Rfi, "raisedOn">, today: string) => (r.raisedOn ? Math.max(0, gap(r.raisedOn, today)) : null);

/** Days past the answer-by date, 0 when it is not late. Only open RFIs can be late. */
export const rfiLate = (r: Pick<Rfi, "status" | "due">, today: string) => (r.status === "Open" ? Math.max(0, gap(r.due, today)) : 0);

export function rfiReport(rfis: Rfi[], opts: { today: string; scope: string; all: boolean; project: (id: string) => string }): Report {
  const rows = [...rfis].sort((a, b) => b.number.localeCompare(a.number));
  const cols = ["RFI", "Subject", "Status", "With", "Raised", "Days open", "Answer by", "Late"];
  return {
    title: "RFI register",
    subtitle: `${opts.scope}. ${rows.length} RFI${rows.length === 1 ? "" : "s"} as at ${fmtDate(opts.today)}`,
    blocks: [
      {
        kind: "table",
        heading: "RFIs",
        columns: opts.all ? [...cols, "Project"] : cols,
        rows: rows.map((r) => {
          const age = rfiAge(r, opts.today);
          const late = rfiLate(r, opts.today);
          const base = [r.number, r.subject, r.status, ballInCourt(r).who, r.raisedOn ? fmtDate(r.raisedOn) : "", r.status === "Closed" || age === null ? "" : String(age), fmtDate(r.due), late ? `${late} days` : ""];
          return opts.all ? [...base, opts.project(r.projectId)] : base;
        }),
      },
    ],
  };
}

/* ---------- corrective actions ---------- */

/** Whether an action may be marked done. One that needs a photo stays open until a file is attached. */
export function closeProblem(a: Pick<Action, "requirePhoto" | "files">): string | null {
  return a.requirePhoto && !(a.files && a.files.length) ? "Attach a photo first. This action cannot be closed without one." : null;
}

export function actionsReport(list: Action[], opts: { today: string; scope: string; all: boolean; project: (id: string) => string }): Report {
  const rows = [...list].sort((a, b) => a.due.localeCompare(b.due));
  const cols = ["Due", "Action", "Owner", "From", "Where", "Status", "Photo"];
  return {
    title: "Corrective actions",
    subtitle: `${opts.scope}. ${rows.length} action${rows.length === 1 ? "" : "s"} as at ${fmtDate(opts.today)}`,
    blocks: [
      {
        kind: "table",
        heading: "Actions",
        columns: opts.all ? [...cols, "Project"] : cols,
        rows: rows.map((a) => {
          const late = a.status === "Open" && a.due < opts.today;
          const base = [fmtDate(a.due), a.title, a.owner, a.sourceLabel || a.source, a.location ?? "", a.status === "Done" ? "Done" : late ? "Overdue" : "Open", a.files?.length ? `${a.files.length}` : a.requirePhoto ? "Needed" : ""];
          return opts.all ? [...base, opts.project(a.projectId)] : base;
        }),
      },
    ],
  };
}

/* ---------- site diaries ---------- */

export function diaryReport(
  list: DiaryEntry[],
  opts: { from: string; to: string; scope: string; all: boolean; project: (id: string) => string; workers: Worker[]; full: boolean },
): Report {
  const rows = list.filter((d) => day(d.date) >= opts.from && day(d.date) <= opts.to).sort((a, b) => a.date.localeCompare(b.date));
  const who = new Map(opts.workers.map((w) => [w.id, w.name]));
  const delays = rows.filter((d) => d.delays.trim()).length;
  const blocks: Report["blocks"] = [
    {
      kind: "text",
      text: `${rows.length} diary entr${rows.length === 1 ? "y" : "ies"}, ${delays} with a delay noted, ${rows.reduce((n, d) => n + d.files.length, 0)} photos.`,
    },
  ];
  const cols = ["Date", "Weather", "On site", "Summary", "Work completed", "Delays", "Safety"];
  blocks.push({
    kind: "table",
    heading: "Site diary",
    columns: opts.all ? [...cols, "Project"] : cols,
    rows: rows.map((d) => {
      const base = [fmtDate(d.date), d.temp === null ? d.weather : `${d.weather}, ${d.temp}°C`, String(d.workers.length), d.summary, d.workDone, d.delays || "None", d.safety || "Nothing noted"];
      return opts.all ? [...base, opts.project(d.projectId)] : base;
    }),
  });
  if (opts.full)
    blocks.push({
      kind: "table",
      heading: "Who was on site",
      columns: ["Date", "People"],
      rows: rows.map((d) => [fmtDate(d.date), d.workers.map((id) => who.get(id) ?? "Unknown").join(", ") || "Nobody signed on"]),
    });
  return {
    title: "Site diary",
    subtitle: `${opts.scope}. ${fmtDate(opts.from)} to ${fmtDate(opts.to)}`,
    blocks,
  };
}

/* ---------- photos ---------- */

/** Photos that match every word typed, looking at the caption, tag, source, project, place and who took it. Order is kept. */
export function searchPhotos(items: PhotoItem[], query: string): PhotoItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((p) => {
    const hay = [p.label, p.tag, p.source, p.project, p.location, p.by, p.file.name].filter(Boolean).join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** Who was on site that day, and for how many different businesses. "own" is the builder's own crew. */
export function diaryStats(d: Pick<DiaryEntry, "workers">, workers: Pick<Worker, "id" | "company">[]) {
  const by = new Map(workers.map((w) => [w.id, w.company]));
  return { people: d.workers.length, companies: new Set(d.workers.map((id) => by.get(id) ?? "unknown")).size };
}

/** Diaries that match every word typed, across the notes, weather, author and the date as written. */
export function searchDiaries(list: DiaryEntry[], query: string): DiaryEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return list;
  return list.filter((d) => {
    const hay = [d.summary, d.workDone, d.delays, d.safety, d.author, d.weather, fmtDate(d.date)].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** The weeks of a month for a calendar, Monday first. Days outside the month are null. */
export function monthWeeks(year: number, month: number): (string | null)[][] {
  const first = new Date(Date.UTC(year, month, 1));
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const lead = (first.getUTCDay() + 6) % 7;
  const cells: (string | null)[] = Array(lead).fill(null);
  for (let d = 1; d <= days; d++) cells.push(`${year}-${String(month + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export { addDaysTo };
