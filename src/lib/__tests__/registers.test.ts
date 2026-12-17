import { describe, expect, it } from "vitest";
import type { Action, DiaryEntry, Rfi } from "../data";
import type { PhotoItem } from "../photos";
import { actionsReport, ballInCourt, closeProblem, diaryReport, diaryStats, monthWeeks, rfiAge, rfiLate, rfiReport, searchDiaries, searchPhotos } from "../registers";
import { addLocation, countAt, nodesOf, parseList, remap, removeLocation, renameLocation } from "../locations";

const rfi = (o: Partial<Rfi>) => ({ id: "r", projectId: "p", number: "RFI-001", subject: "s", question: "q", raisedBy: "Sam", to: "Engineer", due: "2026-03-10", status: "Open", answer: "", ...o }) as Rfi;

describe("RFIs", () => {
  it("says whose turn it is", () => {
    expect(ballInCourt(rfi({}))).toEqual({ who: "Engineer", side: "them" });
    expect(ballInCourt(rfi({ status: "Answered" }))).toEqual({ who: "Sam", side: "us" });
    expect(ballInCourt(rfi({ status: "Closed" })).side).toBe("none");
  });
  it("counts days open and days late, and does not guess when the day raised is missing", () => {
    expect(rfiAge(rfi({ raisedOn: "2026-03-01" }), "2026-03-06")).toBe(5);
    expect(rfiAge(rfi({}), "2026-03-06")).toBeNull();
    expect(rfiLate(rfi({ due: "2026-03-10" }), "2026-03-12")).toBe(2);
    expect(rfiLate(rfi({ due: "2026-03-10" }), "2026-03-09")).toBe(0);
    expect(rfiLate(rfi({ due: "2026-03-10", status: "Answered" }), "2026-03-20")).toBe(0);
  });
  it("writes the register with the newest first and a project column across projects", () => {
    const r = rfiReport([rfi({ number: "RFI-001" }), rfi({ number: "RFI-002", raisedOn: "2026-03-01" })], { today: "2026-03-12", scope: "All projects", all: true, project: () => "Harbour St" });
    const t = r.blocks[0];
    expect(t.kind === "table" && t.rows.map((x) => x[0])).toEqual(["RFI-002", "RFI-001"]);
    expect(t.kind === "table" && t.rows[0].at(-1)).toBe("Harbour St");
    expect(t.kind === "table" && t.rows[0][5]).toBe("11");
    expect(t.kind === "table" && t.rows[0][7]).toBe("2 days");
  });
});

describe("actions", () => {
  const a = (o: Partial<Action>) => ({ id: "a", projectId: "p", title: "Fix", source: "Manual", sourceLabel: "", owner: "Sam", due: "2026-03-10", status: "Open", ...o }) as Action;
  it("keeps a photo-required action open until a file is attached", () => {
    expect(closeProblem(a({}))).toBeNull();
    expect(closeProblem(a({ requirePhoto: true }))).toMatch(/photo/i);
    expect(closeProblem(a({ requirePhoto: true, files: [] }))).toMatch(/photo/i);
    expect(closeProblem(a({ requirePhoto: true, files: [{ id: "f", name: "x.jpg", mime: "image/jpeg", size: 1 }] }))).toBeNull();
  });
  it("marks overdue and photo needed in the export", () => {
    const r = actionsReport([a({ requirePhoto: true })], { today: "2026-03-20", scope: "x", all: false, project: () => "" });
    const t = r.blocks[0];
    expect(t.kind === "table" && t.rows[0].slice(-2)).toEqual(["Overdue", "Needed"]);
  });
});

describe("diary export", () => {
  const d = (date: string, o: Partial<DiaryEntry> = {}) => ({ id: date, projectId: "p", date, weather: "Fine", temp: 21, summary: "s", workDone: "w", delays: "", safety: "", workers: ["w1"], author: "Sam", files: [], ...o }) as DiaryEntry;
  it("covers only the dates asked for, oldest first, and counts delays", () => {
    const r = diaryReport([d("2026-03-05", { delays: "Rain" }), d("2026-03-01"), d("2026-04-01")], { from: "2026-03-01", to: "2026-03-31", scope: "x", all: false, project: () => "", workers: [], full: false });
    const t = r.blocks[1];
    expect(t.kind === "table" && t.rows.map((x) => x[0])).toEqual(["1 Mar 2026", "5 Mar 2026"]);
    expect(r.blocks[0].kind === "text" && r.blocks[0].text).toMatch(/2 diary entries, 1 with a delay/);
  });
});

