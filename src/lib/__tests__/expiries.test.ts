import { describe, expect, it } from "vitest";
import { DEFAULT_STAGES, expiringItems, stageOf, stageText, whenText, type ExpiryInput } from "../expiries";
import { addDays } from "../data";

const base = (over: Partial<ExpiryInput> = {}): ExpiryInput => ({ workers: [], subs: [], plant: [], projects: [], docs: [], chemicals: [], carriers: [], ...over });
const sub = { id: "s1", name: "Apex Scaffolding", docs: [] as { id: string; kind: string; expires: string | null }[] };
const proj = (over = {}) => ({ id: "p1", name: "Harbour St", ...over });
const approved = { status: "Approved" as const, ownerId: "s1", submittedAt: "", submittedBy: "", operator: "", onSiteFrom: "", docs: [], inspection: [] };
const plant = (docs: { id: string; kind: string; expires: string | null }[], over = {}) => ({
  id: "pl1", name: "Franna crane", projectId: "p1", status: "In service" as const, ownerId: "s1",
  onboarding: { ...approved, docs: docs.map((d) => ({ ...d, verified: true })) }, ...over,
});

describe("stageOf", () => {
  it("is nothing while a document is further off than the first stage", () => expect(stageOf(91)).toBeNull());
  it("picks the nearest stage that has been passed", () => {
    expect(stageOf(90)).toEqual({ kind: "ahead", days: 90 });
    expect(stageOf(31)).toEqual({ kind: "ahead", days: 90 });
    expect(stageOf(30)).toEqual({ kind: "ahead", days: 30 });
    expect(stageOf(8)).toEqual({ kind: "ahead", days: 30 });
    expect(stageOf(7)).toEqual({ kind: "ahead", days: 7 });
    expect(stageOf(1)).toEqual({ kind: "ahead", days: 7 });
  });
  it("is on the day, then a new notice each week while expired", () => {
    expect(stageOf(0)).toEqual({ kind: "today" });
    expect(stageOf(-1)).toEqual({ kind: "expired", weeks: 0 });
    expect(stageOf(-6)).toEqual({ kind: "expired", weeks: 0 });
    expect(stageOf(-7)).toEqual({ kind: "expired", weeks: 1 });
    expect(stageOf(-15)).toEqual({ kind: "expired", weeks: 2 });
  });
  it("uses the stages a user picked, in any order", () => {
    expect(stageOf(50, [14, 60])).toEqual({ kind: "ahead", days: 60 });
    expect(stageOf(70, [14, 60])).toBeNull();
  });
  it("has the default stages", () => expect(DEFAULT_STAGES).toEqual([90, 30, 7]));
});

