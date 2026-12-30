import { describe, expect, it } from "vitest";
import { aiCap, AI_CAPS, SAMPLE_CAP } from "../ai-caps";
import { SAMPLE_COMPANY } from "../sample-company";
import { priceKey, type StripeSub } from "../stripe-billing";

const sub = (status: string, plan: "Sole Trader" | "Small" | "Medium") =>
  ({ id: "s", status, items: { data: [{ id: "i", price: { id: "p", lookup_key: priceKey(plan) } }] } }) as unknown as StripeSub;

describe("monthly AI allowance", () => {
  it("follows the plan once they are paying", () => {
    expect(aiCap("a", sub("active", "Sole Trader"))).toBe(AI_CAPS["Sole Trader"]);
    expect(aiCap("a", sub("active", "Small"))).toBe(AI_CAPS.Small);
    expect(aiCap("a", sub("past_due", "Medium"))).toBe(AI_CAPS.Medium);
  });
  it("is small on a trial, whichever plan was chosen", () => {
    expect(aiCap("a", sub("trialing", "Medium"))).toBe(AI_CAPS.trial);
    expect(aiCap("a", null)).toBe(AI_CAPS.trial);
  });
  it("covers free companies, with the shared sample one kept low", () => {
    expect(aiCap(SAMPLE_COMPANY, null)).toBe(SAMPLE_CAP);
    expect(aiCap("b", null, "a, b")).toBe(AI_CAPS.Medium);
  });
});
