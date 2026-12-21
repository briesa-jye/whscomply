/**
 * The helpers behind the form builder: starting, editing and copying a form, the starter library,
 * and carrying the older Forms list across to the new one.
 */
import { describe, expect, it } from "vitest";
import { INSPECTION_TEMPLATES, seedForms, seedMeetingTemplates } from "../data";
import { allFields, definitionProblems, publish, runProblems, toFormTemplate, type FormDefinition, type FormField } from "../form-engine";
import {
  blankField,
  changeType,
  cloneDefinition,
  copyOf,
  dependentsOf,
  formDefsFromLegacy,
  BUILT_IN_INSPECTIONS,
  inspectionTemplateNamed,
  inspectionTemplatesOf,
  legacyChecklistsFromDefs,
  legacyFromFormDefs,
  mergeInspectionDefs,
  newInspectionDraft,
  templateGroup,
  legacyMeetingsFromDefs,
  mergeMeetingDefs,
  meetingTemplatesOf,
  moveItem,
  newMeetingDraft,
  newDraft,
  removeField,
  showIfChoices,
  startFrom,
  STARTERS,
  templateForMeeting,
  testableAnswers,
  tidy,
  withDefault,
} from "../form-library";

const counter = () => {
  let n = 0;
  return () => `id${++n}`;
};
const f = (o: Partial<FormField> & { id: string }): FormField => ({ label: o.id, type: "text", required: true, ...o });
const def = (fields: FormField[], o: Partial<FormDefinition> = {}): FormDefinition => ({ ...newDraft("form", "d", counter()), name: "Walk", sections: [{ id: "s", title: "Checks", fields }], ...o });

describe("starting a form", () => {
  it("a new form is an unsaved draft with one empty question", () => {
    const d = newDraft("form", "x", counter());
    expect(d).toMatchObject({ id: "x", status: "draft", version: 0, purpose: "form", source: { kind: "built" } });
    expect(allFields(d.sections)).toHaveLength(1);
    // it cannot be published until it has a name and wording
    expect(publish(d).ok).toBe(false);
  });

  it("each kind of question starts with sensible settings", () => {
    expect(blankField("heading", "h")).toMatchObject({ type: "heading", required: false });
    expect(blankField("table", "t", ).columns).toHaveLength(2);
    expect(blankField("passfail", "p")).toMatchObject({ type: "passfail", required: true });
  });

  it("changing the kind of answer drops settings that no longer apply", () => {
    const pf = f({ id: "a", type: "passfail", photoOnFail: true, help: "Look at the base", showIf: { fieldId: "z", equals: "yes" } });
    const n = changeType({ ...pf, unit: "m", min: 1 }, "number");
    expect(n).toEqual({ id: "a", label: "a", type: "number", required: true, help: "Look at the base", showIf: { fieldId: "z", equals: "yes" }, unit: "m", min: 1 });
    const c = changeType(pf, "choice");
    expect(c.options).toEqual([]);
    expect(c.photoOnFail).toBeUndefined();
    const t = changeType(f({ id: "b", type: "choice", options: ["x", "y"] }), "table", counter());
    expect(t.options).toBeUndefined();
    expect(t.columns).toHaveLength(2);
    expect(changeType(t, "text").columns).toBeUndefined();
    const h = changeType(f({ id: "c", required: true }), "heading");
    expect(h.required).toBe(false);
  });

  it("keeps the answers to pick from when switching between pick-one and pick-several", () => {
    const c = f({ id: "a", type: "choice", options: ["x", "y"] });
    expect(changeType(c, "multichoice").options).toEqual(["x", "y"]);
  });
});

