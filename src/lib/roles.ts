import { me, type Member, type Role } from "./data";

/** Shown wherever someone without the right role tries to add a project. */
export const ADMIN_ONLY_PROJECTS = "Only an Owner or Admin can create new projects.";

export const isAdmin = (role: string) => role === "Owner" || role === "Admin";

/**
 * The signed-in person's role, as set in Settings, Team. There is no real sign-in yet, so this is a rule in the
 * browser and not security: it has to be enforced on the server once accounts exist.
 */
export const myRole = (members: Member[]): Role =>
  members.find((m) => m.name === me.name)?.role ?? (me.role as Role);

export const canCreateProjects = (s: { members: Member[]; settings: { account?: string } }) =>
  s.settings.account !== "subcontractor" && s.settings.account !== "worker" && isAdmin(myRole(s.members));
