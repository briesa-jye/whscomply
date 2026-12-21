import { describe, expect, it } from "vitest";
import { seedForms, seedMeetingTemplates } from "../data";
import { allFields } from "../form-engine";
import { draftFromTool, findPublished, formPageFor, formTypeOf, listForms } from "../form-assistant";
import { formDefsFromLegacy, mergeInspectionDefs, mergeMeetingDefs } from "../form-library";

const defs = mergeInspectionDefs(mergeMeetingDefs(formDefsFromLegacy(seedForms), seedMeetingTemplates), []);

const sections = [{ title: "Setup", fields: [{ label: "Tag line fitted", type: "tick" }, { label: "Wind speed (km/h)", type: "number", unit: "km/h" }] }, { title: "Sign-off", fields: [{ label: "Signature", type: "signature" }] }];

describe("drafting a form from a description", () => {
  it("makes an unpublished, machine-made draft in the builder's shape", () => {
    const r = draftFromTool({ type: "Form", name: "Crane lift plan", category: "Plant", description: "Before any lift.", sections }, "2026-12-21");
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.def).toMatchObject({ name: "Crane lift plan", purpose: "form", status: "draft", version: 0, category: "Plant", description: "Before any lift.", source: { kind: "ai-import", importedAt: "2026-12-21" } });
    expect(r.questions).toBe(3);
    expect(r.problems).toEqual([]);
    expect(allFields(r.def.sections).map((f) => f.type)).toEqual(["tick", "number", "signature"]);
  });

  it("an inspection checklist answers pass or fail, and a meeting template takes its kind", () => {
    const i = draftFromTool({ type: "Inspection checklist", name: "Crane check", sections });
    expect(i.ok && allFields(i.def.sections).map((f) => f.type)).toEqual(["passfail", "number", "signature"]);
    const m = draftFromTool({ type: "Toolbox talk", name: "Heat stress", sections });
    expect(m.ok && m.def).toMatchObject({ purpose: "toolbox", meetingKind: "Toolbox talk" });
    expect(m.ok && formTypeOf(m.def)).toBe("Toolbox talk");
  });

  it("says what is wrong instead of making a broken draft", () => {
    expect(draftFromTool({ type: "Memo", name: "x", sections })).toMatchObject({ ok: false });
    expect(draftFromTool({ type: "Form", name: "  ", sections })).toMatchObject({ ok: false, error: expect.stringMatching(/name/) });
    expect(draftFromTool({ type: "Form", name: "Empty", sections: [] })).toMatchObject({ ok: false, error: expect.stringMatching(/question/) });
    expect(draftFromTool({ type: "Form", name: "Only text", sections: [{ title: "A", fields: [{ label: "Intro", type: "heading" }] }] })).toMatchObject({ ok: false });
  });

  it("an inspection checklist with no pass or fail question is a draft that lists what is wrong", () => {
    const r = draftFromTool({ type: "Inspection checklist", name: "Readings", sections: [{ title: "A", fields: [{ label: "Reading", type: "number" }] }] });
    expect(r.ok && r.problems.join(" ")).toMatch(/pass or fail/);
  });

  it("copes with rubbish from the model", () => {
    const r = draftFromTool({ type: "Form", name: "Odd", sections: [{ title: "A", fields: [{ label: "Draw it", type: "sketch" }, { label: "", type: "text" }, { label: "Pick", type: "choice", options: ["one"] }] }, "nope", null] });
    expect(r.ok && allFields(r.def.sections).map((f) => f.type)).toEqual(["text", "text"]);
  });
});

describe("listing and finding forms", () => {
  it("lists every kind, with filters", () => {
    const all = listForms(defs);
    expect(new Set(all.map((r) => r.type))).toEqual(new Set(["Form", "Inspection checklist", "Toolbox talk", "Pre-start meeting", "WHS committee", "Coordination meeting"]));
    expect(listForms(defs, { type: "inspection checklist" }).every((r) => r.type === "Inspection checklist")).toBe(true);
    expect(listForms(defs, { status: "draft" })).toEqual([]);
    expect(all.find((r) => r.type === "Toolbox talk")).toMatchObject({ default: true, machineMade: false });
  });

  it("finds a published form by id or by name, and never a draft or an archived one", () => {
    const f = defs.find((d) => d.purpose === "form")!;
    expect(findPublished(defs, f.id)?.id).toBe(f.id);
    expect(findPublished(defs, ` ${f.name.toUpperCase()} `)?.id).toBe(f.id);
    expect(findPublished(defs, "nope")).toBeUndefined();
    expect(findPublished(defs, "")).toBeUndefined();
    expect(findPublished(defs.map((d) => (d.id === f.id ? { ...d, status: "draft" as const } : d)), f.id)).toBeUndefined();
    expect(findPublished(defs.map((d) => (d.id === f.id ? { ...d, status: "archived" as const } : d)), f.id)).toBeUndefined();
    // a checklist is not a form
    const c = defs.find((d) => d.purpose === "inspection")!;
    expect(findPublished(defs, c.name)).toBeUndefined();
    expect(findPublished(defs, c.name, "Inspection checklist")?.id).toBe(c.id);
  });

  it("each type has a page to open a draft", () => {
    expect(formPageFor("Form")).toBe("/dashboard/forms");
    expect(formPageFor("Inspection checklist")).toBe("/dashboard/inspections/template");
    expect(formPageFor("Coordination meeting")).toBe("/dashboard/consultation/template");
  });
});
