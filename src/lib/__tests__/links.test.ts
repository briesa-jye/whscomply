import { describe, expect, it } from "vitest";
import { actionFrom } from "../links";
import { dueByRisk } from "../actions";
import { addDays, roleBlockers, ROLES, signOnBlockers } from "../data";
import { roleCan } from "../roles";

const rec = { id: "i1", title: "Fall from ladder", projectId: "p1" };
const act = (o: object) => ({ source: "Incident" as const, sourceLabel: "Fall from ladder", projectId: "p1", ...o });

describe("actions linked to their record", () => {
  it("matches by id when the action has one, even after a rename", () => {
    expect(actionFrom(act({ sourceId: "i1", sourceLabel: "Old name" }), "Incident", rec)).toBe(true);
  });
  it("does not mix up two records with the same title", () => {
    expect(actionFrom(act({ sourceId: "i2" }), "Incident", rec)).toBe(false);
  });
  it("falls back to the title for actions raised before ids were kept", () => {
    expect(actionFrom(act({}), "Incident", rec)).toBe(true);
    expect(actionFrom(act({ projectId: "p2" }), "Incident", rec)).toBe(false);
  });
  it("never matches another kind of source", () => {
    expect(actionFrom(act({ source: "Inspection" }), "Incident", rec)).toBe(false);
  });
});

describe("due dates by risk", () => {
  it("chases a worse risk sooner", () => {
    expect(dueByRisk("Extreme", "2026-01-10")).toBe(addDays(1, "2026-01-10"));
    expect(dueByRisk("High", "2026-01-10")).toBe(addDays(3, "2026-01-10"));
    expect(dueByRisk("Low", "2026-01-10")).toBe(addDays(30, "2026-01-10"));
  });
  it("treats an unknown risk as medium", () => {
    expect(dueByRisk(undefined, "2026-01-10")).toBe(addDays(14, "2026-01-10"));
  });
});

describe("licences a role needs", () => {
  const ticket = (kind: string, expires: string | null) => ({ id: "t", kind, number: "1", expires });
  it("asks a scaffolder for a scaffolding licence", () => {
    expect(roleBlockers({ role: "Scaffolder", tickets: [] })).toEqual(["No high risk work licence on file (SB, SI or SA needed)"]);
  });
  it("is clear when they hold a valid one", () => {
    expect(roleBlockers({ role: "Scaffolder", tickets: [ticket("High risk work licence, scaffolding", "2099-01-01")] })).toEqual([]);
  });
  it("flags an expired one", () => {
    expect(roleBlockers({ role: "Electrician", tickets: [ticket("Electrical licence", "2020-01-01")] })).toEqual(["Electrical licence expired"]);
  });
  it("asks nothing extra of a labourer", () => {
    expect(roleBlockers({ role: "Labourer", tickets: [] })).toEqual([]);
  });
  it("stops sign on when the role's licence is missing", () => {
    const w = { role: "EWP operator", tickets: [ticket("General construction induction (white card)", null)], inducted: ["p1"] };
    expect(signOnBlockers(w, "p1")).toContain("No EWP licence on file");
  });
});

describe("what each role may do", () => {
  it("lets only Owners and Admins delete", () => {
    expect(ROLES.filter((r) => roleCan(r, "delete"))).toEqual(["Owner", "Admin"]);
  });
  it("keeps closing and approving to managers and above", () => {
    expect(ROLES.filter((r) => roleCan(r, "approve"))).toEqual(["Owner", "Admin", "Site manager"]);
  });
  it("leaves an inspector read only", () => {
    expect(roleCan("Inspector", "edit")).toBe(false);
  });
});