describe("editing", () => {
  it("moves things up and down, and stays put at the ends", () => {
    expect(moveItem([1, 2, 3], 1, -1)).toEqual([2, 1, 3]);
    expect(moveItem([1, 2, 3], 1, 1)).toEqual([1, 3, 2]);
    const l = [1, 2, 3];
    expect(moveItem(l, 0, -1)).toBe(l);
    expect(moveItem(l, 2, 1)).toBe(l);
    expect(moveItem(l, 9, 1)).toBe(l);
  });

  const secs = [
    {
      id: "s",
      title: "S",
      fields: [f({ id: "ok", type: "yesno" }), f({ id: "why", showIf: { fieldId: "ok", equals: "no" } }), f({ id: "more", showIf: { fieldId: "ok", equals: "no" } }), f({ id: "free" })],
    },
  ];

  it("finds what depends on a question, and removing it makes those always show", () => {
    expect(dependentsOf(secs, "ok").map((x) => x.id)).toEqual(["why", "more"]);
    const out = removeField(secs, "ok");
    expect(allFields(out).map((x) => x.id)).toEqual(["why", "more", "free"]);
    expect(allFields(out).every((x) => !x.showIf)).toBe(true);
    // and the form it leaves is valid
    expect(definitionProblems(def(allFields(out)))).toEqual([]);
  });

  it("offers only earlier questions that can be tested, with their answers", () => {
    const s = [{ id: "s", title: "S", fields: [f({ id: "t", type: "text" }), f({ id: "pf", type: "passfail" }), f({ id: "ch", type: "choice", options: ["a", " ", "b"] }), f({ id: "me" }), f({ id: "later", type: "yesno" })] }];
    expect(showIfChoices(s, "me").map((x) => x.id)).toEqual(["pf", "ch"]);
    expect(showIfChoices(s, "t")).toEqual([]);
    expect(testableAnswers(s[0].fields[1]).map((a) => a.value)).toEqual(["pass", "fail", "na"]);
    expect(testableAnswers(s[0].fields[2]).map((a) => a.value)).toEqual(["a", "b"]);
    expect(testableAnswers(f({ id: "k", type: "tick" })).map((a) => a.label)).toEqual(["Ticked"]);
    expect(testableAnswers(f({ id: "n", type: "number" }))).toEqual([]);
  });

  it("tidying trims words, drops questions with no wording and empty sections", () => {
    const d = def([f({ id: "a", label: "  Fenced  " }), f({ id: "b", label: "   " }), f({ id: "c", label: "Why", showIf: { fieldId: "b", equals: "yes" } }), f({ id: "ch", label: "Pick", type: "choice", options: [" a ", "", "b "] }), f({ id: "n", label: "Height", type: "number", unit: "  " })], {
      name: "  Walk  ",
      description: "  d ",
    });
    d.sections.push({ id: "empty", title: "  ", fields: [f({ id: "x", label: "" })] });
    const t = tidy(d);
    expect(t.name).toBe("Walk");
    expect(t.description).toBe("d");
    expect(t.sections).toHaveLength(1);
    expect(allFields(t.sections).map((x) => x.id)).toEqual(["a", "c", "ch", "n"]);
    expect(allFields(t.sections)[0].label).toBe("Fenced");
    // "Why" depended on a question that was dropped, so it now always shows
    expect(allFields(t.sections)[1].showIf).toBeUndefined();
    expect(allFields(t.sections)[2].options).toEqual(["a", "b"]);
    expect(allFields(t.sections)[3].unit).toBeUndefined();
    expect(definitionProblems(t)).toEqual([]);
  });

  it("tidying a section with a blank title gives it a name", () => {
    const d = def([f({ id: "a" })]);
    d.sections[0].title = " ";
    expect(tidy(d).sections[0].title).toBe("Checks");
  });

  it("a built form with a table, a hidden follow-up and a range publishes and then fills in", () => {
    const d = tidy(
      def([
        f({ id: "ok", type: "yesno", label: "Safe to start" }),
        f({ id: "why", label: "What is wrong", showIf: { fieldId: "ok", equals: "no" } }),
        f({ id: "h", type: "number", label: "Height", unit: "m", min: 0, max: 3 }),
        f({ id: "t", type: "table", label: "Hazards", columns: [{ id: "c1", label: "Hazard", type: "text", required: true }] }),
      ]),
    );
    const r = publish(d);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const s = r.def.sections;
    expect(runProblems(s, { ok: { value: "yes" }, h: { value: "2" }, t: { value: "", rows: [{ c1: "Edge" }] } })).toEqual([]);
    expect(runProblems(s, { ok: { value: "no" }, h: { value: "5" }, t: { value: "", rows: [] } }).map((p) => p.id)).toEqual(["why", "h", "t"]);
  });
});

