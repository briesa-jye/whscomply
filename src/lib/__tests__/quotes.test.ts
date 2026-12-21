import { describe, expect, it } from "vitest";
import {
  canSend,
  clientAmounts,
  followState,
  followUps,
  leadValue,
  lineTotal,
  liveQuote,
  newLine,
  normalizeStage,
  nextQuoteNumber,
  openValue,
  pipelineByStage,
  plusDays,
  projectFromLead,
  quoteIssues,
  quoteTotals,
  revise,
  sectionsOf,
  stageAfter,
  validUntil,
  weightedValue,
  winRate,
  type Lead,
  type Quote,
} from "../quotes";

const line = (id: string, section: string, qty: number, rate: number, description = "x") => ({ ...newLine(section, id), qty, rate, description });
const quote = (over: Partial<Quote> = {}): Quote => ({
  id: "q1", leadId: "a", number: "Q-0001", revision: 1, title: "t", status: "Draft", issuedOn: "2026-01-10", validDays: 30,
  lines: [line("1", "A", 2, 100), line("2", "A", 1, 50.55), line("3", "B", 10, 10)], markupPct: 10, terms: "t", exclusions: "", ...over,
});
const lead = (over: Partial<Lead> = {}): Lead => ({
  id: "a", name: "Job", client: "C", contact: "", phone: "", email: "", address: "", source: "Referral", value: 1000, stage: "Lead", owner: "me", due: "", notes: "", createdOn: "2026-01-01", ...over,
});

describe("quote totals", () => {
  it("prices a line to the cent", () => {
    expect(lineTotal({ qty: 3, rate: 19.99 })).toBe(59.97);
    expect(lineTotal({ qty: Number.NaN, rate: 5 })).toBe(0);
  });
  it("adds margin then GST", () => {
    const t = quoteTotals(quote());
    expect(t.cost).toBe(350.55);
    expect(t.markup).toBe(35.06);
    expect(t.exGst).toBe(385.61);
    expect(t.gst).toBe(38.56);
    expect(t.total).toBe(424.17);
  });
  it("groups lines by section in order", () => {
    const s = sectionsOf(quote());
    expect(s.map((x) => x.name)).toEqual(["A", "B"]);
    expect(s[0].total).toBe(250.55);
  });
  it("holds the price for the valid days", () => {
    expect(validUntil(quote())).toBe("2026-02-09");
    expect(plusDays("2026-12-31", 1)).toBe("2027-01-01");
  });
});

describe("what the client sees", () => {
  it("builds the margin into each line and still adds up to the price", () => {
    const q = quote({ lines: [line("1", "A", 1, 33.33), line("2", "A", 1, 33.33), line("3", "A", 1, 33.34)], markupPct: 13 });
    const a = clientAmounts(q);
    const sum = Object.values(a).reduce((n, v) => n + v, 0);
    expect(Math.round(sum * 100) / 100).toBe(quoteTotals(q).exGst);
  });
});

