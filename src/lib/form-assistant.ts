/**
 * What the Assistant may do with forms: list them, draft one from a description, and put a published one to a
 * project. A drafted form is only ever a draft. It is marked as machine-made and cannot be used until a person
 * opens it in the builder, checks it and publishes it, the same as an imported form. Pure functions, tested without a screen.
 */

import type { MeetingKind } from "./data";
import { allFields, definitionProblems, isMeetingPurpose, toMeetingTemplate, type FormDefinition } from "./form-engine";
import { draftToDefinition, normaliseImport, type ImportTarget } from "./form-import";

export const FORM_TYPES = ["Form", "Inspection checklist", "Pre-start meeting", "Toolbox talk", "WHS committee", "Coordination meeting"] as const;
export type FormType = (typeof FORM_TYPES)[number];

const MEETING_KINDS: readonly string[] = ["Pre-start meeting", "Toolbox talk", "WHS committee", "Coordination meeting"];

const norm = (v: string) => v.trim().toLowerCase();

export const formTypeOf = (d: FormDefinition): FormType =>
  d.purpose === "form" ? "Form" : d.purpose === "inspection" ? "Inspection checklist" : isMeetingPurpose(d.purpose) ? ((d.meetingKind ?? toMeetingTemplate(d).template.kind) as FormType) : "Form";

const targetFor = (t: FormType): ImportTarget =>
  t === "Form" ? { purpose: "form" } : t === "Inspection checklist" ? { purpose: "inspection" } : { purpose: "meeting", meetingKind: t as MeetingKind };

/** The page where a person opens a draft of this type to check and publish it. */
export const formPageFor = (t: FormType): string =>
  t === "Form" ? "/dashboard/forms" : t === "Inspection checklist" ? "/dashboard/inspections/template" : t === "Pre-start meeting" ? "/dashboard/prestart/template" : t === "Toolbox talk" ? "/dashboard/toolbox/template" : "/dashboard/consultation/template";

export type DraftResult = { ok: true; def: FormDefinition; type: FormType; questions: number; problems: string[] } | { ok: false; error: string };

/** A form the model has composed from a description, as a draft in the builder's own shape. */
export function draftFromTool(input: Record<string, unknown>, today?: string): DraftResult {
  const type = FORM_TYPES.find((t) => norm(t) === norm(typeof input.type === "string" ? input.type : "Form"));
  if (!type) return { ok: false, error: `The type must be one of: ${FORM_TYPES.join(", ")}.` };
  const name = typeof input.name === "string" ? input.name.trim() : "";
  if (!name) return { ok: false, error: "The form needs a name." };
  const draft = normaliseImport({ name, sections: input.sections }, name);
  const questions = draft.sections.flatMap((s) => s.fields).filter((f) => f.type !== "heading").length;
  if (!questions) return { ok: false, error: "Give at least one question in at least one section, each with a label and a type." };
  const def = draftToDefinition({ ...draft, name }, { ...targetFor(type), category: typeof input.category === "string" && input.category.trim() ? input.category.trim().slice(0, 60) : undefined }, { today });
  const description = typeof input.description === "string" ? input.description.trim().slice(0, 300) : "";
  const out = description ? { ...def, description } : def;
  return { ok: true, def: out, type, questions, problems: [...new Set(definitionProblems(out))] };
}

export type FormRow = { id: string; name: string; type: FormType; status: FormDefinition["status"]; version: number; questions: number; category: string; machineMade: boolean; default?: true };

export function listForms(defs: FormDefinition[], filter: { type?: string; status?: string } = {}): FormRow[] {
  return defs
    .filter((d) => (!filter.type || norm(formTypeOf(d)) === norm(filter.type)) && (!filter.status || d.status === filter.status))
    .map((d) => ({
      id: d.id,
      name: d.name,
      type: formTypeOf(d),
      status: d.status,
      version: d.version,
      questions: allFields(d.sections).filter((f) => f.type !== "heading").length,
      category: d.category,
      machineMade: d.source.kind === "ai-import",
      ...(d.isDefault ? { default: true as const } : {}),
    }));
}

/** A published form by id or by name, of one type. Drafts and archived forms cannot be put to a project. */
export function findPublished(defs: FormDefinition[], ref: string, type: FormType = "Form"): FormDefinition | undefined {
  const r = norm(ref);
  if (!r) return undefined;
  const live = defs.filter((d) => d.status === "published" && formTypeOf(d) === type);
  return live.find((d) => d.id === ref.trim()) ?? live.find((d) => norm(d.name) === r);
}

export { MEETING_KINDS };
