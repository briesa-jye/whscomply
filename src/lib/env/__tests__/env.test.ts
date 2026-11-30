import { describe, expect, it } from "vitest";
import { checkMovement } from "../check";
import { NSW, factorSetFor } from "../jurisdictions";
import { can } from "../permissions";
import {
  determineTracking,
  diversion,
  emissionsFor,
  estimateLevy,
  levyAreaFor,
  materialOf,
  pastRetention,
  rateOn,
  suggestClass,
  toTonnes,
} from "../services";
import type { Facility, WasteMovement } from "../types";

const mv = (o: Partial<WasteMovement> = {}): WasteMovement => ({
  id: "m1", projectId: "p1", date: "2026-05-10", time: "09:00", materialId: "concrete", classCode: "gsw-non-putrescible",
  quantity: 4, unit: "t", tonnes: 4, tonnesBasis: "weighbridge", ticketNo: "T-100", carrierId: "", carrierName: "", vehicle: "Skip truck",
  vehicleRego: "ABC123", facilityId: "f1", destination: "Landfill", levyLiable: true, levyEstimate: null, levyInvoiced: null, cost: null,
  distanceKm: null, sheetingM2: null, notes: "", files: [{ id: "a", name: "docket.pdf", mime: "application/pdf", size: 1 }], status: "submitted", checks: null,
  verifiedBy: "", verifiedAt: null, classificationId: null, trackingId: null, fromDocket: false, rev: 1, revisions: [], createdBy: "Sam", createdAt: "2026-05-10",
  ...o,
});

const fac = (o: Partial<Facility> = {}): Facility => ({
  id: "f1", name: "Demo Landfill", address: "", jurisdiction: "NSW", type: "Landfill", licenceNo: "EPL 0000", accepts: ["gsw-non-putrescible"],
  verifiedAt: "2026-01-02", verifiedBy: "Sam", sourceUrl: "", ...o,
});

const versions = { levy: null, tracking: [], factorSet: "draft-2026" };

describe("levy", () => {
  it("finds the area from the address and says so when it cannot", () => {
    expect(levyAreaFor("12 Smith St, Shellharbour NSW 2529", NSW).area).toBe("Metropolitan");
    expect(levyAreaFor("5 Unknown Rd, Nowhereville", NSW).area).toBeNull();
    expect(levyAreaFor("5 Unknown Rd, Nowhereville", NSW, "Regional").area).toBe("Regional");
  });
  it("uses the rate in force on the date, and none after the shipped rates end", () => {
    expect(rateOn("2026-06-30", "Metropolitan", "NSW", NSW.levyRates)?.ratePerTonne).toBe(174.2);
    expect(rateOn("2025-07-01", "Regional", "NSW", NSW.levyRates)?.ratePerTonne).toBe(100.3);
    expect(rateOn("2026-07-01", "Metropolitan", "NSW", NSW.levyRates)).toBeNull();
    expect(rateOn("2025-06-30", "Metropolitan", "NSW", NSW.levyRates)).toBeNull();
  });
  it("estimates tonnes times rate, and refuses to reuse an old rate for a later year", () => {
    const e = estimateLevy(mv({ date: "2026-06-30", tonnes: 10 }), "Metropolitan", NSW);
    expect(e).toMatchObject({ status: "estimate", amount: 1742 });
    expect(estimateLevy(mv({ date: "2026-07-01", tonnes: 10 }), "Metropolitan", NSW)).toEqual({ status: "no-rate", date: "2026-07-01" });
  });
  it("lets a workspace add the missing year", () => {
    const rates = [{ id: "w1", jurisdiction: "NSW" as const, area: "Metropolitan" as const, ratePerTonne: 180, effectiveFrom: "2026-07-01", effectiveTo: "2027-06-30", workspace: true, source: NSW.levyRates[0].source }];
    expect(estimateLevy(mv({ date: "2026-08-01", tonnes: 10 }), "Metropolitan", NSW, rates)).toMatchObject({ status: "estimate", amount: 1800 });
  });
  it("does not apply the levy to recycling or when the area is unknown", () => {
    expect(estimateLevy(mv({ destination: "Recycler" }), "Metropolitan", NSW).status).toBe("not-liable");
    expect(estimateLevy(mv(), null, NSW).status).toBe("no-area");
    expect(estimateLevy(mv(), "None", NSW).status).toBe("not-liable");
  });
});

describe("units", () => {
  const concrete = materialOf(NSW, "concrete")!;
  it("keeps a weighbridge figure and estimates the rest", () => {
    expect(toTonnes(3.2, "t", concrete, { weighbridge: true })).toEqual({ tonnes: 3.2, basis: "weighbridge" });
    expect(toTonnes(2, "m3", concrete)).toEqual({ tonnes: 2.8, basis: "estimated" });
    expect(toTonnes(2, "bin", concrete, { binM3: 6 }).tonnes).toBe(16.8);
  });
  it("uses a workspace density override", () => {
    expect(toTonnes(1, "m3", concrete, { densities: { concrete: 2 } }).tonnes).toBe(2);
  });
  it("never goes negative", () => {
    expect(toTonnes(-5, "t", concrete).tonnes).toBe(0);
  });
});

