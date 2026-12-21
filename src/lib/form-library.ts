/**
 * Helpers the form builder and the store use on top of the form engine: starting a form, editing one
 * safely, the starter library, and moving between the stored list and the older Forms list.
 * Pure functions, so they are tested without a screen.
 */

import { INSPECTION_TEMPLATES, type FormTemplate, type MeetingKind, type MeetingTemplate } from "./data";
import {
  allFields,
  fromFormTemplate,
  fromInspectionList,
  fromMeetingTemplate,
  isMeetingPurpose,
  purposeForKind,
  toFormTemplate,
  toInspectionList,
  toMeetingTemplate,
  type FieldType,
  type FormDefinition,
  type FormField,
  type FormPurpose,
  type FormSection,
  type TableColumn,
} from "./form-engine";

export type IdMaker = () => string;

/** A short random id for a question, section or column. */
export const newId: IdMaker = () => Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-3);

/* ---------- starting a form ---------- */

export const FORM_CATEGORIES = ["Safety", "Quality", "Environment", "Plant", "General"];

export function blankField(type: FieldType = "passfail", id: string = newId()): FormField {
  return changeType({ id, label: "", type: "text", required: true }, type);
}

/** A new, unsaved form with one section and one empty question. */
export function newDraft(purpose: FormPurpose = "form", id: string = newId(), makeId: IdMaker = newId): FormDefinition {
  return {
    id,
    name: "",
    purpose,
    category: FORM_CATEGORIES[0],
    description: "",
    status: "draft",
    version: 0,
    source: { kind: "built" },
    sections: [{ id: makeId(), title: "Checks", fields: [blankField("passfail", makeId())] }],
  };
}

const DEFAULT_COLUMNS = (makeId: IdMaker): TableColumn[] => [
  { id: makeId(), label: "", type: "text", required: true },
  { id: makeId(), label: "", type: "text" },
];

/** Switch a question to another kind of answer, dropping settings that only belong to the old kind. */
export function changeType(f: FormField, type: FieldType, makeId: IdMaker = newId): FormField {
  const out: FormField = { id: f.id, label: f.label, type, required: type === "heading" ? false : f.required };
  if (f.showIf) out.showIf = f.showIf;
  if (f.help) out.help = f.help;
  if (f.allowNote !== undefined && (type === "passfail" || type === "yesno" || f.allowNote)) out.allowNote = f.allowNote;
  if (type === "choice" || type === "multichoice") out.options = f.options ?? [];
  if (type === "passfail" && f.photoOnFail !== undefined) out.photoOnFail = f.photoOnFail;
  if (type === "number") {
    if (f.unit) out.unit = f.unit;
    if (f.min !== undefined) out.min = f.min;
    if (f.max !== undefined) out.max = f.max;
  }
  if (type === "table") out.columns = f.columns ?? DEFAULT_COLUMNS(makeId);
  return out;
}

/** Move an item up or down a list. Returns the same list when it cannot move. */
export function moveItem<T>(list: T[], index: number, by: -1 | 1): T[] {
  const to = index + by;
  if (index < 0 || index >= list.length || to < 0 || to >= list.length) return list;
  const out = [...list];
  [out[index], out[to]] = [out[to], out[index]];
  return out;
}

/** The questions that show only if this one has a certain answer. */
export const dependentsOf = (sections: FormSection[], id: string): FormField[] => allFields(sections).filter((f) => f.showIf?.fieldId === id);

/** Take a question out. Anything that showed only if it had an answer now always shows. */
export function removeField(sections: FormSection[], id: string): FormSection[] {
  return sections.map((s) => ({
    ...s,
    fields: s.fields
      .filter((f) => f.id !== id)
      .map((f) => {
        if (f.showIf?.fieldId !== id) return f;
        const rest = { ...f };
        delete rest.showIf;
        return rest;
      }),
  }));
}

