import { describe, expect, it } from "vitest";
import { cloudSample } from "@/components/app/DemoStore";
import { push, type Remote } from "../cloud";
import { SAMPLE_COMPANY } from "../sample-company";
import { lockedOut } from "../stripe-billing";
import { toRows } from "../sync";

const sample = () => cloudSample({ name: "Brian Construction", email: "owner@example.com", owner: "Brian Rooney", abn: "10 000 000 000" });

describe("the sample company", () => {
  it("is full, under its own name, with settings saved last", () => {
    const rows = toRows(sample(), {});
    expect(rows.length).toBeGreaterThan(300);
    expect(JSON.stringify(rows)).not.toMatch(/Northgate|Kowalski|sam@example/);
    expect(rows.at(-1)!.collection).toBe("settings");
    expect(rows.filter((r) => r.collection === "projects").length).toBeGreaterThan(0);
  });
  it("can be saved in full: every row fits what the database accepts", async () => {
    let saved = 0;
    const seen = new Set<string>();
    const remote = {
      add: async (changes: { row: { collection: string; id: string } }[]) =>
        changes.map(({ row }) => {
          expect(row.collection).toMatch(/^[A-Za-z]{2,40}$/);
          expect(row.id.length).toBeGreaterThan(0);
          expect(row.id.length).toBeLessThanOrEqual(100);
          expect(seen.has(`${row.collection}/${row.id}`)).toBe(false);
          seen.add(`${row.collection}/${row.id}`);
          saved++;
          return 1;
        }),
    } as unknown as Remote;
    await push(remote, sample(), {}, "Owner");
    expect(saved).toBe(toRows(sample(), {}).length);
  });
  it("is never locked or charged", () => {
    expect(lockedOut({ id: SAMPLE_COMPANY, created: "2026-12-29T00:00:00Z" }, null, Date.now() + 10 ** 10)).toBe(false);
  });
});
