import type { Action, Project, Subcontractor } from "../data";
import type { Attachment } from "../files";
import { checkMovement } from "./check";
import { adapterFor, factorSetFor, type JurisdictionAdapter } from "./jurisdictions";
import {
  classOf,
  determineTracking,
  emissionsFor,
  estimateLevy,
  levyAreaFor,
  materialOf,
  suggestClass,
  toTonnes,
  treatmentOf,
} from "./services";
import type {
  CarrierProfile,
  ClassificationRecord,
  DestinationType,
  EnvState,
  Facility,
  LevyArea,
  LevyRate,
  ProjectWasteTarget,
  RuleVersions,
  TrackingRecord,
  Unit,
  WasteMovement,
} from "./types";

/**
 * Pure changes to the module's state. Each takes the state and returns the new state, never touching storage,
 * so they can be tested on their own and the store only has to write the result.
 */

export type OpCtx = {
  projects: Project[];
  subs: Subcontractor[];
  /** the person making the change */
  user: string;
  today: string;
  now: string;
};

const uid = () => Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3);

const adapter = (env: EnvState) => adapterFor(env.config.jurisdiction);

export const projectLevyArea = (env: EnvState, p: Project | undefined) =>
  levyAreaFor(
    [p?.address, p?.details?.suburb, p?.details?.council].filter(Boolean).join(" "),
    adapter(env),
    p ? env.config.levyAreas[p.id] : undefined,
  );

const versionsFor = (env: EnvState, m: WasteMovement, area: LevyArea | null, tracking?: TrackingRecord): RuleVersions => {
  const a = adapter(env);
  const rate = area && area !== "None" ? [...env.rates, ...a.levyRates].find((r) => r.area === area && r.effectiveFrom <= m.date && (r.effectiveTo === null || m.date <= r.effectiveTo)) : undefined;
  return { levy: rate?.id ?? null, tracking: tracking?.ruleId ? [tracking.ruleId] : [], factorSet: env.config.factorSetId };
};

/** Runs the levy, tracking and lawful-disposal checks for one load and returns the updated load. */
export function recheck(env: EnvState, m: WasteMovement, ctx: OpCtx): { movement: WasteMovement; tracking: TrackingRecord } {
  const a = adapter(env);
  const project = ctx.projects.find((p) => p.id === m.projectId);
  const area = projectLevyArea(env, project).area;
  const facility = env.facilities.find((f) => f.id === m.facilityId);
  const classification = env.classifications.find((c) => c.id === m.classificationId);
  const effClass = classification?.confirmedClass ?? m.classCode;

  const dec = determineTracking(
    { date: m.date, materialId: m.materialId, classCode: effClass, tonnes: m.tonnes, sheetingM2: m.sheetingM2 },
    { levyArea: area, facilityState: facility?.jurisdiction ?? null, siteState: env.config.jurisdiction },
    a,
  );
  const prev = env.tracking.find((t) => t.id === m.trackingId);
  const tracking: TrackingRecord = {
    id: prev?.id ?? `tr-${uid()}`,
    movementId: m.id,
    required: dec.required,
    ruleId: dec.ruleId,
    reasons: dec.reasons,
    checklist: dec.checklist,
    // a decision that has changed needs a person to look again
    confirmedBy: prev && prev.required === dec.required ? prev.confirmedBy : "",
    confirmedAt: prev && prev.required === dec.required ? prev.confirmedAt : null,
    externalRef: prev?.externalRef ?? "",
    status: dec.required ? (prev?.externalRef ? "Recorded" : "Required") : "Not required",
    files: prev?.files,
  };

  const levy = estimateLevy({ date: m.date, tonnes: m.tonnes, destination: m.destination, classCode: effClass }, area, a, env.rates);
  const sub = ctx.subs.find((s) => s.id === m.carrierId);
  const carrier = env.carriers.find((c) => c.subId === m.carrierId);
  const moved: WasteMovement = {
    ...m,
    trackingId: tracking.id,
    levyLiable: levy.status === "estimate" || levy.status === "no-area" || levy.status === "no-rate",
    levyEstimate: levy.status === "estimate" ? levy.amount : null,
  };
  moved.checks = checkMovement(moved, { a, facility, carrier, sub, classification, tracking, versions: versionsFor(env, moved, area, tracking), now: ctx.now });
  return { movement: moved, tracking };
}

