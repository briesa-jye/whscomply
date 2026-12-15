import { describe, expect, it } from "vitest";
import { ROLES, seedMembers, seedSettings } from "../data";
import { canCreateProjects, myRole } from "../roles";

const as = (role: (typeof ROLES)[number]) => seedMembers.map((m) => (m.name === "Sam Kowalski" ? { ...m, role } : m));

describe("who can create projects", () => {
  it("lets the demo user create them out of the box", () => {
    expect(canCreateProjects({ members: seedMembers, settings: seedSettings })).toBe(true);
  });
  it("allows only Owners and Admins", () => {
    expect(ROLES.filter((r) => canCreateProjects({ members: as(r), settings: seedSettings }))).toEqual(["Owner", "Admin"]);
  });
  it("never allows a subcontractor or worker account", () => {
    for (const account of ["subcontractor", "worker"])
      expect(canCreateProjects({ members: seedMembers, settings: { account } })).toBe(false);
  });
  it("falls back to the default role when the person is not in the team list", () => {
    expect(myRole([])).toBe("Admin");
  });
});
