import type { Attention } from "../attention";
import { daysUntil, type Project, type Subcontractor } from "../data";
import { materialOf } from "./services";
import { adapterFor } from "./jurisdictions";
import type { EnvState } from "./types";

/** What needs a person in the Environment and Waste module: failing loads, loads to verify, licences running out, missing levy rates. */
export function envAttention(
  env: EnvState,
  ctx: { projects: Project[]; subs: Subcontractor[]; warnDays: number; inScope: (projectId: string) => boolean },
): Attention[] {
  const a = adapterFor(env.config.jurisdiction);
  const out: Attention[] = [];
  const pn = (id: string) => ctx.projects.find((p) => p.id === id)?.name ?? "Project";
  const loads = env.movements.filter((m) => !m.deletedAt && ctx.inScope(m.projectId));

  for (const m of loads) {
    if (m.status === "verified") continue;
    const fail = m.checks?.items.find((i) => i.level === "fail");
    if (fail || m.status === "flagged")
      out.push({
        id: `env-load-${m.id}`,
        kind: "environment",
        title: `${materialOf(a, m.materialId)?.name ?? "Waste"} load: ${fail ? fail.reason : "flagged for review"}`,
        where: pn(m.projectId),
        due: fail?.next ?? "Needs a decision",
        href: `/dashboard/environment/loads/${m.id}`,
        tone: "owed",
        rank: -20,
        who: "Waste",
        projectId: m.projectId,
      });
  }

  const toVerify = loads.filter((m) => m.status === "submitted" && m.checks?.level !== "fail").length;
  if (toVerify)
    out.push({ id: "env-verify", kind: "environment", title: `${toVerify} waste load${toVerify === 1 ? "" : "s"} to verify`, where: "Environment and waste", due: "Open the loads", href: "/dashboard/environment/loads", tone: "neutral", rank: 10, who: "Waste" });

  for (const c of env.carriers) {
    if (!c.eplNo || !c.eplExpires) continue;
    const d = daysUntil(c.eplExpires);
    if (d > ctx.warnDays) continue;
    const sub = ctx.subs.find((s) => s.id === c.subId);
    out.push({
      id: `env-epl-${c.subId}`,
      kind: "environment",
      title: `${sub?.name ?? "A carrier"}: EPA waste licence ${d < 0 ? "expired" : "expires"} ${c.eplExpires}`,
      where: "Waste carriers",
      due: d < 0 ? `Expired ${-d} day${d === -1 ? "" : "s"} ago` : `In ${d} day${d === 1 ? "" : "s"}`,
      href: "/dashboard/environment/facilities",
      tone: "owed",
      rank: d < 0 ? -15 : 0,
      who: "Waste",
    });
  }

  const noRate = loads.filter((m) => m.levyLiable && m.levyEstimate === null).length;
  if (noRate)
    out.push({ id: "env-rate", kind: "environment", title: `${noRate} load${noRate === 1 ? "" : "s"} have no levy rate loaded for their date`, where: "Rules and rates", due: "Add the new rate", href: "/dashboard/environment/rules", tone: "neutral", rank: 20, who: "Waste" });

  return out;
}
