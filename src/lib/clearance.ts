/**
 * "Clear to start": one answer per programme task. Everything that must be true before a crew starts the work,
 * checked against the records the app already holds. Pure functions, so the same rules can run on a server later.
 *
 * Blocked  something stops the work starting (a SWMS not signed, an expired ticket, plant out of service).
 * Watch    it can start, but something needs attention soon.
 * Clear    nothing found.
 */

import {
  daysUntil,
  expiryOf,
  hasWhiteCard,
  type Permit,
  type PermitKind,
  type Plant,
  type ProgTask,
  type Subcontractor,
  type Swms,
  type Worker,
} from "./data";

export type CheckState = "ok" | "watch" | "blocked";

export type Check = {
  id: "swms" | "contractor" | "tickets" | "induction" | "permit" | "plant";
  label: string;
  state: CheckState;
  detail: string;
  /** where to fix it */
  href: string;
};

export type Clearance = {
  task: ProgTask;
  status: "clear" | "watch" | "blocked";
  checks: Check[];
  /** days until the task starts. Negative once it has started. */
  startsIn: number;
};

export type ClearanceInput = {
  swms: Swms[];
  workers: Worker[];
  subs: Subcontractor[];
  permits: Permit[];
  plant: Plant[];
  /** days ahead a ticket or document counts as expiring */
  warn?: number;
  /** today, yyyy-mm-dd. Defaults to the real day. Only the prestart check uses it. */
  today?: string;
};

/** Finds a SWMS for the task by shared words, since a task and its SWMS are named by people. */
export function swmsFor(task: Pick<ProgTask, "name" | "projectId" | "swmsId">, all: Swms[]): Swms | undefined {
  if (task.swmsId) {
    const linked = all.find((w) => w.id === task.swmsId);
    if (linked) {
      // a newer version replaces the one that was linked
      if (linked.status !== "Superseded") return linked;
      const root = all.filter((w) => w.projectId === linked.projectId && w.title === linked.title && w.status === "Active");
      if (root[0]) return root[0];
    }
  }
  const words = task.name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 4);
  return all.find(
    (w) => w.projectId === task.projectId && w.status === "Active" && words.some((x) => w.title.toLowerCase().includes(x)),
  );
}

const PERMIT_WORDS: [RegExp, PermitKind][] = [
  [/hot work|weld|grind|cutting|torch/i, "Hot work"],
  [/confined|tank|manhole|pit entry/i, "Confined space"],
  [/excavat|trench|earthwork|dig|pile|bored/i, "Excavation"],
  [/height|scaffold|roof|facade|edge|formwork/i, "Working at height"],
  [/isolat|switchboard|live electrical|energis/i, "Electrical isolation"],
  [/crane|lift|hoist/i, "Crane lift"],
  [/demoli|strip.?out/i, "Demolition"],
];

const PLANT_WORDS: [RegExp, RegExp][] = [
  [/crane|lift/i, /crane|hoist/i],
  [/excavat|trench|earthwork|dig/i, /excavator|backhoe|loader|bobcat|skid/i],
  [/scaffold/i, /scaffold/i],
  [/concrete|pour|pump/i, /pump|concrete/i],
  [/pile|bored/i, /pile|rig|drill/i],
  [/roof|height/i, /ewp|boom|scissor|elevated/i],
];

/** The subcontractor who has the task, found by company name or by trade. */
export function subFor(task: Pick<ProgTask, "assignee" | "trade">, subs: Subcontractor[]): Subcontractor | undefined {
  const a = (task.assignee ?? "").toLowerCase();
  return (
    subs.find((s) => a && s.name.toLowerCase() === a) ??
    subs.find((s) => s.trade.toLowerCase() === (task.trade ?? "").toLowerCase() && !a)
  );
}

const list = (names: string[], max = 3) =>
  names.length <= max ? names.join(", ") : `${names.slice(0, max).join(", ")} and ${names.length - max} more`;