/** The answers a "show only if" can test, for the question with this id. */
export function testableAnswers(f: FormField): { value: string; label: string }[] {
  switch (f.type) {
    case "passfail":
      return [{ value: "pass", label: "Pass" }, { value: "fail", label: "Fail" }, { value: "na", label: "N/A" }];
    case "yesno":
      return [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }, { value: "na", label: "N/A" }];
    case "tick":
      return [{ value: "yes", label: "Ticked" }];
    case "choice":
    case "multichoice":
      return (f.options ?? []).filter((o) => o.trim()).map((o) => ({ value: o, label: o }));
    default:
      return [];
  }
}

/** The questions above this one that it could depend on. */
export function showIfChoices(sections: FormSection[], id: string): FormField[] {
  const out: FormField[] = [];
  for (const f of allFields(sections)) {
    if (f.id === id) break;
    if (testableAnswers(f).length || f.type === "choice" || f.type === "multichoice") out.push(f);
  }
  return out;
}

/** Tidy a form before it is saved: trim words, drop questions with no wording and sections left empty. */
export function tidy(d: FormDefinition): FormDefinition {
  const trim = (list?: string[]) => (list ?? []).map((o) => o.trim()).filter(Boolean);
  const dead = new Set<string>();
  const sections = d.sections
    .map((s) => ({
      ...s,
      title: s.title.trim() || "Checks",
      fields: s.fields.filter((f) => {
        const keep = f.label.trim() !== "";
        if (!keep) dead.add(f.id);
        return keep;
      }),
    }))
    .filter((s) => s.fields.length);
  const fields = (list: FormField[]) =>
    list.map((f) => {
      const out: FormField = { ...f, label: f.label.trim() };
      if (f.options) out.options = trim(f.options);
      if (f.help !== undefined) {
        if (f.help.trim()) out.help = f.help.trim();
        else delete out.help;
      }
      if (f.unit !== undefined) {
        if (f.unit.trim()) out.unit = f.unit.trim();
        else delete out.unit;
      }
      if (f.columns) out.columns = f.columns.map((c) => ({ ...c, label: c.label.trim(), ...(c.options ? { options: trim(c.options) } : {}) }));
      if (f.showIf && dead.has(f.showIf.fieldId)) delete out.showIf;
      return out;
    });
  return { ...d, name: d.name.trim(), description: d.description.trim(), sections: sections.map((s) => ({ ...s, fields: fields(s.fields) })) };
}

/**
 * A copy with new ids throughout, for copying a form or starting from the library.
 * "Show only if" is pointed at the copied questions.
 */
export function cloneDefinition(d: FormDefinition, makeId: IdMaker = newId): FormDefinition {
  const map = new Map<string, string>();
  for (const f of allFields(d.sections)) map.set(f.id, makeId());
  return {
    ...d,
    id: makeId(),
    sections: d.sections.map((s) => ({
      id: makeId(),
      title: s.title,
      fields: s.fields.map((f) => {
        const out: FormField = { ...f, id: map.get(f.id)!, ...(f.options ? { options: [...f.options] } : {}), ...(f.columns ? { columns: f.columns.map((c) => ({ ...c, ...(c.options ? { options: [...c.options] } : {}) })) } : {}) };
        if (f.showIf) out.showIf = { fieldId: map.get(f.showIf.fieldId) ?? f.showIf.fieldId, equals: f.showIf.equals };
        return out;
      }),
    })),
  };
}

/** A copy to work on: a draft, version 0, with a new id, that says it is a copy. */
export function copyOf(d: FormDefinition, makeId: IdMaker = newId): FormDefinition {
  return { ...cloneDefinition(d, makeId), name: `${d.name} (copy)`, status: "draft", version: 0, source: { kind: "built" }, isDefault: false };
}

/* ---------- the starter library ---------- */

export type Starter = {
  id: string;
  name: string;
  description: string;
  purpose: FormPurpose;
  definition: FormDefinition;
};

