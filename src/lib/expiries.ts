/**
 * Everything that has an expiry, in one list. A document, licence, card or insurance with an expiry date is flagged at set stages
 * before it runs out, on the day, and every week while it stays expired. White cards do not expire, so they have no date and never
 * appear. Who is told, and how, is decided in `alerts.ts`; this file only finds what is expiring.
 *
 * Covered (by `key`, the kind of reminder it belongs to):
 *  - tickets:    every worker's tickets, cards and licences with an expiry
 *  - insurances: each subcontractor's documents, and a waste carrier's EPA licence
 *  - plantDocs:  the documents of plant that is approved and not off site
 *  - ownDocs:    the builder's own insurances on each open project, and policy and procedure documents due for review
 *  - sds:        safety data sheets of chemicals in use
 * Not covered here, because they are due dates and not documents: plant service and test and tag, SWMS and risk reviews, permits.
 * Those keep their own reminders.
 */
import { daysUntil, plantApproval, sdsExpires, type AlertKey, type Chemical, type Doc, type Plant, type Subcontractor, type Worker } from "./data";
import type { Cover } from "./projects";

/** Days before expiry at which a notice goes out, until a user changes them. Then on the day, then weekly while expired. */
export const DEFAULT_STAGES = [90, 30, 7];
/** The stages a user can pick from. */
export const STAGE_CHOICES = [120, 90, 60, 30, 14, 7, 3, 1];

/** Where an expiring thing stands: a notice stage still ahead, today, or expired. */
export type Stage = { kind: "ahead"; days: number } | { kind: "today" } | { kind: "expired"; weeks: number };

/**
 * The stage a document is at, or null if it is further off than the first stage. With stages [90, 30, 7]: 120 days left is nothing,
 * 80 is the 90-day stage, 30 is the 30-day stage, 0 is today, -3 is expired in week 0, -9 is expired in week 1.
 */
export function stageOf(daysLeft: number, stages: number[] = DEFAULT_STAGES): Stage | null {
  if (daysLeft < 0) return { kind: "expired", weeks: Math.floor(-daysLeft / 7) };
  if (daysLeft === 0) return { kind: "today" };
  const sorted = [...stages].filter((s) => s > 0).sort((a, b) => a - b);
  const band = sorted.find((s) => daysLeft <= s);
  return band === undefined ? null : { kind: "ahead", days: band };
}

/** A key that is the same for as long as the same notice applies, so a server sends each notice once: expiry date plus stage. */
export const noticeKey = (id: string, s: Stage) => `${id}:${s.kind === "ahead" ? `d${s.days}` : s.kind === "today" ? "today" : `w${s.weeks}`}`;

export type ExpiringItem = {
  id: string;
  key: AlertKey;
  /** what it is, with whose it is, for a list: "Ridgeline Concrete, Workers' compensation" */
  title: string;
  /** what it is, without the owner's name, for a message to the owner: "Workers' compensation" */
  what: string;
  expires: string;
  days: number;
  stage: Stage;
  /** the worker it belongs to, for tickets */
  workerId?: string;
  /** the subcontractor it belongs to: its own documents, its plant, its crew's tickets, a carrier's licence */
  subId?: string;
  projectId?: string;
};

export type ExpiryInput = {
  workers: Pick<Worker, "id" | "name" | "company" | "tickets">[];
  subs: Pick<Subcontractor, "id" | "name" | "docs">[];
  plant: Pick<Plant, "id" | "name" | "projectId" | "status" | "ownerId" | "onboarding">[];
  projects: { id: string; name: string; closedAt?: string; details?: { publicLiability?: Cover; contractWorks?: Cover; workersComp?: Cover } }[];
  docs: Pick<Doc, "id" | "projectId" | "title" | "reviewDue">[];
  chemicals: Pick<Chemical, "id" | "name" | "projectId" | "status" | "sdsDate" | "sdsExpiry" | "onboarding" | "ownerId">[];
  carriers: { subId: string; eplNo: string; eplExpires: string | null }[];
  stages?: number[];
};