describe("numbering, sending and revising", () => {
  it("numbers the next quote from the highest", () => {
    expect(nextQuoteNumber([])).toBe("Q-0001");
    expect(nextQuoteNumber([{ number: "Q-0007" }, { number: "Q-0003" }])).toBe("Q-0008");
  });
  it("only sends a priced draft with every line described", () => {
    expect(canSend(quote())).toBe(true);
    expect(canSend(quote({ lines: [] }))).toBe(false);
    expect(canSend(quote({ lines: [line("1", "A", 1, 10, "")] }))).toBe(false);
    expect(canSend(quote({ status: "Sent" }))).toBe(false);
  });
  it("lists what to fix first", () => {
    const issues = quoteIssues(quote({ lines: [line("1", "A", 1, 0, "Slab")], markupPct: 0, terms: "" }));
    expect(issues.join(" ")).toMatch(/Add at least one priced line/);
    expect(issues.join(" ")).toMatch(/no price/);
    expect(issues.join(" ")).toMatch(/No margin/);
    expect(issues.join(" ")).toMatch(/terms/);
    expect(quoteIssues(quote())).toEqual([]);
  });
  it("makes a fresh draft revision with new line ids", () => {
    const r = revise(quote({ status: "Sent", sentOn: "2026-01-11" }), "2026-02-01", (i) => `n${i}`);
    expect(r.revision).toBe(2);
    expect(r.status).toBe("Draft");
    expect(r.sentOn).toBeUndefined();
    expect(r.lines.map((l) => l.id)).toEqual(["n0", "n1", "n2"]);
  });
  it("picks the live quote, not a superseded one", () => {
    const old = quote({ id: "o", status: "Superseded" });
    const now = quote({ id: "n", revision: 2 });
    expect(liveQuote([old, now], "a")?.id).toBe("n");
    expect(liveQuote([old], "a")).toBeUndefined();
  });
  it("moves a lead along with its quote", () => {
    expect(stageAfter("Sent", "Lead")).toBe("Quoted");
    expect(stageAfter("Accepted", "Quoted")).toBe("Accepted");
    expect(stageAfter("Draft", "Lead")).toBe("Lead");
    expect(stageAfter("Sent", "Lost")).toBe("Lost");
    expect(stageAfter("Sent", "Job in progress")).toBe("Job in progress");
  });
  it("reads stages saved under the old names", () => {
    expect(normalizeStage("Quote sent")).toBe("Quoted");
    expect(normalizeStage("Negotiating")).toBe("Quoted");
    expect(normalizeStage("Won")).toBe("Accepted");
    expect(normalizeStage("Quoting")).toBe("Lead");
    expect(normalizeStage("Job in progress")).toBe("Job in progress");
  });
});

describe("the pipeline", () => {
  const leads = [
    lead({ id: "a", stage: "Quoted", value: 1000 }),
    lead({ id: "b", stage: "Lead", value: 2000, due: "2026-01-05" }),
    lead({ id: "c", stage: "Accepted", value: 500 }),
    lead({ id: "d", stage: "Lost", value: 700 }),
  ];
  it("values a lead from its live quote when there is one", () => {
    expect(leadValue(leads[0], [])).toBe(1000);
    expect(leadValue(leads[0], [quote()])).toBe(385.61);
  });
  it("totals the open pipeline and the weighted forecast", () => {
    expect(openValue(leads, [])).toBe(3000);
    expect(weightedValue(leads, [])).toBe(800);
  });
  it("counts and sums each stage", () => {
    const rows = pipelineByStage(leads, []);
    expect(rows.find((r) => r.stage === "Accepted")).toMatchObject({ count: 1, value: 500 });
    expect(rows.find((r) => r.stage === "Job in progress")).toMatchObject({ count: 0, value: 0 });
  });
  it("works out the win rate from decided jobs", () => {
    expect(winRate(leads)).toBe(50);
    expect(winRate([lead()])).toBeNull();
  });
  it("says where a follow-up stands", () => {
    expect(followState(leads[1], "2026-01-06")).toBe("overdue");
    expect(followState(leads[1], "2026-01-05")).toBe("planned");
    expect(followState(leads[0], "2026-01-06")).toBe("none");
    expect(followState(lead({ stage: "Accepted", due: "2026-01-01" }), "2026-02-01")).toBe("none");
  });
  it("lists overdue follow-ups, oldest first", () => {
    expect(followUps(leads, "2026-01-06").map((l) => l.id)).toEqual(["b"]);
    expect(followUps(leads, "2026-01-01")).toEqual([]);
  });
  it("makes a starting project from a won job", () => {
    expect(projectFromLead(lead({ name: "Job", client: "C", address: "1 St" }), "Sam")).toMatchObject({ name: "Job", client: "C", address: "1 St", manager: "Sam", status: "Starting" });
  });
});
