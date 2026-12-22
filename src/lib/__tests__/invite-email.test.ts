import { describe, expect, it } from "vitest";
import { mailtoHref, maskEmail, normaliseEmail, subInviteEmail, workerInviteEmail } from "../invite-email";

describe("normaliseEmail", () => {
  it("trims and lower-cases a good address", () => expect(normaliseEmail("  Dee@BayPlumbing.com.au ")).toBe("dee@bayplumbing.com.au"));
  it("refuses what is not one", () => {
    for (const x of ["", "dee", "dee@", "@x.com", "dee@x", "dee @x.com", "a@b.c", "a@b.com, c@d.com", "<a@b.com>"]) expect(normaliseEmail(x)).toBeNull();
  });
});

describe("maskEmail", () => {
  it("keeps the first letter and the domain", () => expect(maskEmail("dee@bayplumbing.com.au")).toBe("d***@bayplumbing.com.au"));
  it("hides an address with no name", () => expect(maskEmail("nonsense")).toBe("***"));
});

describe("the messages", () => {
  it("opens the mail app with the address, subject and body ready", () => {
    expect(mailtoHref("a@b.com", { subject: "Hi & hello", body: "Line 1\nLine 2" })).toBe("mailto:a@b.com?subject=Hi%20%26%20hello&body=Line%201%0ALine%202");
  });
  it("a worker's email names the company and holds the link", () => {
    const m = workerInviteEmail("Northgate Builders", "https://x.test/invite/worker/wi-1");
    expect(m.subject).toBe("Northgate Builders has invited you to WHSCOMPLY");
    expect(m.body).toContain("https://x.test/invite/worker/wi-1");
  });
  it("a subcontractor's email greets the contact and says which address to sign up with", () => {
    const m = subInviteEmail({ builder: "Northgate Builders", subName: "Apex Scaffolding", contact: "Luca Romano", projectName: "Harbour St fit-out", link: "https://x.test/invite/inv-1", email: "luca@apex.com.au" });
    expect(m.subject).toBe("Northgate Builders has invited Apex Scaffolding to Harbour St fit-out");
    expect(m.body.startsWith("Hi Luca,")).toBe(true);
    expect(m.body).toContain("luca@apex.com.au");
    expect(m.body).toContain("https://x.test/invite/inv-1");
  });
});
