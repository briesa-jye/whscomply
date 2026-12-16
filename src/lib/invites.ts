import type { Invite, Member, Subcontractor } from "./data";

/** The link a builder sends a subcontractor to bring them onto a project. */
export const invitePath = (inviteId: string) => `/invite/${inviteId}`;

/** An invitation that can still be used: not yet answered, or already accepted. */
export const inviteOpen = (i?: Invite) => !!i && (i.status === "Pending" || i.status === "Accepted");

/** Subcontractors who can be asked onto a project: not already on it and not waiting on an answer. */
export const invitable = (subs: Subcontractor[], invites: Invite[], projectId: string) =>
  subs.filter((s) => !s.projects.includes(projectId) && !invites.some((i) => i.subId === s.id && i.projectId === projectId && i.status === "Pending"));

/** Staff on a project, and those still to assign. */
export const staffOn = (members: Member[], projectId: string) => members.filter((m) => m.projects?.includes(projectId));
export const staffNotOn = (members: Member[], projectId: string) => members.filter((m) => !m.projects?.includes(projectId));
