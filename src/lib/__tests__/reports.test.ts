import { describe, expect, it } from "vitest";
import type { Incident } from "../data";
import { buildReport, daysIn, inRange, measures, periodRange, previousRange, rangeLabel, rangeProblem, reportCsv, SECTIONS, type ReportData } from "../reports";

describe("report periods", () => {
  it("runs a week Monday to Sunday, whatever day inside it you start from", () => {
    // 2026-01-07 is a Wednesday
    expect(periodRange("week", "2026-01-07")).toEqual({ from: "2026-01-05", to: "2026-01-11" });
    expect(periodRange("week", "2026-01-11")).toEqual({ from: "2026-01-05", to: "2026-01-11" });
    expect(periodRange("week", "2026-01-05", -1)).toEqual({ from: "2025-12-29", to: "2026-01-04" });
  });
  it("covers whole months, including February in a leap year and moving across a year end", () => {
    expect(periodRange("month", "2028-02-10")).toEqual({ from: "2028-02-01", to: "2028-02-29" });
    expect(periodRange("month", "2026-01-15", -1)).toEqual({ from: "2025-12-01", to: "2025-12-31" });
    expect(periodRange("month", "2026-12-15", 1)).toEqual({ from: "2027-01-01", to: "2027-01-31" });
  });
  it("covers calendar quarters, years and Australian financial years", () => {
    expect(periodRange("quarter", "2026-05-20")).toEqual({ from: "2026-04-01", to: "2026-06-30" });
    expect(periodRange("quarter", "2026-02-01", -1)).toEqual({ from: "2025-10-01", to: "2025-12-31" });
    expect(periodRange("year", "2026-06-01")).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(periodRange("fy", "2026-03-01")).toEqual({ from: "2025-07-01", to: "2026-06-30" });
    expect(periodRange("fy", "2026-07-01")).toEqual({ from: "2026-07-01", to: "2027-06-30" });
  });
  it("names periods and finds the stretch just before one", () => {
    expect(rangeLabel("quarter", { from: "2026-04-01", to: "2026-06-30" })).toBe("Q2 2026");
    expect(rangeLabel("fy", { from: "2025-07-01", to: "2026-06-30" })).toBe("FY2025-26");
    expect(rangeLabel("custom", { from: "2026-01-01", to: "2026-01-31" })).toBe("1 Jan 2026 to 31 Jan 2026");
    expect(previousRange({ from: "2026-03-01", to: "2026-03-31" })).toEqual({ from: "2026-01-29", to: "2026-02-28" });
    expect(daysIn({ from: "2026-03-01", to: "2026-03-01" })).toBe(1);
  });
  it("includes both end dates and ignores a time of day", () => {
    const r = { from: "2026-03-01", to: "2026-03-31" };
    expect(inRange("2026-03-01", r)).toBe(true);
    expect(inRange("2026-03-31T23:59", r)).toBe(true);
    expect(inRange("2026-04-01", r)).toBe(false);
    expect(inRange(null, r)).toBe(false);
  });
  it("refuses dates that cannot make a report", () => {
    expect(rangeProblem({ from: "", to: "2026-01-01" })).toMatch(/both/);
    expect(rangeProblem({ from: "2026-02-01", to: "2026-01-01" })).toMatch(/before/);
    expect(rangeProblem({ from: "2000-01-01", to: "2026-01-01" })).toMatch(/ten years/);
    expect(rangeProblem({ from: "2026-01-01", to: "2026-01-31" })).toBeNull();
  });
});

const inc = (o: Partial<Incident>) => ({ id: "i", projectId: "p1", type: "Injury", title: "x", date: "2026-03-10", severity: "Low", status: "Open", notifiable: false, ...o }) as Incident;
const data = (over: Partial<ReportData> = {}): ReportData => ({
  projects: [{ id: "p1", name: "Harbour St" }],
  incidents: [], inspections: [], actions: [], swms: [], talks: [], permits: [], inductions: [], visitors: [], diaries: [], defects: [], workers: [],
  ...over,
});
const march = { from: "2026-03-01", to: "2026-03-31" };

