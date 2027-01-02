import { describe, expect, it } from "vitest";
import { fingerprint, scrub, worthReporting } from "@/lib/errors";

describe("error reports", () => {
  it("takes out what could identify someone", () => {
    expect(scrub("No user sam@example.com at /q/ab?key=secret ph 0412 100 200")).toBe("No user [email] at /q/ab ph [number]");
  });
  it("ignores the visitor's own connection and add-ons", () => {
    expect(worthReporting("TypeError: Failed to fetch")).toBe(false);
    expect(worthReporting("TypeError: x is undefined")).toBe(true);
  });
  it("counts the same fault once, whatever the ids", () => {
    const of = (message: string, place: string) => fingerprint({ source: "server", message, place });
    expect(of("row 12 missing", "/a/1")).toBe(of("row 99 missing", "/a/2"));
    expect(of("row 12 missing", "/a")).not.toBe(of("table missing", "/a"));
  });
});
