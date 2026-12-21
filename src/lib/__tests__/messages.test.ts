import { describe, expect, it } from "vitest";
import { append, canSee, keyOf, markRead, newestFirst, sendable, targetOf, unreadTotal, upgradeThread, type Thread, type Viewer } from "../messages";

const t: Thread = { id: "th1", kind: "sub", ref: "a", messages: [], seen: {} };
const msg = (id: string, who: Viewer, at: string) => ({ id, who, by: who, text: "hi", at });

describe("messages", () => {
  it("counts what each reader has not read", () => {
    const one = { ...t, ...append(t, msg("1", "builder", "2026-01-01T09:00")) };
    expect(unreadTotal([one], "sub:a", [])).toBe(1);
    expect(unreadTotal([one], "builder", [])).toBe(0);
    expect(unreadTotal([{ ...one, ...markRead(one, "sub:a") }], "sub:a", [])).toBe(0);
    const two = { ...one, ...append(one, msg("2", "sub:a", "2026-01-01T10:00")) };
    expect(unreadTotal([two], "builder", [])).toBe(1);
    expect(unreadTotal([two], "sub:a", [])).toBe(0);
  });
  it("keeps direct conversations private and opens project channels to those on the project", () => {
    expect(canSee({ kind: "sub", ref: "a" }, "sub:a", [])).toBe(true);
    expect(canSee({ kind: "sub", ref: "a" }, "sub:b", ["p1"])).toBe(false);
    expect(canSee({ kind: "member", ref: "m1" }, "sub:a", [])).toBe(false);
    expect(canSee({ kind: "project", ref: "p1" }, "sub:a", ["p1"])).toBe(true);
    expect(canSee({ kind: "project", ref: "p1" }, "worker:w1", ["p2"])).toBe(false);
    expect(canSee({ kind: "project", ref: "p1" }, "builder", [])).toBe(true);
  });
  it("turns a link back into a conversation", () => {
    expect(targetOf(keyOf({ kind: "project", ref: "p-marsh" }))).toEqual({ kind: "project", ref: "p-marsh" });
    expect(targetOf("nonsense")).toBeNull();
    expect(targetOf("boss_x")).toBeNull();
  });
  it("carries over conversations saved the old way", () => {
    const old = { id: "o", subId: "a", seenByBuilder: 1, seenBySub: 0, messages: [{ id: "1", from: "sub" as const, by: "x", text: "hi", at: "2026-01-01T09:00" }] };
    expect(upgradeThread(old)).toEqual({ id: "o", kind: "sub", ref: "a", seen: { builder: 1, "sub:a": 0 }, messages: [{ id: "1", who: "sub:a", by: "x", text: "hi", at: "2026-01-01T09:00" }] });
  });
  it("lists the latest conversation first and ignores empty messages", () => {
    const old = { ...t, id: "o", messages: [msg("1", "sub:a", "2026-01-01T09:00")] };
    const fresh = { ...t, id: "f", messages: [msg("2", "sub:a", "2026-02-01T09:00")] };
    expect(newestFirst([old, fresh]).map((x) => x.id)).toEqual(["f", "o"]);
    expect(sendable("   ")).toBe(false);
    expect(sendable("ok")).toBe(true);
  });
});
