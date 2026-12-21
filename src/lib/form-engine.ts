/**
 * One engine for every form a builder makes: forms, inspections, pre-starts, toolbox talks and meetings.
 * Pure functions over plain records, so a server can run them unchanged later.
 *
 * A form definition is a superset of the three older shapes (FormTemplate, MeetingTemplate and the
 * hard-coded inspection lists). The converters at the bottom read the old shapes into this one and
 * write them back, so nothing is lost while the screens move across.
 */

import type { FormAnswer, FormField as LegacyField, FormSection as LegacySection, FormTemplate, InspResult, Inspection, MeetingKind, MeetingTemplate, Talk, TemplateSection } from "./data";
import { fmtDate } from "./format";
import type { Report } from "./reports";

/* ---------- types ---------- */

/** How a form behaves when it is filled in. */
export type FormPurpose = "form" | "inspection" | "prestart" | "toolbox" | "meeting";

export const PURPOSES: { id: FormPurpose; label: string; /** workers sign on when it is held */ signsOn: boolean }[] = [
  { id: "form", label: "Form", signsOn: false },
  { id: "inspection", label: "Inspection", signsOn: false },
  { id: "prestart", label: "Pre-start meeting", signsOn: true },
  { id: "toolbox", label: "Toolbox talk", signsOn: true },
  { id: "meeting", label: "Meeting", signsOn: true },
];

export const purposeLabel = (p: FormPurpose) => PURPOSES.find((x) => x.id === p)?.label ?? p;
export const signsOn = (p: FormPurpose) => PURPOSES.find((x) => x.id === p)?.signsOn ?? false;

export type FieldType =
  | "passfail"
  | "yesno"
  | "tick"
  | "text"
  | "number"
  | "date"
  | "time"
  | "choice"
  | "multichoice"
  | "photo"
  | "signature"
  /** read-only text: a heading or an instruction. It takes no answer. */
  | "heading"
  /** rows of columns, such as a hazard and control table */
  | "table";

export const FIELD_TYPE_LIST: { id: FieldType; label: string }[] = [
  { id: "passfail", label: "Pass, fail or N/A" },
  { id: "yesno", label: "Yes, no or N/A" },
  { id: "tick", label: "Tick box" },
  { id: "text", label: "Written answer" },
  { id: "number", label: "Number" },
  { id: "date", label: "Date" },
  { id: "time", label: "Time" },
  { id: "choice", label: "Pick one from a list" },
  { id: "multichoice", label: "Pick several from a list" },
  { id: "photo", label: "Photo" },
  { id: "signature", label: "Signature" },
  { id: "heading", label: "Heading or instruction" },
  { id: "table", label: "Table with rows" },
];

export const fieldTypeLabel = (t: FieldType) => FIELD_TYPE_LIST.find((x) => x.id === t)?.label ?? t;

export type ColumnType = "text" | "number" | "date" | "choice" | "yesno";

export type TableColumn = {
  id: string;
  label: string;
  type: ColumnType;
  required?: boolean;
  options?: string[];
};

/** Show a field only when an earlier field has this answer. One level, no scripting. */
export type ShowIf = { fieldId: string; equals: string };

export type FormField = {
  id: string;
  label: string;
  type: FieldType;
  required: boolean;
  /** the answers offered by a choice or multi-choice field */
  options?: string[];
  /** on a pass or fail field: a failed answer needs a photo */
  photoOnFail?: boolean;
  /** a note box under the answer. Left out means yes for pass or fail, otherwise no. */
  allowNote?: boolean;
  showIf?: ShowIf;
  /** number fields */
  unit?: string;
  min?: number;
  max?: number;
  /** table fields */
  columns?: TableColumn[];
  /** the body text of a heading or instruction, or a hint under a question */
  help?: string;
};

export type FormSection = { id: string; title: string; fields: FormField[] };

export type FormState = "draft" | "published" | "archived";

/** Where a form came from, shown on it so people know if it was machine-read. */
export type FormSource =
  | { kind: "built" }
  | { kind: "template"; name: string }
  | { kind: "ai-import"; fileName?: string; importedAt?: string };

