import { describe, expect, it } from "vitest";
import { append, markRead, newestFirst, sendable, unreadTotal, type Thread } from "../messages";

const t: Thread = { id: "th1", subId: "a", messages: [], seenByBuilder: 0, seenBySub: 0 };
const msg = (id: string, from: "builder" | "sub", at: string) => ({ id, from, by: from, text: "hi", at });

describe("messages", () => {
  it("counts what the other side has not read", () => {
    const one = { ...t, ...append(t, msg("1", "builder", "2026-01-01T09:00")) };
    expect(unreadTotal([one], "sub")).toBe(1);
    expect(unreadTotal([one], "builder")).toBe(0);
    expect(unreadTotal([{ ...one, ...markRead(one, "sub") }], "sub")).toBe(0);
    const two = { ...one, ...append(one, msg("2", "sub", "2026-01-01T10:00")) };
    expect(unreadTotal([two], "builder")).toBe(1);
    expect(unreadTotal([two], "sub")).toBe(0);
  });
  it("lists the latest conversation first and ignores empty messages", () => {
    const old = { ...t, id: "o", messages: [msg("1", "sub", "2026-01-01T09:00")] };
    const fresh = { ...t, id: "f", messages: [msg("2", "sub", "2026-02-01T09:00")] };
    expect(newestFirst([old, fresh]).map((x) => x.id)).toEqual(["f", "o"]);
    expect(sendable("   ")).toBe(false);
    expect(sendable("ok")).toBe(true);
  });
});
