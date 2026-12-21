/**
 * A builder's own onboarding requirements, added on top of the standard ones. With none added, nothing changes.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  plantRequirementBlockers,
  plantRequirementStatus,
  plantRequirementsFor,
  withRequirementDoc,
  plantRequirementSpecs,
  requirementBlockers,
  requirementKey,
  requirementScope,
  requirementsFor,
  subRequirementBlockers,
  workerRequirementBlockers,
  type Requirement,
} from "../requirements";
import { approvalBlockers, signOnBlockers } from "../data";

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
});
afterAll(() => vi.useRealTimers());

const req = (o: Partial<Requirement> = {}): Requirement => ({
  id: "r1",
  subject: "subcontractor",
  label: "OFSC accreditation",
  needsExpiry: true,
  who: "all",
  projectIds: [],
  note: "",
  addedBy: "Sam Kowalski",
  addedAt: "2026-06-01 09:00",
  ...o,
});
const file = [{ id: "f", name: "a.pdf", mime: "application/pdf", size: 10 }];

describe("which requirements apply", () => {
  const list = [
    req({ id: "a" }),
    req({ id: "b", subject: "worker", label: "Working at heights", who: "contractor" }),
    req({ id: "c", subject: "worker", label: "Asbestos awareness", who: "own", projectIds: ["p1"] }),
    req({ id: "d", subject: "plant", label: "Plant risk assessment", who: "all" }),
  ];
  it("is empty when none have been added", () => {
    expect(requirementsFor(undefined, "worker", "p1")).toEqual([]);
    expect(requirementsFor([], "plant", "p1")).toEqual([]);
  });
  it("keeps each subject apart", () => {
    expect(requirementsFor(list, "subcontractor").map((r) => r.id)).toEqual(["a"]);
    expect(requirementsFor(list, "plant", "p1").map((r) => r.id)).toEqual(["d"]);
  });
  it("separates the builder's own people from a contractor's", () => {
    expect(requirementsFor(list, "worker", "p1", "contractor").map((r) => r.id)).toEqual(["b"]);
    expect(requirementsFor(list, "worker", "p1", "own").map((r) => r.id)).toEqual(["c"]);
  });
  it("limits a requirement to the projects chosen, and applies an empty list everywhere", () => {
    expect(requirementsFor(list, "worker", "p2", "own")).toEqual([]);
    expect(requirementsFor(list, "worker", undefined, "own")).toEqual([]);
    expect(requirementsFor(list, "plant", "anything").map((r) => r.id)).toEqual(["d"]);
  });
});

describe("meeting a requirement", () => {
  it("asks for what is missing", () => {
    expect(requirementBlockers([req()], [])).toEqual(["Missing: OFSC accreditation"]);
  });
  it("matches by name without caring about case or spacing", () => {
    expect(requirementBlockers([req()], [{ kind: "  ofsc  ACCREDITATION ", expires: "2027-01-01", files: file }])).toEqual([]);
  });
  it("needs the file, as every document does", () => {
    expect(requirementBlockers([req()], [{ kind: "OFSC accreditation", expires: "2027-01-01" }])).toEqual([
      "OFSC accreditation has no file attached",
    ]);
  });
  it("needs an expiry date only where the requirement asks for one", () => {
    const held = [{ kind: "OFSC accreditation", expires: null, files: file }];
    expect(requirementBlockers([req()], held)).toEqual(["OFSC accreditation has no expiry date"]);
    expect(requirementBlockers([req({ needsExpiry: false })], held)).toEqual([]);
  });
  it("is not met once it has expired, whether or not it asked for a date", () => {
    const held = [{ kind: "OFSC accreditation", expires: "2026-06-01", files: file }];
    expect(requirementBlockers([req()], held)).toEqual(["OFSC accreditation has expired"]);
    expect(requirementBlockers([req({ needsExpiry: false })], held)).toEqual(["OFSC accreditation has expired"]);
  });
  it("is met on the day it expires, and lapses the day after", () => {
    expect(requirementBlockers([req()], [{ kind: "OFSC accreditation", expires: "2026-06-15", files: file }])).toEqual([]);
    expect(requirementBlockers([req()], [{ kind: "OFSC accreditation", expires: "2026-06-14", files: file }])).toHaveLength(1);
  });
  it("counts a current copy even if an old one has lapsed", () => {
    const held = [
      { kind: "OFSC accreditation", expires: "2025-01-01", files: file },
      { kind: "OFSC accreditation", expires: "2027-01-01", files: file },
    ];
    expect(requirementBlockers([req()], held)).toEqual([]);
  });
  it("reports every requirement that is not met, in order", () => {
    expect(requirementBlockers([req({ label: "A" }), req({ label: "B" })], [])).toEqual(["Missing: A", "Missing: B"]);
  });
});

describe("workers, subcontractors and plant", () => {
  it("checks a worker's tickets", () => {
    const r = req({ subject: "worker", label: "Working at heights" });
    expect(workerRequirementBlockers([r], { tickets: [] })).toEqual(["Missing: Working at heights"]);
  });
  it("checks a subcontractor's documents", () => {
    expect(subRequirementBlockers([req()], { docs: [] })).toEqual(["Missing: OFSC accreditation"]);
  });
  it("asks for plant requirements as extra documents, with their own keys", () => {
    const r = req({ id: "x", subject: "plant", label: "Plant risk assessment", needsExpiry: false, note: "Signed by the owner" });
    expect(plantRequirementSpecs([r])).toEqual([
      { key: "req-x", label: "Plant risk assessment", expiry: false, help: "Signed by the owner" },
    ]);
    expect(requirementKey(r)).toBe("req-x");
  });
  it("checks the documents on a plant's onboarding, ignoring paperwork due later", () => {
    const r = req({ subject: "plant", label: "Plant risk assessment", needsExpiry: false });
    const doc = { kind: "Plant risk assessment", expires: null, files: file };
    expect(plantRequirementBlockers([r], [doc])).toEqual([]);
    expect(plantRequirementBlockers([r], [{ ...doc, files: [] }])).toEqual(["Plant risk assessment has no file attached"]);
    expect(plantRequirementBlockers([r], [{ ...doc, later: true }])).toEqual(["Missing: Plant risk assessment"]);
  });
});

describe("worker approval with a builder's requirements", () => {
  const card = { id: "t1", kind: "General construction induction (white card)", number: "1", expires: null };
  const w = { tickets: [card], inducted: ["p1"] };
  const r = req({ subject: "worker", label: "Working at heights", who: "all" });
  it("is unchanged when the builder has added nothing", () => {
    expect(approvalBlockers(w)).toEqual([]);
    expect(approvalBlockers(w, undefined, true, [])).toEqual([]);
    expect(signOnBlockers(w, "p1", undefined, true, [])).toEqual([]);
  });
  it("adds the builder's requirements after the standard ones", () => {
    expect(approvalBlockers({ tickets: [] }, undefined, true, [r])).toEqual(["No white card on file", "Missing: Working at heights"]);
  });
  it("stops sign-on too, so no route lets someone past a requirement", () => {
    expect(signOnBlockers(w, "p1", undefined, true, [r])).toEqual(["Missing: Working at heights"]);
  });
});

describe("how a requirement reads in the list", () => {
  const name = (id: string) => ({ p1: "14 Marsh Ave", p2: "8 Quarry Rd" })[id] ?? id;
  it("says who and where", () => {
    expect(requirementScope(req(), name)).toBe("every subcontractor, on every project");
    expect(requirementScope(req({ subject: "worker", who: "own", projectIds: ["p1", "p2"] }), name)).toBe(
      "our own workers, on 14 Marsh Ave, 8 Quarry Rd",
    );
    expect(requirementScope(req({ subject: "plant", who: "contractor" }), name)).toBe("contractor plant, on every project");
  });
});

describe("supplying a document for plant that is already approved", () => {
  const ofsc = req({ id: "o1", subject: "plant", label: "OFSC plant accreditation", who: "all", projectIds: ["b"] });
  const doc = (o = {}) => ({ id: "d1", kind: "Insurance", expires: null, verified: true, files: file, ...o });
  let n = 0;
  const newId = () => `new-${++n}`;

  it("reports a requirement as missing, then as met once a document answers it", () => {
    expect(plantRequirementStatus([ofsc], [doc()])).toEqual([
      { req: ofsc, found: false, problems: ["Missing: OFSC plant accreditation"] },
    ]);
    const added = withRequirementDoc([doc()], ofsc, { expires: "2027-01-01", files: file }, newId);
    expect(plantRequirementStatus([ofsc], added)[0]).toMatchObject({ found: true, problems: [] });
  });
  it("adds the document unverified, tagged with the requirement, and leaves the others alone", () => {
    const added = withRequirementDoc([doc()], ofsc, { expires: "2027-01-01", files: file }, newId);
    expect(added).toHaveLength(2);
    expect(added[0]).toEqual(doc());
    expect(added[1]).toMatchObject({ kind: ofsc.label, key: requirementKey(ofsc), verified: false, expires: "2027-01-01" });
  });
  it("replaces a document of the same name, so a lapsed one can be renewed the same way", () => {
    const lapsed = doc({ id: "d2", kind: "ofsc plant accreditation", expires: "2026-01-01" });
    const out = withRequirementDoc([lapsed], ofsc, { expires: "2027-01-01", files: file }, newId);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: "d2", expires: "2027-01-01", verified: false });
  });
  it("does not count paperwork due after onboarding", () => {
    expect(plantRequirementStatus([ofsc], [doc({ kind: ofsc.label, later: true })])[0].found).toBe(false);
  });
  it("asks about the site the plant is on and the one it is moving to, once each", () => {
    const here = req({ id: "h", subject: "plant", label: "Here", who: "all", projectIds: ["a"] });
    const all = req({ id: "x", subject: "plant", label: "Everywhere", who: "all", projectIds: [] });
    const list = [here, ofsc, all];
    const p = { projectId: "a", ownerId: "own" };
    expect(plantRequirementsFor(list, p).map((r) => r.id)).toEqual(["h", "x"]);
    expect(plantRequirementsFor(list, { ...p, move: { status: "Requested", toProjectId: "b" } }).map((r) => r.id)).toEqual(["h", "x", "o1"]);
    expect(plantRequirementsFor(list, { ...p, move: { status: "Declined", toProjectId: "b" } }).map((r) => r.id)).toEqual(["h", "x"]);
  });
});
