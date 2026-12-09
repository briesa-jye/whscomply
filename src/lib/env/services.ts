import type { JurisdictionAdapter } from "./jurisdictions";
import type {
  EmissionFactorSet,
  EmissionResult,
  EnvConfig,
  LevyArea,
  LevyRate,
  MaterialType,
  Treatment,
  TrackingRule,
  Unit,
  WasteClass,
  WasteMovement,
} from "./types";

/* ---------- small helpers ---------- */

export const round = (n: number, dp = 2) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

export const materialOf = (a: JurisdictionAdapter, id: string): MaterialType | undefined =>
  a.materials.find((m) => m.id === id);

export const classOf = (a: JurisdictionAdapter, code: string): WasteClass | undefined =>
  a.classes.find((c) => c.code === code);

/* ---------- unit conversion ---------- */

/** Density in tonnes per cubic metre: the workspace override if there is one, otherwise the indicative default. */
export const densityOf = (m: MaterialType, overrides: EnvConfig["densities"] = {}) =>
  overrides[m.id] ?? m.density;

/**
 * Turns a quantity into tonnes. A weighbridge figure is used as it is; a volume or a bin count is an estimate from the density.
 */
export function toTonnes(
  quantity: number,
  unit: Unit,
  material: MaterialType,
  opts: { binM3?: number; densities?: EnvConfig["densities"]; weighbridge?: boolean } = {},
): { tonnes: number; basis: "weighbridge" | "estimated" } {
  const q = Math.max(0, Number.isFinite(quantity) ? quantity : 0);
  if (unit === "t") return { tonnes: round(q, 3), basis: opts.weighbridge ? "weighbridge" : "estimated" };
  const d = densityOf(material, opts.densities);
  const m3 = unit === "m3" ? q : q * (opts.binM3 ?? 0);
  return { tonnes: round(m3 * d, 3), basis: "estimated" };
}

/* ---------- levy ---------- */

/**
 * Finds the levy area for a project from its address. Returns null when no listed suburb matches,
 * so the interface can ask for the area to be picked by hand rather than guess.
 */
export function levyAreaFor(
  address: string,
  a: JurisdictionAdapter,
  manual?: LevyArea,
): { area: LevyArea | null; lga: string; manual: boolean } {
  if (manual) return { area: manual, lga: "", manual: true };
  const text = ` ${address.toLowerCase().replace(/[^a-z\s]/g, " ").replace(/\s+/g, " ")} `;
  for (const loc of a.levyAreas) {
    if (loc.places.some((p) => text.includes(` ${p} `)) || text.includes(` ${loc.lga} `))
      return { area: loc.area, lga: loc.lga, manual: false };
  }
  return { area: null, lga: "", manual: false };
}

/** The rate in force on a date. Workspace rows come first, so a workspace can add a year the module does not ship. */
export function rateOn(
  date: string,
  area: LevyArea,
  jurisdiction: JurisdictionAdapter["jurisdiction"],
  shipped: LevyRate[],
  workspace: LevyRate[] = [],
): LevyRate | null {
  const all = [...workspace, ...shipped].filter((r) => r.jurisdiction === jurisdiction && r.area === area);
  return (
    all.find((r) => r.effectiveFrom <= date && (r.effectiveTo === null || date <= r.effectiveTo)) ?? null
  );
}

export type LevyEstimate =
  | { status: "estimate"; amount: number; rate: LevyRate }
  | { status: "not-liable"; reason: string }
  | { status: "no-area" }
  | { status: "no-rate"; date: string };

/** Tonnes times the rate in force on the date, for landfill disposal of levy-liable waste. Always an estimate: the facility invoices the levy. */
export function estimateLevy(
  m: Pick<WasteMovement, "date" | "tonnes" | "destination" | "classCode">,
  area: LevyArea | null,
  a: JurisdictionAdapter,
  workspaceRates: LevyRate[] = [],
): LevyEstimate {
  const cls = classOf(a, m.classCode);
  if (m.destination !== "Landfill")
    return { status: "not-liable", reason: "The levy applies to waste disposed of at a landfill, not to waste sent for recycling or reuse." };
  if (cls && !cls.levyLiable)
    return { status: "not-liable", reason: `${cls.name} is not levy-liable in the rules loaded.` };
  if (area === null) return { status: "no-area" };
  if (area === "None") return { status: "not-liable", reason: "The site is outside the levy area." };
  const rate = rateOn(m.date, area, a.jurisdiction, a.levyRates, workspaceRates);
  if (!rate) return { status: "no-rate", date: m.date };
  return { status: "estimate", amount: round(m.tonnes * rate.ratePerTonne), rate };
}

/* ---------- classification (rules from data, a person confirms) ---------- */

export type Suggestion = {
  suggested: string;
  steps: string[];
  needsAssessment: boolean;
};

