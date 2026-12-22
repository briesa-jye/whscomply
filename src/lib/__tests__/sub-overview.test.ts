import { describe, expect, it } from "vitest";
import { addDays } from "../data";
import { prequalOf, subOverview } from "../sub-overview";

const doc = (expires: string | null) => ({ id: "d", kind: "Insurance", expires });

describe("subOverview", () => {
  it("says documents are current when nothing needs attention", () => {
    const o = subOverview({ approved: true, docs: [doc(addDays(200))], prequal: [{ id: "a", text: "x", done: true }] }, 30);
    expect(o).toMatchObject({ level: "approved", label: "Approved", lapsed: 0, soon: 0, summary: "Documents current" });
  });
  it("puts lapsed paperwork above approval and counts documents running out", () => {
    const o = subOverview({ approved: true, docs: [doc(addDays(-5)), doc(addDays(10)), doc(addDays(10)), doc(null)], prequal: [{ id: "a", text: "x", done: true }] }, 30);
    expect(o.level).toBe("lapsed");
    expect(o.label).toBe("Paperwork lapsed");
    expect(o.summary).toBe("1 document lapsed, 2 running out");
  });
  it("shows how far prequalification has got for a contractor not yet approved", () => {
    const o = subOverview({ approved: false, docs: [doc(null)], prequal: [{ id: "a", text: "x", done: true }, { id: "b", text: "y", done: false }] }, 30);
    expect(o).toMatchObject({ level: "pending", label: "Pending", prequalDone: 1, prequalTotal: 2 });
    expect(o.summary).toBe("1 of 2 prequalification checks done");
  });
  it("says when there are no documents", () => {
    expect(subOverview({ approved: true, docs: [], prequal: [] }, 30).summary).toBe("no documents on file");
  });
  it("shows the standard checks for a contractor saved without a list, all done if approved", () => {
    expect(prequalOf({ approved: true }).every((q) => q.done)).toBe(true);
    expect(prequalOf({ approved: false }).some((q) => q.done)).toBe(false);
    expect(prequalOf({ approved: false }).length).toBeGreaterThan(0);
  });
});