const tableStarter = (id: string, name: string, description: string, sectionTitle: string, label: string, columns: Omit<TableColumn, "id">[]): Starter => ({
  id,
  name,
  description,
  purpose: "form",
  definition: {
    id,
    name,
    purpose: "form",
    category: "General",
    description,
    status: "published",
    version: 1,
    source: { kind: "built" },
    sections: [
      {
        id: `${id}-s1`,
        title: sectionTitle,
        fields: [
          { id: `${id}-site`, label: "Where on site", type: "text", required: true },
          { id: `${id}-by`, label: "Completed by", type: "text", required: true },
          { id: `${id}-t`, label, type: "table", required: true, columns: columns.map((c, i) => ({ ...c, id: `${id}-c${i + 1}` })) },
        ],
      },
      { id: `${id}-s2`, title: "Sign-off", fields: [{ id: `${id}-sig`, label: "Signature", type: "signature", required: true }] },
    ],
  },
});

/**
 * Wording here comes from lists already in the product (the built-in inspection checklists) plus two
 * generic layouts with no checklist wording at all. Nothing in it states what a law or scheme requires.
 */
export const STARTERS: Starter[] = [
  ...Object.entries(INSPECTION_TEMPLATES).map(([name, items]): Starter => {
    const d = fromInspectionList(name, items);
    return { id: d.id, name, description: `${items.length} pass, fail or N/A checks.`, purpose: "inspection", definition: { ...d, purpose: "form", category: /environment/i.test(name) ? "Environment" : /plant|electrical/i.test(name) ? "Plant" : "Safety" } };
  }),
  tableStarter("starter-hazard-table", "Hazard and control table", "A table of hazards, how bad each is and what controls them.", "Hazards", "Hazards and controls", [
    { label: "Hazard", type: "text", required: true },
    { label: "Risk before controls", type: "choice", options: ["Low", "Medium", "High", "Extreme"] },
    { label: "Controls", type: "text", required: true },
    { label: "Risk after controls", type: "choice", options: ["Low", "Medium", "High", "Extreme"] },
    { label: "Who is responsible", type: "text" },
  ]),
  tableStarter("starter-sign-on-sheet", "Sign-on sheet", "A list of people with the date and a note, signed by the person running it.", "People", "People who attended", [
    { label: "Name", type: "text", required: true },
    { label: "Company", type: "text" },
    { label: "Note", type: "text" },
  ]),
];

export const starterById = (id: string) => STARTERS.find((s) => s.id === id);

/** A draft from a starter: new ids, and the form says which starter it began as. */
export function startFrom(starter: Starter, makeId: IdMaker = newId): FormDefinition {
  return { ...cloneDefinition(starter.definition, makeId), status: "draft", version: 0, source: { kind: "template", name: starter.name }, isDefault: false };
}

/* ---------- the stored list and the older Forms list ---------- */

/** The stored list, built from the older Forms list. Used once, when a saved workspace has no list yet. */
export const formDefsFromLegacy = (forms: FormTemplate[]): FormDefinition[] => forms.map(fromFormTemplate);

/**
 * The older Forms list kept in step with the new one, so the change can be rolled back: published
 * forms only (the older shape has no drafts), with anything it cannot hold left out.
 */
export const legacyFromFormDefs = (defs: FormDefinition[]): FormTemplate[] =>
  defs.filter((d) => d.purpose === "form" && d.status === "published").map((d) => toFormTemplate(d).template);

/** Meeting templates as stored forms: any the stored list does not have yet are added, unchanged, as published version 1. */
export function mergeMeetingDefs(defs: FormDefinition[], templates: MeetingTemplate[]): FormDefinition[] {
  const have = new Set(defs.map((d) => d.id));
  const added = templates.filter((t) => !have.has(t.id)).map(fromMeetingTemplate);
  return added.length ? [...defs, ...added] : defs;
}

/** The older meeting template list kept in step with the stored list, for rollback: published, and only what it can hold. */
export const legacyMeetingsFromDefs = (defs: FormDefinition[]): MeetingTemplate[] =>
  defs.filter((d) => isMeetingPurpose(d.purpose) && d.status === "published").map((d) => toMeetingTemplate(d).template);