describe("report contents", () => {
  it("counts only what happened in the period, and compares with the period before", () => {
    const d = data({
      incidents: [inc({ date: "2026-03-10" }), inc({ date: "2026-03-20", type: "Near miss" }), inc({ date: "2026-02-10", lostTime: true }), inc({ date: "2026-04-02" })],
    });
    const m = measures(d, march);
    expect(m.incidents).toBe(2);
    expect(m.leading).toBe(1);
    // the 31 days before March run from 29 Jan to 28 Feb, so they hold the 10 Feb injury
    expect(measures(d, previousRange(march)).lostTime).toBe(1);
    expect(measures(d, march).lostTime).toBe(0);
    expect(measures(d, { from: "2026-02-01", to: "2026-02-28" }).lostTime).toBe(1);
  });
  it("builds only the sections asked for, and says so when a section is empty", () => {
    const d = data({ incidents: [inc({})] });
    const r = buildReport(d, { range: march, kind: "month", sections: ["incidents", "inspections"], scopeLabel: "All projects", all: false });
    expect(r.title).toBe("Safety report, March 2026");
    expect(r.blocks.some((b) => b.kind === "table" && b.heading === "Incidents, near misses and hazards")).toBe(true);
    expect(r.blocks.some((b) => b.kind === "text" && /Inspections: none done/.test(b.text))).toBe(true);
    expect(r.blocks.some((b) => b.kind === "table" && b.heading === "Summary")).toBe(false);
  });
  it("adds a Project column across projects, and uses the title and notes it is given", () => {
    const d = data({ incidents: [inc({})] });
    const r = buildReport(d, { range: march, kind: "month", sections: ["incidents"], scopeLabel: "All projects", all: true, title: "Board pack", notes: "Quiet month." });
    expect(r.title).toBe("Board pack");
    expect(r.blocks[0]).toEqual({ kind: "text", text: "Quiet month." });
    const t = r.blocks.find((b) => b.kind === "table");
    expect(t && t.kind === "table" && t.columns.at(-1)).toBe("Project");
    expect(t && t.kind === "table" && t.rows[0].at(-1)).toBe("Harbour St");
  });
  it("lists actions due in the period and older ones still open, marking overdue", () => {
    const a = (id: string, due: string, status: "Open" | "Done") => ({ id, projectId: "p1", title: id, source: "Manual", sourceLabel: "", owner: "Sam", due, status }) as never;
    const d = data({ actions: [a("old-open", "2026-01-05", "Open"), a("old-done", "2026-01-05", "Done"), a("mid-done", "2026-03-05", "Done"), a("late", "2026-04-05", "Open")] });
    const r = buildReport(d, { range: march, kind: "month", sections: ["actions"], scopeLabel: "x", all: false });
    const t = r.blocks.find((b) => b.kind === "table");
    const rows = t && t.kind === "table" ? t.rows : [];
    expect(rows.map((x) => x[1])).toEqual(["old-open", "mid-done"]);
    expect(rows.map((x) => x.at(-1))).toEqual(["Overdue", "Done"]);
  });
  it("flags tickets expired by the end of the period or expiring within 30 days after", () => {
    const w = (id: string, expires: string | null) => ({ id, name: id, role: "", company: "own", phone: "", projects: ["p1"], inducted: [], tickets: [{ id: "t", kind: "White card", number: "1", expires }] }) as never;
    const d = data({ workers: [w("expired", "2026-02-01"), w("soon", "2026-04-15"), w("fine", "2027-01-01"), w("none", null)] });
    const r = buildReport(d, { range: march, kind: "month", sections: ["tickets"], scopeLabel: "x", all: false });
    const t = r.blocks.find((b) => b.kind === "table");
    expect(t && t.kind === "table" && t.rows.map((x) => [x[0], x[3]])).toEqual([["expired", "Expired"], ["soon", "Expires within 30 days"]]);
  });
  it("offers every section once and writes a spreadsheet with quotes escaped", () => {
    expect(new Set(SECTIONS.map((s) => s.id)).size).toBe(SECTIONS.length);
    const d = data({ incidents: [inc({ title: 'Cut with "Stanley" knife' })] });
    const csv = reportCsv(buildReport(d, { range: march, kind: "month", sections: ["incidents"], scopeLabel: "x", all: false }));
    expect(csv).toContain('"Cut with ""Stanley"" knife"');
  });
});

describe("printable report", () => {
  it("makes a standalone page, with every cell escaped", async () => {
    const { reportHtml } = await import("../reports");
    const html = reportHtml({ title: "A <b>title</b>", subtitle: "s", blocks: [{ kind: "table", heading: "H", columns: ["C"], rows: [["<script>x</script>"]] }] }, "1 Jan 2026");
    expect(html).toContain("<!doctype html>");
    expect(html).toContain("A &lt;b&gt;title&lt;/b&gt;");
    expect(html).toContain("&lt;script&gt;x&lt;/script&gt;");
    expect(html).not.toContain("<script>");
  });
});