const putMovement = (env: EnvState, m: WasteMovement, tracking?: TrackingRecord): EnvState => ({
  ...env,
  movements: env.movements.some((x) => x.id === m.id) ? env.movements.map((x) => (x.id === m.id ? m : x)) : [m, ...env.movements],
  tracking: tracking ? (env.tracking.some((t) => t.id === tracking.id) ? env.tracking.map((t) => (t.id === tracking.id ? tracking : t)) : [tracking, ...env.tracking]) : env.tracking,
});

/* ---------- capture ---------- */

export type CaptureInput = {
  projectId: string;
  date: string;
  time: string;
  materialId: string;
  quantity: number;
  unit: Unit;
  binM3?: number;
  weighbridge: boolean;
  ticketNo: string;
  carrierId: string;
  vehicle: string;
  vehicleRego: string;
  facilityId: string;
  destination: DestinationType;
  cost: number | null;
  distanceKm: number | null;
  sheetingM2: number | null;
  notes: string;
  files: Attachment[];
  liquid?: boolean;
  suspectContamination?: boolean;
  fromDocket?: boolean;
};

/** Records a load, suggests its class, decides whether tracking applies and runs the checks. Nothing is verified. */
export function captureMovement(env: EnvState, i: CaptureInput, ctx: OpCtx): { env: EnvState; movement: WasteMovement } {
  const a = adapter(env);
  const mat = materialOf(a, i.materialId);
  if (!mat) throw new Error("Pick a material.");
  const w = toTonnes(i.quantity, i.unit, mat, { binM3: i.binM3, densities: env.config.densities, weighbridge: i.weighbridge });
  const sug = suggestClass(mat, a, { liquid: i.liquid, suspectContamination: i.suspectContamination });
  const id = `wm-${uid()}`;
  const cls: ClassificationRecord = {
    id: `cl-${uid()}`,
    movementId: id,
    materialId: mat.id,
    suggestedClass: sug.suggested,
    steps: sug.steps,
    needsAssessment: sug.needsAssessment,
    confirmedClass: null,
    confirmedBy: "",
    confirmedAt: null,
  };
  const carrier = ctx.subs.find((s) => s.id === i.carrierId);
  const base: WasteMovement = {
    id,
    projectId: i.projectId,
    date: i.date,
    time: i.time,
    materialId: mat.id,
    classCode: sug.suggested,
    quantity: i.quantity,
    unit: i.unit,
    binM3: i.binM3,
    tonnes: w.tonnes,
    tonnesBasis: w.basis,
    ticketNo: i.ticketNo.trim(),
    carrierId: i.carrierId,
    carrierName: carrier?.name ?? "",
    vehicle: i.vehicle,
    vehicleRego: i.vehicleRego.trim().toUpperCase(),
    facilityId: i.facilityId,
    destination: i.destination,
    levyLiable: false,
    levyEstimate: null,
    levyInvoiced: null,
    cost: i.cost,
    distanceKm: i.distanceKm,
    sheetingM2: i.sheetingM2,
    notes: i.notes.trim(),
    files: i.files,
    status: "submitted",
    checks: null,
    verifiedBy: "",
    verifiedAt: null,
    classificationId: cls.id,
    trackingId: null,
    fromDocket: !!i.fromDocket,
    rev: 1,
    revisions: [],
    createdBy: ctx.user,
    createdAt: ctx.now,
  };
  const withCls: EnvState = { ...env, classifications: [cls, ...env.classifications] };
  const r = recheck(withCls, base, ctx);
  return { env: putMovement(withCls, r.movement, r.tracking), movement: r.movement };
}

/* ---------- confirmations by a named person ---------- */

const find = (env: EnvState, id: string) => {
  const m = env.movements.find((x) => x.id === id);
  if (!m) throw new Error("Load not found.");
  return m;
};

