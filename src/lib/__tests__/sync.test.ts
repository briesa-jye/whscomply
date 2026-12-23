import { describe, expect, it } from "vitest";
import { canSave, changes, fromRows, keyOf, toRows, jsonOf, type Known, type Stored } from "../sync";

const blank = { projectId: "all", members: [], projects: [] as { id: string; name: string }[], claims: [] as { id: string; projectId: string }[], settings: { warnDays: 30, company: { name: "" } } as Record<string, unknown> };
const stored = (w: object): Stored[] => toRows(w, {}).map((r) => ({ ...r, version: 1 }));
const knownOf = (w: object): Known => fromRows(blank, stored(w)).known;

const some = { ...blank, projects: [{ id: "p1", name: "A" }, { id: "p2", name: "B" }], claims: [{ id: "c1", projectId: "p1" }], settings: { warnDays: 14, company: { name: "X" }, user: { name: "me" }, account: "builder" } };

describe("saving a workspace as rows", () => {
  it("comes back the same, in order, without personal settings or the team list", () => {
    const { workspace } = fromRows(blank, stored(some).reverse());
    expect(workspace.projects).toEqual(some.projects);
    expect(workspace.claims).toEqual(some.claims);
    expect(workspace.settings).toEqual({ warnDays: 14, company: { name: "X" } });
    expect(stored(some).some((r) => r.collection === "members" || r.collection === "projectId")).toBe(false);
  });
  it("sends nothing when nothing changed, whatever order the database returns keys in", () => {
    const known = knownOf(some);
    expect(changes(fromRows(blank, stored(some)).workspace, known, "Owner")).toEqual([]);
    expect(changes({ ...some, projects: [{ name: "A", id: "p1" }, { name: "B", id: "p2" }] }, known, "Owner")).toEqual([]);
  });
  it("sends only the item added at the front, the one edited and the one removed", () => {
    const next = { ...some, projects: [{ id: "p0", name: "New" }, { id: "p1", name: "A2" }] };
    const out = changes(next, knownOf(some), "Owner").map((c) => `${c.kind} ${c.key}`);
    expect(out).toEqual(["add projects/p0", "change projects/p1", "remove projects/p2"]);
    const rows = toRows(next, knownOf(some)).filter((r) => r.collection === "projects");
    expect(rows[0].data.n!).toBeLessThan(rows[1].data.n!);
  });
  it("keeps order after an item is moved", () => {
    const moved = { ...some, projects: [some.projects[1], some.projects[0]] };
    const known = knownOf(some);
    for (const c of changes(moved, known, "Owner")) known[c.key] = { json: jsonOf(c.row), version: 2, n: c.row.data.n! };
    expect(changes(moved, known, "Owner")).toEqual([]);
    expect(known[keyOf("projects", "p2")].n).toBeLessThan(known[keyOf("projects", "p1")].n);
  });
  it("starts every list empty, so demo data cannot leak in", () => {
    expect(fromRows({ ...blank, projects: [{ id: "demo", name: "Demo" }] }, []).workspace.projects).toEqual([]);
  });
  it("sends only what the role may write", () => {
    expect(canSave("Site manager", "settings")).toBe(false);
    expect(changes(some, {}, "Inspector")).toEqual([]);
    expect(changes(some, {}, "Site manager").some((c) => c.row.collection === "settings")).toBe(false);
  });
});
