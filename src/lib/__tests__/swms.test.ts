import { describe, expect, it } from "vitest";
import { activationBlockers, advice, makeSignature, reviewOverdue, signatureOf } from "../swms";
import type { Swms, SwmsStep } from "../data";

const step = (o: Partial<SwmsStep> = {}): SwmsStep => ({ id: "s1", task: "Fit edge protection", hazard: "Fall from the roof edge", controls: "Edge protection and harness", risk: "High", ...o });
const swms = (o: Partial<Swms> = {}): Swms => ({
  id: "sw1", title: "Roof sheeting", projectId: "p1", version: 2, status: "Draft", highRisk: true, steps: [step()],
  required: ["w1"], signed: [], owner: "Sam", updated: "2026-06-01", categories: ["Risk of a person falling more than 2 metres"], supervisor: "Ryan Dunn", ...o,
});

describe("activationBlockers", () => {
  it("is empty for a complete SWMS", () => {
    expect(activationBlockers(swms())).toEqual([]);
  });
  it("needs a step, written hazards and controls", () => {
    expect(activationBlockers(swms({ steps: [] }))[0]).toMatch(/at least one/);
    expect(activationBlockers(swms({ steps: [step({ controls: " " })] })).join()).toMatch(/no hazard or no controls/);
  });
  it("needs the kind of work and a supervisor when it is high risk, but not otherwise", () => {
    const text = activationBlockers(swms({ categories: [], supervisor: "" })).join();
    expect(text).toMatch(/kind of high risk/);
    expect(text).toMatch(/supervises/);
    expect(activationBlockers(swms({ highRisk: false, categories: [], supervisor: "" }))).toEqual([]);
  });
  it("needs people assigned to sign", () => {
    expect(activationBlockers(swms({ required: [] })).join()).toMatch(/Assign the workers/);
  });
});

describe("advice", () => {
  it("flags missing monitoring, missing ratings and no requirements", () => {
    const text = advice(swms()).join(" ");
    expect(text).toMatch(/how the controls are checked/);
    expect(text).toMatch(/no risk rating after/);
    expect(text).toMatch(/plant, tickets/);
    expect(text).toMatch(/day to review/);
  });
  it("flags a residual risk that is still high, or higher than before", () => {
    expect(advice(swms({ steps: [step({ residual: "High" })] })).join()).toMatch(/still rated High or Extreme/);
    expect(advice(swms({ steps: [step({ risk: "Low", residual: "Medium" })] })).join()).toMatch(/higher after the controls/);
  });
  it("is quiet when everything is recorded", () => {
    const full = swms({
      steps: [step({ residual: "Low", monitoring: "Foreman checks each shift", responsible: "Foreman", riskId: "r1" })],
      requirements: { plant: "a", tickets: "b", permits: "c", materials: "d", ppe: "e", emergency: "f" },
      reviewDue: "2026-09-01",
    });
    expect(advice(full)).toEqual([]);
  });
});

describe("signatures", () => {
  it("records the version, time and method", () => {
    const g = makeSignature({ version: 2 }, { id: "w1", name: "Carlos Silva" }, "2026-06-15 07:05", "M1 1L2 2", "Sam Kowalski");
    expect(g).toMatchObject({ workerId: "w1", version: 2, at: "2026-06-15 07:05", method: "drawn", path: "M1 1L2 2", by: "Sam Kowalski" });
    expect(makeSignature({ version: 1 }, { id: "w1", name: "Carlos Silva" }, "x").method).toBe("typed");
  });
  it("only notes who entered it when it was someone else", () => {
    expect("by" in makeSignature({ version: 1 }, { id: "w1", name: "Sam" }, "x", undefined, "Sam")).toBe(false);
  });
  it("finds a signature for the version in force only", () => {
    const sig = { workerId: "w1", name: "Carlos", at: "x", version: 1, method: "typed" as const };
    expect(signatureOf({ signatures: [sig], version: 1 }, "w1")).toBeDefined();
    expect(signatureOf({ signatures: [sig], version: 2 }, "w1")).toBeUndefined();
  });
});

describe("reviewOverdue", () => {
  it("only applies to an active SWMS past its review day", () => {
    expect(reviewOverdue({ status: "Active", reviewDue: "2026-06-01" }, "2026-06-15")).toBe(true);
    expect(reviewOverdue({ status: "Active", reviewDue: "2026-07-01" }, "2026-06-15")).toBe(false);
    expect(reviewOverdue({ status: "Draft", reviewDue: "2026-06-01" }, "2026-06-15")).toBe(false);
  });
});

describe("steps linked to the risk register", () => {
  it("points out steps that are not linked to a risk", () => {
    expect(advice(swms()).some((a) => /not linked to a risk/.test(a))).toBe(true);
  });
  it("is quiet once every step is linked", () => {
    expect(advice(swms({ steps: [step({ riskId: "r1" })] })).some((a) => /not linked to a risk/.test(a))).toBe(false);
  });
});