export type FormDefinition = {
  id: string;
  name: string;
  purpose: FormPurpose;
  /** a grouping for the list, such as "Plant" or "Concrete" */
  category: string;
  description: string;
  status: FormState;
  /** 0 while it has never been published, then 1, 2 and so on, one per published change */
  version: number;
  source: FormSource;
  sections: FormSection[];
  /** the kind of meeting, for the meeting purposes (kept so older records line up) */
  meetingKind?: MeetingKind;
  /** offered first when starting this purpose */
  isDefault?: boolean;
};

/** An answer. Older answers are the same shape without values and rows. */
export type Answer = FormAnswer & {
  /** pick several */
  values?: string[];
  /** a table: one record per row, column id to text */
  rows?: Record<string, string>[];
};

export type Answers = Record<string, Answer>;

/** The form as it was when a run began, kept with the run so editing a form never rewrites history. */
export type FormSnapshot = {
  definitionId: string;
  version: number;
  name: string;
  purpose: FormPurpose;
  sections: FormSection[];
};

/* ---------- reading a form ---------- */

export const allFields = (sections: FormSection[]): FormField[] => sections.flatMap((s) => s.fields);

/** A field takes an answer unless it is only text on the page. */
export const takesAnswer = (f: FormField) => f.type !== "heading";

export const noteAllowed = (f: FormField) => f.allowNote ?? f.type === "passfail";

const present = (a?: Answer) => {
  if (!a) return "";
  return a.value ?? "";
};

/** True when the field's "show only if" condition holds, or it has none. A field hidden by a hidden field stays hidden. */
export function isVisible(f: FormField, byId: Map<string, FormField>, answers: Answers, seen: Set<string> = new Set()): boolean {
  if (!f.showIf) return true;
  if (seen.has(f.id)) return false;
  seen.add(f.id);
  const ctl = byId.get(f.showIf.fieldId);
  if (!ctl) return false;
  if (!isVisible(ctl, byId, answers, seen)) return false;
  const a = answers[ctl.id];
  if (ctl.type === "multichoice") return !!a?.values?.includes(f.showIf.equals);
  return present(a) === f.showIf.equals;
}

/** The fields that apply for these answers, in order. */
export function visibleFields(sections: FormSection[], answers: Answers): FormField[] {
  const all = allFields(sections);
  const byId = new Map(all.map((f) => [f.id, f]));
  return all.filter((f) => isVisible(f, byId, answers));
}

const isNumber = (v: string) => v.trim() !== "" && Number.isFinite(Number(v));

const filled = (f: FormField, a?: Answer) => {
  if (!a) return false;
  if (f.type === "photo") return !!a.files?.length;
  if (f.type === "signature") return !!a.signature;
  if (f.type === "tick") return a.value === "yes";
  if (f.type === "multichoice") return !!a.values?.length;
  if (f.type === "table") return !!a.rows?.some((r) => Object.values(r).some((v) => v.trim() !== ""));
  return (a.value ?? "").trim() !== "";
};

export type RunProblem = { id: string; message: string };

/**
 * What stops a form being completed: a required field with no answer, a number outside its range,
 * an answer that is not on the list, a table row missing a required cell, or a failed item with no
 * photo where one is needed. Fields hidden by "show only if" are not asked.
 */
