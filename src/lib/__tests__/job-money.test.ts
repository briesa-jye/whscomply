import { describe, expect, it } from "vitest";
import { claimDocument, claimProblems, claimTotals, DEFAULT_BUDGET, isClaimed, itemsFromQuote, jobFigures, newClaim, recordPayment, retentionFor, sendClaim, type Claim, type JobBudget, type Variation } from "../job-money";
import { quoteTotals } from "../quotes";

const budget: JobBudget = { ...DEFAULT_BUDGET, id: "b", projectId: "p", items: [{ id: "a", name: "Slab", value: 100000, budget: 80000, spent: 0 }, { id: "f", name: "Frame", value: 100000, budget: 85000, spent: 90000 }] };
const vary = (o: Partial<Variation>): Variation => ({ id: "v1", projectId: "p", number: "V-001", title: "Extra drain", description: "", cost: 8000, price: 10000, days: 2, status: "Approved", createdOn: "2026-01-01", ...o });
const sent = (o: Partial<Claim>): Claim => ({ id: "c1", ...newClaim("p", budget, [], [], "2026-01-01"), ...sendClaim({ date: "2026-01-01" } as Claim, budget, "2026-01-01"), ...o } as Claim);

describe("job money", () => {
  it("turns a quote into contract parts that add up to the price before GST", () => {
    const q = { markupPct: 15, lines: [{ id: "1", section: "A", code: "", description: "x", qty: 3, unit: "item", rate: 33.33, type: "Labour" as const }, { id: "2", section: "B", code: "", description: "y", qty: 1, unit: "item", rate: 1000.01, type: "Material" as const }] };
    const items = itemsFromQuote(q, (i) => `i${i}`);
    expect(items.map((i) => i.budget)).toEqual([99.99, 1000.01]);
    expect(Math.round((items[0].value + items[1].value) * 100) / 100).toBe(quoteTotals(q).exGst);
  });
  it("counts only approved variations and never forecasts below what is spent", () => {
    const f = jobFigures(budget, [vary({}), vary({ id: "v2", status: "Sent", price: 500 }), vary({ id: "v3", status: "Rejected" })], [], "2026-01-01");
    expect(f).toMatchObject({ contract: 200000, variations: 10000, revised: 210000, pending: 500, budget: 173000, forecast: 178000, margin: 32000, days: 2 });
  });
  it("caps retention", () => {
    expect(retentionFor(budget, 50000, 200000)).toBe(2500);
    expect(retentionFor({ retentionPct: 10, retentionCapPct: 5 }, 150000, 200000)).toBe(10000);
  });
  it("claims only what is new on each progress claim", () => {
    const first = sent({ lines: [{ refId: "a", name: "Slab", value: 100000, pct: 50 }], retention: 2500 });
    expect(claimTotals(first)).toMatchObject({ gross: 50000, exGst: 47500, gst: 4750, total: 52250 });
    const next = { id: "c2", ...newClaim("p", budget, [], [first], "2026-02-01") };
    expect(next).toMatchObject({ number: "PC-002", previous: 47500, retention: 2500 });
    expect(next.lines[0].pct).toBe(50);
    expect(claimProblems(next, [first])[0]).toContain("nothing to claim");
    next.lines[0].pct = 40;
    expect(claimProblems(next, [first]).join()).toContain("lower than");
    next.lines[0].pct = 100;
    next.retention = 5000;
    expect(claimTotals(next).exGst).toBe(47500);
  });
  it("tracks part payments and overdue money", () => {
    const c = sent({ lines: [{ refId: "a", name: "Slab", value: 1000, pct: 100 }], retention: 0 });
    expect(c.dueOn).toBe("2026-01-15");
    const part = { ...c, ...recordPayment(c, 600, "2026-01-10") };
    expect(part.status).toBe("Sent");
    expect(jobFigures(budget, [], [part], "2026-02-01")).toMatchObject({ paid: 600, owing: 500, overdue: 500 });
    expect(recordPayment(part, 500, "2026-02-02").status).toBe("Paid");
  });
  it("locks a claimed variation and escapes text in documents", () => {
    const c = sent({ lines: [{ refId: "v1", name: "<b>x</b>", value: 10000, pct: 10 }] });
    expect(isClaimed(vary({}), [c])).toBe(true);
    const html = claimDocument(c, budget, { company: "A & B", abn: "", client: "C", project: "P", address: "" });
    expect(html).toContain("A &amp; B");
    expect(html).not.toContain("<b>x</b>");
  });
});
