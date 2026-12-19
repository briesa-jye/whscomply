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

/** What a role may do. Edit is adding and changing records; the rest are the steps that need someone senior. */
export type Ability = "edit" | "approve" | "close" | "delete";

const ABILITIES: Record<Role, Ability[]> = {
  Owner: ["edit", "approve", "close", "delete"],
  Admin: ["edit", "approve", "close", "delete"],
  "Site manager": ["edit", "approve", "close"],
  Worker: ["edit"],
  Inspector: [],
};

export const roleCan = (role: Role, ability: Ability) => ABILITIES[role].includes(ability);

/** Whether the signed-in person may do something. Like the rest of this file it is a rule in the browser, not security. */
export const canDo = (members: Member[], ability: Ability) => roleCan(myRole(members), ability);

export const NOT_ALLOWED = "Your role cannot do this. Ask an Owner, Admin or Site manager.";