describe("photo search", () => {
  const p = (label: string, o: Partial<PhotoItem> = {}) => ({ key: label, file: { id: label, name: `${label}.jpg`, mime: "image/jpeg", size: 1 }, source: "Site photos", label, date: "", projectId: "p", project: "Harbour St", ...o }) as PhotoItem;
  it("needs every word, in any order, across the caption, tag, place and person", () => {
    const l = [p("Cracked slab", { tag: "Defect", location: "Level 2 › Unit 205" }), p("Scaffold tie", { by: "Ryan" })];
    expect(searchPhotos(l, "slab").length).toBe(1);
    expect(searchPhotos(l, "level 205 defect").length).toBe(1);
    expect(searchPhotos(l, "ryan").length).toBe(1);
    expect(searchPhotos(l, "slab ryan").length).toBe(0);
    expect(searchPhotos(l, "  ").length).toBe(2);
  });
});

describe("locations", () => {
  it("builds a tree with parents above deep places, children under their parent", () => {
    const n = nodesOf(["Level 1", "Level 2 › Unit 205 › Kitchen", "Level 2", "Level 1 › Lobby"]);
    expect(n.map((x) => `${x.depth}:${x.path}`)).toEqual(["0:Level 1", "1:Level 1 › Lobby", "0:Level 2", "1:Level 2 › Unit 205", "2:Level 2 › Unit 205 › Kitchen"]);
  });
  it("adds, refuses duplicates in any case, and refuses empty names", () => {
    const base = ["Level 1"];
    expect(addLocation(base, "Level 1", " Lobby ")).toEqual({ paths: ["Level 1", "Level 1 › Lobby"] });
    expect(addLocation(base, null, "level 1")).toEqual({ error: "level 1 is already there." });
    expect(addLocation(base, null, "  ")).toEqual({ error: "Enter a name." });
    expect(addLocation(base, null, "A › B")).toEqual({ paths: ["Level 1", "A B"] });
  });
  it("renames a place with everything under it, and says how stored text should change", () => {
    const r = renameLocation(["Level 2", "Level 2 › Unit 205"], "Level 2", "Floor 2");
    expect(r).toEqual({ paths: ["Floor 2", "Floor 2 › Unit 205"], from: "Level 2", to: "Floor 2" });
    expect(remap("Level 2 › Unit 205 › Kitchen", "Level 2", "Floor 2")).toBe("Floor 2 › Unit 205 › Kitchen");
    expect(remap("Level 22", "Level 2", "Floor 2")).toBe("Level 22");
  });
  it("removes a place and its insides, and counts records at or below a place", () => {
    expect(removeLocation(["A", "A › B", "C"], "A")).toEqual(["C"]);
    expect(countAt("Level 2", [{ location: "Level 2" }, { location: "Level 2 › Unit 205" }, { location: "Level 22" }, {}])).toBe(2);
  });
  it("reads a pasted list, with indents or arrows meaning inside", () => {
    expect(parseList("Level 1\n  Lobby\n  Plant room\nLevel 2 > Unit 205 > Kitchen\n\n")).toEqual(["Level 1", "Level 1 › Lobby", "Level 1 › Plant room", "Level 2 › Unit 205 › Kitchen"]);
  });
});

describe("diary list", () => {
  const d = (o: Partial<DiaryEntry>) => ({ id: "d", projectId: "p", date: "2026-04-05", weather: "Fine", temp: 21, summary: "Slab poured", workDone: "Level 3 slab", delays: "", safety: "", workers: ["a", "b", "c"], author: "Jake", files: [], ...o }) as DiaryEntry;
  it("counts people and the businesses they work for", () => {
    const ws = [{ id: "a", company: "own" }, { id: "b", company: "own" }, { id: "c", company: "sub1" }];
    expect(diaryStats(d({}), ws)).toEqual({ people: 3, companies: 2 });
    expect(diaryStats(d({ workers: [] }), ws)).toEqual({ people: 0, companies: 0 });
  });
  it("finds diaries by any word in the notes, weather, author or date", () => {
    const l = [d({}), d({ id: "2", summary: "Rain stopped work", workDone: "Site shut", weather: "Rain", author: "Sarah", date: "2026-03-06" })];
    expect(searchDiaries(l, "slab").map((x) => x.id)).toEqual(["d"]);
    expect(searchDiaries(l, "rain sarah").map((x) => x.id)).toEqual(["2"]);
    expect(searchDiaries(l, "6 mar").map((x) => x.id)).toEqual(["2"]);
    expect(searchDiaries(l, "").length).toBe(2);
  });
  it("lays a month out in whole weeks starting Monday", () => {
    const w = monthWeeks(2026, 2); // March 2026 starts on a Sunday
    expect(w[0]).toEqual([null, null, null, null, null, null, "2026-03-01"]);
    expect(w.every((x) => x.length === 7)).toBe(true);
    expect(w.flat().filter(Boolean).length).toBe(31);
  });
});
