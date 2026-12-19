/**
 * SWMS rules, kept apart from the screens so the same checks run wherever a SWMS is used.
 * They follow what the model WHS Regulations ask a SWMS to hold: the high risk work, the hazards and risks,
 * the controls, and how the controls are put in place, monitored and reviewed. This is a working check,
 * not legal advice. A Victorian builder works under the OHS Regulations, which differ in places.
 */

import type { RiskLevel, Swms, SwmsSignature, Worker } from "./data";

const filled = (v?: string) => !!v && v.trim().length > 0;
const RANK: Record<RiskLevel, number> = { Low: 0, Medium: 1, High: 2, Extreme: 3 };

export type SwmsIssue = { text: string };

/** What stops a SWMS being activated. Empty means it can be. */
export function activationBlockers(sw: Swms): string[] {
  const out: string[] = [];
  if (sw.steps.length === 0) out.push("Add at least one work step.");
  const weak = sw.steps.filter((s) => !filled(s.hazard) || !filled(s.controls));
  if (weak.length) out.push(`${weak.length === 1 ? "A step has" : `${weak.length} steps have`} no hazard or no controls written.`);
  if (sw.highRisk && !(sw.categories ?? []).length) out.push("Choose the kind of high risk work this covers.");
  if (sw.highRisk && !filled(sw.supervisor)) out.push("Name the person who supervises the work.");
  if (sw.required.length === 0) out.push("Assign the workers who will do the work, so they can sign.");
  return out;
}

/** Things worth fixing that do not stop activation. */
export function advice(sw: Swms): string[] {
  const out: string[] = [];
  const noMonitor = sw.steps.filter((s) => !filled(s.monitoring)).length;
  if (noMonitor) out.push(`${noMonitor} of ${sw.steps.length} steps say nothing about how the controls are checked.`);
  const noResidual = sw.steps.filter((s) => !s.residual).length;
  if (noResidual) out.push(`${noResidual} of ${sw.steps.length} steps have no risk rating after the controls.`);
  const high = sw.steps.filter((s) => s.residual && RANK[s.residual] >= RANK.High).length;
  if (high) out.push(`${high} step${high === 1 ? "" : "s"} still rated High or Extreme after the controls. Look for a higher control.`);
  const worse = sw.steps.filter((s) => s.residual && RANK[s.residual] > RANK[s.risk]).length;
  if (worse) out.push(`${worse} step${worse === 1 ? "" : "s"} rated higher after the controls than before. Check the ratings.`);
  const unlinked = sw.steps.filter((s) => !s.riskId).length;
  if (unlinked) out.push(`${unlinked} of ${sw.steps.length} steps are not linked to a risk in the register, so a change to the risk will not show here.`);
  const r = sw.requirements;
  if (!r || !Object.values(r).some(filled)) out.push("Record the plant, tickets, permits, materials, PPE and emergency steps the work needs.");
  else if (!filled(r.emergency)) out.push("Say what happens in an emergency.");
  if (!sw.reviewDue) out.push("Set a day to review it.");
  return out;
}

/** The signature for a worker on the version in force, if there is one. */
export function signatureOf(sw: Pick<Swms, "signatures" | "version">, workerId: string): SwmsSignature | undefined {
  return (sw.signatures ?? []).find((s) => s.workerId === workerId && s.version === sw.version);
}

/** Builds the signature record. `drawn` is the saved pen path, when there is one. */
export function makeSignature(sw: Pick<Swms, "version">, worker: Pick<Worker, "id" | "name">, at: string, drawn?: string, by?: string): SwmsSignature {
  return { workerId: worker.id, name: worker.name, at, version: sw.version, method: drawn ? "drawn" : "typed", ...(drawn ? { path: drawn } : {}), ...(by && by !== worker.name ? { by } : {}) };
}

/** True when the review day has passed. */
export const reviewOverdue = (sw: Pick<Swms, "reviewDue" | "status">, today: string) => sw.status === "Active" && !!sw.reviewDue && sw.reviewDue < today;
