import { describe, expect, it } from "vitest";
import { ROLES, seedMembers, seedSettings } from "../data";
import { canCreateProjects, canManageForms, isCompanyAdmin, myRole } from "../roles";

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

describe("who can build, import and publish forms", () => {
  it("lets the demo user, an Owner, do it out of the box", () => {
    expect(canManageForms({ members: seedMembers, settings: seedSettings })).toBe(true);
  });
  it("allows only Owners and Admins", () => {
    expect(ROLES.filter((r) => canManageForms({ members: as(r), settings: seedSettings }))).toEqual(["Owner", "Admin"]);
  });
  it("never allows a subcontractor or worker account", () => {
    for (const account of ["subcontractor", "worker"]) expect(canManageForms({ members: seedMembers, settings: { account } })).toBe(false);
  });
  it("is the same rule as creating projects, so the two cannot drift apart", () => {
    for (const r of ROLES) {
      const who = { members: as(r), settings: seedSettings };
      expect(canManageForms(who)).toBe(canCreateProjects(who));
      expect(isCompanyAdmin(who)).toBe(canManageForms(who));
    }
  });
});