/** A person confirms the class. Only now does the class bind. */
export function confirmClass(env: EnvState, id: string, code: string, ctx: OpCtx, labReports?: Attachment[]): EnvState {
  const m = find(env, id);
  const cls = env.classifications.find((c) => c.id === m.classificationId);
  if (!cls) throw new Error("No classification on this load.");
  if (!classOf(adapter(env), code)) throw new Error("Unknown class.");
  const next: ClassificationRecord = {
    ...cls,
    confirmedClass: code,
    confirmedBy: ctx.user,
    confirmedAt: ctx.now,
    labReports: labReports ?? cls.labReports,
  };
  const e2 = { ...env, classifications: env.classifications.map((c) => (c.id === next.id ? next : c)) };
  const r = recheck(e2, { ...m, classCode: code }, ctx);
  return putMovement(e2, unverify(r.movement), r.tracking);
}

export function attachLabReport(env: EnvState, id: string, files: Attachment[], ctx: OpCtx): EnvState {
  const m = find(env, id);
  const cls = env.classifications.find((c) => c.id === m.classificationId);
  if (!cls) return env;
  const e2 = { ...env, classifications: env.classifications.map((c) => (c.id === cls.id ? { ...c, labReports: [...(c.labReports ?? []), ...files] } : c)) };
  return putMovement(e2, recheck(e2, m, ctx).movement);
}

/** A person confirms the tracking decision and, where it applies, types in the EPA reference. */
export function confirmTracking(env: EnvState, id: string, ref: string, ctx: OpCtx): EnvState {
  const m = find(env, id);
  const t = env.tracking.find((x) => x.id === m.trackingId);
  if (!t) throw new Error("Tracking has not been assessed.");
  const nextT: TrackingRecord = {
    ...t,
    confirmedBy: ctx.user,
    confirmedAt: ctx.now,
    externalRef: ref.trim(),
    status: t.required ? (ref.trim() ? "Recorded" : "Required") : "Not required",
  };
  const e2 = { ...env, tracking: env.tracking.map((x) => (x.id === nextT.id ? nextT : x)) };
  return putMovement(e2, recheck(e2, m, ctx).movement, nextT);
}

/** Clears verification when something it relied on changes, so a stale "verified" is never shown. */
function unverify(m: WasteMovement): WasteMovement {
  if (m.status !== "verified") return m;
  return { ...m, status: "submitted", verifiedBy: "", verifiedAt: null };
}

/** A person verifies the load. Refused while any check fails: fix the cause or flag the load instead. */
export function verifyMovement(env: EnvState, id: string, ctx: OpCtx): EnvState {
  const m = find(env, id);
  const r = recheck(env, m, ctx);
  if (r.movement.checks?.level === "fail") throw new Error("A check is failing. Fix it, or flag the load.");
  const mat = materialOf(adapter(env), m.materialId)!;
  const set = factorSetFor(env.config.factorSetId);
  const em = emissionsFor(r.movement, mat, set, ctx.now);
  const old = env.emissions.filter((e) => e.movementId === id && !e.supersededBy);
  const newId = `em-${uid()}`;
  const emissions = [
    ...(em ? [{ ...em, id: newId }] : []),
    ...env.emissions.map((e) => (old.some((o) => o.id === e.id) ? { ...e, supersededBy: em ? newId : "removed" } : e)),
  ];
  const verified: WasteMovement = { ...r.movement, status: "verified", verifiedBy: ctx.user, verifiedAt: ctx.now };
  return { ...putMovement(env, verified, r.tracking), emissions };
}

export const flagMovement = (env: EnvState, id: string, note: string, ctx: OpCtx): EnvState => {
  const m = find(env, id);
  return putMovement(env, { ...m, status: "flagged", notes: note ? `${m.notes ? m.notes + "\n" : ""}Flagged by ${ctx.user}: ${note}` : m.notes });
};

/* ---------- revisions and deletes ---------- */

export type MovementPatch = Partial<Pick<WasteMovement, "date" | "time" | "ticketNo" | "carrierId" | "carrierName" | "vehicle" | "vehicleRego" | "facilityId" | "destination" | "cost" | "distanceKm" | "sheetingM2" | "notes" | "levyInvoiced" | "files">> & {
  materialId?: string;
  quantity?: number;
  unit?: Unit;
  weighbridge?: boolean;
};

