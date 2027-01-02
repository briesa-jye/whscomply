import { describe, expect, it } from "vitest";
import { outbox, replay } from "@/lib/outbox";
import { changes, fromRows, type Stored } from "@/lib/sync";
import { push, type Remote } from "@/lib/cloud";

const row = (id: string, title: string, version = 1): Stored => ({ collection: "actions", id, project_id: null, data: { v: { id, title }, n: id.charCodeAt(0) }, version });
const blank = { actions: [] as { id: string; title: string }[], settings: {} };
const titles = (rows: Stored[]) => (fromRows(blank, rows).workspace.actions ?? []).map((a) => a.title).sort();

/** What a visit with no signal would leave behind after editing these records. */
const offline = (rows: Stored[], edit: (w: typeof blank) => void) => {
  const { workspace, known } = fromRows(structuredClone(blank), structuredClone(rows));
  known["settings/_"] = { json: JSON.stringify({}), version: 1, n: 0 };
  edit(workspace);
  return changes(workspace, known, "Owner").filter((c) => c.row.collection === "actions");
};

describe("replaying unsent changes", () => {
  const server = [row("a", "one"), row("b", "two")];

  it("puts additions, edits and deletions back on top", () => {
    const pending = offline(server, (w) => {
      w.actions[0].title = "one changed";
      w.actions.splice(1, 1);
      w.actions.push({ id: "c", title: "three" });
    });
    const out = replay(server, pending);
    expect(titles(out.rows)).toEqual(["one changed", "three"]);
    expect(out.clashed).toEqual([]);
    expect(out.applied).toHaveLength(3);
  });

  it("leaves out an edit somebody else got in ahead of, and keeps the rest", () => {
    const pending = offline(server, (w) => {
      w.actions[0].title = "mine";
      w.actions[1].title = "also mine";
    });
    const out = replay([row("a", "theirs", 2), row("b", "two")], pending);
    expect(titles(out.rows)).toEqual(["also mine", "theirs"]);
    expect(out.clashed).toEqual(["actions/a"]);
  });

  it("forgets what the database already has", () => {
    const pending = offline(server, (w) => void (w.actions[0].title = "sent"));
    const out = replay([{ ...pending[0].row, version: 2 }, row("b", "two")], pending);
    expect(out.settled).toEqual(["actions/a"]);
    expect(out.clashed).toEqual([]);
  });

  it("sends a replayed change with the version it was made against", async () => {
    const pending = offline(server, (w) => void (w.actions[0].title = "later"));
    const { known } = fromRows(blank, server);
    const { workspace } = fromRows(blank, replay(server, pending).rows);
    const sent: number[] = [];
    const remote: Remote = { load: async () => server, add: async (c) => c.map(() => 1), change: async (c) => (sent.push(c.version), 2), remove: async () => 2 };
    await push(remote, { actions: workspace.actions }, known, "Owner");
    expect(sent).toEqual([1]);
  });
});

describe("the device's outbox", () => {
  const memory = () => {
    const data = new Map<string, string>();
    return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v), removeItem: (k: string) => void data.delete(k) };
  };
  const change = (id: string) => ({ kind: "add" as const, row: row(id, id), version: 0, key: `actions/${id}` });

  it("keeps changes for the next visit and removes them once sent", () => {
    const store = memory();
    outbox(store, "x").keep([change("a")]);
    const next = outbox(store, "x");
    expect(next.list().map((c) => c.key)).toEqual(["actions/a"]);
    next.adopt(["actions/a"]);
    next.keep([]);
    expect(next.list()).toEqual([]);
  });

  it("does not let one tab remove another's", () => {
    const store = memory();
    const first = outbox(store, "x");
    const second = outbox(store, "x");
    first.keep([change("a")]);
    second.keep([change("b")]);
    second.keep([]);
    expect(first.list().map((c) => c.key)).toEqual(["actions/a"]);
  });

  it("says so when the device will not keep it", () => {
    const store = { ...memory(), setItem: () => { throw new Error("full"); } };
    expect(outbox(store, "x").keep([change("a")])).toBe(false);
  });
});
