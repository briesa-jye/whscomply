import { describe, expect, it } from "vitest";
import { dueNow, remindersFor } from "../reminder-run";
import type { Stored } from "../sync";

const now = new Date("2026-12-28T00:00:00Z");
const ago = (days: number) => ({ keys: ["a"], sent_at: new Date(now.getTime() - days * 86400000).toISOString() });
const row = (collection: string, id: string, v: object): Stored => ({ collection, id, project_id: null, version: 1, data: { v: { id, ...v }, n: 0 } });

describe("dueNow", () => {
  it("says something new straight away and the same thing weekly", () => {
    expect(dueNow(["a"], [], now)).toBe(true);
    expect(dueNow(["a"], [ago(1)], now)).toBe(false);
    expect(dueNow(["a", "b"], [ago(1)], now)).toBe(true);
    expect(dueNow(["a"], [ago(7)], now)).toBe(true);
  });
});

describe("remindersFor", () => {
  const owner = { name: "Pat Boss", email: "boss@x.test" };
  const rows = [
    row("projects", "p1", { name: "Site A" }),
    row("workers", "w1", { name: "Kai One", company: "own", email: "kai@x.test", projects: ["p1"], inducted: [], tickets: [] }),
    row("swms", "s1", { projectId: "p1", title: "Heights", owner: "Pat Boss", status: "Active", required: ["w1"], signed: [] }),
  ];

  it("tells the worker and the owner about a SWMS waiting to be signed", () => {
    const out = remindersFor(rows, "Acme", owner, "2026-12-28");
    const worker = out.find((m) => m.audience === "worker");
    expect(worker?.address).toBe("kai@x.test");
    expect(worker?.body).toContain("Heights");
    expect(worker?.keys).toEqual(["swms:s1:w1"]);
    expect(out.find((m) => m.audience === "you")?.address).toBe("boss@x.test");
  });

  it("sends nothing for a company with nothing due", () => {
    expect(remindersFor([], "Acme", owner, "2026-12-28")).toEqual([]);
  });
});
