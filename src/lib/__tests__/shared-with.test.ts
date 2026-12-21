import { describe, expect, it } from "vitest";
import { holdersOf } from "../shared-with";

const inv = (from: string, status: string, date = "2026-01-10") => ({ from, status, date });

describe("holdersOf", () => {
  it("lists the business that added the person", () => {
    expect(holdersOf("Jones Building", [], "2026-03-02 09:00")).toEqual([{ name: "Jones Building", since: "2026-03-02 09:00" }]);
  });
  it("adds builders whose invitation was accepted, or whose work has finished", () => {
    expect(holdersOf("Jones Building", [inv("Apex Constructions", "Accepted"), inv("Bay Builders", "Finished")]).map((h) => h.name)).toEqual(["Jones Building", "Apex Constructions", "Bay Builders"]);
  });
  it("never lists a builder that was not given the record", () => {
    const list = holdersOf("Jones Building", [inv("A", "Pending"), inv("B", "Declined"), inv("C", "Cancelled"), inv("D", "Removed")]);
    expect(list.map((h) => h.name)).toEqual(["Jones Building"]);
  });
  it("lists each builder once, with the earliest date", () => {
    const list = holdersOf("Jones Building", [inv("Apex", "Accepted", "2026-05-01"), inv("Apex", "Accepted", "2026-02-01"), inv("Jones Building", "Accepted", "2026-01-01")], "2026-03-01");
    expect(list).toEqual([{ name: "Jones Building", since: "2026-01-01" }, { name: "Apex", since: "2026-02-01" }]);
  });
  it("copes with an empty business name", () => {
    expect(holdersOf("  ", [inv("Apex", "Accepted")]).map((h) => h.name)).toEqual(["Apex"]);
  });
});
