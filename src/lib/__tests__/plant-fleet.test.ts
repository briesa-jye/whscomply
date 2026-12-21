/**
 * Moving plant between sites, and bringing off-site plant back. Plant is onboarded once; every arrival at a site
 * is still inspected and approved by that site's staff, because it may have been damaged on its last job.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Plant, PlantOnboarding } from "../data";
import { newPlantChecks, plantDestinations, plantMoveApprovalBlockers, plantMoveBlockers } from "../plant-types";

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
});
afterAll(() => vi.useRealTimers());

const approved: PlantOnboarding = {
  status: "Approved",
  ownerId: "s-apex",
  submittedAt: "2026-05-01 09:00",
  submittedBy: "Luca",
  operator: "Luca",
  onSiteFrom: "2026-05-02",
  docs: [{ id: "d1", kind: "Insurance", expires: "2027-01-01", verified: true }],
  inspection: [],
};
const plant = (o: Partial<Plant> = {}): Plant => ({
  id: "pl1",
  projectId: "a",
  name: "Boom lift",
  kind: "EWP",
  serial: "X1",
  owner: "Apex",
  lastService: "2026-01-01",
  nextService: "2026-12-01",
  tagDue: null,
  lastPrestart: null,
  status: "In service",
  defect: "",
  onboarding: approved,
  ...o,
});
const sites = [{ id: "a" }, { id: "b" }, { id: "c", closedAt: "2026-06-01" }];

describe("where plant can be sent", () => {
  it("offers every open site except the one it is on", () => {
    expect(plantDestinations(plant(), sites).map((s) => s.id)).toEqual(["b"]);
  });
  it("lets off-site plant come back to the site it left, as well as any other open site", () => {
    expect(plantDestinations(plant({ status: "Off site" }), sites).map((s) => s.id)).toEqual(["a", "b"]);
  });
  it("never offers a closed site", () => {
    expect(plantDestinations(plant({ status: "Off site" }), sites).map((s) => s.id)).not.toContain("c");
  });
  it("narrows contractor plant to the sites its owner is allocated to", () => {
    expect(plantDestinations(plant({ status: "Off site" }), sites, (id) => id === "b").map((s) => s.id)).toEqual(["b"]);
  });
});

describe("starting a move", () => {
  it("needs the plant to be approved already, so nothing is onboarded twice", () => {
    expect(plantMoveBlockers(plant(), { pl: "ok" })).toEqual([]);
    expect(plantMoveBlockers(plant({ onboarding: { ...approved, status: "Submitted" } }), { pl: "ok" })).toEqual([
      "The plant has not been approved yet",
    ]);
  });
  it("is stopped by an expired or unchecked document and by missing contractor insurance", () => {
    const expired = plant({ onboarding: { ...approved, docs: [{ ...approved.docs[0], expires: "2026-06-01" }] } });
    expect(plantMoveBlockers(expired, { pl: "ok" })[0]).toMatch(/has expired/);
    const unchecked = plant({ onboarding: { ...approved, docs: [{ ...approved.docs[0], verified: false }] } });
    expect(plantMoveBlockers(unchecked, { pl: "ok" })[0]).toMatch(/waiting to be checked/);
    expect(plantMoveBlockers(plant(), { pl: "missing" })).toEqual(["The contractor has no public liability insurance on file"]);
  });
  it("cannot be started twice", () => {
    const open = plant({ move: { id: "m", fromProjectId: "a", toProjectId: "b", status: "Requested", requestedAt: "", requestedBy: "", onSiteFrom: "", inspection: [] } });
    expect(plantMoveBlockers(open, { pl: "ok" })).toEqual(["A move for this plant is already waiting for a decision"]);
  });
});

describe("approving the arrival at the new site", () => {
  const move = (inspection = newPlantChecks()) =>
    plant({ move: { id: "m", fromProjectId: "a", toProjectId: "b", status: "Requested", requestedAt: "", requestedBy: "", onSiteFrom: "2026-06-20", inspection } });
  it("cannot be approved until the arrival inspection is finished", () => {
    expect(plantMoveApprovalBlockers(move(), { pl: "ok" })).toContain("Arrival inspection not finished");
  });
  it("cannot be approved with a failed item, because it may have been damaged elsewhere", () => {
    const failed = newPlantChecks().map((c, i) => ({ ...c, result: i === 0 ? ("fail" as const) : ("pass" as const) }));
    expect(plantMoveApprovalBlockers(move(failed), { pl: "ok" })).toContain("Arrival inspection has a failed item");
  });
  it("can be approved once every item is answered and none failed", () => {
    const passed = newPlantChecks().map((c) => ({ ...c, result: "pass" as const }));
    expect(plantMoveApprovalBlockers(move(passed), { pl: "ok" })).toEqual([]);
  });
});

describe("a builder's requirements on a move", () => {
  const ask = [
    { id: "o1", subject: "plant" as const, label: "OFSC plant accreditation", needsExpiry: true, who: "all" as const, projectIds: ["b"], note: "", addedBy: "Sam", addedAt: "2026-06-01 09:00" },
  ];
  it("stops approved plant moving to a site that asks for a document it does not hold", () => {
    expect(plantMoveBlockers(plant(), { pl: "ok", extra: ask })).toEqual(["Missing: OFSC plant accreditation"]);
  });
  it("lets it move once the document is on file, and still checks it was verified", () => {
    const held = { id: "d2", kind: "OFSC plant accreditation", expires: "2027-03-01", verified: false, files: [{ id: "f", name: "a.pdf", mime: "application/pdf", size: 10 }] };
    const withDoc = plant({ onboarding: { ...approved, docs: [...approved.docs, held] } });
    expect(plantMoveBlockers(withDoc, { pl: "ok", extra: ask })).toEqual(["OFSC plant accreditation is waiting to be checked by the site staff"]);
    const checked = plant({ onboarding: { ...approved, docs: [...approved.docs, { ...held, verified: true }] } });
    expect(plantMoveBlockers(checked, { pl: "ok", extra: ask })).toEqual([]);
  });
  it("changes nothing when no requirements are passed", () => {
    expect(plantMoveBlockers(plant(), { pl: "ok" })).toEqual([]);
    expect(plantMoveBlockers(plant(), { pl: "ok", extra: [] })).toEqual([]);
  });
  it("is checked again when the move is approved", () => {
    const moving = plant({ move: { id: "m", fromProjectId: "a", toProjectId: "b", status: "Requested", requestedAt: "2026-06-15 09:00", requestedBy: "Sam", onSiteFrom: "2026-06-16", inspection: [] } });
    expect(plantMoveApprovalBlockers(moving, { pl: "ok", extra: ask })).toContain("Missing: OFSC plant accreditation");
  });
});