/** Published meeting templates of one kind, default first. */
export function meetingTemplatesOf(defs: FormDefinition[], kind: MeetingKind): FormDefinition[] {
  return defs
    .filter((d) => isMeetingPurpose(d.purpose) && d.status === "published" && (d.meetingKind ?? toMeetingTemplate(d).template.kind) === kind)
    .sort((a, b) => Number(!!b.isDefault) - Number(!!a.isDefault));
}

/** The template a meeting starts on: the one asked for, else the default for its kind, else any of that kind. */
export function templateForMeeting(defs: FormDefinition[], kind: MeetingKind, id?: string): FormDefinition | undefined {
  const list = meetingTemplatesOf(defs, kind);
  return list.find((d) => d.id === id) ?? list[0];
}

/** Make one meeting template the default for its kind, clearing the others of that kind. */
export function withDefault(defs: FormDefinition[], id: string): FormDefinition[] {
  const t = defs.find((d) => d.id === id);
  if (!t) return defs;
  const kind = t.meetingKind ?? toMeetingTemplate(t).template.kind;
  return defs.map((d) => (isMeetingPurpose(d.purpose) && (d.meetingKind ?? toMeetingTemplate(d).template.kind) === kind ? { ...d, isDefault: d.id === id } : d));
}

/** A new, blank meeting template of a kind, as a draft. */
export function newMeetingDraft(kind: MeetingKind): FormDefinition {
  return { ...newDraft(purposeForKind(kind)), category: kind, meetingKind: kind, sections: [{ id: newId(), title: "Checks", fields: [blankField("tick")] }] };
}

/* ---------- inspection templates ---------- */

/** The checklists the product has always shipped with, as published forms. */
export const BUILT_IN_INSPECTIONS: FormDefinition[] = Object.entries(INSPECTION_TEMPLATES).map(([name, items]) => fromInspectionList(name, items));
const BUILT_IN_INSPECTION_IDS = new Set(BUILT_IN_INSPECTIONS.map((d) => d.id));

type SavedChecklist = { id: string; name: string; items: string[] };

/**
 * Checklists as stored forms. Used once: when the stored list has no inspection at all, the built-in checklists and
 * any saved ones are added, unchanged. After that the list is the truth, so a checklist that is deleted stays deleted.
 */
export function mergeInspectionDefs(defs: FormDefinition[], saved: SavedChecklist[]): FormDefinition[] {
  if (defs.some((d) => d.purpose === "inspection")) return defs;
  const custom = saved.map((c): FormDefinition => ({ ...fromInspectionList(c.name, c.items), id: c.id }));
  return [...defs, ...BUILT_IN_INSPECTIONS, ...custom];
}

/** The older saved checklist list kept in step, for rollback: published checklists that are not built in. */
export const legacyChecklistsFromDefs = (defs: FormDefinition[]): SavedChecklist[] =>
  defs.filter((d) => d.purpose === "inspection" && d.status === "published" && !BUILT_IN_INSPECTION_IDS.has(d.id)).map((d) => ({ id: d.id, name: d.name, items: toInspectionList(d).template }));

/** Published checklists, in the order they were added. */
export const inspectionTemplatesOf = (defs: FormDefinition[]): FormDefinition[] => defs.filter((d) => d.purpose === "inspection" && d.status === "published");

/** The checklist an inspection or schedule of this name starts on. */
export const inspectionTemplateNamed = (defs: FormDefinition[], name: string): FormDefinition | undefined => inspectionTemplatesOf(defs).find((d) => d.name === name);

/** A new, blank checklist as a draft. */
export const newInspectionDraft = (): FormDefinition => ({ ...newDraft("inspection"), category: "Inspection" });

/** The group a template belongs to when each group must keep one: a kind of meeting, or inspections. */
export function templateGroup(d: FormDefinition): string | null {
  if (d.purpose === "inspection") return "inspection";
  if (isMeetingPurpose(d.purpose)) return `meeting:${d.meetingKind ?? toMeetingTemplate(d).template.kind}`;
  return null;
}
