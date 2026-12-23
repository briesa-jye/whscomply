import { describe, expect, it } from "vitest";
import { push, type Remote } from "../cloud";
import { fromRows, keyOf, type Stored } from "../sync";

/** A stand-in for the database that keeps versions the way the real one does. */
function fake() {
  const rows = new Map<string, Stored & { deleted?: boolean }>();
  let calls = 0;
  let failNext = false;
  const write = () => {
    calls++;
    if (failNext) {
      failNext = false;
      throw new Error("offline");
    }
  };
  const remote: Remote = {
    load: async () => [...rows.values()].filter((r) => !r.deleted),
    add: async (cs) => {
      write();
      return cs.map((c) => (rows.set(c.key, { ...c.row, version: 1 }), 1));
    },
    change: async (c) => {
      write();
      const r = rows.get(c.key)!;
      if (r.version !== c.version) return null;
      rows.set(c.key, { ...c.row, version: r.version + 1 });
      return r.version + 1;
    },
    remove: async (c) => {
      write();
      const r = rows.get(c.key)!;
      if (r.version !== c.version) return null;
      rows.set(c.key, { ...r, deleted: true, version: r.version + 1 });
      return r.version + 1;
    },
  };
  return { remote, rows, calls: () => calls, fail: () => (failNext = true) };
}

const blank = { projects: [] as { id: string; name: string }[], settings: { warnDays: 30 } };

describe("saving to the database", () => {
  it("saves a workspace that loads back the same, and then sends nothing", async () => {
    const db = fake();
    const w = { ...blank, projects: [{ id: "a", name: "A" }] };
    const known = {};
    expect(await push(db.remote, w, known, "Owner")).toEqual([]);
    expect(fromRows(blank, await db.remote.load()).workspace).toEqual(w);
    const after = db.calls();
    await push(db.remote, w, known, "Owner");
    expect(db.calls()).toBe(after);
  });
  it("does not overwrite what someone else changed", async () => {
    const db = fake();
    const w = { ...blank, projects: [{ id: "a", name: "A" }] };
    const first = {};
    await push(db.remote, w, first, "Owner");
    const second = fromRows(blank, await db.remote.load()).known;
    await push(db.remote, { ...w, projects: [{ id: "a", name: "Theirs" }] }, second, "Owner");
    expect(await push(db.remote, { ...w, projects: [{ id: "a", name: "Mine" }] }, first, "Owner")).toEqual([keyOf("projects", "a")]);
    expect((db.rows.get("projects/a")!.data.v as { name: string }).name).toBe("Theirs");
  });
  it("sends only what is left after a failure", async () => {
    const db = fake();
    const known = {};
    await push(db.remote, { ...blank, projects: [{ id: "a", name: "A" }] }, known, "Owner");
    db.fail();
    const next = { ...blank, projects: [{ id: "a", name: "A2" }] };
    await expect(push(db.remote, next, known, "Owner")).rejects.toThrow("offline");
    await push(db.remote, next, known, "Owner");
    expect((db.rows.get("projects/a")!.data.v as { name: string }).name).toBe("A2");
  });
  it("never deletes for a site manager", async () => {
    const db = fake();
    const known = {};
    await push(db.remote, { ...blank, projects: [{ id: "a", name: "A" }] }, known, "Owner");
    await push(db.remote, blank, known, "Site manager");
    expect(await db.remote.load()).toHaveLength(2);
    await push(db.remote, blank, known, "Admin");
    expect(await db.remote.load()).toHaveLength(1);
  });
});