export function runProblems(sections: FormSection[], answers: Answers): RunProblem[] {
  const out: RunProblem[] = [];
  for (const f of visibleFields(sections, answers)) {
    if (!takesAnswer(f)) continue;
    const a = answers[f.id];
    if (f.required && !filled(f, a)) {
      out.push({ id: f.id, message: `${f.label}: needs an answer.` });
      continue;
    }
    if (f.type === "passfail" && f.photoOnFail && a?.value === "fail" && !a.files?.length) {
      out.push({ id: f.id, message: `${f.label}: add a photo of the fail.` });
    }
    if (f.type === "number" && a && (a.value ?? "").trim() !== "") {
      const v = a.value;
      if (!isNumber(v)) out.push({ id: f.id, message: `${f.label}: enter a number.` });
      else if (f.min !== undefined && Number(v) < f.min) out.push({ id: f.id, message: `${f.label}: must be at least ${f.min}${f.unit ? ` ${f.unit}` : ""}.` });
      else if (f.max !== undefined && Number(v) > f.max) out.push({ id: f.id, message: `${f.label}: must be no more than ${f.max}${f.unit ? ` ${f.unit}` : ""}.` });
    }
    if (f.type === "choice" && f.options?.length && a?.value && !f.options.includes(a.value)) {
      out.push({ id: f.id, message: `${f.label}: pick one of the listed answers.` });
    }
    if (f.type === "multichoice" && f.options?.length && a?.values?.some((v) => !f.options!.includes(v))) {
      out.push({ id: f.id, message: `${f.label}: pick from the listed answers.` });
    }
    if (f.type === "table" && a?.rows) {
      a.rows.forEach((r, i) => {
        if (!Object.values(r).some((v) => v.trim() !== "")) return;
        for (const c of f.columns ?? []) {
          const v = (r[c.id] ?? "").trim();
          if (c.required && v === "") out.push({ id: f.id, message: `${f.label}, row ${i + 1}: ${c.label} needs an answer.` });
          else if (c.type === "number" && v !== "" && !isNumber(v)) out.push({ id: f.id, message: `${f.label}, row ${i + 1}: ${c.label} must be a number.` });
        }
      });
    }
  }
  return out;
}

/** The pass or fail items that were failed. */
export function failedFields(sections: FormSection[], answers: Answers): FormField[] {
  return visibleFields(sections, answers).filter((f) => f.type === "passfail" && answers[f.id]?.value === "fail");
}

export function runSummary(sections: FormSection[], answers: Answers) {
  const checks = visibleFields(sections, answers).filter((f) => f.type === "passfail");
  const n = (v: string) => checks.filter((f) => answers[f.id]?.value === v).length;
  return { checks: checks.length, pass: n("pass"), fail: n("fail"), na: n("na") };
}

/** One field as words, for a report. Tables are reported as their own table, so give nothing here. */
export function answerText(f: FormField, a?: Answer): string {
  if (!a) return "";
  if (f.type === "signature") return a.signature ? "Signed" : "";
  if (f.type === "photo") return a.files?.length ? `${a.files.length} photo${a.files.length === 1 ? "" : "s"}` : "";
  if (f.type === "tick") return a.value === "yes" ? "Ticked" : "";
  if (f.type === "date" && a.value) return fmtDate(a.value);
  if (f.type === "passfail") return ({ pass: "Pass", fail: "Fail", na: "N/A" } as Record<string, string>)[a.value] ?? "";
  if (f.type === "yesno") return ({ yes: "Yes", no: "No", na: "N/A" } as Record<string, string>)[a.value] ?? "";
  if (f.type === "multichoice") return a.values?.join(", ") ?? "";
  if (f.type === "table") return a.rows?.length ? `${a.rows.length} row${a.rows.length === 1 ? "" : "s"}` : "";
  if (f.type === "number" && a.value && f.unit) return `${a.value} ${f.unit}`;
  return a.value ?? "";
}

export type ReportRun = {
  title: string;
  /** the name of the form */
  name: string;
  location?: string;
  date: string;
  by: string;
  sections: FormSection[];
  answers: Answers;
  /** how many failed items were raised as actions */
  raised?: number;
};

export function runReport(run: ReportRun, project: string): Report {
  const sum = runSummary(run.sections, run.answers);
  const shown = new Set(visibleFields(run.sections, run.answers).map((f) => f.id));
  const blocks: Report["blocks"] = [];
  if (sum.checks) {
    blocks.push({ kind: "text", text: `${sum.pass} passed, ${sum.fail} failed, ${sum.na} not applicable.${run.raised ? ` ${run.raised} action${run.raised === 1 ? "" : "s"} raised.` : ""}` });
  }
  for (const s of run.sections) {
    const fields = s.fields.filter((f) => shown.has(f.id));
    const simple = fields.filter((f) => f.type !== "table" && f.type !== "heading");
    blocks.push({
      kind: "table",
      heading: s.title,
      columns: ["Item", "Answer", "Note"],
      rows: simple.map((f) => [f.label, answerText(f, run.answers[f.id]), run.answers[f.id]?.note ?? ""]),
    });
    for (const f of fields.filter((x) => x.type === "table")) {
      const cols = f.columns ?? [];
      const rows = (run.answers[f.id]?.rows ?? []).filter((r) => Object.values(r).some((v) => v.trim() !== ""));
      blocks.push({ kind: "table", heading: `${s.title}: ${f.label}`, columns: cols.map((c) => c.label), rows: rows.map((r) => cols.map((c) => r[c.id] ?? "")) });
    }
  }
  return {
    title: run.title || run.name,
    subtitle: `${run.name}. ${project}${run.location ? `, ${run.location}` : ""}. ${fmtDate(run.date)} by ${run.by}`,
    blocks,
  };
}

