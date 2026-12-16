import { describe, expect, it } from "vitest";
import type { Invite, Member, Subcontractor } from "../data";
import { invitable, inviteOpen, invitePath, staffNotOn, staffOn } from "../invites";

const sub = (id: string, projects: string[] = []) => ({ id, projects }) as Subcontractor;
const invite = (subId: string, status: Invite["status"]) => ({ id: "i1", subId, projectId: "p1", status }) as Invite;

describe("project invitations", () => {
  it("has one link per invitation", () => expect(invitePath("inv-1")).toBe("/invite/inv-1"));
  it("can only be used while waiting or accepted", () => {
    expect(inviteOpen(invite("a", "Pending"))).toBe(true);
    expect(inviteOpen(invite("a", "Accepted"))).toBe(true);
    for (const s of ["Declined", "Cancelled", "Removed", "Finished"] as const) expect(inviteOpen(invite("a", s))).toBe(false);
    expect(inviteOpen(undefined)).toBe(false);
  });
  it("offers only businesses not on the project and not already asked", () => {
    const subs = [sub("on", ["p1"]), sub("asked"), sub("free"), sub("declined")];
    const invites = [invite("asked", "Pending"), invite("declined", "Declined")];
    expect(invitable(subs, invites, "p1").map((s) => s.id)).toEqual(["free", "declined"]);
  });
  it("splits staff into those assigned and those not", () => {
    const members = [{ id: "a", projects: ["p1"] }, { id: "b" }] as Member[];
    expect(staffOn(members, "p1").map((m) => m.id)).toEqual(["a"]);
    expect(staffNotOn(members, "p1").map((m) => m.id)).toEqual(["b"]);
  });
});
