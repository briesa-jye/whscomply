/**
 * Onboarding requirements a builder adds on top of the standard ones. Builders ask for different things: one may
 * want an accreditation on its federally funded jobs, another may not. The standard rules (the white card, a
 * plant type's registrations, the contractor's insurance) stay as they are in code; this is what a builder adds.
 *
 * Every requirement is mandatory, and each one needs its evidence file. With none added, nothing here changes.
 * It is pure on purpose: the browser uses it today and a server can use it unchanged later.
 */
import type { PlantDocSpec } from "./plant-types";
import { todayISO } from "./format";

export type RequirementSubject = "worker" | "subcontractor" | "plant";

export type Requirement = {
  id: string;
  subject: RequirementSubject;
  /** the ticket, licence, document or accreditation. It is matched by name against what the person holds. */
  label: string;
  /** the evidence has to carry an expiry date, and must not have lapsed */
  needsExpiry: boolean;
  /** who it applies to. Workers and plant are either the builder's own or a contractor's. Subcontractors are always contractors. */
  who: "all" | "own" | "contractor";
  /** the projects it applies to. Empty means every project. */
  projectIds: string[];
  /** where to get it, or what is acceptable, shown to the person asked for it */
  note: string;
  addedBy: string;
  addedAt: string;
};

export const SUBJECT_LABEL: Record<RequirementSubject, string> = {
  worker: "Workers",
  subcontractor: "Subcontractors",
  plant: "Plant and equipment",
};

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");

/** The requirements that apply to this kind of person or thing, on this project. */
export function requirementsFor(
  list: Requirement[] | undefined,
  subject: RequirementSubject,
  projectId?: string,
  owner: "own" | "contractor" = "contractor",
): Requirement[] {
  return (list ?? []).filter(
    (r) =>
      r.subject === subject &&
      (subject === "subcontractor" || r.who === "all" || r.who === owner) &&
      (r.projectIds.length === 0 || (!!projectId && r.projectIds.includes(projectId))),
  );
}

/** Whether a worker's or plant's company is the builder's own. */
export const ownerKind = (company: string | undefined) =>
  !company || company === "own" ? ("own" as const) : ("contractor" as const);

type Held = { kind: string; expires: string | null; files?: unknown[] };

const daysLeft = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const [ty, tm, td] = todayISO().split("-").map(Number);
  return Math.round((new Date(y, m - 1, d).getTime() - new Date(ty, tm - 1, td).getTime()) / 86400000);
};

/** How each requirement stands, given what is held: whether anything answers it, and what is still wrong. */
export type RequirementStatus = { req: Requirement; found: boolean; problems: string[] };

export function requirementStatus(reqs: Requirement[], held: Held[]): RequirementStatus[] {
  return reqs.map((r) => {
    const mine = held.filter((h) => norm(h.kind) === norm(r.label));
    if (!mine.length) return { req: r, found: false, problems: [`Missing: ${r.label}`] };
    // if there are several, the one with the fewest problems counts
    const problems = mine.map((h) => {
      const p: string[] = [];
      if (!h.files?.length) p.push(`${r.label} has no file attached`);
      if (r.needsExpiry && !h.expires) p.push(`${r.label} has no expiry date`);
      if (h.expires && daysLeft(h.expires) < 0) p.push(`${r.label} has expired`);
      return p;
    });
    return { req: r, found: true, problems: problems.reduce((a, b) => (b.length < a.length ? b : a)) };
  });
}

/** What is wrong with each requirement, given what is held. Empty means all of them are met. */
export const requirementBlockers = (reqs: Requirement[], held: Held[]): string[] =>
  requirementStatus(reqs, held).flatMap((x) => x.problems);

export const workerRequirementBlockers = (reqs: Requirement[], w: { tickets: Held[] }) =>
  requirementBlockers(reqs, w.tickets);

export const subRequirementBlockers = (reqs: Requirement[], s: { docs: Held[] }) =>
  requirementBlockers(reqs, s.docs);

/** The key a plant document gets when it answers a builder's requirement. */
export const requirementKey = (r: Pick<Requirement, "id">) => `req-${r.id}`;

/** Requirements for plant, as the documents the submission form asks for. */
export const plantRequirementSpecs = (reqs: Requirement[]): PlantDocSpec[] =>
  reqs.map((r) => ({
    key: requirementKey(r),
    label: r.label,
    expiry: r.needsExpiry,
    help: r.note || undefined,
  }));

/** Whether the documents on a plant's onboarding answer each requirement. Used when it is approved. */
export const plantRequirementBlockers = (
  reqs: Requirement[],
  docs: (Held & { later?: boolean })[],
) =>
  requirementBlockers(
    reqs,
    docs.filter((d) => !d.later),
  );

/** What the builder asks of this plant: for the site it is on, and for the site it is being moved to. */
export function plantRequirementsFor(
  list: Requirement[] | undefined,
  p: { projectId: string; ownerId?: string; move?: { status: string; toProjectId: string } },
  extraSiteIds: string[] = [],
): Requirement[] {
  const sites = [p.projectId, ...(p.move?.status === "Requested" ? [p.move.toProjectId] : []), ...extraSiteIds];
  const out = new Map<string, Requirement>();
  for (const site of sites)
    for (const r of requirementsFor(list, "plant", site, ownerKind(p.ownerId))) out.set(r.id, r);
  return [...out.values()];
}

/** The requirements for plant going to a site, as they stand against the documents the plant already has. */
export const plantRequirementStatus = (reqs: Requirement[], docs: (Held & { later?: boolean })[]) =>
  requirementStatus(
    reqs,
    docs.filter((d) => !d.later),
  );

/**
 * Put a document answering a requirement on a plant's list. A document of the same name is replaced, so a
 * lapsed one can be renewed the same way. It starts unverified: the site staff check it.
 */
export function withRequirementDoc<D extends { id: string; kind: string; expires: string | null; files?: unknown[]; verified: boolean; key?: string; later?: boolean }>(
  docs: D[],
  req: Pick<Requirement, "id" | "label">,
  input: { expires: string | null; files: D["files"] },
  newId: () => string,
): D[] {
  const same = (d: D) => !d.later && norm(d.kind) === norm(req.label);
  if (docs.some(same))
    return docs.map((d) => (same(d) ? { ...d, key: d.key ?? requirementKey(req), expires: input.expires, files: input.files, verified: false } : d));
  return [...docs, { id: newId(), kind: req.label, key: requirementKey(req), expires: input.expires, files: input.files, verified: false } as D];
}

/** A short line for the list: who it applies to and where. */
export function requirementScope(r: Requirement, projectName: (id: string) => string): string {
  const who =
    r.subject === "subcontractor"
      ? "every subcontractor"
      : r.who === "all"
        ? `all ${r.subject === "worker" ? "workers" : "plant"}`
        : r.who === "own"
          ? `our own ${r.subject === "worker" ? "workers" : "plant"}`
          : `contractor ${r.subject === "worker" ? "workers" : "plant"}`;
  const where = r.projectIds.length === 0 ? "on every project" : `on ${r.projectIds.map(projectName).join(", ")}`;
  return `${who}, ${where}`;
}

/** What this builder adds for a worker on a project: the requirements for their own staff or for a contractor's. */
export const workerRequirementsFor = (
  list: Requirement[] | undefined,
  projectId: string | undefined,
  company: string | undefined,
) => requirementsFor(list, "worker", projectId, ownerKind(company));
