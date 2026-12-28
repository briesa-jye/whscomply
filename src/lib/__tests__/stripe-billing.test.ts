import { describe, expect, it } from "vitest";
import { firstChargeAt, formFields, isLive, lockedOut, planFromKey, priceKey, summarise, type StripeSub } from "../stripe-billing";

const DAY = 86_400_000;
const created = "2026-12-01T00:00:00Z";
const t0 = new Date(created).getTime();

describe("paying through Stripe", () => {
  it("names each price by plan and amount, and reads the plan back", () => {
    expect(priceKey("Sole Trader")).toBe("whscomply_sole_trader_99_aud");
    expect(planFromKey(priceKey("Medium"))).toBe("Medium");
    expect(planFromKey("something_else")).toBeNull();
  });
  it("waits for the trial to end before the first charge", () => {
    expect(firstChargeAt(created, t0 + DAY)).toBe((t0 + 14 * DAY) / 1000);
  });
  it("gives Stripe's 48 hours rather than cutting a nearly finished trial short", () => {
    const now = t0 + 13.5 * DAY;
    expect(firstChargeAt(created, now)).toBe((now + 2 * DAY + 3_600_000) / 1000);
  });
  it("charges straight away once the trial is over", () => {
    expect(firstChargeAt(created, t0 + 15 * DAY)).toBeNull();
  });
  it("asks a new company for a card before its trial, and lets earlier ones finish theirs", () => {
    const early = { id: "org-1", created };
    const late = { id: "org-2", created: "2027-01-05T00:00:00Z" };
    const now = new Date("2027-01-06T00:00:00Z").getTime();
    expect(lockedOut(early, null, t0 + 13 * DAY)).toBe(false);
    expect(lockedOut(early, null, t0 + 15 * DAY)).toBe(true);
    expect(lockedOut(late, null, now)).toBe(true);
    expect(lockedOut(late, "unpaid", now)).toBe(true);
    for (const paid of ["trialing", "active", "past_due"]) expect(lockedOut(late, paid, now)).toBe(false);
    expect(lockedOut(late, null, now, "org-9, org-2")).toBe(false);
    expect(lockedOut(late, null, now, "")).toBe(true);
  });
  it("writes nested fields the way Stripe reads them", () => {
    expect(decodeURIComponent(formFields({ a: { b: 1 }, list: ["x"], skip: undefined }).toString())).toBe("a[b]=1&list[0]=x");
  });
  const sub = (over: Partial<StripeSub>): StripeSub => ({
    id: "sub_1",
    status: "active",
    items: { data: [{ id: "si_1", current_period_end: 1_800_000_000, price: { lookup_key: "whscomply_small_249_aud" } }] },
    ...over,
  });
  it("says what is paid for and when the next charge is", () => {
    expect(summarise(sub({}))).toMatchObject({ plan: "Small", state: "active", ending: false, until: new Date(1_800_000_000_000).toISOString() });
    expect(summarise(sub({ status: "past_due" })).state).toBe("overdue");
    expect(summarise(sub({ cancel_at: 1_790_000_000 })).ending).toBe(true);
  });
  it("does not count a cancelled or never finished one", () => {
    expect(isLive(sub({ status: "canceled" }))).toBe(false);
    expect(isLive(sub({ status: "incomplete" }))).toBe(false);
    expect(isLive(sub({ status: "past_due" }))).toBe(true);
  });
});
