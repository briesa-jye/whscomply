import { describe, expect, it } from "vitest";
import { addDays, type Worker } from "../data";
import { filterPersonnel, personnelFromSearch, ticketHealth, type PersonnelFilter } from "../personnel";

const worker = (id: string, name: string, company: string, expires: string | null = null): Worker =>
  ({ id, name, role: "Labourer", company, phone: "", projects: [], inducted: [], tickets: [{ id: `t-${id}`, kind: "Forklift", number: "1", expires }] }) as Worker;

const workers = [worker("w1", "Zed Own", "own"), worker("w2", "Bea Apex", "s1", addDays(-1)), worker("w3", "Al Volt", "s2", addDays(10)), worker("w4", "Amy Apex", "s1")];
const names: Record<string, string> = { own: "Northgate Builders", s1: "Apex Scaffolding", s2: "Voltline Electrical" };
const run = (over: Partial<PersonnelFilter> = {}) =>
  filterPersonnel(workers, { view: "all", sub: "", q: "", status: "All", onSite: new Set(["w3"]), warnDays: 30, companyName: (c) => names[c], ...over }).map((w) => w.id);

describe("filterPersonnel", () => {
  it("shows everyone, or only the builder's own", () => {
    expect(run()).toEqual(["w1", "w2", "w3", "w4"]);
    expect(run({ view: "own" })).toEqual(["w1"]);
  });
  it("shows subcontractors' workers grouped by company then name", () => expect(run({ view: "subs" })).toEqual(["w4", "w2", "w3"]));
  it("narrows to one subcontractor", () => expect(run({ view: "subs", sub: "s2" })).toEqual(["w3"]));
  it("ignores a chosen subcontractor outside the subcontractor view", () => expect(run({ view: "own", sub: "s2" })).toEqual(["w1"]));
  it("searches name, trade and company", () => {
    expect(run({ q: "voltline" })).toEqual(["w3"]);
    expect(run({ q: " amy " })).toEqual(["w4"]);
  });
  it("narrows to those needing attention or on site", () => {
    expect(run({ status: "Needs attention" })).toEqual(["w2", "w3"]);
    expect(run({ status: "On site" })).toEqual(["w3"]);
  });
});

describe("ticketHealth", () => {
  it("is the worst ticket, and a card with no expiry is fine", () => {
    expect(ticketHealth(workers[0], 30)).toBe("ok");
    expect(ticketHealth(workers[1], 30)).toBe("expired");
    expect(ticketHealth(workers[2], 30)).toBe("soon");
  });
});

describe("personnelFromSearch", () => {
  it("opens on everyone unless asked", () => expect(personnelFromSearch("")).toEqual({ view: "all", sub: "" }));
  it("reads the view and the subcontractor", () => {
    expect(personnelFromSearch("?view=own")).toEqual({ view: "own", sub: "" });
    expect(personnelFromSearch("?view=subs")).toEqual({ view: "subs", sub: "" });
    expect(personnelFromSearch("?sub=s1")).toEqual({ view: "subs", sub: "s1" });
    expect(personnelFromSearch("?view=nonsense")).toEqual({ view: "all", sub: "" });
  });
});