/* ---------- building and publishing ---------- */

/** What is wrong with a definition. A form with any of these cannot be published. */
export function definitionProblems(d: FormDefinition): string[] {
  const out: string[] = [];
  if (!d.name.trim()) out.push("Give the form a name.");
  const fields = allFields(d.sections);
  if (!fields.some(takesAnswer)) out.push("Add at least one question.");
  if (d.purpose === "inspection" && !fields.some((f) => f.type === "passfail")) out.push("An inspection needs at least one pass or fail question, so a failed item can raise a corrective action.");
  if (d.sections.some((s) => !s.title.trim())) out.push("Give every section a title.");
  const seen = new Set<string>();
  const earlier = new Set<string>();
  const dup = new Set<string>();
  for (const f of fields) {
    if (seen.has(f.id)) dup.add(f.id);
    seen.add(f.id);
  }
  for (const f of fields) {
    const name = f.label.trim() || "A question";
    if (!f.label.trim()) out.push("Every question needs wording.");
    if (dup.has(f.id)) out.push(`${name}: its id is used twice.`);
    if ((f.type === "choice" || f.type === "multichoice") && (f.options ?? []).filter((o) => o.trim()).length < 2) out.push(`${name}: give at least two answers to pick from.`);
    if (f.type === "table") {
      if (!f.columns?.length) out.push(`${name}: add at least one column.`);
      else {
        if (new Set(f.columns.map((c) => c.id)).size !== f.columns.length) out.push(`${name}: a column id is used twice.`);
        for (const c of f.columns) {
          if (!c.label.trim()) out.push(`${name}: every column needs a heading.`);
          if (c.type === "choice" && (c.options ?? []).filter((o) => o.trim()).length < 2) out.push(`${name}: column ${c.label || "(no heading)"} needs at least two answers to pick from.`);
        }
      }
    }
    if (f.type === "number" && f.min !== undefined && f.max !== undefined && f.min > f.max) out.push(`${name}: the lowest number is above the highest.`);
    if (f.type === "heading" && f.required) out.push(`${name}: a heading cannot be required.`);
    if (f.showIf) {
      if (!earlier.has(f.showIf.fieldId)) out.push(`${name}: it can only depend on a question above it.`);
      else {
        const ctl = fields.find((x) => x.id === f.showIf!.fieldId);
        if (ctl && !["passfail", "yesno", "tick", "choice", "multichoice"].includes(ctl.type)) out.push(`${name}: it can only depend on a pick-from-a-list, yes or no, pass or fail, or tick question.`);
      }
    }
    earlier.add(f.id);
  }
  return out;
}

const sameContent = (a: FormDefinition, b: FormDefinition) =>
  JSON.stringify([a.name, a.purpose, a.category, a.description, a.meetingKind ?? null, a.sections]) === JSON.stringify([b.name, b.purpose, b.category, b.description, b.meetingKind ?? null, b.sections]);

export type PublishResult = { ok: true; def: FormDefinition } | { ok: false; problems: string[] };

/**
 * Make a draft usable. A first publish is version 1. Publishing a changed copy of a published form
 * is the next version, and publishing with no change keeps the version it had.
 * `previous` is the published form this draft was copied from, if any.
 */