/**
 * Follows the six-step order of the NSW Waste Classification Guidelines using the material's flags.
 * When the answer would need a chemical assessment it says so and asks for a lab report. It never guesses a final class.
 */
export function suggestClass(
  material: MaterialType,
  a: JurisdictionAdapter,
  opts: { liquid?: boolean; suspectContamination?: boolean } = {},
): Suggestion {
  const j = a.jurisdiction;
  const def = material.defaultClass[j] ?? "gsw-non-putrescible";
  const steps: string[] = [];
  const special = classOf(a, def)?.special;
  steps.push(
    special
      ? `Step 1, special waste: ${material.name} is special waste.`
      : `Step 1, special waste: ${material.name} is not on the special waste list.`,
  );
  if (special) return { suggested: def, steps, needsAssessment: false };

  if (opts.liquid) {
    steps.push("Step 2, liquid waste: it is a liquid or has free liquids, so it is liquid waste.");
    return { suggested: "liquid", steps, needsAssessment: false };
  }
  steps.push("Step 2, liquid waste: not a liquid.");

  const needs = !!material.needsAssessment || !!opts.suspectContamination;
  if (needs) {
    steps.push("Step 3, pre-classified: this material is not pre-classified when contaminated or unknown.");
    steps.push("Step 4, hazardous characteristics: cannot be decided without testing.");
    steps.push("Step 5, chemical assessment: needed. Upload the lab report. The class is not suggested until it is attached.");
    return { suggested: def, steps, needsAssessment: true };
  }

  steps.push(`Step 3, pre-classified: ${material.name} is on the pre-classified list as ${classOf(a, def)?.name ?? def}.`);
  if (classOf(a, def)?.hazardous) {
    steps.push("Step 4, hazardous characteristics: pre-classified as hazardous.");
    return { suggested: def, steps, needsAssessment: false };
  }
  steps.push("Step 4, hazardous characteristics: none, because it is pre-classified.");
  steps.push("Step 5, chemical assessment: not needed.");
  steps.push(
    def === "gsw-putrescible"
      ? "Step 6, putrescible: it rots, so it is general solid waste (putrescible)."
      : "Step 6, putrescible: it does not rot, so it is non-putrescible where general solid waste applies.",
  );
  return { suggested: def, steps, needsAssessment: false };
}

/* ---------- tracking ---------- */

export type TrackingDecision = {
  required: boolean;
  ruleId: string | null;
  reasons: string[];
  checklist: string[];
  system: string;
};

/** Which tracking rules apply to a load. A person must confirm the result before it is relied on. */
export function determineTracking(
  m: Pick<WasteMovement, "date" | "materialId" | "classCode" | "tonnes" | "sheetingM2">,
  ctx: { levyArea: LevyArea | null; facilityState: string | null; siteState: string },
  a: JurisdictionAdapter,
): TrackingDecision {
  const kg = m.tonnes * 1000;
  const hits: { rule: TrackingRule; why: string }[] = [];
  for (const r of a.tracking) {
    if (r.jurisdiction !== a.jurisdiction) continue;
    if (r.effectiveFrom > m.date || (r.effectiveTo !== null && m.date > r.effectiveTo)) continue;
    const forMaterial = r.appliesTo === `material:${m.materialId}`;
    const forClass = r.appliesTo === m.classCode;
    if (forMaterial && (r.thresholdKg !== undefined || r.thresholdM2 !== undefined)) {
      const overKg = r.thresholdKg !== undefined && kg >= r.thresholdKg;
      const overM2 = r.thresholdM2 !== undefined && (m.sheetingM2 ?? 0) >= r.thresholdM2;
      if (overKg || overM2)
        hits.push({
          rule: r,
          why: overKg
            ? `The load is ${round(kg, 0)} kg, at or over the ${r.thresholdKg} kg threshold.`
            : `The load has ${m.sheetingM2} m² of sheeting, at or over the ${r.thresholdM2} m² threshold.`,
        });
    } else if (forClass && r.thresholdKg === undefined && r.thresholdM2 === undefined && !r.leavesState) {
      hits.push({ rule: r, why: `Some ${m.classCode.replace(/-/g, " ")} waste has tracking rules. Check whether this one is covered.` });
    } else if (r.appliesTo === "any-levy-area" && r.leavesState) {
      if (ctx.levyArea === "Metropolitan" && ctx.facilityState && ctx.facilityState !== ctx.siteState)
        hits.push({ rule: r, why: `The waste started in the levy area and is going to ${ctx.facilityState}, outside ${ctx.siteState}.` });
    }
  }
  if (!hits.length) return { required: false, ruleId: null, reasons: ["No tracking rule in the loaded rules applies to this load."], checklist: [], system: "" };
  const first = hits[0].rule;
  return {
    required: true,
    ruleId: first.id,
    reasons: hits.map((h) => h.why),
    checklist: [...new Set(hits.flatMap((h) => h.rule.steps))],
    system: first.system,
  };
}

