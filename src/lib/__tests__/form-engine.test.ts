/**
 * The one form engine. Pins the behaviour of the three older systems, so moving screens onto it
 * cannot change what a form or an old record does, and tests what is new.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  INSPECTION_TEMPLATES,
  seedForms,
  seedMeetingTemplates,
  type Inspection,
  type TemplateSection,
} from "../data";
import * as old from "../forms";
import {
  answerText,
  answersFromInspection,
  answersFromTalk,
  archive,
  definitionProblems,
  draftOf,
  failedFields,
  fromFormTemplate,
  fromInspectionList,
  fromMeetingTemplate,
  inspectionAnswerPatch,
  inspectionForm,
  inspectionItemsFromAnswers,
  isMeetingPurpose,
  isUsable,
  newlyFailed,
  isVisible,
  noteAllowed,
  publish,
  purposeForKind,
  runProblems,
  runReport,
  runSummary,
  signsOn,
  snapshotFromInspection,
  snapshotFromTalk,
  snapshotOf,
  talkAnswerPatch,
  talkAnswersFromEngine,
  talkForm,
  toFormTemplate,
  toInspectionList,
  toMeetingTemplate,
  unarchive,
  visibleFields,
  type Answers,
  type FormDefinition,
  type FormField,
  type FormSection,
} from "../form-engine";

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
});
afterAll(() => vi.useRealTimers());

const f = (o: Partial<FormField> & { id: string }): FormField => ({ label: o.id, type: "text", required: true, ...o });
const sec = (fields: FormField[], id = "s1"): FormSection => ({ id, title: "Section", fields });
const def = (sections: FormSection[], o: Partial<FormDefinition> = {}): FormDefinition => ({
  id: "d1",
  name: "Test form",
  purpose: "form",
  category: "Test",
  description: "",
  status: "draft",
  version: 0,
  source: { kind: "built" },
  sections,
  ...o,
});
const photo = [{ id: "p1", name: "a.jpg", mime: "image/jpeg", size: 10 }];

describe("parity with the Forms module", () => {
  // Fill each seeded form in a few ways and check the engine says what the old rules said.
  const fills = (sections: FormSection[]): Answers[] => {
    const fields = sections.flatMap((s) => s.fields);
    const answer = (fl: FormField, mode: string) => {
      if (fl.type === "passfail") return { value: mode === "fail" ? "fail" : "pass" };
      if (fl.type === "yesno") return { value: "yes" };
      if (fl.type === "tick") return { value: "yes" };
      if (fl.type === "choice") return { value: fl.options?.[0] ?? "" };
      if (fl.type === "photo") return { value: "", files: photo };
      if (fl.type === "signature") return { value: "", signature: "M0 0" };
      if (fl.type === "date") return { value: "2026-06-10" };
      return { value: "5" };
    };
    return [
      {},
      Object.fromEntries(fields.map((x) => [x.id, answer(x, "pass")])),
      Object.fromEntries(fields.map((x) => [x.id, answer(x, "fail")])),
      Object.fromEntries(fields.slice(0, 1).map((x) => [x.id, answer(x, "fail")])),
    ];
  };

  it.each(seedForms.map((t) => [t.name, t] as const))("%s: problems, failures and summary are unchanged", (_n, t) => {
    const d = fromFormTemplate(t);
    for (const a of fills(t.sections)) {
      expect(runProblems(d.sections, a)).toEqual(old.runProblems(t.sections, a));
      expect(failedFields(d.sections, a).map((x) => x.id)).toEqual(old.failedFields(t.sections, a).map((x) => x.id));
      expect(runSummary(d.sections, a)).toEqual(old.runSummary(t.sections, a));
      for (const fl of d.sections.flatMap((s) => s.fields)) expect(answerText(fl, a[fl.id])).toBe(old.answerText(fl as never, a[fl.id]));
    }
  });

  it("the report is word for word the old one", () => {
    const t = seedForms[0];
    const [, answers] = fills(t.sections).slice(1);
    const run = {
      id: "r1",
      projectId: "p",
      templateId: t.id,
      title: "",
      snapshot: t.sections,
      location: "Level 2",
      by: "Sam",
      date: "2026-06-10",
      status: "Complete" as const,
      answers,
      raised: 2,
    };
    const was = old.runReport(run, t.name, "Harbour St");
    const now = runReport({ title: run.title, name: t.name, location: run.location, date: run.date, by: run.by, sections: run.snapshot, answers: run.answers, raised: run.raised }, "Harbour St");
    expect(now).toEqual(was);
  });
});

describe("converting the older shapes", () => {
  it.each(seedForms.map((t) => [t.name, t] as const))("form %s goes in and comes back unchanged", (_n, t) => {
    const d = fromFormTemplate(t);
    expect(d).toMatchObject({ purpose: "form", status: "published", version: 1, id: t.id, name: t.name });
    expect(definitionProblems(d)).toEqual([]);
    const back = toFormTemplate(d);
    expect(back.lost).toEqual([]);
    expect(back.template).toEqual(t);
  });

  it.each(seedMeetingTemplates.map((t) => [t.name, t] as const))("meeting template %s goes in and comes back unchanged", (_n, t) => {
    const d = fromMeetingTemplate(t);
    expect(definitionProblems(d)).toEqual([]);
    expect(signsOn(d.purpose)).toBe(true);
    const back = toMeetingTemplate(d);
    expect(back.lost).toEqual([]);
    expect(back.template).toEqual(t);
  });

  it("each kind of meeting lands on the right purpose", () => {
    const base = seedMeetingTemplates[0];
    expect(fromMeetingTemplate({ ...base, kind: "Toolbox talk" }).purpose).toBe("toolbox");
    expect(fromMeetingTemplate({ ...base, kind: "Pre-start meeting" }).purpose).toBe("prestart");
    expect(fromMeetingTemplate({ ...base, kind: "WHS committee" }).purpose).toBe("meeting");
    expect(fromMeetingTemplate({ ...base, kind: "Coordination meeting" }).purpose).toBe("meeting");
    // and the kind itself survives, so a coordination meeting stays one
    expect(toMeetingTemplate(fromMeetingTemplate({ ...base, kind: "Coordination meeting" })).template.kind).toBe("Coordination meeting");
  });

  it.each(Object.entries(INSPECTION_TEMPLATES))("inspection list %s goes in and comes back unchanged", (name, items) => {
    const d = fromInspectionList(name, items);
    expect(d.purpose).toBe("inspection");
    expect(definitionProblems(d)).toEqual([]);
    expect(d.sections.flatMap((s) => s.fields.map((x) => x.id))).toEqual(items.map((_, i) => `q${i + 1}`));
    expect(toInspectionList(d)).toEqual({ template: items, lost: [] });
  });

  it("says what a new form would lose if it went back to an older screen", () => {
    const d = def([sec([f({ id: "a", type: "table", columns: [{ id: "c", label: "Hazard", type: "text" }] }), f({ id: "b", type: "multichoice", options: ["x", "y"] }), f({ id: "c", type: "text", showIf: { fieldId: "x", equals: "1" } }), f({ id: "h", type: "heading", required: false })])]);
    const back = toFormTemplate(d);
    expect(back.template.sections[0].fields.map((x) => x.id)).toEqual(["c"]);
    expect(back.lost.length).toBe(4);
    expect(toMeetingTemplate(d).template.sections[0].items.map((x) => x.id)).toEqual(["c"]);
    expect(toInspectionList(d).template).toEqual([]);
  });
});

describe("converting old records", () => {
  const insp: Pick<Inspection, "kind" | "items"> = {
    kind: "Daily site walk",
    items: [
      { id: "i0", text: "Fenced", result: "pass", note: "" },
      { id: "i1", text: "Walkways clear", result: "fail", note: "Offcuts", files: photo },
      { id: "i2", text: "Bins covered", result: "na", note: "No bins yet" },
      { id: "i3", text: "First aid kit", result: null, note: "" },
    ],
  };

  it("an inspection's results round trip through answers", () => {
    const snap = snapshotFromInspection(insp);
    const answers = answersFromInspection(insp.items);
    expect(Object.keys(answers)).toEqual(["i0", "i1", "i2"]);
    expect(answers.i1).toEqual({ value: "fail", note: "Offcuts", files: photo });
    expect(inspectionItemsFromAnswers(snap, answers)).toEqual(insp.items);
  });

  it("an inspection with an item left blank is not complete, and failed items are counted", () => {
    const snap = snapshotFromInspection(insp);
    const answers = answersFromInspection(insp.items);
    expect(runProblems(snap.sections, answers).map((p) => p.id)).toEqual(["i3"]);
    expect(runSummary(snap.sections, answers)).toEqual({ checks: 4, pass: 1, fail: 1, na: 1 });
    expect(failedFields(snap.sections, answers).map((x) => x.id)).toEqual(["i1"]);
  });

  const snapshot: TemplateSection[] = [
    {
      id: "s",
      title: "Check",
      items: [
        { id: "t1", label: "Briefed", type: "tick", required: true },
        { id: "t2", label: "Fit for work", type: "yesno", required: true },
        { id: "t3", label: "Notes", type: "text", required: false },
        { id: "t4", label: "People", type: "number", required: false },
      ],
    },
  ];

  it("a meeting's answers round trip, a tick being done there and yes here", () => {
    const old = { t1: "done", t2: "no", t3: "Wet weather", t4: "6" };
    const a = answersFromTalk(snapshot, old);
    expect(a.t1.value).toBe("yes");
    expect(a.t2.value).toBe("no");
    expect(talkAnswersFromEngine(snapshot, a)).toEqual(old);
  });

  it("blank meeting answers are treated as not answered", () => {
    expect(answersFromTalk(snapshot, { t1: "", t3: "" })).toEqual({});
    expect(talkAnswersFromEngine(snapshot, { t1: { value: "" } })).toEqual({});
  });

  it("a meeting snapshot becomes a form with the right purpose and name", () => {
    const s = snapshotFromTalk({ templateId: "tt1", templateName: "Wet weather talk", kind: "Toolbox talk", snapshot });
    expect(s).toMatchObject({ definitionId: "tt1", name: "Wet weather talk", purpose: "toolbox" });
    expect(s.sections[0].fields.map((x) => x.type)).toEqual(["tick", "yesno", "text", "number"]);
    // an older record with no kind was a toolbox talk
    expect(snapshotFromTalk({ snapshot }).purpose).toBe("toolbox");
  });
});

describe("show only if", () => {
  const sections = [
    sec([
      f({ id: "ok", type: "yesno" }),
      f({ id: "why", label: "What is wrong", showIf: { fieldId: "ok", equals: "no" } }),
      f({ id: "deep", label: "Who was told", showIf: { fieldId: "why", equals: "x" } }),
      f({ id: "tags", type: "multichoice", options: ["fall", "fire"], required: false }),
      f({ id: "fire", label: "Fire detail", showIf: { fieldId: "tags", equals: "fire" } }),
    ]),
  ];

  it("hides a field until its condition holds, and does not ask for it", () => {
    expect(visibleFields(sections, {}).map((x) => x.id)).toEqual(["ok", "tags"]);
    expect(runProblems(sections, { ok: { value: "yes" } }).map((p) => p.id)).toEqual([]);
    expect(runProblems(sections, { ok: { value: "no" } }).map((p) => p.id)).toEqual(["why"]);
  });

  it("a field below a hidden field stays hidden even if its own condition would hold", () => {
    const a: Answers = { ok: { value: "yes" }, why: { value: "x" } };
    expect(visibleFields(sections, a).map((x) => x.id)).not.toContain("deep");
    const b: Answers = { ok: { value: "no" }, why: { value: "x" } };
    expect(visibleFields(sections, b).map((x) => x.id)).toContain("deep");
  });

  it("works on a pick-several answer", () => {
    expect(visibleFields(sections, { tags: { value: "", values: ["fire"] } }).map((x) => x.id)).toContain("fire");
    expect(visibleFields(sections, { tags: { value: "", values: ["fall"] } }).map((x) => x.id)).not.toContain("fire");
  });

  it("a hidden failed item is not counted, and a field that points at nothing is hidden", () => {
    const s = [sec([f({ id: "a", type: "yesno" }), f({ id: "b", type: "passfail", showIf: { fieldId: "a", equals: "yes" } })])];
    const a: Answers = { a: { value: "no" }, b: { value: "fail" } };
    expect(failedFields(s, a)).toEqual([]);
    expect(runSummary(s, a).checks).toBe(0);
    const byId = new Map([["z", f({ id: "z", showIf: { fieldId: "gone", equals: "1" } })]]);
    expect(isVisible(byId.get("z")!, byId, {})).toBe(false);
  });

  it("a loop cannot hang it", () => {
    const loop = [f({ id: "a", showIf: { fieldId: "b", equals: "1" } }), f({ id: "b", showIf: { fieldId: "a", equals: "1" } })];
    expect(visibleFields([sec(loop)], { a: { value: "1" }, b: { value: "1" } })).toEqual([]);
  });
});

describe("the new field types", () => {
  it("a heading takes no answer", () => {
    const s = [sec([f({ id: "h", type: "heading", required: false }), f({ id: "q" })])];
    expect(runProblems(s, { q: { value: "x" } })).toEqual([]);
    expect(runProblems(s, {}).map((p) => p.id)).toEqual(["q"]);
  });

  it("pick several needs at least one when required, and only listed answers", () => {
    const s = [sec([f({ id: "m", type: "multichoice", options: ["a", "b"] })])];
    expect(runProblems(s, {}).length).toBe(1);
    expect(runProblems(s, { m: { value: "", values: [] } }).length).toBe(1);
    expect(runProblems(s, { m: { value: "", values: ["a", "b"] } })).toEqual([]);
    expect(runProblems(s, { m: { value: "", values: ["a", "z"] } })[0].message).toMatch(/listed answers/);
  });

  it("a pick-one answer must be on the list", () => {
    const s = [sec([f({ id: "c", type: "choice", options: ["a", "b"] })])];
    expect(runProblems(s, { c: { value: "z" } })[0].message).toMatch(/listed answers/);
    expect(runProblems(s, { c: { value: "a" } })).toEqual([]);
  });

  it("numbers are checked against their range and unit", () => {
    const s = [sec([f({ id: "n", type: "number", min: 0, max: 10, unit: "m" })])];
    expect(runProblems(s, { n: { value: "5" } })).toEqual([]);
    expect(runProblems(s, { n: { value: "11" } })[0].message).toBe("n: must be no more than 10 m.");
    expect(runProblems(s, { n: { value: "-1" } })[0].message).toBe("n: must be at least 0 m.");
    expect(runProblems(s, { n: { value: "abc" } })[0].message).toBe("n: enter a number.");
    expect(answerText(s[0].fields[0], { value: "5" })).toBe("5 m");
  });

  it("an optional number left empty is fine", () => {
    expect(runProblems([sec([f({ id: "n", type: "number", required: false, min: 1 })])], {})).toEqual([]);
  });

  const table = f({
    id: "t",
    label: "Hazards",
    type: "table",
    columns: [
      { id: "h", label: "Hazard", type: "text", required: true },
      { id: "r", label: "Risk score", type: "number" },
    ],
  });

  it("a required table needs a row with something in it", () => {
    const s = [sec([table])];
    expect(runProblems(s, {}).length).toBe(1);
    expect(runProblems(s, { t: { value: "", rows: [{ h: "", r: "" }] } }).length).toBe(1);
    expect(runProblems(s, { t: { value: "", rows: [{ h: "Falls", r: "6" }] } })).toEqual([]);
  });

  it("a table row is checked cell by cell, and blank rows are ignored", () => {
    const s = [sec([table])];
    const rows = [{ h: "Falls", r: "6" }, { h: "", r: "" }, { h: "", r: "4" }, { h: "Noise", r: "high" }];
    const msgs = runProblems(s, { t: { value: "", rows } }).map((p) => p.message);
    expect(msgs).toEqual(["Hazards, row 3: Hazard needs an answer.", "Hazards, row 4: Risk score must be a number."]);
  });

  it("a table reports as its own table, skipping blank rows", () => {
    const s = [{ ...sec([f({ id: "q", label: "Site" }), table]), title: "Risks" }];
    const answers: Answers = { q: { value: "Lot 4" }, t: { value: "", rows: [{ h: "Falls", r: "6" }, { h: "", r: "" }] } };
    const r = runReport({ title: "T", name: "Risk", date: "2026-06-10", by: "Sam", sections: s, answers }, "Harbour St");
    expect(r.blocks).toEqual([
      { kind: "table", heading: "Risks", columns: ["Item", "Answer", "Note"], rows: [["Site", "Lot 4", ""]] },
      { kind: "table", heading: "Risks: Hazards", columns: ["Hazard", "Risk score"], rows: [["Falls", "6"]] },
    ]);
  });

  it("time, pick several and tables read out as words", () => {
    expect(answerText(f({ id: "x", type: "time" }), { value: "07:30" })).toBe("07:30");
    expect(answerText(f({ id: "x", type: "multichoice" }), { value: "", values: ["a", "b"] })).toBe("a, b");
    expect(answerText(table, { value: "", rows: [{ h: "a" }, { h: "b" }] })).toBe("2 rows");
    expect(answerText(table, { value: "", rows: [{ h: "a" }] })).toBe("1 row");
  });

  it("notes are on for pass or fail unless set otherwise", () => {
    expect(noteAllowed(f({ id: "a", type: "passfail" }))).toBe(true);
    expect(noteAllowed(f({ id: "a", type: "yesno" }))).toBe(false);
    expect(noteAllowed(f({ id: "a", type: "text" }))).toBe(false);
    expect(noteAllowed(f({ id: "a", type: "text", allowNote: true }))).toBe(true);
    expect(noteAllowed(f({ id: "a", type: "passfail", allowNote: false }))).toBe(false);
  });
});

describe("building and publishing", () => {
  const good = () => def([sec([f({ id: "a", label: "Fenced" })])], { name: "Walk" });

  it("a good form has no problems", () => {
    expect(definitionProblems(good())).toEqual([]);
  });

  it("says what is wrong, in plain words", () => {
    expect(definitionProblems(def([sec([])], { name: " " }))).toEqual(["Give the form a name.", "Add at least one question."]);
    expect(definitionProblems(def([sec([f({ id: "h", type: "heading", required: false })])]))).toContain("Add at least one question.");
    expect(definitionProblems(def([{ ...sec([f({ id: "a" })]), title: "" }]))).toContain("Give every section a title.");
    expect(definitionProblems(def([sec([f({ id: "a", label: "" })])]))).toContain("Every question needs wording.");
    expect(definitionProblems(def([sec([f({ id: "a" }), f({ id: "a" })])]))).toContain("a: its id is used twice.");
    expect(definitionProblems(def([sec([f({ id: "a", type: "choice", options: ["only"] })])]))).toContain("a: give at least two answers to pick from.");
    expect(definitionProblems(def([sec([f({ id: "a", type: "table" })])]))).toContain("a: add at least one column.");
    expect(definitionProblems(def([sec([f({ id: "a", type: "table", columns: [{ id: "c", label: "C", type: "choice" }] })])])).join()).toMatch(/needs at least two answers/);
    expect(definitionProblems(def([sec([f({ id: "a", type: "number", min: 5, max: 1 })])]))).toContain("a: the lowest number is above the highest.");
    expect(definitionProblems(def([sec([f({ id: "a" }), f({ id: "h", type: "heading", required: true })])]))).toContain("h: a heading cannot be required.");
  });

  it("show only if must point at a question above, of a kind that can be tested", () => {
    const below = def([sec([f({ id: "a", showIf: { fieldId: "b", equals: "1" } }), f({ id: "b", type: "yesno" })])]);
    expect(definitionProblems(below)).toContain("a: it can only depend on a question above it.");
    const wrong = def([sec([f({ id: "b", type: "text" }), f({ id: "a", showIf: { fieldId: "b", equals: "1" } })])]);
    expect(definitionProblems(wrong).join()).toMatch(/can only depend on a pick-from-a-list/);
    const fine = def([sec([f({ id: "b", type: "yesno" }), f({ id: "a", showIf: { fieldId: "b", equals: "yes" } })])]);
    expect(definitionProblems(fine)).toEqual([]);
  });

  it("a draft cannot be used until it is published", () => {
    expect(isUsable(good())).toBe(false);
    const r = publish(good());
    expect(r.ok && r.def).toMatchObject({ status: "published", version: 1 });
    expect(r.ok && isUsable(r.def)).toBe(true);
  });

  it("a form with problems is not published", () => {
    const r = publish(def([sec([])]));
    expect(r.ok).toBe(false);
  });

  it("changing a published form makes the next version, and the old one is untouched", () => {
    const v1 = (publish(good()) as { def: FormDefinition }).def;
    const copy = draftOf(v1);
    expect(copy.status).toBe("draft");
    copy.sections[0].fields.push(f({ id: "b", label: "Gates locked" }));
    expect(v1.sections[0].fields.length).toBe(1);
    const v2 = (publish(copy, v1) as { def: FormDefinition }).def;
    expect(v2).toMatchObject({ status: "published", version: 2 });
    expect(v2.sections[0].fields.length).toBe(2);
    const v3 = (publish(draftOf(v2), v2) as { def: FormDefinition }).def;
    expect(v3.version).toBe(2);
  });

  it("publishing with nothing changed keeps the version", () => {
    const v1 = (publish(good()) as { def: FormDefinition }).def;
    const r = publish(draftOf(v1), v1);
    expect(r.ok && r.def.version).toBe(1);
  });

  it("a form is archived and brought back at the version it had", () => {
    const v1 = (publish(good()) as { def: FormDefinition }).def;
    const a = archive(v1);
    expect(isUsable(a)).toBe(false);
    expect(unarchive(a)).toMatchObject({ status: "published", version: 1 });
    expect(unarchive(v1)).toBe(v1);
  });

  it("a run's snapshot is a copy, so editing the form later changes nothing", () => {
    const v1 = (publish(good()) as { def: FormDefinition }).def;
    const snap = snapshotOf(v1);
    expect(snap).toMatchObject({ definitionId: "d1", version: 1, name: "Walk", purpose: "form" });
    v1.sections[0].fields[0].label = "Changed";
    expect(snap.sections[0].fields[0].label).toBe("Fenced");
  });
});

describe("meetings on the engine", () => {
  const legacy: TemplateSection[] = [
    { id: "s", title: "Check", items: [{ id: "t1", label: "Briefed", type: "tick", required: true }, { id: "t2", label: "Notes", type: "text", required: false }] },
  ];

  it("an older meeting's form and answers are read from its own copy", () => {
    const { snapshot, answers } = talkForm({ templateId: "x", templateName: "Wet weather", kind: "Pre-start meeting", snapshot: legacy, answers: { t1: "done", t2: "Wet" } });
    expect(snapshot).toMatchObject({ definitionId: "x", name: "Wet weather", purpose: "prestart" });
    expect(answers).toEqual({ t1: { value: "yes" }, t2: { value: "Wet" } });
  });

  it("a meeting with no template at all has no questions", () => {
    expect(talkForm({}).snapshot.sections).toEqual([]);
  });

  it("a new meeting reads from its form copy", () => {
    const formSnapshot = { definitionId: "d", version: 2, name: "N", purpose: "toolbox" as const, sections: [sec([f({ id: "q" })])] };
    expect(talkForm({ formSnapshot, formAnswers: { q: { value: "x" } }, snapshot: legacy, answers: { t1: "done" } })).toEqual({ snapshot: formSnapshot, answers: { q: { value: "x" } } });
  });

  it("changing an answer on an older meeting keeps both copies, and the older answers in step", () => {
    const t = { kind: "Toolbox talk" as const, snapshot: legacy, answers: {} };
    const patch = talkAnswerPatch(t, { t1: { value: "yes" }, t2: { value: "Wet" } });
    expect(patch.formSnapshot?.sections[0].fields.map((x) => x.id)).toEqual(["t1", "t2"]);
    expect(patch.answers).toEqual({ t1: "done", t2: "Wet" });
    expect(patch.formAnswers).toEqual({ t1: { value: "yes" }, t2: { value: "Wet" } });
  });

  it("a table or photo answer is kept in the new copy and left out of the older one", () => {
    const formSnapshot = { definitionId: "d", version: 1, name: "N", purpose: "prestart" as const, sections: [sec([f({ id: "t1", type: "tick" }), f({ id: "tb", type: "table", columns: [{ id: "c", label: "C", type: "text" }] })])] };
    const t = { formSnapshot, snapshot: [{ id: "s", title: "S", items: [{ id: "t1", label: "t1", type: "tick" as const, required: true }] }], answers: {} };
    const patch = talkAnswerPatch(t, { t1: { value: "yes" }, tb: { value: "", rows: [{ c: "Edge" }] } });
    expect(patch.answers).toEqual({ t1: "done" });
    expect(patch.formAnswers?.tb.rows).toEqual([{ c: "Edge" }]);
  });

  it("kinds and purposes line up", () => {
    expect(purposeForKind("Toolbox talk")).toBe("toolbox");
    expect(isMeetingPurpose("prestart")).toBe(true);
    expect(isMeetingPurpose("form")).toBe(false);
    expect(isMeetingPurpose("inspection")).toBe(false);
  });
});

describe("inspections on the engine", () => {
  const old = { kind: "Daily site walk", items: [{ id: "i0", text: "Walkways clear", result: "pass" as const, note: "" }, { id: "i1", text: "Edges guarded", result: null, note: "" }] };

  it("an older inspection is read from its items", () => {
    const { snapshot, answers } = inspectionForm(old);
    expect(snapshot.sections[0].fields.map((x) => [x.id, x.type])).toEqual([["i0", "passfail"], ["i1", "passfail"]]);
    expect(answers).toEqual({ i0: { value: "pass" } });
  });

  it("a new inspection reads from its own copy of the checklist", () => {
    const formSnapshot = { definitionId: "d", version: 3, name: "N", purpose: "inspection" as const, sections: [sec([f({ id: "q", type: "passfail" })])] };
    expect(inspectionForm({ ...old, formSnapshot, formAnswers: { q: { value: "fail" } } })).toEqual({ snapshot: formSnapshot, answers: { q: { value: "fail" } } });
  });

  it("changing an answer keeps the older items in step with the pass, fail or N/A questions only", () => {
    const formSnapshot = { definitionId: "d", version: 1, name: "N", purpose: "inspection" as const, sections: [sec([f({ id: "a", type: "passfail" }), f({ id: "r", type: "number" }), f({ id: "b", type: "passfail" })])] };
    const patch = inspectionAnswerPatch({ ...old, formSnapshot }, { a: { value: "fail", note: "Loose", files: [] }, r: { value: "12" } });
    expect(patch.items.map((i) => [i.id, i.result, i.note])).toEqual([["a", "fail", "Loose"], ["b", null, ""]]);
    expect(patch.formAnswers?.r).toEqual({ value: "12" });
  });

  it("only a pass or fail question newly failed raises an action, and not twice", () => {
    const snap = { definitionId: "d", version: 1, name: "N", purpose: "inspection" as const, sections: [sec([f({ id: "a", type: "passfail" }), f({ id: "b", type: "passfail" }), f({ id: "c", type: "yesno" })])] };
    expect(newlyFailed(snap, {}, { a: { value: "fail" }, c: { value: "no" } }).map((x) => x.id)).toEqual(["a"]);
    expect(newlyFailed(snap, { a: { value: "fail" } }, { a: { value: "fail", note: "x" }, b: { value: "fail" } }).map((x) => x.id)).toEqual(["b"]);
    expect(newlyFailed(snap, { a: { value: "fail" } }, { a: { value: "pass" } })).toEqual([]);
  });

  it("a question hidden by show-only-if cannot raise an action", () => {
    const snap = { definitionId: "d", version: 1, name: "N", purpose: "inspection" as const, sections: [sec([f({ id: "gate", type: "yesno" }), f({ id: "a", type: "passfail", showIf: { fieldId: "gate", equals: "yes" } })])] };
    expect(newlyFailed(snap, {}, { gate: { value: "no" }, a: { value: "fail" } })).toEqual([]);
  });

  it("a checklist needs at least one pass or fail question to be published", () => {
    const d = { ...fromInspectionList("Plant check", ["Guards fitted"]), sections: [sec([f({ id: "r", type: "number" })])] };
    expect(definitionProblems(d).join(" ")).toMatch(/pass or fail/);
    expect(definitionProblems({ ...d, purpose: "form" }).join(" ")).not.toMatch(/pass or fail/);
    expect(definitionProblems(fromInspectionList("Plant check", ["Guards fitted"]))).toEqual([]);
  });
});
