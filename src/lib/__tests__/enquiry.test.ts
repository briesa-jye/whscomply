import { describe, expect, it } from "vitest";
import { enquiryText, readEnquiry } from "../enquiry";
import { BUILDER_PLANS } from "../plans";

const good = { name: "Alex", email: "alex@example.com", company: "Big Build", projects: "16 to 30", message: "Twenty sites." };

describe("enterprise enquiry", () => {
  it("accepts a filled form and reads it back without the empty fields", () => {
    const r = readEnquiry(good);
    expect(r.error).toBeNull();
    expect(enquiryText(r.enquiry)).toBe("Name: Alex\nEmail: alex@example.com\nCompany: Big Build\nLive projects: 16 to 30\nAbout the business: Twenty sites.");
  });
  it("asks for what is missing or wrong", () => {
    expect(readEnquiry({ ...good, company: " " }).error).toContain("company");
    expect(readEnquiry({ ...good, email: "alex" }).error).toContain("email");
    expect(readEnquiry(null).error).toBeTruthy();
  });
  it("caps long input", () => expect(readEnquiry({ ...good, message: "x".repeat(9000) }).enquiry.message).toHaveLength(3000));
  it("starts where the largest plan stops", () => expect(BUILDER_PLANS.map((p) => p.limit)).toEqual([3, 7, 15]));
});