/* ---------- diversion ---------- */

export type Diversion = {
  totalT: number;
  landfillT: number;
  recycledT: number;
  reusedT: number;
  transferT: number;
  /** share of total weight kept out of landfill, 0 to 100, counting recycling and reuse only */
  divertedPct: number;
  recyclingPct: number;
  reusePct: number;
  byMaterial: { id: string; tonnes: number }[];
  byClass: { code: string; tonnes: number }[];
  /** points above (+) or below (-) the target, null with no target */
  variance: number | null;
  estimatedShare: number;
};

export function diversion(
  movements: WasteMovement[],
  targetPct?: number | null,
): Diversion {
  const live = movements.filter((m) => !m.deletedAt && m.status !== "draft");
  const sum = (f: (m: WasteMovement) => boolean) => round(live.filter(f).reduce((s, m) => s + m.tonnes, 0), 3);
  const totalT = sum(() => true);
  const landfillT = sum((m) => m.destination === "Landfill");
  const recycledT = sum((m) => m.destination === "Recycler");
  const reusedT = sum((m) => m.destination === "Reuse on site" || m.destination === "Reuse off site");
  const transferT = sum((m) => m.destination === "Transfer station");
  const pct = (n: number) => (totalT > 0 ? round((n / totalT) * 100, 1) : 0);
  const tally = <K extends string>(key: (m: WasteMovement) => K) => {
    const map = new Map<K, number>();
    for (const m of live) map.set(key(m), (map.get(key(m)) ?? 0) + m.tonnes);
    return [...map].map(([k, t]) => [k, round(t, 3)] as const).sort((x, y) => y[1] - x[1]);
  };
  const divertedPct = pct(recycledT + reusedT);
  const estT = sum((m) => m.tonnesBasis === "estimated");
  return {
    totalT,
    landfillT,
    recycledT,
    reusedT,
    transferT,
    divertedPct,
    recyclingPct: pct(recycledT),
    reusePct: pct(reusedT),
    byMaterial: tally((m) => m.materialId).map(([id, tonnes]) => ({ id, tonnes })),
    byClass: tally((m) => m.classCode).map(([code, tonnes]) => ({ code, tonnes })),
    variance: targetPct === undefined || targetPct === null ? null : round(divertedPct - targetPct, 1),
    estimatedShare: pct(estT),
  };
}

/* ---------- emissions ---------- */

export const treatmentOf = (d: WasteMovement["destination"]): Treatment =>
  d === "Landfill" ? "landfill" : d === "Recycler" ? "recycled" : d === "Transfer station" ? "transfer" : "reused";

/**
 * Waste treatment emissions plus transport emissions (distance times mass times factor) where the distance is known.
 * Returns null when the factor set has no row for the material and treatment, so nothing is invented.
 */
export function emissionsFor(
  m: WasteMovement,
  material: MaterialType,
  set: EmissionFactorSet,
  at: string,
): Omit<EmissionResult, "id"> | null {
  const treatment = treatmentOf(m.destination);
  const f = set.factors.find((x) => x.category === material.efCategory && x.treatment === treatment);
  if (!f) return null;
  const wasteKg = round(m.tonnes * f.kgCO2ePerTonne, 1);
  const tf = set.transport.find((t) => t.vehicle === m.vehicle) ?? set.transport[0];
  const transportKg =
    m.distanceKm !== null && m.distanceKm > 0 && tf ? round(m.tonnes * m.distanceKm * tf.kgCO2ePerTonneKm, 1) : 0;
  const parts = [`${m.tonnes} t × ${f.kgCO2ePerTonne} kg/t (${material.efCategory}, ${treatment})`];
  if (transportKg > 0) parts.push(`${m.tonnes} t × ${m.distanceKm} km × ${tf?.kgCO2ePerTonneKm} kg/t-km (${tf?.vehicle})`);
  else parts.push("transport not counted: distance not recorded");
  return {
    movementId: m.id,
    factorSetId: set.id,
    factorKey: `${f.category}/${f.treatment}`,
    tonnes: m.tonnes,
    treatment,
    wasteKg,
    transportKg,
    totalKg: round(wasteKg + transportKg, 1),
    method: parts.join("; "),
    scope: set.scope,
    at,
  };
}

export const currentEmissions = (list: EmissionResult[]) => list.filter((e) => !e.supersededBy);

/* ---------- retention and revisions ---------- */

/** True when a record is old enough that the workspace's retention period no longer requires keeping it. */
export function pastRetention(date: string, years: number, today: string) {
  const d = new Date(date + "T00:00:00");
  d.setFullYear(d.getFullYear() + years);
  return d.toISOString().slice(0, 10) < today;
}
