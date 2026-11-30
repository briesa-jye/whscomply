"use client";

import { useMemo } from "react";
import { attentionFor, type Attention } from "@/lib/attention";
import { envAttention } from "@/lib/env/attention";
import { useScope } from "./DemoStore";

/** What needs action across the current project selection. Empty until the browser has loaded. */
export function useAttention(): Attention[] {
  const s = useScope();
  return useMemo(() => {
    if (!s.ready) return [];
    const names = new Map(s.projects.map((p) => [p.id, p.name]));
    const base = attentionFor({
      workers: s.workersIn,
      subs: s.subsIn,
      swms: s.swmsIn,
      invites: s.all
        ? s.invites
        : s.invites.filter((i) => i.projectId === s.scopeId),
      actions: s.actionsIn,
      risks: s.risksIn,
      incidents: s.incidentsIn,
      talks: s.talksIn,
      permits: s.permitsIn,
      plant: s.plantIn,
      chemicals: s.chemicalsIn,
      drills: s.drillsIn,
      docs: s.docsIn,
      visitors: s.visitorsIn,
      defects: s.defectsIn,
      rfis: s.rfisIn,
      schedules: s.schedulesIn,
      inspections: s.inspections,
      warnDays: s.settings.warnDays,
      notify: s.settings.notify,
      projectName: (id) => names.get(id) ?? "Project",
    });
    if (!s.settings.modules?.environment) return base;
    const env = envAttention(s.env, {
      projects: s.projects,
      subs: s.subs,
      warnDays: s.settings.warnDays || 30,
      inScope: (pid) => s.all || pid === s.scopeId,
    });
    return [...base, ...env].sort((x, y) => x.rank - y.rank);
  }, [s]);
}
