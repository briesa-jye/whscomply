import { describe, expect, it } from "vitest";
import { enquiryText, readEnquiry } from "../enquiry";
import { BUILDER_PLANS } from "../plans";

const good = { name: "Alex", email: "alex@example.com", company: "Big Build", workers: "31 to 75", message: "Twenty sites." };

describe("enterprise enquiry", () => {
  it("accepts a filled form and reads it back without the empty fields", () => {
    const r = readEnquiry(good);
    expect(r.error).toBeNull();
    expect(enquiryText(r.enquiry)).toBe("Name: Alex\nEmail: alex@example.com\nCompany: Big Build\nActive workers: 31 to 75\nAbout the business: Twenty sites.");
  });
  it("asks for what is missing or wrong", () => {
    expect(readEnquiry({ ...good, company: " " }).error).toContain("company");
    expect(readEnquiry({ ...good, email: "alex" }).error).toContain("email");
    expect(readEnquiry(null).error).toBeTruthy();
  });
  it("caps long input", () => expect(readEnquiry({ ...good, message: "x".repeat(9000) }).enquiry.message).toHaveLength(3000));
  it("starts where the largest plan stops", () => expect(BUILDER_PLANS.map((p) => [p.price, p.workers, p.subs])).toEqual([[99, 3, 10], [249, 10, 15], [549, 30, 50]]));
});
