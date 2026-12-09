import type { Role } from "../data";

/**
 * Who can do what in the Environment and Waste module. This is a screen-level gate for the demo:
 * this version of WHSComply has no server, so it cannot stop anyone who edits the browser's storage.
 */
export type EnvPermission = "view" | "capture" | "verify" | "manageReference" | "export" | "admin";

const MAP: Record<Role, EnvPermission[]> = {
  Owner: ["view", "capture", "verify", "manageReference", "export", "admin"],
  Admin: ["view", "capture", "verify", "manageReference", "export", "admin"],
  "Site manager": ["view", "capture", "verify", "export"],
  Inspector: ["view", "export"],
  Worker: ["view", "capture"],
};

export const can = (role: string, p: EnvPermission) => (MAP[role as Role] ?? []).includes(p);

export const permissionsFor = (role: string) => MAP[role as Role] ?? [];