/** Edits make a new revision. The old version is kept, and a verified load goes back to unverified. */
export function reviseMovement(env: EnvState, id: string, patch: MovementPatch, summary: string, ctx: OpCtx): EnvState {
  const old = find(env, id);
  const a = adapter(env);
  let next: WasteMovement = { ...old, ...patch, tonnesBasis: old.tonnesBasis };
  const mat = materialOf(a, next.materialId);
  if (mat && (patch.quantity !== undefined || patch.unit !== undefined || patch.materialId || patch.weighbridge !== undefined)) {
    const q = patch.quantity ?? old.quantity;
    const u = patch.unit ?? old.unit;
    const w = toTonnes(q, u, mat, { binM3: old.binM3, densities: env.config.densities, weighbridge: patch.weighbridge ?? old.tonnesBasis === "weighbridge" });
    next = { ...next, quantity: q, unit: u, tonnes: w.tonnes, tonnesBasis: w.basis };
  }
  if (patch.carrierId !== undefined) next.carrierName = ctx.subs.find((s) => s.id === patch.carrierId)?.name ?? "";
  next = {
    ...next,
    rev: old.rev + 1,
    revisions: [...old.revisions, { rev: old.rev, at: ctx.now, by: ctx.user, summary, before: JSON.stringify({ ...old, revisions: [] }) }],
    status: old.status === "verified" || old.status === "flagged" ? "submitted" : old.status,
    verifiedBy: "",
    verifiedAt: null,
  };
  const r = recheck(env, next, ctx);
  return putMovement(env, r.movement, r.tracking);
}

/** Deletes are soft: the load stays on record, marked deleted, and is left out of totals. */
export const softDeleteMovement = (env: EnvState, id: string, ctx: OpCtx): EnvState =>
  putMovement(env, { ...find(env, id), deletedAt: ctx.now, status: "draft" });

export const restoreMovement = (env: EnvState, id: string): EnvState => {
  const m = find(env, id);
  return putMovement(env, { ...m, deletedAt: undefined, status: "submitted" });
};

/** Recheck every open load, for example after a facility or carrier changed. */
export function recheckAll(env: EnvState, ctx: OpCtx): EnvState {
  let e = env;
  for (const m of env.movements) {
    if (m.deletedAt || m.status === "verified") continue;
    const r = recheck(e, m, ctx);
    e = putMovement(e, r.movement, r.tracking);
  }
  return e;
}

/* ---------- reference records ---------- */

export function upsertFacility(env: EnvState, f: Omit<Facility, "id"> & { id?: string }, ctx: OpCtx): EnvState {
  const id = f.id ?? `fc-${uid()}`;
  const next: Facility = { ...f, id };
  const e2 = { ...env, facilities: env.facilities.some((x) => x.id === id) ? env.facilities.map((x) => (x.id === id ? next : x)) : [next, ...env.facilities] };
  return recheckAll(e2, ctx);
}

/** A person says they checked the facility's licence and what it allows. */
export const verifyFacility = (env: EnvState, id: string, ctx: OpCtx): EnvState =>
  recheckAll({ ...env, facilities: env.facilities.map((f) => (f.id === id ? { ...f, verifiedAt: ctx.today, verifiedBy: ctx.user } : f)) }, ctx);

export function upsertCarrier(env: EnvState, c: CarrierProfile, ctx: OpCtx): EnvState {
  const e2 = { ...env, carriers: env.carriers.some((x) => x.subId === c.subId) ? env.carriers.map((x) => (x.subId === c.subId ? c : x)) : [c, ...env.carriers] };
  return recheckAll(e2, ctx);
}

export const setTarget = (env: EnvState, t: ProjectWasteTarget): EnvState => ({
  ...env,
  targets: env.targets.some((x) => x.projectId === t.projectId) ? env.targets.map((x) => (x.projectId === t.projectId ? t : x)) : [...env.targets, t],
});