export function clearanceFor(task: ProgTask, input: ClearanceInput): Clearance {
  const warn = input.warn ?? 30;
  const checks: Check[] = [];
  const startsIn = daysUntil(task.start);
  const sub = subFor(task, input.subs);

  /* the people who will do the work: the subcontractor's crew on this project, else nobody we can check */
  const crew = sub ? input.workers.filter((w) => w.company === sub.id && w.projects.includes(task.projectId)) : [];

  /* SWMS */
  if (task.needsSwms) {
    const sw = swmsFor(task, input.swms);
    if (!sw) {
      checks.push({ id: "swms", label: "SWMS", state: "blocked", detail: "High risk work and no active SWMS found for it.", href: "/dashboard/swms" });
    } else {
      const owed = sw.required.filter((id) => !sw.signed.includes(id));
      const names = owed.map((id) => input.workers.find((w) => w.id === id)?.name ?? "A worker");
      checks.push(
        owed.length
          ? { id: "swms", label: "SWMS", state: "blocked", detail: `${sw.title}: ${owed.length} not signed (${list(names)}).`, href: "/dashboard/swms" }
          : { id: "swms", label: "SWMS", state: "ok", detail: `${sw.title} signed by everyone required.`, href: "/dashboard/swms" },
      );
    }
  }

  /* contractor approval and insurance */
  if (sub) {
    const docs = sub.docs.filter((d) => d.expires);
    const lapsed = docs.filter((d) => expiryOf(d.expires, warn) === "expired").map((d) => d.kind);
    const soon = docs.filter((d) => expiryOf(d.expires, warn) === "soon").map((d) => d.kind);
    if (!sub.approved) checks.push({ id: "contractor", label: "Contractor", state: "blocked", detail: `${sub.name} is not approved yet.`, href: "/dashboard/subcontractors" });
    else if (lapsed.length) checks.push({ id: "contractor", label: "Contractor", state: "blocked", detail: `${sub.name}: ${list(lapsed)} expired.`, href: "/dashboard/subcontractors" });
    else if (soon.length) checks.push({ id: "contractor", label: "Contractor", state: "watch", detail: `${sub.name}: ${list(soon)} expiring soon.`, href: "/dashboard/subcontractors" });
    else checks.push({ id: "contractor", label: "Contractor", state: "ok", detail: `${sub.name} approved, insurance current.`, href: "/dashboard/subcontractors" });
  }

  /* tickets and white cards */
  if (sub) {
    if (!crew.length) {
      checks.push({ id: "tickets", label: "Tickets", state: "watch", detail: `No ${sub.name} crew is allocated to this project yet.`, href: "/dashboard/people" });
    } else {
      const noCard = crew.filter((w) => !hasWhiteCard(w)).map((w) => w.name);
      const lapsed = crew.filter((w) => w.tickets.some((t) => expiryOf(t.expires, warn) === "expired")).map((w) => w.name);
      const soon = crew.filter((w) => w.tickets.some((t) => expiryOf(t.expires, warn) === "soon")).map((w) => w.name);
      if (noCard.length) checks.push({ id: "tickets", label: "Tickets", state: "blocked", detail: `No white card: ${list(noCard)}.`, href: "/dashboard/people" });
      else if (lapsed.length) checks.push({ id: "tickets", label: "Tickets", state: "blocked", detail: `Expired ticket: ${list(lapsed)}.`, href: "/dashboard/people" });
      else if (soon.length) checks.push({ id: "tickets", label: "Tickets", state: "watch", detail: `Ticket expiring soon: ${list(soon)}.`, href: "/dashboard/people" });
      else checks.push({ id: "tickets", label: "Tickets", state: "ok", detail: `${crew.length} on the crew, tickets valid.`, href: "/dashboard/people" });
    }
  }

  /* site induction */
  if (crew.length) {
    const not = crew.filter((w) => !w.inducted.includes(task.projectId)).map((w) => w.name);
    checks.push(
      not.length
        ? { id: "induction", label: "Induction", state: "blocked", detail: `Not inducted: ${list(not)}.`, href: "/dashboard/inductions" }
        : { id: "induction", label: "Induction", state: "ok", detail: "Whole crew inducted to this site.", href: "/dashboard/inductions" },
    );
  }

  /* permit to work */
  const kind = PERMIT_WORDS.find(([re]) => re.test(task.name))?.[1];
  if (kind && task.needsSwms) {
    const day = task.start > (input.today ?? "") ? task.start : (input.today ?? task.start);
    const p = input.permits.find((x) => x.projectId === task.projectId && x.kind === kind && x.status === "Approved" && x.from <= day && x.until >= day);
    const asked = input.permits.some((x) => x.projectId === task.projectId && x.kind === kind && x.status === "Requested");
    checks.push(
      p
        ? { id: "permit", label: "Permit", state: "ok", detail: `${kind} permit approved.`, href: "/dashboard/permits" }
        : asked
          ? { id: "permit", label: "Permit", state: "watch", detail: `${kind} permit requested, waiting for approval.`, href: "/dashboard/permits" }
          : { id: "permit", label: "Permit", state: startsIn <= 1 ? "blocked" : "watch", detail: `This looks like ${kind.toLowerCase()} work and no permit is open.`, href: "/dashboard/permits" },
    );
  }

  /* plant it will use */
  const plantRe = PLANT_WORDS.find(([re]) => re.test(task.name))?.[1];
  if (plantRe) {
    const units = input.plant.filter((p) => p.projectId === task.projectId && (plantRe.test(p.kind) || plantRe.test(p.name)));
    if (units.length) {
      const out = units.filter((p) => p.status === "Out of service").map((p) => p.name);
      const overdue = units.filter((p) => p.status !== "Out of service" && p.nextService && daysUntil(p.nextService) < 0).map((p) => p.name);
      const tag = units.filter((p) => p.tagDue && daysUntil(p.tagDue) < 0).map((p) => p.name);
      if (out.length === units.length) checks.push({ id: "plant", label: "Plant", state: "blocked", detail: `Out of service: ${list(out)}.`, href: "/dashboard/plant" });
      else if (overdue.length) checks.push({ id: "plant", label: "Plant", state: "blocked", detail: `Service overdue: ${list(overdue)}.`, href: "/dashboard/plant" });
      else if (tag.length) checks.push({ id: "plant", label: "Plant", state: "watch", detail: `Test and tag overdue: ${list(tag)}.`, href: "/dashboard/plant" });
      else checks.push({ id: "plant", label: "Plant", state: "ok", detail: `${list(units.map((p) => p.name))} in service.`, href: "/dashboard/plant" });
    }
  }

  const status = checks.some((c) => c.state === "blocked") ? "blocked" : checks.some((c) => c.state === "watch") ? "watch" : "clear";
  return { task, status, checks, startsIn };
}

/** Tasks that have not finished and start within `days`, soonest first. Tasks already running are included. */
export function upcoming(tasks: ProgTask[], days = 7): ProgTask[] {
  return tasks
    .filter((t) => t.progress < 100 && daysUntil(t.start) <= days)
    .sort((a, b) => a.start.localeCompare(b.start));
}

export function clearAll(tasks: ProgTask[], input: ClearanceInput, days = 7): Clearance[] {
  return upcoming(tasks, days).map((t) => clearanceFor(t, input));
}

export const STATUS_TEXT = { clear: "Clear to start", watch: "Clear, watch", blocked: "Not clear" } as const;
