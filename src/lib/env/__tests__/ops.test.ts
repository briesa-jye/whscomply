import { describe, expect, it } from "vitest";
import { seedActions, seedProjects, seedSubcontractors } from "../../data";
import { buildEnvDemo } from "../demo";
import { adapterFor } from "../jurisdictions";
import {
  captureMovement,
  confirmClass,
  confirmTracking,
  envActions,
  flagMovement,
  recalcEmissions,
  reviseMovement,
  softDeleteMovement,
  verifyMovement,
  type CaptureInput,
  type OpCtx,
} from "../ops";
import { currentEmissions, diversion } from "../services";
import { emptyEnv } from "../types";

const TODAY = "2026-12-01";
const base = { user: "Sam Kowalski", today: TODAY, now: "2026-12-01T09:00" };

const built = () => {
  const r = buildEnvDemo({ projects: seedProjects, subs: seedSubcontractors, actions: seedActions }, emptyEnv(), base)!;
  const ctx: OpCtx = { ...base, projects: [...seedProjects, ...r.projects], subs: [...seedSubcontractors, ...r.subs] };
  return { ...r, ctx };
};

const input = (o: Partial<CaptureInput> = {}): CaptureInput => ({
  projectId: "p-env-shell", date: "2026-05-12", time: "09:00", materialId: "concrete", quantity: 5, unit: "t", weighbridge: true, ticketNo: "X1",
  carrierId: "", vehicle: "Skip truck", vehicleRego: "abc123", facilityId: "", destination: "Recycler", cost: null, distanceKm: null, sheetingM2: null,
  notes: "", files: [], ...o,
});

describe("capture to report", () => {
  it("captures a load, suggests the class, and does not verify anything", () => {
    const { env, ctx } = built();
    const f = env.facilities.find((x) => x.type === "Recycler")!;
    const r = captureMovement(env, input({ facilityId: f.id }), ctx);
    expect(r.movement.status).toBe("submitted");
    expect(r.movement.vehicleRego).toBe("ABC123");
    const cls = r.env.classifications.find((c) => c.id === r.movement.classificationId)!;
    expect(cls.suggestedClass).toBe("gsw-non-putrescible");
    expect(cls.confirmedClass).toBeNull();
    expect(r.movement.verifiedBy).toBe("");
  });

  it("refuses to verify while a check fails, then verifies once fixed and stores who and when", () => {
    const { env, ctx } = built();
    const r = captureMovement(env, input({ facilityId: "" }), ctx);
    expect(() => verifyMovement(r.env, r.movement.id, ctx)).toThrow(/check is failing/);
    const f = env.facilities.find((x) => x.type === "Recycler")!;
    let e = reviseMovement(r.env, r.movement.id, { facilityId: f.id }, "set facility", ctx);
    e = confirmClass(e, r.movement.id, "gsw-non-putrescible", ctx);
    e = confirmTracking(e, r.movement.id, "", ctx);
    e = verifyMovement(e, r.movement.id, ctx);
    const m = e.movements.find((x) => x.id === r.movement.id)!;
    expect(m.status).toBe("verified");
    expect(m.verifiedBy).toBe("Sam Kowalski");
    expect(m.verifiedAt).toBe(base.now);
    expect(currentEmissions(e.emissions).some((x) => x.movementId === m.id)).toBe(true);
    expect(m.checks?.versions.factorSet).toBe("draft-2026");
  });

  it("keeps the old version when a load is edited and drops verification", () => {
    const { env, ctx } = built();
    const v = env.movements.find((m) => m.status === "verified")!;
    const e = reviseMovement(env, v.id, { ticketNo: "CHANGED" }, "ticket corrected", ctx);
    const m = e.movements.find((x) => x.id === v.id)!;
    expect(m.rev).toBe(v.rev + 1);
    expect(m.status).toBe("submitted");
    expect(m.verifiedBy).toBe("");
    expect(JSON.parse(m.revisions.at(-1)!.before).ticketNo).toBe(v.ticketNo);
  });

  it("soft-deletes: the record stays but leaves the totals", () => {
    const { env, ctx } = built();
    const v = env.movements.find((m) => m.projectId === "p-env-shell" && m.status === "verified")!;
    const before = diversion(env.movements.filter((m) => m.projectId === v.projectId)).totalT;
    const e = softDeleteMovement(env, v.id, ctx);
    expect(e.movements.some((m) => m.id === v.id && m.deletedAt)).toBe(true);
    expect(diversion(e.movements.filter((m) => m.projectId === v.projectId)).totalT).toBeLessThan(before);
  });

  it("flagging keeps the note and the load status", () => {
    const { env, ctx } = built();
    const e = flagMovement(env, env.movements[0].id, "wrong facility", ctx);
    expect(e.movements[0].status).toBe("flagged");
    expect(e.movements[0].notes).toMatch(/wrong facility/);
  });
});

describe("demo scenarios", () => {
  const { env, ctx, actions } = built();
  const by = (t: string) => env.movements.find((m) => m.ticketNo === t)!;

  it("prompts the tracking checklist for an asbestos load over the threshold", () => {
    const m = by("AD-77");
    const t = env.tracking.find((x) => x.id === m.trackingId)!;
    expect(t.required).toBe(true);
    expect(t.checklist.length).toBeGreaterThan(0);
    expect(m.checks?.items.find((i) => i.id === "tracking")?.level).toBe("fail");
  });

  it("fails contaminated soil with no lab report, and a carrier with expired insurance", () => {
    expect(by("SL-955").checks?.items.find((i) => i.id === "class")?.level).toBe("fail");
    expect(by("SL-990").checks?.items.find((i) => i.id === "carrier")?.level).toBe("fail");
  });

  it("shows no levy rather than reusing last year's rate for a November load", () => {
    expect(by("SL-1203").levyEstimate).toBeNull();
    expect(by("SL-901").levyEstimate).not.toBeNull();
  });

  it("creates corrective actions for failures and for a carrier licence running out, once each", () => {
    expect(actions.some((a) => /EPA waste licence expires/.test(a.title))).toBe(true);
    expect(actions.every((a) => a.source === "Environment")).toBe(true);
    const again = envActions(env, ctx, [...seedActions, ...actions]);
    expect(again).toHaveLength(0);
  });

  it("is idempotent", () => {
    expect(buildEnvDemo({ projects: [...seedProjects, ...built().projects], subs: seedSubcontractors, actions: [] }, env, base)).toBeNull();
  });

  it("recalculates emissions and keeps the old figure", () => {
    const e = recalcEmissions(env, "draft-2026", ctx);
    expect(e.emissions.length).toBeGreaterThan(env.emissions.length);
    expect(currentEmissions(e.emissions).length).toBe(currentEmissions(env.emissions).length);
    expect(e.emissions.filter((x) => x.supersededBy).length).toBeGreaterThan(0);
  });

  it("uses the adapter, so another state is data only", () => {
    expect(adapterFor("QLD").jurisdiction).toBe("NSW");
  });
});