describe("copying", () => {
  const d = def([f({ id: "ok", type: "yesno" }), f({ id: "why", showIf: { fieldId: "ok", equals: "no" } }), f({ id: "t", type: "table", columns: [{ id: "c", label: "C", type: "choice", options: ["a", "b"] }] })], { status: "published", version: 3, isDefault: true });

  it("a copy has new ids everywhere and its conditions point at the copied questions", () => {
    const c = cloneDefinition(d, counter());
    const ids = allFields(c.sections).map((x) => x.id);
    expect(ids).not.toContain("ok");
    expect(new Set([c.id, ...c.sections.map((s) => s.id), ...ids]).size).toBe(1 + 1 + ids.length);
    expect(allFields(c.sections)[1].showIf).toEqual({ fieldId: ids[0], equals: "no" });
    expect(definitionProblems(c)).toEqual([]);
  });

  it("a copy does not share arrays with the original", () => {
    const c = cloneDefinition(d, counter());
    allFields(c.sections)[2].columns![0].options!.push("z");
    expect(allFields(d.sections)[2].columns![0].options).toEqual(["a", "b"]);
  });

  it("copying a published form gives a draft, version 0, with its own name", () => {
    const c = copyOf(d, counter());
    expect(c).toMatchObject({ name: "Walk (copy)", status: "draft", version: 0, isDefault: false, source: { kind: "built" } });
    expect(c.id).not.toBe(d.id);
  });
});

describe("the starter library", () => {
  it("has the built-in inspection checklists and two layouts", () => {
    expect(STARTERS.length).toBeGreaterThanOrEqual(8);
    expect(STARTERS.map((s) => s.id)).toEqual(expect.arrayContaining(["starter-hazard-table", "starter-sign-on-sheet", "insp-daily-site-walk"]));
  });

  it.each(STARTERS.map((s) => [s.name, s] as const))("%s starts a form with no problems", (_n, st) => {
    const d = startFrom(st, counter());
    expect(d).toMatchObject({ status: "draft", version: 0, purpose: "form", source: { kind: "template", name: st.name } });
    expect(definitionProblems(d)).toEqual([]);
    expect(publish(d)).toMatchObject({ ok: true });
    // the starter itself is untouched by starting from it
    expect(st.definition.id).not.toBe(d.id);
  });

  it("the hazard table starter has a table with a pick-from-a-list risk column", () => {
    const st = STARTERS.find((s) => s.id === "starter-hazard-table")!;
    const t = allFields(st.definition.sections).find((x) => x.type === "table")!;
    expect(t.columns!.map((c) => c.label)).toEqual(["Hazard", "Risk before controls", "Controls", "Risk after controls", "Who is responsible"]);
    expect(t.columns!.filter((c) => c.type === "choice").every((c) => c.options!.length >= 2)).toBe(true);
  });
});

describe("carrying the older Forms list across", () => {
  it("every form comes across as published version 1 with the same id and run link", () => {
    const defs = formDefsFromLegacy(seedForms);
    expect(defs.map((d) => d.id)).toEqual(seedForms.map((t) => t.id));
    expect(defs.every((d) => d.status === "published" && d.version === 1 && d.purpose === "form")).toBe(true);
  });

  it("and back to the older list unchanged, so the change can be rolled back", () => {
    expect(legacyFromFormDefs(formDefsFromLegacy(seedForms))).toEqual(seedForms);
  });

  it("the older list only holds published forms", () => {
    const defs = formDefsFromLegacy(seedForms);
    const draft = { ...defs[0], status: "draft" as const };
    const old = { ...defs[1], status: "archived" as const };
    const back = legacyFromFormDefs([draft, old, ...defs.slice(2)]);
    expect(back.map((t) => t.id)).toEqual(seedForms.slice(2).map((t) => t.id));
  });

  it("a new-style form is dropped from the older list only where it cannot be held", () => {
    const d = { ...def([f({ id: "a", type: "table", columns: [{ id: "c", label: "C", type: "text" }] }), f({ id: "b" })]), status: "published" as const, version: 1 };
    const back = legacyFromFormDefs([d]);
    expect(back[0].sections[0].fields.map((x) => x.id)).toEqual(["b"]);
    expect(toFormTemplate(d).lost).toHaveLength(1);
  });
});

