/**
 * Characterisation tests (overhaul phase A0): plan changes and invoices are simulated today and will be wired to a
 * real payment provider later. These pin the arithmetic so that the switch cannot change what a customer is charged.
 */
import { describe, expect, it } from "vitest";
import { changeKind, GST_RATE, MIN_CHARGE, nextInvoiceId, PLANS, prorate, withGst, billingPeriod } from "../billing";

describe("billing period", () => {
  it("runs by calendar month, renewing on the 1st", () => {
    const { start, end } = billingPeriod(new Date(2026, 5, 15, 9, 0));
    expect(start).toEqual(new Date(2026, 5, 1));
    expect(end).toEqual(new Date(2026, 6, 1));
  });
  it("rolls over the end of the year", () => {
    expect(billingPeriod(new Date(2026, 11, 20)).end).toEqual(new Date(2027, 0, 1));
  });
});

describe("plan prices", () => {
  it("has the plans the pricing page sells", () => {
    expect(Object.keys(PLANS)).toEqual(expect.arrayContaining(["Sole Trader", "Small", "Medium"]));
    expect(PLANS["Sole Trader"].price).toBe(99);
    expect(PLANS.Small.price).toBe(249);
    expect(PLANS.Medium.price).toBe(549);
  });
  it("adds 10% GST, rounded to the cent", () => {
    expect(GST_RATE).toBe(0.1);
    expect(withGst(99)).toBe(108.9);
    expect(withGst(249)).toBe(273.9);
  });
  it("keeps the smallest card charge at 50 cents", () => {
    expect(MIN_CHARGE).toBe(0.5);
  });
});

describe("prorating a plan change", () => {
  it("charges the whole difference on the first minute of the month", () => {
    const p = prorate("Small", "Medium", new Date(2026, 5, 1, 0, 0));
    expect(p.daysInPeriod).toBe(30);
    expect(p.charge).toBe(549);
    expect(p.credit).toBe(249);
    expect(p.subtotal).toBe(300);
    expect(p.gst).toBe(30);
    expect(p.total).toBe(330);
  });
  it("charges half the difference half way through the month", () => {
    const p = prorate("Small", "Medium", new Date(2026, 5, 16, 0, 0));
    expect(p.daysLeft).toBe(15);
    expect(p.charge).toBe(274.5);
    expect(p.credit).toBe(124.5);
    expect(p.subtotal).toBe(150);
    expect(p.total).toBe(165);
  });
  it("charges nothing at the very end of the period", () => {
    const p = prorate("Small", "Medium", new Date(2026, 5, 30, 23, 59, 59));
    expect(p.daysLeft).toBeLessThan(0.001);
    expect(p.total).toBeLessThan(1);
  });
  it("gives a negative total (a credit) when moving to a cheaper plan", () => {
    const p = prorate("Medium", "Small", new Date(2026, 5, 16, 0, 0));
    expect(p.subtotal).toBe(-150);
    expect(p.total).toBe(-165);
  });
  it("uses the real length of the month", () => {
    expect(prorate("Small", "Medium", new Date(2026, 1, 1)).daysInPeriod).toBe(28);
    expect(prorate("Small", "Medium", new Date(2028, 1, 1)).daysInPeriod).toBe(29);
  });
});

describe("what kind of change it is", () => {
  it("is a trial change during the trial whatever the direction", () => {
    expect(changeKind("Small", "Medium", true)).toBe("trial");
    expect(changeKind("Medium", "Small", true)).toBe("trial");
  });
  it("is an upgrade to a dearer plan and a downgrade to a cheaper one", () => {
    expect(changeKind("Small", "Medium", false)).toBe("upgrade");
    expect(changeKind("Medium", "Small", false)).toBe("downgrade");
  });
});

describe("invoice numbers", () => {
  it("carries on from the highest number for the year", () => {
    const id = nextInvoiceId([], 2026);
    expect(id).toMatch(/2026/);
    expect(nextInvoiceId([{ id }] as never, 2026)).not.toBe(id);
  });
});
