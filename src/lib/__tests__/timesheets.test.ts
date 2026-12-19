import { describe, expect, it } from "vitest";
import { dailyLinesCsv, type Sheet } from "../timesheets";

const sheet = (days: number[], o: Partial<Sheet> = {}): Sheet => {
  const total = days.reduce((a, b) => a + b, 0);
  return { workerId: "w1", week: "2026-06-08", days, total, overtime: Math.max(0, total - 38), open: 0, projects: ["p1"], payable: total, ...o };
};
const name = () => "Sam Ridge";
const project = () => "Marsh Street";

describe("dailyLinesCsv", () => {
  it("writes one line per day worked, with a header", () => {
    const rows = dailyLinesCsv([sheet([8, 8, 8, 8, 8, 0, 0])], name, project).split("\n");
    expect(rows[0]).toContain("Ordinary hours");
    expect(rows).toHaveLength(6);
    expect(rows[1]).toBe("Sam Ridge,2026-06-08,Mon,8,0,8,Marsh Street,");
  });

  it("takes overtime from the latest days first", () => {
    const rows = dailyLinesCsv([sheet([10, 10, 10, 10, 4, 0, 0])], name, project).split("\n");
    const ot = rows.slice(1).map((r) => Number(r.split(",")[4]));
    expect(ot.reduce((a, b) => a + b, 0)).toBe(6);
    expect(ot[4]).toBe(4);
    expect(ot[3]).toBe(2);
    expect(ot[0]).toBe(0);
  });

  it("counts an approver's adjustment in the overtime", () => {
    const rows = dailyLinesCsv([sheet([8, 8, 8, 8, 8, 0, 0], { payable: 42 })], name, project).split("\n");
    expect(rows.slice(1).map((r) => Number(r.split(",")[4])).reduce((a, b) => a + b, 0)).toBe(4);
  });

  it("quotes names that contain commas", () => {
    const out = dailyLinesCsv([sheet([8, 0, 0, 0, 0, 0, 0])], () => "Ridge, Sam", project);
    expect(out.split("\n")[1].startsWith('"Ridge, Sam"')).toBe(true);
  });
});
