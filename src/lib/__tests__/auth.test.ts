import { describe, expect, it } from "vitest";
import { emailOf, emailProblem, friendlyError, passwordProblem } from "../auth";

describe("account checks", () => {
  it("tidies and checks an email", () => {
    expect(emailOf("  Sam@Example.COM ")).toBe("sam@example.com");
    expect(emailProblem("sam@example.com")).toBe("");
    expect(emailProblem("sam@example")).not.toBe("");
  });
  it("asks for a long password with letters and a number", () => {
    expect(passwordProblem("short1")).toContain("10");
    expect(passwordProblem("onlyletterslong")).toContain("number");
    expect(passwordProblem("letters and 1")).toBe("");
  });
  it("never shows an unknown internal message", () => {
    expect(friendlyError("Invalid login credentials")).toBe("That email and password do not match.");
    expect(friendlyError('relation "x" does not exist')).toBe("Something went wrong. Try again.");
  });
});