describe("meeting templates in the stored list", () => {
  const forms = formDefsFromLegacy(seedForms);

  it("every meeting template is added unchanged, once", () => {
    const all = mergeMeetingDefs(forms, seedMeetingTemplates);
    expect(all).toHaveLength(forms.length + seedMeetingTemplates.length);
    expect(mergeMeetingDefs(all, seedMeetingTemplates)).toBe(all);
    // forms are not touched
    expect(legacyFromFormDefs(all)).toEqual(seedForms);
  });

  it("and back to the older list unchanged, so the change can be rolled back", () => {
    expect(legacyMeetingsFromDefs(mergeMeetingDefs(forms, seedMeetingTemplates))).toEqual(seedMeetingTemplates);
  });

  it("a template deleted from the stored list does not come back", () => {
    const all = mergeMeetingDefs(forms, seedMeetingTemplates);
    const gone = all.filter((d) => d.id !== seedMeetingTemplates[0].id);
    // the older list is rebuilt from the stored one, so it no longer has it either
    const older = legacyMeetingsFromDefs(gone);
    expect(older.map((t) => t.id)).not.toContain(seedMeetingTemplates[0].id);
    expect(mergeMeetingDefs(gone, older)).toBe(gone);
  });

  it("only published templates are offered, the default first, and a draft or archived one is not", () => {
    const all = mergeMeetingDefs(forms, seedMeetingTemplates);
    const kind = seedMeetingTemplates[0].kind;
    const first = meetingTemplatesOf(all, kind);
    expect(first.length).toBeGreaterThan(0);
    expect(first[0].isDefault).toBe(true);
    const drafted = all.map((d) => (d.id === first[0].id ? { ...d, status: "draft" as const } : d));
    expect(meetingTemplatesOf(drafted, kind).map((d) => d.id)).not.toContain(first[0].id);
    const archived = all.map((d) => (d.id === first[0].id ? { ...d, status: "archived" as const } : d));
    expect(meetingTemplatesOf(archived, kind).map((d) => d.id)).not.toContain(first[0].id);
  });

  it("a meeting starts on the template asked for, else the default of its kind", () => {
    const all = mergeMeetingDefs(forms, seedMeetingTemplates);
    const kind = seedMeetingTemplates[0].kind;
    const list = meetingTemplatesOf(all, kind);
    expect(templateForMeeting(all, kind)?.id).toBe(list[0].id);
    expect(templateForMeeting(all, kind, "nope")?.id).toBe(list[0].id);
    const other = list[1] ?? list[0];
    expect(templateForMeeting(all, kind, other.id)?.id).toBe(other.id);
    // a template of another kind is never used
    const wrong = all.find((d) => d.meetingKind && d.meetingKind !== kind)!;
    expect(templateForMeeting(all, kind, wrong.id)?.meetingKind).toBe(kind);
  });

  it("making one the default clears the others of its kind only", () => {
    const base = mergeMeetingDefs(forms, seedMeetingTemplates);
    const kind = seedMeetingTemplates[0].kind;
    const extra = { ...copyOf(base.find((d) => d.meetingKind === kind)!), status: "published" as const, version: 1, isDefault: false };
    const all = [...base, extra];
    const out = withDefault(all, extra.id);
    expect(out.filter((d) => d.meetingKind === kind && d.isDefault).map((d) => d.id)).toEqual([extra.id]);
    const otherDefaults = (list: FormDefinition[]) => list.filter((d) => d.meetingKind && d.meetingKind !== kind && d.isDefault).map((d) => d.id);
    expect(otherDefaults(out)).toEqual(otherDefaults(all));
    expect(withDefault(all, "none")).toBe(all);
  });

  it("a new blank template is a draft of the right kind and purpose, and can be published", () => {
    const d = newMeetingDraft("Toolbox talk");
    expect(d).toMatchObject({ status: "draft", version: 0, purpose: "toolbox", meetingKind: "Toolbox talk", category: "Toolbox talk" });
    d.name = "Wet weather";
    d.sections[0].fields[0].label = "Briefed on the wet weather plan";
    expect(publish(d)).toMatchObject({ ok: true });
  });
});