describe("classification", () => {
  it("treats asbestos as special waste", () => {
    const s = suggestClass(materialOf(NSW, "acm")!, NSW);
    expect(s.suggested).toBe("special");
    expect(s.needsAssessment).toBe(false);
  });
  it("asks for a lab report for contaminated soil instead of guessing", () => {
    const s = suggestClass(materialOf(NSW, "soil-contaminated")!, NSW);
    expect(s.needsAssessment).toBe(true);
    expect(s.steps.join(" ")).toMatch(/lab report/i);
  });
  it("sends clean concrete down the pre-classified path and vegetation to putrescible", () => {
    expect(suggestClass(materialOf(NSW, "concrete")!, NSW)).toMatchObject({ suggested: "gsw-non-putrescible", needsAssessment: false });
    expect(suggestClass(materialOf(NSW, "vegetation")!, NSW).suggested).toBe("gsw-putrescible");
  });
  it("marks liquids as liquid waste and flags suspected contamination", () => {
    expect(suggestClass(materialOf(NSW, "concrete")!, NSW, { liquid: true }).suggested).toBe("liquid");
    expect(suggestClass(materialOf(NSW, "concrete")!, NSW, { suspectContamination: true }).needsAssessment).toBe(true);
  });
});

describe("tracking", () => {
  const ctx = { levyArea: "Metropolitan" as const, facilityState: "NSW", siteState: "NSW" };
  const acm = { date: "2026-05-10", materialId: "acm", classCode: "special", sheetingM2: null as number | null };
  it("tracks asbestos at 100 kg or 10 m2", () => {
    expect(determineTracking({ ...acm, tonnes: 0.15 }, ctx, NSW).required).toBe(true);
    expect(determineTracking({ ...acm, tonnes: 0.1 }, ctx, NSW).required).toBe(true);
    expect(determineTracking({ ...acm, tonnes: 0.05, sheetingM2: 12 }, ctx, NSW).required).toBe(true);
    const small = determineTracking({ ...acm, tonnes: 0.05, sheetingM2: 3 }, ctx, NSW);
    expect(small.checklist.length).toBeGreaterThanOrEqual(0);
    expect(small.reasons.join(" ")).not.toMatch(/threshold/);
  });
  it("tracks levy-area waste leaving the state, and gives a checklist", () => {
    const d = determineTracking({ date: "2026-05-10", materialId: "concrete", classCode: "gsw-non-putrescible", tonnes: 5, sheetingM2: null }, { ...ctx, facilityState: "QLD" }, NSW);
    expect(d.required).toBe(true);
    expect(d.checklist.length).toBeGreaterThan(0);
  });
  it("does not track ordinary in-state concrete", () => {
    expect(determineTracking({ date: "2026-05-10", materialId: "concrete", classCode: "gsw-non-putrescible", tonnes: 5, sheetingM2: null }, ctx, NSW).required).toBe(false);
  });
});

describe("diversion", () => {
  it("counts recycling and reuse, ignores drafts and deleted loads, and reports the variance", () => {
    const list = [
      mv({ id: "a", tonnes: 6, destination: "Recycler" }),
      mv({ id: "b", tonnes: 2, destination: "Reuse on site" }),
      mv({ id: "c", tonnes: 2, destination: "Landfill" }),
      mv({ id: "d", tonnes: 50, destination: "Landfill", status: "draft" }),
      mv({ id: "e", tonnes: 50, destination: "Landfill", deletedAt: "2026-05-11" }),
    ];
    const d = diversion(list, 70);
    expect(d.totalT).toBe(10);
    expect(d.divertedPct).toBe(80);
    expect(d.recyclingPct).toBe(60);
    expect(d.variance).toBe(10);
  });
  it("handles no data", () => {
    expect(diversion([], null)).toMatchObject({ totalT: 0, divertedPct: 0, variance: null });
  });
});

describe("emissions", () => {
  const set = factorSetFor("draft-2026");
  const concrete = materialOf(NSW, "concrete")!;
  it("adds transport only when the distance is known and records the method", () => {
    const a = emissionsFor(mv({ tonnes: 10, destination: "Landfill" }), concrete, set, "2026-05-10")!;
    expect(a.transportKg).toBe(0);
    expect(a.method).toMatch(/distance not recorded/);
    const b = emissionsFor(mv({ tonnes: 10, destination: "Landfill", distanceKm: 20 }), concrete, set, "2026-05-10")!;
    expect(b.transportKg).toBeGreaterThan(0);
    expect(b.totalKg).toBeCloseTo(b.wasteKg + b.transportKg, 1);
    expect(b.factorSetId).toBe("draft-2026");
  });
  it("returns nothing when the factor set has no row", () => {
    expect(emissionsFor(mv(), { ...concrete, efCategory: "nope" }, set, "2026-05-10")).toBeNull();
  });
  it("labels the shipped factors as unverified placeholders", () => {
    expect(set.status).toBe("draft");
    expect(set.source.verified).toBe(false);
  });
});

