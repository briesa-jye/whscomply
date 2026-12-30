import { describe, expect, it } from "vitest";
import { cloudSample } from "@/components/app/DemoStore";
import { dailyCheck, LISTED, sydneyDay } from "../daily-check";
import { toRows } from "../sync";

describe("the daily check", () => {
  it("finds what is due in a full company, most urgent first, and counts the rest", () => {
    const rows = toRows(cloudSample({ name: "Test Builders", email: "o@example.com", owner: "Sam Owner" }), {}).map((r) => ({ ...r, version: 1 }));
    const check = dailyCheck(rows, "Test Builders");
    expect(check.day).toBe(sydneyDay());
    expect(check.items).toHaveLength(LISTED);
    expect(check.total).toBeGreaterThan(LISTED);
    expect(check.items.every((i) => i.title && i.href.startsWith("/dashboard/"))).toBe(true);
  });
  it("has nothing to say about an empty company, and leaves the clock as it was", () => {
    const before = process.env.TZ;
    expect(dailyCheck([], "New Co")).toMatchObject({ total: 0, items: [] });
    expect(process.env.TZ).toBe(before);
  });
  it("goes by the builder's date, not the server's", () => {
    expect(sydneyDay(new Date("2026-12-29T19:00:00Z"))).toBe("2026-12-30");
  });
});
