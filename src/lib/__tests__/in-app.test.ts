import { describe, expect, it } from "vitest";
import { isAppAgent } from "../in-app";

describe("isAppAgent", () => {
  it("knows both apps and nothing else", () => {
    expect(isAppAgent("Mozilla/5.0 (Linux; Android 16) WHSCOMPLYAndroid/1.0")).toBe(true);
    expect(isAppAgent("Mozilla/5.0 (iPhone) WHSCOMPLYiOS/1.0")).toBe(true);
    expect(isAppAgent("Mozilla/5.0 (Linux; Android 16) Chrome/140.0 Mobile Safari/537.36")).toBe(false);
  });
});