describe("inspection checklists in the stored list", () => {
  const forms = formDefsFromLegacy(seedForms);

  it("the built-in checklists are added once, with the saved ones, unchanged", () => {
    const all = mergeInspectionDefs(forms, [{ id: "ct-1", name: "Crane lift", items: ["Tag line fitted", "Exclusion zone set"] }]);
    const names = inspectionTemplatesOf(all).map((d) => d.name);
    expect(names).toEqual([...Object.keys(INSPECTION_TEMPLATES), "Crane lift"]);
    expect(inspectionTemplateNamed(all, "Crane lift")?.id).toBe("ct-1");
    expect(inspectionTemplateNamed(all, "Daily site walk")?.sections[0].fields).toHaveLength(INSPECTION_TEMPLATES["Daily site walk"].length);
    // run again and nothing changes
    expect(mergeInspectionDefs(all, [])).toBe(all);
  });

  it("a built-in checklist that is deleted does not come back", () => {
    const all = mergeInspectionDefs(forms, []);
    const gone = all.filter((d) => d.name !== "Excavation");
    expect(mergeInspectionDefs(gone, [])).toBe(gone);
  });

  it("the older saved list is rebuilt for rollback: published, and not the built-in ones", () => {
    const all = mergeInspectionDefs(forms, [{ id: "ct-1", name: "Crane lift", items: ["Tag line fitted"] }]);
    expect(legacyChecklistsFromDefs(all)).toEqual([{ id: "ct-1", name: "Crane lift", items: ["Tag line fitted"] }]);
    const drafted = all.map((d) => (d.id === "ct-1" ? { ...d, status: "draft" as const } : d));
    expect(legacyChecklistsFromDefs(drafted)).toEqual([]);
  });

  it("drafts and archived checklists are not offered, and a lookup is by name", () => {
    const all = mergeInspectionDefs(forms, []);
    const archived = all.map((d) => (d.name === "Scaffold inspection" ? { ...d, status: "archived" as const } : d));
    expect(inspectionTemplatesOf(archived).map((d) => d.name)).not.toContain("Scaffold inspection");
    expect(inspectionTemplateNamed(archived, "Scaffold inspection")).toBeUndefined();
    expect(inspectionTemplateNamed(all, "Nope")).toBeUndefined();
  });

  it("built-in checklists never share an id with a starter on the Forms page", () => {
    const ids = new Set(BUILT_IN_INSPECTIONS.map((d) => d.id));
    for (const st of STARTERS) expect(ids.has(startFrom(st).id)).toBe(false);
  });

  it("a new blank checklist is an inspection draft that can be published once it has a name and wording", () => {
    const d = newInspectionDraft();
    expect(d).toMatchObject({ purpose: "inspection", status: "draft", version: 0 });
    expect(publish(d).ok).toBe(false);
    d.name = "Crane lift";
    d.sections[0].fields[0].label = "Tag line fitted";
    expect(publish(d)).toMatchObject({ ok: true });
  });

  it("each kind of meeting and inspections are separate groups that keep one template", () => {
    const all = mergeInspectionDefs(mergeMeetingDefs(forms, seedMeetingTemplates), []);
    expect(templateGroup(all.find((d) => d.purpose === "inspection")!)).toBe("inspection");
    expect(templateGroup(all.find((d) => d.meetingKind === "Toolbox talk")!)).toBe("meeting:Toolbox talk");
    expect(templateGroup(forms[0])).toBeNull();
  });
});
