import { describe, expect, it } from "vitest";
import { seedProjects } from "../data";
import { checks, completeness, draftFrom, fullAddress, projectPatch, SECTIONS, STEPS, stepProblems } from "../projects";

const TODAY = "2026-12-01";
const marsh = seedProjects.find((p) => p.id === "p-marsh")!;
const harbour = seedProjects.find((p) => p.id === "p-harbour")!;

describe("project file completeness", () => {
  it("scores a fully filled project at or near 100% and an old, sparse one low", () => {
    expect(completeness(checks(marsh, TODAY)).pct).toBeGreaterThanOrEqual(90);
    expect(completeness(checks(harbour, TODAY)).pct).toBeLessThan(40);
  });

  it("does not count insurance that has expired, or has no policy number", () => {
    const expired = { ...marsh, details: { ...marsh.details, publicLiability: { insurer: "A", policy: "P1", expires: "2026-01-01" } } };
    expect(checks(expired, TODAY).find((c) => c.id === "pl")?.done).toBe(false);
    const noPolicy = { ...marsh, details: { ...marsh.details, contractWorks: { insurer: "A", policy: "", expires: "2027-12-01" } } };
    expect(checks(noPolicy, TODAY).find((c) => c.id === "cw")?.done).toBe(false);
  });

  it("accepts 'none known' and 'no high-risk work' as answers", () => {
    const base = { ...harbour, details: { noKnownHazards: true, noHighRisk: true } };
    const list = checks(base, TODAY);
    expect(list.find((c) => c.id === "hazards")?.done).toBe(true);
    expect(list.find((c) => c.id === "highrisk")?.done).toBe(true);
  });

  it("puts every check in a known section", () => {
    const ids = new Set<string>(SECTIONS.map((s) => s.id));
    expect(checks(marsh, TODAY).every((c) => ids.has(c.section))).toBe(true);
  });
});

describe("new project steps", () => {
  const blank = draftFrom(undefined, TODAY);

  it("has one step per section plus a review", () => {
    expect(STEPS.map((s) => s.id)).toEqual([...SECTIONS.map((s) => s.id), "review"]);
  });

  it("requires the basics and says what is missing", () => {
    expect(stepProblems("basics", blank).length).toBeGreaterThanOrEqual(4);
    const ok = { ...blank, name: "22 Pine Court", address: "22 Pine Court", suburb: "Newtown", postcode: "2042", type: "New house" };
    expect(stepProblems("basics", ok)).toEqual([]);
  });

  it("checks the postcode, the client email and the dates", () => {
    expect(stepProblems("basics", { ...blank, name: "x", address: "y", suburb: "z", type: "t", postcode: "20" })).toContain("Enter a four-digit postcode.");
    expect(stepProblems("team", { ...blank, client: "C", clientEmail: "nope" })).toContain("The client email does not look right.");
    expect(stepProblems("programme", { ...blank, start: "2026-05-01", plannedEnd: "2026-04-01" })).toContain("The planned completion is before the start date.");
  });

  it("asks for a policy number when an expiry is given", () => {
    const d = { ...blank, publicLiability: { insurer: "A", policy: "", expires: "2027-01-01" } };
    expect(stepProblems("approvals", d).join(" ")).toMatch(/Public liability/);
  });
});

describe("form model", () => {
  it("round-trips a project through the form without losing anything", () => {
    const back = projectPatch(draftFrom(marsh, TODAY));
    expect(back.name).toBe(marsh.name);
    expect(back.locations).toEqual(marsh.locations);
    expect(back.details.highRisk).toEqual(marsh.details?.highRisk);
    expect(back.details.publicLiability).toEqual(marsh.details?.publicLiability);
    expect(back.details.contacts).toEqual(marsh.details?.contacts);
  });

  it("opens an older project with no details as an empty form, keeping its own fields", () => {
    const d = draftFrom(harbour, TODAY);
    expect(d.name).toBe(harbour.name);
    expect(d.suburb).toBe("");
    expect(d.contacts).toEqual([]);
  });

  it("trims text and keeps the top-level project fields apart from the details", () => {
    const p = projectPatch({ ...draftFrom(undefined, TODAY), name: "  Job  ", suburb: " Newtown " });
    expect(p.name).toBe("Job");
    expect(p.details.suburb).toBe("Newtown");
    expect("suburb" in p).toBe(false);
  });

  it("builds a one-line address without repeating a suburb already in the address", () => {
    expect(fullAddress({ ...harbour, address: "22 Pine Ct", details: { suburb: "Newtown", state: "NSW", postcode: "2042" } })).toBe("22 Pine Ct, Newtown NSW 2042");
    expect(fullAddress({ ...harbour, address: "22 Pine Ct, Newtown", details: { suburb: "Newtown", state: "NSW", postcode: "2042" } })).toBe("22 Pine Ct, Newtown");
  });
});
