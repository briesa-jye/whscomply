import { describe, expect, it } from "vitest";
import type { ProgTask } from "../data";
import { cascade, criticalIds, earliestStart, linkText, lookahead, moveProblem, wouldLoop } from "../schedule";

const t = (id: string, start: string, end: string, after: ProgTask["after"] = [], progress = 0): ProgTask => ({ id, projectId: "p", name: id.toUpperCase(), trade: "x", start, end, progress, needsSwms: false, after });
const byId = (l: ProgTask[]) => new Map(l.map((x) => [x.id, x]));

describe("task links", () => {
  const a = t("a", "2026-03-02", "2026-03-06");
  it("works out the earliest start for each kind of link", () => {
    expect(earliestStart(t("b", "2026-03-01", "2026-03-03", [{ id: "a", type: "FS", lag: 0 }]), byId([a]))).toBe("2026-03-07");
    expect(earliestStart(t("b", "2026-03-01", "2026-03-03", [{ id: "a", type: "FS", lag: 2 }]), byId([a]))).toBe("2026-03-09");
    expect(earliestStart(t("b", "2026-03-01", "2026-03-03", [{ id: "a", type: "SS", lag: 1 }]), byId([a]))).toBe("2026-03-03");
    // three days long, must finish with a on the 6th: starts the 4th
    expect(earliestStart(t("b", "2026-03-01", "2026-03-03", [{ id: "a", type: "FF", lag: 0 }]), byId([a]))).toBe("2026-03-04");
    expect(earliestStart(t("b", "2026-03-01", "2026-03-03"), byId([a]))).toBeNull();
  });
  it("takes the latest of several links", () => {
    const c = t("c", "2026-03-20", "2026-03-22");
    const b = t("b", "2026-03-10", "2026-03-12", [{ id: "a", type: "FS", lag: 0 }, { id: "c", type: "FS", lag: 0 }]);
    expect(earliestStart(b, byId([a, c, b]))).toBe("2026-03-23");
  });
  it("refuses a move earlier than the links allow, and says why", () => {
    const b = t("b", "2026-03-07", "2026-03-09", [{ id: "a", type: "FS", lag: 0 }]);
    expect(moveProblem(b, "2026-03-07", "2026-03-10", [a, b])).toBeNull();
    expect(moveProblem(b, "2026-03-05", "2026-03-08", [a, b])).toMatch(/cannot start before 7 Mar 2026/);
    expect(moveProblem(b, "2026-03-09", "2026-03-08", [a, b])).toMatch(/before the start/);
  });
  it("spots a loop before it is made", () => {
    const b = t("b", "2026-03-07", "2026-03-09", [{ id: "a", type: "FS", lag: 0 }]);
    const c = t("c", "2026-03-10", "2026-03-12", [{ id: "b", type: "FS", lag: 0 }]);
    expect(wouldLoop([a, b, c], "a", "c")).toBe(true);
    expect(wouldLoop([a, b, c], "c", "a")).toBe(false);
    expect(wouldLoop([a, b, c], "a", "a")).toBe(true);
  });
  it("pushes followers later when a task slips, keeping their length, and never pulls any earlier", () => {
    const slipped = t("a", "2026-03-02", "2026-03-10");
    const b = t("b", "2026-03-07", "2026-03-09", [{ id: "a", type: "FS", lag: 0 }]);
    const c = t("c", "2026-03-10", "2026-03-11", [{ id: "b", type: "FS", lag: 0 }]);
    const d = t("d", "2026-06-01", "2026-06-02", [{ id: "a", type: "FS", lag: 0 }]);
    const r = cascade([slipped, b, c, d]);
    const get = (id: string) => r.tasks.find((x) => x.id === id)!;
    expect([get("b").start, get("b").end]).toEqual(["2026-03-11", "2026-03-13"]);
    expect([get("c").start, get("c").end]).toEqual(["2026-03-14", "2026-03-15"]);
    expect(get("d").start).toBe("2026-06-01");
    expect(r.moved.sort()).toEqual(["b", "c"]);
  });
  it("marks the chain that decides the finish date as critical", () => {
    const a1 = t("a", "2026-03-02", "2026-03-06");
    const b = t("b", "2026-03-07", "2026-03-10", [{ id: "a", type: "FS", lag: 0 }]);
    const side = t("s", "2026-03-02", "2026-03-04");
    const done = t("x", "2026-02-01", "2026-02-02", [], 100);
    expect([...criticalIds([a1, b, side, done])].sort()).toEqual(["a", "b"]);
    expect(criticalIds([done]).size).toBe(0);
  });
  it("lists tasks running in the next two weeks and describes a link in words", () => {
    const l = lookahead([t("late", "2026-05-01", "2026-05-03"), t("now", "2026-03-01", "2026-03-20"), t("old", "2026-01-01", "2026-01-02"), t("soon", "2026-03-10", "2026-03-12")], "2026-03-05");
    expect(l.map((x) => x.id)).toEqual(["now", "soon"]);
    expect(linkText({ id: "a", type: "FS", lag: 2 }, "Pour")).toBe("Finish to start after Pour, +2 days");
    expect(linkText({ id: "a", type: "SS", lag: 0 }, "Pour")).toBe("Start to start after Pour");
  });
});