/** Every document that is at a notice stage, expired included, soonest first. */
export function expiringItems(i: ExpiryInput): ExpiringItem[] {
  const stages = i.stages?.length ? i.stages : DEFAULT_STAGES;
  const out: ExpiringItem[] = [];
  const open = new Set(i.projects.filter((p) => !p.closedAt).map((p) => p.id));
  const add = (x: Omit<ExpiringItem, "days" | "stage" | "expires"> & { expires: string | null | undefined }) => {
    if (!x.expires) return;
    const days = daysUntil(x.expires);
    const stage = stageOf(days, stages);
    if (stage) out.push({ ...x, expires: x.expires, days, stage });
  };

  for (const w of i.workers)
    for (const t of w.tickets) add({ id: `t-${t.id}`, key: "tickets", title: `${w.name}, ${t.kind}`, what: t.kind, expires: t.expires, workerId: w.id, ...(w.company !== "own" ? { subId: w.company } : {}) });

  for (const s of i.subs) for (const d of s.docs) add({ id: `d-${d.id}`, key: "insurances", title: `${s.name}, ${d.kind}`, what: d.kind, expires: d.expires, subId: s.id });
  for (const c of i.carriers) {
    const s = i.subs.find((x) => x.id === c.subId);
    if (c.eplNo && s) add({ id: `epl-${c.subId}`, key: "insurances", title: `${s.name}, EPA waste licence`, what: "EPA waste licence", expires: c.eplExpires, subId: s.id });
  }

  // plant that is approved and listed as working: not declined, not waiting for review, not off site
  for (const p of i.plant) {
    if (plantApproval(p) !== "Approved" || p.status === "Off site" || !open.has(p.projectId)) continue;
    const owner = p.ownerId && p.ownerId !== "own" ? i.subs.find((x) => x.id === p.ownerId) : undefined;
    for (const d of p.onboarding?.docs ?? [])
      add({ id: `pd-${p.id}-${d.id}`, key: "plantDocs", title: `${p.name}${owner ? ` (${owner.name})` : ""}, ${d.kind}`, what: `${p.name}, ${d.kind}`, expires: d.expires, projectId: p.projectId, ...(owner ? { subId: owner.id } : {}) });
  }

  for (const pr of i.projects) {
    if (pr.closedAt) continue;
    for (const [label, c] of [["Public liability insurance", pr.details?.publicLiability], ["Contract works insurance", pr.details?.contractWorks], ["Workers compensation insurance", pr.details?.workersComp]] as const)
      if (c?.expires) add({ id: `pi-${pr.id}-${label}`, key: "ownDocs", title: `${pr.name}, ${label}`, what: label, expires: c.expires, projectId: pr.id });
  }
  for (const d of i.docs) if (d.projectId === "all" || open.has(d.projectId)) add({ id: `doc-${d.id}`, key: "ownDocs", title: `${d.title}, review due`, what: `${d.title}, review due`, expires: d.reviewDue, ...(d.projectId !== "all" ? { projectId: d.projectId } : {}) });

  for (const c of i.chemicals) {
    if (c.status !== "In use" || (c.onboarding && c.onboarding.status !== "Approved")) continue;
    add({ id: `sds-${c.id}`, key: "sds", title: `${c.name}, safety data sheet`, what: `${c.name}, safety data sheet`, expires: sdsExpires(c.sdsDate, c.sdsExpiry), projectId: c.projectId, ...(c.ownerId && c.ownerId !== "own" ? { subId: c.ownerId } : {}) });
  }

  return out.sort((a, b) => a.days - b.days);
}

/** "expires in 12 days, on 4 Jan 2027", "expires today", "expired 3 days ago". */
export function whenText(days: number, expires: string, fmt: (iso: string) => string): string {
  if (days < 0) return `expired ${-days} ${-days === 1 ? "day" : "days"} ago`;
  if (days === 0) return "expires today";
  return `expires in ${days} ${days === 1 ? "day" : "days"}, on ${fmt(expires)}`;
}

/** The notice it is at, in words: "90-day notice", "on the day", "week 2 expired". */
export function stageText(s: Stage): string {
  return s.kind === "ahead" ? `${s.days}-day notice` : s.kind === "today" ? "on the day" : s.weeks === 0 ? "just expired" : `${s.weeks} ${s.weeks === 1 ? "week" : "weeks"} expired`;
}
