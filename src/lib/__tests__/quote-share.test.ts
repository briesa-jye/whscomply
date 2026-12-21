import { describe, expect, it } from "vitest";
import { decodeShare, encodeShare, shareUrl, sharedTotals, snapshot } from "../quote-share";
import { DEFAULT_EXCLUSIONS, DEFAULT_TERMS, newLine, quoteTotals, type Lead, type Quote } from "../quotes";

const line = (id: string, section: string, qty: number, rate: number, description: string) => ({ ...newLine(section, id), qty, rate, description });
const quote: Quote = {
  id: "q1", leadId: "a", number: "Q-0001", revision: 2, title: "Rear extension", status: "Sent", issuedOn: "2026-01-10", validDays: 30,
  lines: [line("1", "Slab", 3, 33.33, "Slab, 3 m² é"), line("2", "Slab", 1, 33.33, "Edge"), line("3", "Frame", 10, 12.5, "Frame")], markupPct: 13, terms: "Terms", exclusions: "None", message: "Thanks for the chance.",
};
const lead = { id: "a", client: "Priya Shah", contact: "Priya", address: "14 Bay St" } as Lead;
const company = { name: "Northgate Builders", abn: "12 345", email: "a@b.c", phone: "0400" };

describe("sharing a quote", () => {
  it("shows the client prices with the margin built in, and no costs", () => {
    const s = snapshot(quote, lead, company);
    const text = JSON.stringify(s);
    expect(text).not.toContain("markupPct");
    expect(text).not.toContain("rate");
    expect(sharedTotals(s).exGst).toBe(quoteTotals(quote).exGst);
    expect(sharedTotals(s).total).toBe(quoteTotals(quote).total);
  });
  it("survives the trip through a link, accents included", async () => {
    const s = snapshot(quote, lead, company);
    const code = await encodeShare(s);
    expect(code).toMatch(/^[zp][A-Za-z0-9_-]+$/);
    expect(await decodeShare(code)).toEqual(s);
    expect(shareUrl("https://x.test", code)).toBe(`https://x.test/q#${code}`);
  });
  it("still opens a link made before the packing", async () => {
    const s = snapshot(quote, lead, company);
    const old = `p${Buffer.from(JSON.stringify(s)).toString("base64url")}`;
    expect(await decodeShare(old)).toEqual(s);
  });
  it("carries the standard terms as a marker", async () => {
    const stock = snapshot({ ...quote, terms: DEFAULT_TERMS, exclusions: DEFAULT_EXCLUSIONS }, lead, company);
    const back = await decodeShare(await encodeShare(stock));
    expect(back).toEqual(stock);
    expect((await encodeShare(stock)).length).toBeLessThan(450);
  });
  it("keeps the link short", async () => {
    const big = { ...quote, lines: Array.from({ length: 30 }, (_, i) => line(String(i), `Section ${i % 5}`, 2, 100 + i, `Item number ${i} with a fair description of the work`)) };
    expect((await encodeShare(snapshot(big, lead, company))).length).toBeLessThan(2500);
  });
  it("refuses damaged or foreign links", async () => {
    expect(await decodeShare("")).toBeNull();
    expect(await decodeShare("zzzz")).toBeNull();
    expect(await decodeShare("pe30")).toBeNull();
    expect(await decodeShare("xabc")).toBeNull();
  });
});
