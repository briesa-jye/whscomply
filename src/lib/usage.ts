import type { Invite, Project, Subcontractor, Worker } from "./data";
import { PLANS, type PlanName } from "./billing";

/** Closed and archived projects never count. */
export const liveProjects = (projects: Project[]) =>
  projects.filter((p) => !p.closedAt && p.status !== "Complete");

type Business = {
  settings: { plan?: PlanName };
  projects: Project[];
  workers: Worker[];
  subs: Subcontractor[];
  invites: Invite[];
};

const liveIds = (projects: Project[]) => new Set(liveProjects(projects).map((p) => p.id));

/** The builder's own workers on a live project. A subcontractor's crew counts as that subcontractor, not here. */
export function activeWorkers(b: Pick<Business, "workers" | "projects">) {
  const live = liveIds(b.projects);
  return b.workers.filter((w) => w.company === "own" && w.projects.some((p) => live.has(p)));
}

/** Subcontractors on a live project, or waiting to answer an invitation to one. */
export function activeSubs(b: Pick<Business, "subs" | "invites" | "projects">) {
  const live = liveIds(b.projects);
  return b.subs.filter(
    (s) => s.projects.some((p) => live.has(p)) || b.invites.some((i) => i.subId === s.id && i.status === "Pending" && live.has(i.projectId)),
  );
}

const planOf = (b: Pick<Business, "settings">): PlanName => (b.settings.plan && PLANS[b.settings.plan] ? b.settings.plan : "Medium");
const room = (plan: PlanName, limit: number, what: string) =>
  `Your ${plan} plan covers ${limit} active ${what} and they are all in use. Change plan under Settings, Billing.`;

/** Why one of the builder's own workers cannot go onto these projects, or null if there is room. */
export function workerCapReason(b: Business, company: string, projectIds: string[], workerId?: string) {
  const live = liveIds(b.projects);
  if (company !== "own" || !projectIds.some((p) => live.has(p))) return null;
  const now = activeWorkers(b);
  const plan = planOf(b);
  return now.some((w) => w.id === workerId) || now.length < PLANS[plan].workers ? null : room(plan, PLANS[plan].workers, "workers");
}

/** Why a subcontractor cannot be invited to these projects, or null if there is room. */
export function subCapReason(b: Business, projectIds: string[], subId?: string) {
  const live = liveIds(b.projects);
  if (!projectIds.some((p) => live.has(p))) return null;
  const now = activeSubs(b);
  const plan = planOf(b);
  return now.some((s) => s.id === subId) || now.length < PLANS[plan].subs ? null : room(plan, PLANS[plan].subs, "subcontractors");
}

/** Why a plan cannot hold the business as it stands, or null if it fits. */
export function planBlocker(plan: PlanName, b: Omit<Business, "settings">): string | null {
  const { workers, subs } = PLANS[plan];
  const w = activeWorkers(b).length;
  const s = activeSubs(b).length;
  if (w > workers) return `${plan} allows up to ${workers} active workers and you have ${w}.`;
  if (s > subs) return `${plan} allows up to ${subs} active subcontractors and you have ${s}.`;
  return null;
}

export const gstOn = (price: number) => Math.round(price * 10) / 100;
