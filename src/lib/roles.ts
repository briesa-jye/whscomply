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

type Who = { members: Member[]; settings: { account?: string } };

/** An Owner or Admin of the builder's own company: not a subcontractor or worker account, and not a lower role. */
export const isCompanyAdmin = (s: Who) =>
  s.settings.account !== "subcontractor" && s.settings.account !== "worker" && isAdmin(myRole(s.members));

export const canCreateProjects = (s: Who) => isCompanyAdmin(s);

/** Shown wherever someone without the right role sees the form builder. */
export const FORMS_ADMIN_ONLY = "Only an Owner or Admin can build, import and publish forms. You can still fill them in.";

/**
 * Who may build, import, edit, publish, archive or delete forms, checklists and meeting templates. Forms belong to the
 * whole company, so one set is shared by every project; anyone can fill them in. A rule in the browser, not security.
 */
export const canManageForms = (s: Who) => isCompanyAdmin(s);

/** Shown wherever someone without the right role sees the site induction builder. */
export const INDUCTION_ADMIN_ONLY = "Only an Owner or Admin can build and publish a site induction. You can still preview it.";

/** Who may edit, import and publish a site's induction. Supervisors can run it with a worker (see `canDo` approve). A rule in the browser, not security. */
export const canBuildInductions = (s: Who) => isCompanyAdmin(s);

/**
 * Whether the signed-in person may do this worker's site induction on their own phone. A worker only does their own. A subcontractor's
 * account never signs for a worker. On the builder's own account it is a shared device at the gate, and the worker signs by typing their name.
 * A rule in the browser, not security: real sign-in (with each worker's own phone) comes with the backend.
 */
export const canInductSelf = (s: { settings: { account?: string; workerId?: string } }, workerId: string) =>
  s.settings.account === "subcontractor" ? false : s.settings.account === "worker" ? s.settings.workerId === workerId : true;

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
