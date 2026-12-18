/** Rules and reports for submittals: who has the ball, what comes next and what is late. */

import type { Submittal, SubmittalStatus } from "./data";
import { fmtDate } from "./format";
import type { Report } from "./reports";

const day = (v: string) => v.slice(0, 10);
const gap = (a: string, b: string) => {
  const [y1, m1, d1] = day(a).split("-").map(Number);
  const [y2, m2, d2] = day(b).split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86_400_000);
};

export const FINAL: SubmittalStatus[] = ["Approved", "Approved as noted", "Rejected"];
export const isFinal = (s: SubmittalStatus) => FINAL.includes(s);

/** Whose turn it is. The reviewer holds it while it is submitted or in review; the sender holds it as a draft or when asked to revise. */
export function submittalCourt(s: Pick<Submittal, "status" | "from" | "reviewer">): { who: string; side: "reviewer" | "sender" | "none" } {
  if (s.status === "Submitted" || s.status === "In review") return { who: s.reviewer, side: "reviewer" };
  if (s.status === "Draft" || s.status === "Revise and resubmit") return { who: s.from, side: "sender" };
  return { who: "Decided", side: "none" };
}

/** Days past the review-by date. Only counts while the reviewer holds it. */
export const submittalLate = (s: Pick<Submittal, "status" | "due" | "from" | "reviewer">, today: string) =>
  submittalCourt(s).side === "reviewer" ? Math.max(0, gap(s.due, today)) : 0;

/** Days since it was first raised, stopping once decided. */
export const submittalAge = (s: Pick<Submittal, "raisedOn" | "status" | "history">, today: string) => {
  const end = isFinal(s.status) ? (s.history[s.history.length - 1]?.at ?? today) : today;
  return Math.max(0, gap(s.raisedOn, end));
};

/** The moves open to someone from where it stands now. */
export function nextSteps(status: SubmittalStatus): SubmittalStatus[] {
  switch (status) {
    case "Draft":
    case "Revise and resubmit":
      return ["Submitted"];
    case "Submitted":
      return ["In review", "Approved", "Approved as noted", "Revise and resubmit", "Rejected"];
    case "In review":
      return ["Approved", "Approved as noted", "Revise and resubmit", "Rejected"];
    default:
      return [];
  }
}

export const nextSubmittalNumber = (list: Pick<Submittal, "projectId" | "number">[], projectId: string) => {
  const used = list.filter((x) => x.projectId === projectId).map((x) => Number(x.number.replace(/\D/g, "")) || 0);
  return `SUB-${String(Math.max(0, ...used) + 1).padStart(3, "0")}`;
};

/** Move it on, recording who did it and why. Sending it again counts as a new revision. */
export function advance(s: Submittal, to: SubmittalStatus, by: string, note: string, today: string, due?: string): Submittal {
  const resend = to === "Submitted" && s.status === "Revise and resubmit";
  return {
    ...s,
    status: to,
    revision: resend ? s.revision + 1 : s.revision,
    due: due ?? s.due,
    history: [...s.history, { at: today, by, status: to, note }],
  };
}

export function submittalReport(list: Submittal[], opts: { today: string; scope: string; all: boolean; project: (id: string) => string }): Report {
  const rows = [...list].sort((a, b) => b.number.localeCompare(a.number));
  const cols = ["No.", "Title", "Spec", "Status", "With", "Rev", "Review by", "Late"];
  return {
    title: "Submittal register",
    subtitle: `${opts.scope}. ${rows.length} submittal${rows.length === 1 ? "" : "s"} as at ${fmtDate(opts.today)}`,
    blocks: [
      {
        kind: "table",
        heading: "Submittals",
        columns: opts.all ? [...cols, "Project"] : cols,
        rows: rows.map((s) => {
          const late = submittalLate(s, opts.today);
          const base = [s.number, s.title, s.spec, s.status, submittalCourt(s).who, String(s.revision), fmtDate(s.due), late ? `${late} days` : ""];
          return opts.all ? [...base, opts.project(s.projectId)] : base;
        }),
      },
    ],
  };
}
