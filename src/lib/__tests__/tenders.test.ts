import { describe, expect, it } from "vitest";
import { answer, invite, lowestPrice, markViewed, quoteLineFor, ranked, subsForTrade, tally, tenderEmail, tenderState, tradesInBook, waitingFor, withTradeLine, type Tender } from "../tenders";
import { newLine } from "../quotes";

const subs = [
  { id: "a", name: "Bright", trade: "Electrical", email: "a@x.com" },
  { id: "b", name: "Amp", trade: "Electrical ", email: "" },
  { id: "c", name: "Form", trade: "Concrete", email: "c@x.com" },
];
const t: Tender = { id: "t1", leadId: "l1", trade: "Electrical", title: "Job", scope: "All power", due: "2026-02-01", createdOn: "2026-01-01", from: "Build Co", files: [], invites: invite([], ["a", "b"]) };

describe("trade pricing", () => {
  it("lists the trades in the book and the businesses in each", () => {
    expect(tradesInBook(subs)).toEqual([{ trade: "Concrete", count: 1 }, { trade: "Electrical", count: 2 }]);
    expect(subsForTrade(subs, "Electrical").map((s) => s.id)).toEqual(["b", "a"]);
  });
  it("asks each business once", () => {
    expect(invite(t.invites, ["a", "c"]).map((i) => i.subId)).toEqual(["a", "b", "c"]);
  });
  it("records prices and passes, and ranks the cheapest first", () => {
    let inv = answer(t.invites, "a", { price: 900.005, note: " ok " }, "subcontractor", "2026-01-05");
    inv = answer(inv, "b", { price: 800, note: "" }, "builder", "2026-01-06");
    expect(ranked(inv).map((i) => i.subId)).toEqual(["b", "a"]);
    expect(lowestPrice({ ...t, invites: inv })).toBe(800);
    expect(tally({ ...t, invites: answer(inv, "b", "Declined", "subcontractor", "2026-01-07") })).toEqual({ asked: 2, priced: 1, declined: 1, waiting: 0 });
    expect(answer(t.invites, "a", { price: 0, note: "" }, "builder", "2026-01-05")).toEqual(t.invites);
  });
  it("tells a subcontractor what is still to answer", () => {
    expect(waitingFor([t], "a", "2026-01-10")).toHaveLength(1);
    expect(waitingFor([{ ...t, invites: markViewed(t.invites, "a") }], "a", "2026-01-10")).toHaveLength(1);
    expect(waitingFor([t], "a", "2026-02-02")).toHaveLength(0);
    expect(waitingFor([t], "c", "2026-01-10")).toHaveLength(0);
    expect(tenderState({ ...t, awardedSubId: "a" }, "2026-03-01")).toBe("Awarded");
  });
  it("puts the chosen price into the quote once, without naming the business", () => {
    const first = withTradeLine([newLine("Preliminaries", "x")], quoteLineFor(t, 900));
    const again = withTradeLine(first, quoteLineFor(t, 800));
    expect(again).toHaveLength(1);
    expect(again[0]).toMatchObject({ rate: 800, section: "Electrical", description: "Electrical works" });
  });
  it("emails those with an address, hidden from each other", () => {
    const m = tenderEmail(t, subs, "Sam", "https://x.test/portal", "1 Feb");
    expect(m.count).toBe(1);
    expect(m.href.startsWith("mailto:?bcc=a%40x.com&subject=")).toBe(true);
  });
});