export function publish(draft: FormDefinition, previous?: FormDefinition): PublishResult {
  const problems = definitionProblems(draft);
  if (problems.length) return { ok: false, problems };
  if (previous && previous.status === "published" && sameContent(previous, draft)) return { ok: true, def: previous };
  return { ok: true, def: { ...draft, status: "published", version: (previous?.version ?? draft.version) + 1 } };
}

/** A working copy of a form to edit. The published form stays in use until the copy is published. */
export const draftOf = (d: FormDefinition): FormDefinition => ({ ...d, status: "draft", sections: d.sections.map((s) => ({ ...s, fields: s.fields.map((f) => ({ ...f })) })) });

export const archive = (d: FormDefinition): FormDefinition => ({ ...d, status: "archived" });

/** Bring an archived form back as published, at the version it had. */
export const unarchive = (d: FormDefinition): FormDefinition => (d.status === "archived" ? { ...d, status: "published" } : d);

/** Only a published form can be started. */
export const isUsable = (d: FormDefinition) => d.status === "published";

export const snapshotOf = (d: FormDefinition): FormSnapshot => ({
  definitionId: d.id,
  version: d.version,
  name: d.name,
  purpose: d.purpose,
  sections: JSON.parse(JSON.stringify(d.sections)) as FormSection[],
});

/* ---------- converting the older shapes ---------- */

export const KIND_PURPOSE: Record<MeetingKind, FormPurpose> = {
  "Toolbox talk": "toolbox",
  "Pre-start meeting": "prestart",
  "WHS committee": "meeting",
  "Coordination meeting": "meeting",
};

export const PURPOSE_KIND: Record<FormPurpose, MeetingKind> = {
  form: "WHS committee",
  inspection: "WHS committee",
  prestart: "Pre-start meeting",
  toolbox: "Toolbox talk",
  meeting: "WHS committee",
};

const LEGACY_FORM_TYPES: FieldType[] = ["passfail", "yesno", "tick", "text", "number", "date", "choice", "photo", "signature"];
const LEGACY_MEETING_TYPES: FieldType[] = ["tick", "yesno", "text", "number"];

const plain = <T extends object>(o: T): T => ({ ...o });

/** A form from the Forms module. */
export function fromFormTemplate(t: FormTemplate): FormDefinition {
  return {
    id: t.id,
    name: t.name,
    purpose: "form",
    category: t.category,
    description: t.description,
    status: "published",
    version: 1,
    source: { kind: "built" },
    sections: t.sections.map((s) => ({ id: s.id, title: s.title, fields: s.fields.map((f) => plain<FormField>(f)) })),
  };
}

export type Converted<T> = {
  template: T;
  /** questions or settings the older shape cannot hold, so a caller can warn before going back */
  lost: string[];
};

function lostFor(d: FormDefinition, types: FieldType[], extra: (f: FormField) => string[] = () => []): string[] {
  const lost: string[] = [];
  for (const f of allFields(d.sections)) {
    if (!types.includes(f.type)) lost.push(`${f.label}: ${fieldTypeLabel(f.type)} is not available there.`);
    else {
      if (f.showIf) lost.push(`${f.label}: "show only if" is not available there.`);
      lost.push(...extra(f));
    }
  }
  return lost;
}

/** Back to the Forms module shape. */
export function toFormTemplate(d: FormDefinition): Converted<FormTemplate> {
  const keep = (f: FormField) => LEGACY_FORM_TYPES.includes(f.type);
  const sections: LegacySection[] = d.sections.map((s) => ({
    id: s.id,
    title: s.title,
    fields: s.fields.filter(keep).map((f) => {
      const out: LegacyField = { id: f.id, label: f.label, type: f.type as LegacyField["type"], required: f.required };
      if (f.options) out.options = [...f.options];
      if (f.photoOnFail !== undefined) out.photoOnFail = f.photoOnFail;
      return out;
    }),
  }));
  return {
    template: { id: d.id, name: d.name, category: d.category, description: d.description, sections },
    lost: lostFor(d, LEGACY_FORM_TYPES, (f) => (f.min !== undefined || f.max !== undefined || f.unit ? [`${f.label}: number range and unit are not available there.`] : [])),
  };
}

