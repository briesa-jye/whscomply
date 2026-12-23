import { describe, expect, it } from "vitest";
import type { Doc, GateEvent, InductionRecord, Swms, Talk, Worker } from "../data";
import { completedInductions, documentsSignedBy, isLicenceOrCard, meetingsFor, recentShifts, siteStandings, swmsFor, type StandingInput } from "../worker-profile";
import { WHITE_CARD } from "../worker-onboarding";

const worker = (over: Partial<Worker> = {}): Worker => ({
  id: "w1",
  name: "Sam Lee",
  role: "Labourer",
  company: "own",
  phone: "",
  projects: ["p1"],
  tickets: [{ id: "t1", kind: WHITE_CARD, number: "1", expires: null }],
  inducted: [],
  ...over,
});

const record = (over: Partial<InductionRecord> = {}): InductionRecord => ({ id: "r1", projectId: "p1", workerId: "w1", date: "2026-03-01", by: "Dana", topics: 4, signedAs: "Sam Lee", ...over });

const input = (over: Partial<StandingInput> = {}): StandingInput => ({
  projects: [
    { id: "p1", onSite: [] },
    { id: "p2", onSite: [] },
    { id: "p3", onSite: [] },
  ],
  subs: [],
  inductions: [],
  siteOnboardings: [],
  siteRequests: [],
  today: "2026-06-01",
  ...over,
});

describe("isLicenceOrCard", () => {
  it("separates regulator cards and licences from training tickets", () => {
    for (const kind of [WHITE_CARD, "High risk work licence, forklift", "Electrical licence"]) expect(isLicenceOrCard({ kind }), kind).toBe(true);
    for (const kind of ["Working at heights", "First aid", "Verification of competency, piling rig"]) expect(isLicenceOrCard({ kind }), kind).toBe(false);
  });
});

describe("siteStandings", () => {
  it("shows only the sites that have something to do with the worker", () => {
    expect(siteStandings(worker(), input()).map((x) => x.projectId)).toEqual(["p1"]);
  });

  it("says an induction is needed before they can sign on", () => {
    const [site] = siteStandings(worker(), input());
    expect(site.induction).toBe("none");
    expect(site.blockers).toContain("Needs a site induction first");
  });

  it("has nothing stopping an inducted worker with a white card", () => {
    const [site] = siteStandings(worker({ inducted: ["p1"] }), input({ projects: [{ id: "p1", onSite: ["w1"] }] }));
    expect(site).toMatchObject({ induction: "inducted", onSite: true, blockers: [] });
  });

  it("includes a site a subcontractor has asked for, without gate blockers until they are allocated", () => {
    const w = worker({ company: "s1", projects: [] });
    const sites = siteStandings(w, input({ siteRequests: [{ id: "q", projectId: "p2", workerId: "w1", subId: "s1", requestedAt: "2026-05-01 07:00", status: "Pending" }] }));
    expect(sites).toEqual([expect.objectContaining({ projectId: "p2", requested: true, allocated: false, blockers: [] })]);
  });
});

describe("completedInductions", () => {
  it("lists theirs newest first and marks the one a later record replaced", () => {
    const list = completedInductions("w1", [record(), record({ id: "r2", date: "2026-05-01" }), record({ id: "r3", workerId: "w2" })], undefined, "2026-06-01");
    expect(list.map((x) => [x.record.id, x.status])).toEqual([
      ["r2", "Current"],
      ["r1", "Earlier record"],
    ]);
  });
});

describe("swmsFor", () => {
  const swms = (id: string, over: Partial<Swms>): Swms => ({ id, title: id, projectId: "p1", version: 1, status: "Active", highRisk: false, steps: [], required: [], signed: [], owner: "", updated: "2026-01-01", ...over });

  it("splits what they have signed from what is waiting on them", () => {
    const r = swmsFor("w1", [swms("a", { signed: ["w1"], required: ["w1"] }), swms("b", { required: ["w1"] }), swms("c", { required: ["w1"], status: "Draft" }), swms("d", { required: ["w2"] })]);
    expect(r.signed.map((x) => x.swms.id)).toEqual(["a"]);
    expect(r.waiting.map((x) => x.id)).toEqual(["b"]);
  });
});

describe("meetingsFor", () => {
  const talk = (id: string, over: Partial<Talk>): Talk => ({ id, projectId: "p1", topic: id, date: "2026-01-01", presenter: "", notes: "", expected: [], attended: [], status: "Completed", ...over });

  it("takes meetings they signed or attended, newest first, and leaves out ones not held yet", () => {
    const list = meetingsFor("w1", [
      talk("old", { attended: ["w1"] }),
      talk("new", { date: "2026-02-01", signatures: [{ workerId: "w1", at: "2026-02-01 07:00", path: "M0 0", mode: "device" }] }),
      talk("ahead", { date: "2026-12-01", status: "Scheduled", attended: ["w1"] }),
      talk("other", { attended: ["w2"] }),
    ]);
    expect(list.map((x) => x.talk.id)).toEqual(["new", "old"]);
  });
});

describe("recentShifts and documentsSignedBy", () => {
  it("returns their own latest shifts first, up to the number asked for", () => {
    const at = (workerId: string, day: string, kind: "on" | "off", time: string): GateEvent => ({ id: `${workerId}${day}${kind}`, projectId: "p1", workerId, kind, at: `${day} ${time}` });
    const log = ["2026-05-01", "2026-05-02", "2026-05-03"].flatMap((d) => [at("w1", d, "on", "07:00"), at("w1", d, "off", "15:00"), at("w2", d, "on", "07:00")]);
    expect(recentShifts("w1", log, 2).map((x) => x.start)).toEqual(["2026-05-03 07:00", "2026-05-02 07:00"]);
  });

  it("returns the documents they have signed", () => {
    const doc = (id: string, signed: string[]) => ({ id, signed }) as Doc;
    expect(documentsSignedBy("w1", [doc("a", ["w1"]), doc("b", [])]).map((d) => d.id)).toEqual(["a"]);
  });
});