describe("expiringItems", () => {
  it("finds a worker's tickets and licences but never a white card, which has no expiry", () => {
    const w = { id: "w1", name: "Lena Petrov", company: "own", tickets: [{ id: "t1", kind: "White card", number: "1", expires: null }, { id: "t2", kind: "Forklift licence", number: "2", expires: addDays(20) }] };
    const out = expiringItems(base({ workers: [w] }));
    expect(out.map((x) => x.title)).toEqual(["Lena Petrov, Forklift licence"]);
    expect(out[0]).toMatchObject({ key: "tickets", workerId: "w1" });
  });
  it("leaves out anything further off than the first stage, and keeps expired ones", () => {
    const s = { ...sub, docs: [{ id: "d1", kind: "Public liability insurance", expires: addDays(200) }, { id: "d2", kind: "Workers' compensation", expires: addDays(-6) }, { id: "d3", kind: "Safety policy", expires: null }] };
    const out = expiringItems(base({ subs: [s] }));
    expect(out.map((x) => x.what)).toEqual(["Workers' compensation"]);
    expect(out[0].stage).toEqual({ kind: "expired", weeks: 0 });
  });
  it("is soonest first, expired at the top", () => {
    const s = { ...sub, docs: [{ id: "a", kind: "A", expires: addDays(60) }, { id: "b", kind: "B", expires: addDays(-3) }, { id: "c", kind: "C", expires: addDays(5) }] };
    expect(expiringItems(base({ subs: [s] })).map((x) => x.what)).toEqual(["B", "C", "A"]);
  });
  it("uses the stages given", () => {
    const s = { ...sub, docs: [{ id: "a", kind: "A", expires: addDays(60) }] };
    expect(expiringItems(base({ subs: [s], stages: [30] }))).toEqual([]);
    expect(expiringItems(base({ subs: [s], stages: [90] }))).toHaveLength(1);
  });

  describe("plant documents", () => {
    const docs = [{ id: "d1", kind: "Registration", expires: addDays(10) }, { id: "d2", kind: "Insurance", expires: addDays(-2) }];
    it("are included for plant that is working on site, and name the subcontractor", () => {
      const out = expiringItems(base({ subs: [sub], projects: [proj()], plant: [plant(docs)] }));
      expect(out.map((x) => [x.key, x.subId, x.title])).toEqual([["plantDocs", "s1", "Franna crane (Apex Scaffolding), Insurance"], ["plantDocs", "s1", "Franna crane (Apex Scaffolding), Registration"]]);
    });
    it("are left out for plant that is off site, declined, still waiting for review, or on a closed project", () => {
      const run = (over: object, projOver = {}) => expiringItems(base({ subs: [sub], projects: [proj(projOver)], plant: [plant(docs, over)] }));
      expect(run({ status: "Off site" })).toEqual([]);
      expect(run({ onboarding: { ...approved, status: "Declined", docs: docs.map((d) => ({ ...d, verified: false })) } })).toEqual([]);
      expect(run({ onboarding: { ...approved, status: "Submitted", docs: docs.map((d) => ({ ...d, verified: false })) } })).toEqual([]);
      expect(run({}, { closedAt: "2026-01-01" })).toEqual([]);
    });
    it("count plant that is out of service, because its papers still matter", () => {
      expect(expiringItems(base({ subs: [sub], projects: [proj()], plant: [plant(docs, { status: "Out of service" })] }))).toHaveLength(2);
    });
    it("count the builder's own plant, which has no subcontractor", () => {
      const own = plant(docs, { ownerId: "own", onboarding: undefined });
      expect(expiringItems(base({ projects: [proj()], plant: [own] }))).toEqual([]);
      const own2 = plant(docs, { ownerId: "own", onboarding: { ...approved, ownerId: "own", docs: docs.map((d) => ({ ...d, verified: true })) } });
      const out = expiringItems(base({ projects: [proj()], plant: [own2] }));
      expect(out).toHaveLength(2);
      expect(out[0].subId).toBeUndefined();
    });
  });

  it("covers the builder's own insurances on open projects and policies due for review", () => {
    const cover = { insurer: "x", policy: "1", expires: addDays(12) };
    const out = expiringItems(base({
      projects: [proj({ details: { publicLiability: cover } }), proj({ id: "p2", name: "Old job", closedAt: "2026-01-01", details: { workersComp: cover } })],
      docs: [{ id: "doc1", projectId: "all", title: "Safety policy", reviewDue: addDays(-1) }, { id: "doc2", projectId: "p2", title: "Closed job plan", reviewDue: addDays(1) }],
    }));
    expect(out.map((x) => [x.key, x.what])).toEqual([["ownDocs", "Safety policy, review due"], ["ownDocs", "Public liability insurance"]]);
  });
  it("covers a carrier's EPA licence and safety data sheets of chemicals in use", () => {
    const out = expiringItems(base({
      subs: [sub],
      carriers: [{ subId: "s1", eplNo: "EPL 1", eplExpires: addDays(25) }, { subId: "s1", eplNo: "", eplExpires: addDays(5) }],
      chemicals: [
        { id: "c1", name: "Acetone", projectId: "p1", status: "In use", sdsDate: "2020-01-01", sdsExpiry: addDays(14) },
        { id: "c2", name: "Removed", projectId: "p1", status: "Removed", sdsDate: "2020-01-01", sdsExpiry: addDays(14) },
      ],
    }));
    expect(out.map((x) => [x.key, x.what])).toEqual([["sds", "Acetone, safety data sheet"], ["insurances", "EPA waste licence"]]);
  });
});

describe("wording", () => {
  const fmt = (s: string) => s;
  it("says when", () => {
    expect(whenText(12, "2027-01-04", fmt)).toBe("expires in 12 days, on 2027-01-04");
    expect(whenText(1, "x", fmt)).toBe("expires in 1 day, on x");
    expect(whenText(0, "x", fmt)).toBe("expires today");
    expect(whenText(-3, "x", fmt)).toBe("expired 3 days ago");
  });
  it("says the stage", () => {
    expect(stageText({ kind: "ahead", days: 30 })).toBe("30-day notice");
    expect(stageText({ kind: "today" })).toBe("on the day");
    expect(stageText({ kind: "expired", weeks: 0 })).toBe("just expired");
    expect(stageText({ kind: "expired", weeks: 2 })).toBe("2 weeks expired");
  });
});
