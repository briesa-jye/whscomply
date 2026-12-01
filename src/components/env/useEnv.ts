"use client";

import { useMemo } from "react";
import { adapterFor } from "@/lib/env/jurisdictions";
import { can, type EnvPermission } from "@/lib/env/permissions";
import { classOf, materialOf } from "@/lib/env/services";
import type { WasteMovement } from "@/lib/env/types";
import { useScope } from "../app/DemoStore";
import { useEnvRole } from "./role";

/** The module's data, narrowed to the project picked in the top bar, with lookups and the current person's permissions. */
export function useEnv() {
  const s = useScope();
  const a = adapterFor(s.env.config.jurisdiction);
  const role = useEnvRole();
  return useMemo(() => {
    const loads: WasteMovement[] = s.env.movements.filter((m) => !m.deletedAt && (s.all || m.projectId === s.scopeId));
    return {
      ...s,
      a,
      loads,
      enabled: !!s.settings.modules?.environment,
      allowed: (p: EnvPermission) => can(role, p),
      role,
      materialName: (id: string) => materialOf(a, id)?.name ?? id,
      className: (code: string) => classOf(a, code)?.name ?? code,
      projectName: (id: string) => s.projects.find((p) => p.id === id)?.name ?? "",
      facilityName: (id: string) => s.env.facilities.find((f) => f.id === id)?.name ?? "Not recorded",
    };
  }, [s, a, role]);
}

export const tonnes = (n: number) => `${(Math.round(n * 100) / 100).toLocaleString("en-AU")} t`;
export const dollars = (n: number) => `$${n.toLocaleString("en-AU", { maximumFractionDigits: 0 })}`;
