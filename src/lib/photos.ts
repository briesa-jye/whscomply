import type { DiaryEntry, Defect, Incident, Inspection, Chemical, Project, SitePhoto, SiteNote, Action, Risk, Talk, Permit, Drill, Rfi, Notice, Plant } from "./data";
import type { Attachment } from "./files";

/** One picture in the Photos view, wherever in WHSCOMPLY it came from. */
export type PhotoItem = {
  key: string;
  file: Attachment;
  source: "Site photos" | "Diary" | "Defects" | "Incidents" | "Inspections" | "SDS" | "Notes" | "Records";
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

export const PHOTO_SOURCES = ["All", "Site photos", "Notes", "Records", "Diary", "Defects", "Incidents", "Inspections", "SDS"] as const;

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
    siteNotes?: SiteNote[];
    actions?: Action[];
    risks?: Risk[];
    talks?: Talk[];
    permits?: Permit[];
    drills?: Drill[];
    rfis?: Rfi[];
    notices?: Notice[];
    plant?: Plant[];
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
  for (const x of d.siteNotes ?? []) for (const f of x.files ?? []) add({ file: f, source: "Notes", label: x.text || "Photo note", date: x.at, projectId: x.projectId, by: x.by });
  const records = (files: Attachment[] | undefined, label: string, date: string, projectId: string) => {
    for (const f of files ?? []) add({ file: f, source: "Records", label, date, projectId });
  };
  for (const x of d.actions ?? []) records(x.files, x.title, x.due, x.projectId);
  for (const x of d.risks ?? []) records(x.files, x.hazard, x.review, x.projectId);
  for (const x of d.talks ?? []) records(x.files, x.topic, x.date, x.projectId);
  for (const x of d.permits ?? []) records(x.files, x.title, x.from, x.projectId);
  for (const x of d.drills ?? []) records(x.files, x.kind, x.date, x.projectId);
  for (const x of d.rfis ?? []) records([...(x.files ?? []), ...(x.answerFiles ?? [])], `${x.number} ${x.subject}`, x.due, x.projectId);
  for (const x of d.notices ?? []) records(x.files, x.title, x.date, x.projectId);
  for (const x of d.plant ?? []) {
    for (const p of x.prestarts ?? []) records(p.files, `Pre-start: ${x.name}`, p.at.replace(" ", "T"), x.projectId);
    for (const c of x.careFiles ?? []) records(c.files, `${c.kind === "service" ? "Service" : "Maintenance"}: ${x.name}`, c.at, x.projectId);
  }

  return out
    .filter((x) => (source === "All" ? x.file.mime.startsWith("image/") : x.source === source))
    .sort((a, b) => b.date.localeCompare(a.date));
}
