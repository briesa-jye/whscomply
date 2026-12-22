import { describe, expect, it } from "vitest";
import { formatMobile, inviteIsOpen, inviteMessage, inviteProblems, inviteStatusText, inviteTarget, inviteTargetMasked, maskMobile, normaliseMobile, smsHref, workerInvitePath } from "../worker-invites";

describe("normaliseMobile", () => {
  it("keeps an Australian mobile as 04xxxxxxxx however it was typed", () => {
    for (const x of ["0412 345 678", "0412345678", "04-1234-5678", "(04) 1234 5678", "+61 412 345 678", "61412345678", " +61412345678 "]) expect(normaliseMobile(x)).toBe("0412345678");
  });
  it("keeps an overseas number with its plus", () => {
    expect(normaliseMobile("+44 7911 123456")).toBe("+447911123456");
    expect(normaliseMobile("+64 21 123 4567")).toBe("+64211234567");
  });
  it("refuses what is not a mobile", () => {
    for (const x of ["", "  ", "abc", "0212345678", "041234567", "04123456789", "0412 345 67x", "+61 2 1234 5678", "+12", "0412+345678", "9412345678"]) expect(normaliseMobile(x)).toBeNull();
  });
});

describe("showing a mobile", () => {
  it("formats an Australian mobile and leaves others alone", () => {
    expect(formatMobile("0412345678")).toBe("0412 345 678");
    expect(formatMobile("+447911123456")).toBe("+447911123456");
  });
  it("hides the middle for the audit log", () => {
    expect(maskMobile("0412345678")).toBe("04** *** 678");
    expect(maskMobile("+447911123456")).toBe("+44*** 456");
  });
});

describe("inviteProblems", () => {
  const ctx = {
    workers: [{ id: "w1", name: "Lena Petrov", company: "own", phone: "0412 345 678" }, { id: "w2", name: "Sub Hand", company: "s-apex", phone: "0499 111 222" }],
    invites: [{ mobile: "0455555555", company: "own", status: "Sent" as const }, { mobile: "0466666666", company: "own", status: "Cancelled" as const }, { mobile: "0477777777", company: "own", status: "Done" as const }],
  };
  it("passes a new mobile", () => expect(inviteProblems({ mobile: "0400 000 001", company: "own" }, ctx)).toEqual([]));
  it("asks for a real mobile", () => expect(inviteProblems({ mobile: "hello", company: "own" }, ctx)).toEqual(["Enter a mobile number, such as 0412 345 678."]));
  it("says who is already on file with that mobile, for that employer only", () => {
    expect(inviteProblems({ mobile: "+61 412 345 678", company: "own" }, ctx)).toEqual(["Lena Petrov is already on file with that mobile."]);
    expect(inviteProblems({ mobile: "0412 345 678", company: "s-apex" }, ctx)).toEqual([]);
  });
  it("says when an invite is already waiting, but not when it was cancelled or finished", () => {
    expect(inviteProblems({ mobile: "0455 555 555", company: "own" }, ctx)).toHaveLength(1);
    expect(inviteProblems({ mobile: "0466 666 666", company: "own" }, ctx)).toEqual([]);
    expect(inviteProblems({ mobile: "0477 777 777", company: "own" }, ctx)).toEqual([]);
    expect(inviteProblems({ mobile: "0455 555 555", company: "s-apex" }, ctx)).toEqual([]);
  });
});

describe("the message", () => {
  it("names the company and holds the link", () => {
    const m = inviteMessage("Northgate Builders", "https://x.test/invite/worker/wi-1");
    expect(m).toContain("Northgate Builders has invited you");
    expect(m.endsWith("https://x.test/invite/worker/wi-1")).toBe(true);
  });
  it("makes a link that opens the messaging app with it ready", () => {
    expect(smsHref("0412345678", "Hi there & welcome")).toBe("sms:0412345678?&body=Hi%20there%20%26%20welcome");
  });
  it("has a path and words for each status", () => {
    expect(workerInvitePath("wi-1")).toBe("/invite/worker/wi-1");
    expect((["Sent", "Opened", "Done", "Cancelled"] as const).map((status) => inviteStatusText({ status }))).toEqual(["Invite sent", "Opened, not finished", "Done", "Cancelled"]);
    expect(inviteIsOpen({ status: "Sent" })).toBe(true);
    expect(inviteIsOpen({ status: "Opened" })).toBe(true);
    expect(inviteIsOpen({ status: "Done" })).toBe(false);
    expect(inviteIsOpen({ status: "Cancelled" })).toBe(false);
  });
});

describe("inviting by email", () => {
  const ctx = {
    workers: [{ id: "w1", name: "Lena Petrov", company: "own", phone: "0412 345 678", email: "Lena@Example.com" }],
    invites: [{ mobile: "", email: "kai@example.com", company: "own", status: "Sent" as const }],
  };
  it("passes an email alone, a mobile alone, or both", () => {
    expect(inviteProblems({ mobile: "", email: "new@example.com", company: "own" }, ctx)).toEqual([]);
    expect(inviteProblems({ mobile: "0400 000 001", email: "", company: "own" }, ctx)).toEqual([]);
    expect(inviteProblems({ mobile: "0400 000 001", email: "new@example.com", company: "own" }, ctx)).toEqual([]);
  });
  it("needs at least one", () => expect(inviteProblems({ mobile: " ", email: " ", company: "own" }, ctx)).toEqual(["Enter a mobile number or an email address."]));
  it("says which one is wrong, and both when both are", () => {
    expect(inviteProblems({ mobile: "", email: "nope", company: "own" }, ctx)).toEqual(["Enter an email address, such as name@company.com.au."]);
    expect(inviteProblems({ mobile: "x", email: "nope", company: "own" }, ctx)).toHaveLength(2);
  });
  it("finds a worker already on file by email, whatever the case", () => {
    expect(inviteProblems({ mobile: "", email: "lena@example.com", company: "own" }, ctx)).toEqual(["Lena Petrov is already on file with that email."]);
    expect(inviteProblems({ mobile: "", email: "lena@example.com", company: "s-apex" }, ctx)).toEqual([]);
  });
  it("finds an invite already waiting for that email, but only for the same employer", () => {
    expect(inviteProblems({ mobile: "", email: " KAI@example.com", company: "own" }, ctx)).toHaveLength(1);
    expect(inviteProblems({ mobile: "", email: "kai@example.com", company: "s-apex" }, ctx)).toEqual([]);
  });
  it("shows who it went to, with the middle hidden for the audit log", () => {
    expect(inviteTarget({ mobile: "0412345678", email: "kai@example.com" })).toBe("0412 345 678 · kai@example.com");
    expect(inviteTarget({ mobile: "", email: "kai@example.com" })).toBe("kai@example.com");
    expect(inviteTargetMasked({ mobile: "0412345678", email: "kai@example.com" })).toBe("04** *** 678 and k***@example.com");
    expect(inviteTargetMasked({ mobile: "", email: "kai@example.com" })).toBe("k***@example.com");
  });
});
