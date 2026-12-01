import type { DiaryEntry, Defect, Incident, Inspection, Chemical, Project, SitePhoto } from "./data";
import type { Attachment } from "./files";

/** One picture in the Photos view, wherever in WHSCOMPLY it came from. */
export type PhotoItem = {
  key: string;
  file: Attachment;
  source: "Site photos" | "Diary" | "Defects" | "Incidents" | "Inspections" | "SDS";
  label: string;
  date: string;
  projectId: string;
  project: string;
  tag?: string;
  location?: string;
  by?: string;
  /** set for photos taken with the camera button, which can be deleted here */
  sitePhotoId?: string;
};

export const PHOTO_SOURCES = ["All", "Site photos", "Diary", "Defects", "Incidents", "Inspections", "SDS"] as const;

/** Gathers every photo from the camera button and from records, newest first. Only pictures are kept unless a source is chosen. */
export function collectPhotos(
  d: {
    projects: Project[];
    sitePhotos: SitePhoto[];
    diaries: DiaryEntry[];
    defects: Defect[];
    incidents: Incident[];
    inspections: Inspection[];
    chemicals: Chemical[];
  },
  source: string = "All",
): PhotoItem[] {
  const pname = (id: string) => d.projects.find((p) => p.id === id)?.name ?? "";
  const out: PhotoItem[] = [];
  const add = (i: Omit<PhotoItem, "project" | "key"> & { key?: string }) => out.push({ ...i, key: i.key ?? i.file.id, project: pname(i.projectId) });

  for (const p of d.sitePhotos)
    add({ file: p.file, source: "Site photos", label: p.caption || p.tag, date: p.at, projectId: p.projectId, tag: p.tag, location: p.location, by: p.by, sitePhotoId: p.id });
  for (const x of d.diaries) for (const f of x.files) add({ file: f, source: "Diary", label: x.summary, date: x.date, projectId: x.projectId });
  for (const x of d.defects) for (const f of x.files) add({ file: f, source: "Defects", label: x.title, date: x.raised, projectId: x.projectId });
  for (const x of d.incidents) for (const f of x.files ?? []) add({ file: f, source: "Incidents", label: x.title, date: x.date, projectId: x.projectId });
  for (const x of d.inspections) for (const it of x.items) for (const f of it.files ?? []) add({ file: f, source: "Inspections", label: it.text, date: x.date, projectId: x.projectId });
  for (const x of d.chemicals) for (const f of x.files ?? []) add({ file: f, source: "SDS", label: x.name, date: x.sdsDate ?? "", projectId: x.projectId });

  return out
    .filter((x) => (source === "All" ? x.file.mime.startsWith("image/") : x.source === source))
    .sort((a, b) => b.date.localeCompare(a.date));
}
