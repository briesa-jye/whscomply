import { describe, expect, it } from "vitest";
import { jobsAt, quoteTodos } from "../quote-todos";
import type { Lead, Quote } from "../quotes";

const lead = (o: Partial<Lead>): Lead => ({ id: "l1", name: "Deck", client: "Ann", contact: "", phone: "", email: "", address: "", source: "Referral", value: 100, stage: "Quoted", owner: "", due: "", notes: "", createdOn: "2026-01-01", ...o });
const quote = (o: Partial<Quote>): Quote => ({ id: "q1", leadId: "l1", number: "Q-0001", revision: 1, title: "Deck", status: "Draft", issuedOn: "2026-01-01", validDays: 30, lines: [], markupPct: 0, terms: "", exclusions: "", ...o });

describe("what to do next in quoting", () => {
  it("puts overdue follow-ups first and says how late", () => {
    const out = quoteTodos([lead({ due: "2026-01-08" })], [quote({})], [], "2026-01-10");
    expect(out.map((x) => x.kind)).toEqual(["follow", "draft"]);
    expect(out[0].when).toBe("2 days late");
    expect(out[1].title).toBe("Price Q-0001");
  });
  it("counts down a sent quote and flags an expired one", () => {
    expect(quoteTodos([lead({})], [quote({ status: "Sent" })], [], "2026-01-21")[0].when).toBe("10 days left");
    expect(quoteTodos([lead({})], [quote({ status: "Sent" })], [], "2026-03-01")[0]).toMatchObject({ when: "Expired", late: true });
  });
  it("lists what an accepted job still needs, and nothing for a lost one", () => {
    expect(quoteTodos([lead({ stage: "Accepted", contractSigned: true })], [], [], "2026-01-10")[0].title).toBe("Settle start date, deposit");
    expect(quoteTodos([lead({ stage: "Lost", due: "2026-01-01" })], [quote({})], [], "2026-01-10")).toEqual([]);
  });
  it("lists a stage's jobs biggest first", () => {
    expect(jobsAt([lead({ id: "a", value: 5 }), lead({ id: "b", value: 9 })], [], "Quoted").map((x) => x.lead.id)).toEqual(["b", "a"]);
  });
});
