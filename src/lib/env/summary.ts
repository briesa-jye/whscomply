import type { IsoFacts } from "../iso/types";
import { adapterFor } from "./jurisdictions";
import { diversion, materialOf } from "./services";
import type { EnvState } from "./types";

/** A short summary of the workspace's waste records for ISO 14001 documents. Absent when the module is off or has no loads. */
export function wasteSummary(env: EnvState | null): IsoFacts["waste"] {
  if (!env) return undefined;
  const live = env.movements.filter((m) => !m.deletedAt && m.status !== "draft");
  if (!live.length) return undefined;
  const a = adapterFor(env.config.jurisdiction);
  const d = diversion(env.movements);
  const targets = env.targets.map((t) => t.diversionPct);
  return {
    loads: live.length,
    tonnes: d.totalT,
    divertedPct: d.divertedPct,
    verifiedLoads: live.filter((m) => m.status === "verified").length,
    failingLoads: live.filter((m) => m.status !== "verified" && m.checks?.level === "fail").length,
    targetPct: targets.length ? Math.min(...targets) : null,
    byMaterial: d.byMaterial.slice(0, 12).map((x) => ({ name: materialOf(a, x.id)?.name ?? x.id, tonnes: x.tonnes })),
    factorsVerified: false,
  };
}
