import { describe, expect, it } from "vitest";
import { adminList } from "../admin-server";
import { byMonth, costs, kept, monthlyRecurring, statusCounts, type AdminCharge, type AdminSub } from "../admin-stats";

const sub = (status: string, unit_amount: number, interval = "month"): AdminSub => ({
  status,
  created: 1,
  customer: "cus_1",
  items: { data: [{ price: { unit_amount, recurring: { interval } } }] },
});

describe("admin", () => {
  it("counts only subscriptions being charged as monthly money, a yearly one by the month", () => {
    const subs = [sub("active", 9900), sub("active", 120000, "year"), sub("trialing", 5000), sub("canceled", 5000)];
    expect(monthlyRecurring(subs)).toBe(199);
    expect(statusCounts(subs)).toEqual({ paying: 2, trial: 1, overdue: 0, cancelled: 1 });
  });
  it("takes refunds off and ignores failed charges", () => {
    const c = { amount: 9900, amount_refunded: 900, paid: true, status: "succeeded" } as AdminCharge;
    expect(kept(c)).toBe(90);
    expect(kept({ ...c, paid: false, status: "failed" })).toBe(0);
  });
  it("puts things in their Sydney month", () => {
    const out = byMonth([{ at: new Date("2026-11-30T20:00:00Z"), value: 2 }], 3, new Date("2026-12-30T00:00:00Z"));
    expect(out.map((p) => p.value)).toEqual([0, 0, 2]);
  });
  it("reads Anthropic's cents and fills days with nothing", () => {
    const out = costs(
      [{ starting_at: "2026-12-02T00:00:00Z", group: { model: "a" }, cost: { amount: "250.000000" } }],
      new Date("2026-12-01T00:00:00Z"),
      new Date("2026-12-04T00:00:00Z"),
    );
    expect(out.daily.map((p) => p.value)).toEqual([0, 2.5, 0]);
    expect(out.month).toBe(2.5);
    expect(out.byModel).toEqual([{ label: "a", value: 2.5 }]);
  });
  it("lists nobody as admin unless told", () => {
    expect(adminList(undefined)).toEqual([]);
    expect(adminList(" A@x.com, b@y.com ")).toEqual(["a@x.com", "b@y.com"]);
  });
});