const talkSections = (sections: TemplateSection[]): FormSection[] =>
  sections.map((s) => ({ id: s.id, title: s.title, fields: s.items.map((i) => ({ id: i.id, label: i.label, type: i.type, required: i.required })) }));

/** A template for pre-starts, toolbox talks or meetings. Workers signing on is the purpose, not a question. */
export function fromMeetingTemplate(t: MeetingTemplate): FormDefinition {
  return {
    id: t.id,
    name: t.name,
    purpose: KIND_PURPOSE[t.kind],
    category: t.kind,
    description: "",
    status: "published",
    version: 1,
    source: { kind: "built" },
    meetingKind: t.kind,
    isDefault: t.isDefault,
    sections: talkSections(t.sections),
  };
}

/** Back to the meeting template shape. */
export function toMeetingTemplate(d: FormDefinition): Converted<MeetingTemplate> {
  const keep = (f: FormField) => LEGACY_MEETING_TYPES.includes(f.type);
  return {
    template: {
      id: d.id,
      kind: d.meetingKind ?? PURPOSE_KIND[d.purpose],
      name: d.name,
      isDefault: d.isDefault ?? false,
      sections: d.sections.map((s) => ({
        id: s.id,
        title: s.title,
        items: s.fields.filter(keep).map((f) => ({ id: f.id, label: f.label, type: f.type as "tick" | "yesno" | "text" | "number", required: f.required })),
      })),
    },
    lost: lostFor(d, LEGACY_MEETING_TYPES, (f) => (f.photoOnFail ? [`${f.label}: photo on fail is not available there.`] : [])),
  };
}

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** One of the built-in inspection lists. Every item is pass, fail or N/A. */
export function fromInspectionList(name: string, items: string[]): FormDefinition {
  const id = `insp-${slug(name)}`;
  return {
    id,
    name,
    purpose: "inspection",
    category: "Inspection",
    description: "",
    status: "published",
    version: 1,
    source: { kind: "built" },
    sections: [{ id: `${id}-items`, title: "Items", fields: items.map((label, i) => ({ id: `q${i + 1}`, label, type: "passfail" as const, required: true })) }],
  };
}

/** Back to a plain list of items. Only the pass or fail items can be kept. */
export function toInspectionList(d: FormDefinition): Converted<string[]> {
  return {
    template: allFields(d.sections).filter((f) => f.type === "passfail").map((f) => f.label),
    lost: lostFor(d, ["passfail"]),
  };
}

/** The form an old inspection record was filled in on, built from the record itself. */
export function snapshotFromInspection(insp: Pick<Inspection, "kind" | "items">): FormSnapshot {
  return {
    definitionId: `insp-${slug(insp.kind)}`,
    version: 1,
    name: insp.kind,
    purpose: "inspection",
    sections: [{ id: "items", title: "Items", fields: insp.items.map((i) => ({ id: i.id, label: i.text, type: "passfail" as const, required: true })) }],
  };
}

/** An inspection's results as answers. Items with no result yet have no answer. */
export function answersFromInspection(items: Inspection["items"]): Answers {
  const out: Answers = {};
  for (const i of items) {
    if (!i.result) continue;
    const a: Answer = { value: i.result };
    if (i.note) a.note = i.note;
    if (i.files?.length) a.files = i.files;
    out[i.id] = a;
  }
  return out;
}

/** Answers back onto the inspection items of a snapshot. */
export function inspectionItemsFromAnswers(snap: FormSnapshot, answers: Answers): Inspection["items"] {
  return allFields(snap.sections)
    .filter((f) => f.type === "passfail")
    .map((f) => {
      const a = answers[f.id];
      const item: Inspection["items"][number] = { id: f.id, text: f.label, result: (a?.value as InspResult) || null, note: a?.note ?? "" };
      if (a?.files?.length) item.files = a.files;
      return item;
    });
}

/** The form an old meeting was held on, from the template copy it kept. */
export function snapshotFromTalk(args: { templateId?: string; templateName?: string; kind?: MeetingKind; snapshot: TemplateSection[] }): FormSnapshot {
  const kind = args.kind ?? "Toolbox talk";
  return { definitionId: args.templateId ?? "", version: 1, name: args.templateName ?? kind, purpose: KIND_PURPOSE[kind], sections: talkSections(args.snapshot) };
}

