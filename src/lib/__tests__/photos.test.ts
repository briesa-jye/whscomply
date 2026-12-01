import { describe, expect, it } from "vitest";
import { seedChemicals, seedDefects, seedDiaries, seedIncidents, seedInspections, seedProjects, type SitePhoto } from "../data";
import type { Attachment } from "../files";
import { collectPhotos } from "../photos";

const att = (id: string, mime = "image/jpeg"): Attachment => ({ id, name: `${id}.jpg`, mime, size: 1000 });
const photo = (id: string, projectId: string, at: string, over: Partial<SitePhoto> = {}): SitePhoto => ({
  id, projectId, file: att(id), tag: "Hazard", location: "Level 2", caption: "", at, by: "Sam Kowalski", ...over,
});

const base = { projects: seedProjects, diaries: [], defects: [], incidents: [], inspections: [], chemicals: [] };

describe("collectPhotos", () => {
  it("lists site photos newest first with their tag, level and who took them", () => {
    const items = collectPhotos({ ...base, sitePhotos: [photo("a", "p-marsh", "2026-12-01T09:00"), photo("b", "p-marsh", "2026-12-02T08:30", { caption: "Edge protection missing" })] });
    expect(items.map((i) => i.file.id)).toEqual(["b", "a"]);
    expect(items[0]).toMatchObject({ source: "Site photos", label: "Edge protection missing", tag: "Hazard", location: "Level 2", by: "Sam Kowalski", sitePhotoId: "b", project: "14 Marsh Ave" });
    expect(items[1].label).toBe("Hazard"); // no caption: the tag stands in
  });

  it("brings in photos attached to records and says where each came from", () => {
    const diary = structuredClone(seedDiaries[0]);
    diary.files = [att("d1")];
    const defect = structuredClone(seedDefects[0]);
    defect.files = [att("f1")];
    const items = collectPhotos({ ...base, sitePhotos: [], diaries: [diary], defects: [defect] });
    expect(new Set(items.map((i) => i.source))).toEqual(new Set(["Diary", "Defects"]));
  });

  it("keeps only pictures in All, but shows documents when a source is chosen", () => {
    const chem = structuredClone(seedChemicals[0]);
    chem.files = [att("sds", "application/pdf")];
    const d = { ...base, sitePhotos: [photo("p", "p-marsh", "2026-12-01T09:00")], chemicals: [chem] };
    expect(collectPhotos(d, "All").map((i) => i.file.id)).toEqual(["p"]);
    expect(collectPhotos(d, "SDS").map((i) => i.file.id)).toEqual(["sds"]);
    expect(collectPhotos(d, "Site photos")).toHaveLength(1);
  });

  it("handles no photos at all", () => {
    expect(collectPhotos({ ...base, sitePhotos: [], incidents: seedIncidents.map((i) => ({ ...i, files: [] })), inspections: seedInspections })).toEqual([]);
  });
});