describe("lawful-disposal check", () => {
  const base = { a: NSW, versions, now: "2026-05-10" };
  const confirmed = { id: "c1", movementId: "m1", materialId: "concrete", suggestedClass: "gsw-non-putrescible", steps: [], needsAssessment: false, confirmedClass: "gsw-non-putrescible", confirmedBy: "Sam", confirmedAt: "2026-05-10" };
  const tracking = { id: "t1", movementId: "m1", required: false, ruleId: null, reasons: [], checklist: [], confirmedBy: "Sam", confirmedAt: "2026-05-10", externalRef: "", status: "Not required" as const };

  it("passes a fully documented load", () => {
    const r = checkMovement(mv(), { ...base, facility: fac(), classification: confirmed, tracking });
    expect(r.items.find((i) => i.id === "carrier")?.level).toBe("warn");
    expect(r.items.filter((i) => i.level === "fail")).toHaveLength(0);
  });
  it("fails when the facility does not accept the class, with a next step", () => {
    const r = checkMovement(mv({ classCode: "special" }), { ...base, facility: fac(), classification: { ...confirmed, confirmedClass: "special" }, tracking });
    const f = r.items.find((i) => i.id === "facility")!;
    expect(f.level).toBe("fail");
    expect(f.next).toBeTruthy();
    expect(r.level).toBe("fail");
  });
  it("fails with no facility and no docket", () => {
    const r = checkMovement(mv({ files: [], ticketNo: "" }), { ...base, classification: confirmed, tracking });
    expect(r.items.find((i) => i.id === "docket")?.level).toBe("fail");
    expect(r.items.find((i) => i.id === "facility")?.level).toBe("fail");
  });
  it("fails a contractor carrier whose insurance had expired on the load date", () => {
    const sub = { id: "s1", name: "Skips Pty Ltd", trade: "Waste", contact: "", phone: "", projects: [], approved: true, docs: [{ id: "d", kind: "Public liability insurance", expires: "2026-01-01" }] };
    const carrier = { subId: "s1", abn: "1", abnCheckedAt: "2026-04-01", abnActive: true, eplNo: "", eplExpires: null, vehicles: [], verifiedBy: "Sam" };
    const r = checkMovement(mv({ carrierId: "s1" }), { ...base, facility: fac(), sub, carrier, classification: confirmed, tracking });
    const c = r.items.find((i) => i.id === "carrier")!;
    expect(c.level).toBe("fail");
    expect(c.reason).toMatch(/expired/);
  });
  it("requires a licence for special waste carriers", () => {
    const sub = { id: "s1", name: "Asbestos Co", trade: "Waste", contact: "", phone: "", projects: [], approved: true, docs: [{ id: "d", kind: "Public liability insurance", expires: "2027-01-01" }] };
    const carrier = { subId: "s1", abn: "1", abnCheckedAt: "2026-04-01", abnActive: true, eplNo: "", eplExpires: null, vehicles: [], verifiedBy: "Sam" };
    const r = checkMovement(mv({ carrierId: "s1", classCode: "special" }), { ...base, facility: fac({ accepts: ["special"] }), sub, carrier, classification: { ...confirmed, confirmedClass: "special" }, tracking });
    expect(r.items.find((i) => i.id === "carrier")?.level).toBe("fail");
  });
  it("fails a material that needs a lab report until one is attached", () => {
    const r = checkMovement(mv({ materialId: "soil-contaminated" }), { ...base, facility: fac(), classification: { ...confirmed, needsAssessment: true }, tracking });
    expect(r.items.find((i) => i.id === "class")?.level).toBe("fail");
  });
  it("fails when tracking applies and no EPA reference is recorded", () => {
    const r = checkMovement(mv(), { ...base, facility: fac(), classification: confirmed, tracking: { ...tracking, required: true, status: "Required" } });
    expect(r.items.find((i) => i.id === "tracking")?.level).toBe("fail");
  });
  it("warns on an estimated weight and an unconfirmed class", () => {
    const r = checkMovement(mv({ tonnesBasis: "estimated" }), { ...base, facility: fac(), tracking });
    expect(r.items.find((i) => i.id === "weight")?.level).toBe("warn");
    expect(r.items.find((i) => i.id === "class")?.level).toBe("warn");
  });
  it("records the rule versions it ran against", () => {
    expect(checkMovement(mv(), { ...base, facility: fac(), tracking }).versions.factorSet).toBe("draft-2026");
  });
});

describe("permissions and retention", () => {
  it("lets site workers capture but not verify, and only admins manage reference data", () => {
    expect(can("Worker", "capture")).toBe(true);
    expect(can("Worker", "verify")).toBe(false);
    expect(can("Site manager", "verify")).toBe(true);
    expect(can("Site manager", "manageReference")).toBe(false);
    expect(can("Owner", "manageReference")).toBe(true);
    expect(can("Nobody", "view")).toBe(false);
  });
  it("works out when the retention period has passed", () => {
    expect(pastRetention("2020-01-01", 4, "2026-05-10")).toBe(true);
    expect(pastRetention("2024-06-01", 4, "2026-05-10")).toBe(false);
  });
});