/** A meeting's answers: a ticked item is "done" there and "yes" here. Empty answers mean not answered. */
export function answersFromTalk(snapshot: TemplateSection[], answers: Record<string, string>): Answers {
  const out: Answers = {};
  for (const s of snapshot)
    for (const i of s.items) {
      const v = answers[i.id];
      if (!v) continue;
      out[i.id] = { value: i.type === "tick" ? (v === "done" ? "yes" : "") : v };
      if (!out[i.id].value) delete out[i.id];
    }
  return out;
}

/** Answers back into the meeting shape. */
export function talkAnswersFromEngine(snapshot: TemplateSection[], answers: Answers): Record<string, string> {
  const out: Record<string, string> = {};
  for (const s of snapshot)
    for (const i of s.items) {
      const v = answers[i.id]?.value;
      if (!v) continue;
      out[i.id] = i.type === "tick" ? (v === "yes" ? "done" : "") : v;
      if (!out[i.id]) delete out[i.id];
    }
  return out;
}

/* ---------- meetings ---------- */

/** The purpose a kind of meeting has. */
export const purposeForKind = (k: MeetingKind): FormPurpose => KIND_PURPOSE[k];

/** True for the purposes where workers sign on: pre-starts, toolbox talks and meetings. */
export const isMeetingPurpose = (p: FormPurpose) => signsOn(p);

/** The form a meeting was held on, and what was answered, whether the meeting is old or new. */
export function talkForm(t: Pick<Talk, "templateId" | "templateName" | "kind" | "snapshot" | "answers" | "formSnapshot" | "formAnswers">): { snapshot: FormSnapshot; answers: Answers } {
  if (t.formSnapshot) return { snapshot: t.formSnapshot, answers: t.formAnswers ?? {} };
  const legacy = t.snapshot ?? [];
  return { snapshot: snapshotFromTalk({ templateId: t.templateId, templateName: t.templateName, kind: t.kind, snapshot: legacy }), answers: answersFromTalk(legacy, t.answers ?? {}) };
}

/**
 * What to write on a meeting when its answers change. The new copy of the form and answers are kept, and the older
 * string answers are kept in step for the questions the older shape can hold, so the change can be rolled back.
 */
export function talkAnswerPatch(t: Pick<Talk, "templateId" | "templateName" | "kind" | "snapshot" | "answers" | "formSnapshot" | "formAnswers">, answers: Answers): Pick<Talk, "formSnapshot" | "formAnswers" | "answers"> {
  const { snapshot } = talkForm(t);
  return { formSnapshot: snapshot, formAnswers: answers, answers: talkAnswersFromEngine(t.snapshot ?? [], answers) };
}

/* ---------- inspections ---------- */

type InspForm = Pick<Inspection, "kind" | "items" | "formSnapshot" | "formAnswers">;

/** The checklist an inspection was done on and what was answered, whether the inspection is old or new. */
export function inspectionForm(i: InspForm): { snapshot: FormSnapshot; answers: Answers } {
  if (i.formSnapshot) return { snapshot: i.formSnapshot, answers: i.formAnswers ?? {} };
  return { snapshot: snapshotFromInspection(i), answers: answersFromInspection(i.items) };
}

/**
 * What to write on an inspection when its answers change: the checklist copy and answers, and the older items
 * (pass, fail or N/A questions only) kept in step, because reports, photos, search and the dashboard read them.
 */
export function inspectionAnswerPatch(i: InspForm, answers: Answers): Pick<Inspection, "formSnapshot" | "formAnswers" | "items"> {
  const { snapshot } = inspectionForm(i);
  return { formSnapshot: snapshot, formAnswers: answers, items: inspectionItemsFromAnswers(snapshot, answers) };
}

/** The visible pass or fail questions that are failed now and were not before. Each one raises a corrective action. */
export function newlyFailed(snap: FormSnapshot, before: Answers, after: Answers): FormField[] {
  return visibleFields(snap.sections, after).filter((f) => f.type === "passfail" && after[f.id]?.value === "fail" && before[f.id]?.value !== "fail");
}