export const setLevyArea = (env: EnvState, projectId: string, area: LevyArea | null, ctx: OpCtx): EnvState => {
  const levyAreas = { ...env.config.levyAreas };
  if (area) levyAreas[projectId] = area;
  else delete levyAreas[projectId];
  return recheckAll({ ...env, config: { ...env.config, levyAreas } }, ctx);
};

export const addWorkspaceRate = (env: EnvState, r: Omit<LevyRate, "id" | "workspace">, ctx: OpCtx): EnvState =>
  recheckAll({ ...env, rates: [{ ...r, id: `wr-${uid()}`, workspace: true }, ...env.rates] }, ctx);

export const setDensity = (env: EnvState, materialId: string, value: number | null): EnvState => {
  const densities = { ...env.config.densities };
  if (value === null) delete densities[materialId];
  else densities[materialId] = value;
  return { ...env, config: { ...env.config, densities } };
};

export const markSetUp = (env: EnvState, projectId: string): EnvState =>
  env.config.setUp.includes(projectId) ? env : { ...env, config: { ...env.config, setUp: [...env.config.setUp, projectId] } };

/** Recalculates emissions for every verified load with a factor set. Old figures are kept and marked superseded. */
export function recalcEmissions(env: EnvState, setId: string, ctx: OpCtx): EnvState {
  const a = adapter(env);
  const set = factorSetFor(setId);
  let emissions = [...env.emissions];
  for (const m of env.movements) {
    if (m.deletedAt || m.status !== "verified") continue;
    const mat = materialOf(a, m.materialId);
    const em = mat ? emissionsFor(m, mat, set, ctx.now) : null;
    if (!em) continue;
    const nid = `em-${uid()}`;
    emissions = emissions.map((e) => (e.movementId === m.id && !e.supersededBy ? { ...e, supersededBy: nid } : e));
    emissions.push({ ...em, id: nid });
  }
  return { ...env, config: { ...env.config, factorSetId: setId }, emissions };
}

export { treatmentOf };

/* ---------- corrective actions ---------- */

const addDays = (iso: string, n: number) => {
  const d = new Date(iso + "T00:00:00");
  d.setDate(d.getDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Corrective actions for failed checks and carrier licences running out, skipping ones that already exist. */
export function envActions(env: EnvState, ctx: OpCtx, existing: Action[], warnDays = 30): Action[] {
  const out: Action[] = [];
  const has = (label: string) => existing.some((x) => x.sourceLabel === label && x.status === "Open") || out.some((x) => x.sourceLabel === label);
  const push = (projectId: string, title: string, label: string, owner: string, due: string) => {
    if (!has(label)) out.push({ id: `ac-${uid()}`, projectId, title, source: "Environment", sourceLabel: label, owner, due, status: "Open" });
  };
  for (const m of env.movements) {
    if (m.deletedAt || m.status === "verified") continue;
    const project = ctx.projects.find((p) => p.id === m.projectId);
    for (const it of m.checks?.items ?? []) {
      if (it.level !== "fail") continue;
      push(m.projectId, `${it.label}: ${it.reason}${it.next ? " " + it.next : ""}`.slice(0, 220), `Env ${m.id}:${it.id}`, project?.manager ?? ctx.user, addDays(ctx.today, 7));
    }
  }
  for (const c of env.carriers) {
    if (!c.eplNo || !c.eplExpires) continue;
    const sub = ctx.subs.find((s) => s.id === c.subId);
    const left = Math.round((new Date(c.eplExpires + "T00:00:00").getTime() - new Date(ctx.today + "T00:00:00").getTime()) / 86400000);
    if (left <= warnDays) {
      const pid = sub?.projects[0] ?? "all";
      const owner = ctx.projects.find((p) => p.id === pid)?.manager ?? ctx.user;
      push(pid, left < 0 ? `${sub?.name ?? "A carrier"}: EPA waste licence expired ${c.eplExpires}. Stop using them for licensed waste until renewed.` : `${sub?.name ?? "A carrier"}: EPA waste licence expires ${c.eplExpires}. Ask for the renewed licence.`, `Env licence ${c.subId}`, owner, addDays(ctx.today, left < 0 ? 3 : Math.max(1, left - 7)));
    }
  }
  return out;
}

export type { JurisdictionAdapter };
