import { readFileSync } from "node:fs";
import { join } from "node:path";
import mammoth from "mammoth";
import { describe, expect, it } from "vitest";
import { definitionProblems, publish, allFields } from "../form-engine";
import { blocksToDraft, blocksToText, draftCounts, draftToDefinition, guessType, htmlToBlocks, normaliseImport, textToBlocks } from "../form-import";

const docxDraft = async () => {
  const buffer = readFileSync(join(__dirname, "fixtures", "scaffold-handover.docx"));
  const { value } = await mammoth.convertToHtml({ buffer });
  return { html: value, blocks: htmlToBlocks(value), draft: blocksToDraft(htmlToBlocks(value), "scaffold-handover.docx") };
};

const shape = (d: ReturnType<typeof blocksToDraft>) => d.sections.map((s) => [s.title, s.fields.map((f) => `${f.type}:${f.label}`)]);

describe("reading a Word file", () => {
  it("keeps headings, ticks, answer tables and fill-in tables from a real .docx", async () => {
    const { draft } = await docxDraft();
    expect(draft.name).toBe("Scaffold Handover Checklist");
    expect(draft.reader).toBe("rules");
    expect(shape(draft)).toEqual([
      ["Questions", ["text:Site", "date:Date", "text:Inspector name"]],
      ["Base and footing", ["tick:Base plates sit on firm, level ground", "tick:Sole boards under every standard", "tick:Is the scaffold tagged?"]],
      ["Access and edges", ["yesno:Ladder access fitted and secured", "yesno:Guardrails and toeboards complete", "yesno:Gaps between platform and wall closed"]],
      ["Hazards found", ["table:Hazards found"]],
      ["Sign-off", ["signature:Signature", "number:Maximum platform load"]],
    ]);
  });

  it("reads the table columns, the unit and the reason for each choice", async () => {
    const { draft } = await docxDraft();
    const all = draft.sections.flatMap((s) => s.fields);
    const table = all.find((f) => f.type === "table")!;
    expect(table.columns).toEqual([{ label: "Hazard", type: "text" }, { label: "Control", type: "text" }, { label: "Date actioned", type: "date" }]);
    expect(all.find((f) => f.type === "number")).toMatchObject({ unit: "kg", confidence: "medium" });
    expect(all.find((f) => f.label === "Ladder access fitted and secured")?.why).toMatch(/Yes \/ No \/ N\/A|columns/);
    expect(all.every((f) => f.source && f.why)).toBe(true);
  });

  it("becomes a form that can be published", async () => {
    const { draft } = await docxDraft();
    const def = draftToDefinition(draft, { purpose: "form" }, { fileName: "scaffold-handover.docx", today: "2026-12-21" });
    expect(def).toMatchObject({ status: "draft", version: 0, purpose: "form", source: { kind: "ai-import", fileName: "scaffold-handover.docx", importedAt: "2026-12-21" } });
    expect(definitionProblems(def)).toEqual([]);
    expect(publish(def)).toMatchObject({ ok: true });
    const ids = allFields(def.sections).map((f) => f.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("a Word file's text for the AI keeps the tables readable", async () => {
    const { blocks } = await docxDraft();
    const text = blocksToText(blocks);
    expect(text).toContain("# Scaffold Handover Checklist");
    expect(text).toContain("Item | Yes | No | N/A");
    expect(text).toContain("[ ] Base plates sit on firm, level ground");
  });
});

describe("htmlToBlocks", () => {
  it("reads lists, entities and a bold line as a heading", () => {
    const b = htmlToBlocks("<p><strong>Plant &amp; equipment</strong></p><ul><li>Guards fitted</li><li>\u2610 Lights work</li></ul><ol><li>First</li></ol><p>A sentence that ends.</p>");
    expect(b).toEqual([
      { kind: "heading", text: "Plant & equipment" },
      { kind: "item", text: "Guards fitted", boxed: false },
      { kind: "item", text: "Lights work", boxed: true },
      { kind: "item", text: "First", boxed: false },
      { kind: "para", text: "A sentence that ends." },
    ]);
  });
  it("ignores empty paragraphs and empty tables", () => {
    expect(htmlToBlocks("<p></p><p>&nbsp;</p><table><tr><td></td></tr></table>")).toEqual([]);
  });
});

describe("reading pasted text", () => {
  it("finds headings, boxes, numbered lines and fill-in lines", () => {
    const text = ["DAILY PRE-START", "", "Site: ________", "Operator name:", "", "MACHINE CHECKS", "[ ] Seat belt works", "[x] Horn works", "1. Lights are clear", "2) Is the fire extinguisher in date?", "Hydraulic oil level (L): ____"].join("\n");
    const d = blocksToDraft(textToBlocks(text));
    expect(d.name).toBe("DAILY PRE-START");
    expect(shape(d)).toEqual([
      ["Questions", ["text:Site", "text:Operator name"]],
      ["MACHINE CHECKS", ["tick:Seat belt works", "tick:Horn works", "tick:Lights are clear", "yesno:Is the fire extinguisher in date?", "number:Hydraulic oil level"]],
    ]);
  });

  it("reads tab or bar separated lines as a table", () => {
    const b = textToBlocks("Task\tHazard\tControl\nWelding\tFire\tExtinguisher");
    expect(b[0]).toMatchObject({ kind: "table" });
    expect(textToBlocks("Task\tHazard\tControl")[0]).toEqual({ kind: "table", rows: [["Task", "Hazard", "Control"]] });
    const md = textToBlocks("| Item | Yes | No |\n|---|---|---|\n| Guard fitted | | |");
    expect(md[0]).toEqual({ kind: "table", rows: [["Item", "Yes", "No"], ["Guard fitted", "", ""]] });
    const d = blocksToDraft(md);
    expect(d.sections[0].fields).toMatchObject([{ type: "yesno", label: "Guard fitted" }]);
  });

  it("says so when nothing can be read, and falls back to the file name", () => {
    const d = blocksToDraft(textToBlocks(""), "site_walk-form.pdf");
    expect(d.sections).toEqual([]);
    expect(d.notes.join(" ")).toMatch(/No questions/);
    expect(d.name).toBe("site walk form");
  });

  it("keeps a filled-in table as written text and tells the reviewer", () => {
    const d = blocksToDraft([{ kind: "table", rows: [["Risk", "Rating", "Owner"], ["Falls", "High", "Foreman"], ["Dust", "Low", "Labourer"], ["Noise", "Medium", "Foreman"]] }]);
    expect(d.sections[0].fields[0]).toMatchObject({ type: "heading", confidence: "low" });
    expect(d.notes.join(" ")).toMatch(/filled rows/);
  });
});

describe("guessType", () => {
  const t = (s: string, o = {}) => guessType(s, o);
  it("takes the answers from the wording", () => {
    expect(t("Guards fitted (Yes / No / N/A)")).toMatchObject({ type: "yesno", label: "Guards fitted", confidence: "high" });
    expect(t("Edge protection: Pass / Fail")).toMatchObject({ type: "passfail", label: "Edge protection" });
    expect(t("Housekeeping Satisfactory / Unsatisfactory / N/A")).toMatchObject({ type: "passfail", label: "Housekeeping" });
    expect(t("Condition: Good / Fair / Poor")).toMatchObject({ type: "choice", options: ["Good", "Fair", "Poor"], label: "Condition" });
    expect(t("Supervisor signature")).toMatchObject({ type: "signature" });
    expect(t("Print name")).toMatchObject({ type: "text" });
    expect(t("Date of inspection")).toMatchObject({ type: "date" });
    expect(t("Start time")).toMatchObject({ type: "time" });
    expect(t("Photo of the work area")).toMatchObject({ type: "photo" });
    expect(t("Wind speed (km/h)")).toMatchObject({ type: "number", unit: "km/h", label: "Wind speed" });
    expect(t("Number of workers on site")).toMatchObject({ type: "number" });
  });
  it("does not mistake other words for a date or a time", () => {
    expect(t("Update the register")).not.toMatchObject({ type: "date" });
    expect(t("Lifetime warranty seen")).not.toMatchObject({ type: "time" });
  });
  it("is honest when it is guessing", () => {
    expect(t("Is it safe?")).toMatchObject({ type: "yesno", confidence: "medium" });
    expect(t("Barriers are in place")).toMatchObject({ type: "tick", confidence: "low" });
    expect(t("Barriers are in place", { boxed: true })).toMatchObject({ type: "tick", confidence: "high" });
    expect(t("Comments")).toMatchObject({ type: "text", confidence: "high" });
  });
});

describe("normaliseImport (what the AI sends back)", () => {
  it("keeps good output as it is", () => {
    const d = normaliseImport({ name: "Crane lift", sections: [{ title: "Setup", fields: [{ label: "Tag line fitted", type: "passfail", required: true, confidence: "high", source: "Tag line fitted", why: "A check." }, { label: "Load (t)", type: "number", unit: "t", confidence: "medium" }] }], notes: ["Page 2 was blurry."] });
    expect(d.reader).toBe("ai");
    expect(d.name).toBe("Crane lift");
    expect(d.sections[0].fields[0]).toMatchObject({ type: "passfail", required: true, confidence: "high" });
    expect(d.sections[0].fields[1]).toMatchObject({ unit: "t", required: true });
    expect(d.notes).toEqual(["Page 2 was blurry."]);
  });
  it("turns a kind of answer the product does not have into a flagged written answer", () => {
    const f = normaliseImport({ sections: [{ title: "A", fields: [{ label: "Draw the layout", type: "sketch", confidence: "high" }] }] }).sections[0].fields[0];
    expect(f).toMatchObject({ type: "text", confidence: "low" });
    expect(f.why).toMatch(/not available/);
  });
  it("needs two answers for a list, columns for a table, and drops empty questions", () => {
    const d = normaliseImport({ sections: [{ title: "A", fields: [{ label: "Weather", type: "choice", options: ["Fine"] }, { label: "Rows", type: "table" }, { label: "", type: "text" }, { label: "Cond", type: "choice", options: ["Good", "Poor"] }] }] });
    expect(d.sections[0].fields.map((f) => [f.label, f.type])).toEqual([["Weather", "text"], ["Rows", "text"], ["Cond", "choice"]]);
  });
  it("copes with rubbish and long text", () => {
    expect(normaliseImport(null).sections).toEqual([]);
    expect(normaliseImport("hello", "blank.docx")).toMatchObject({ name: "blank", sections: [] });
    const d = normaliseImport({ name: "x".repeat(500), sections: [{ title: "T", fields: [{ label: "y".repeat(900), type: "text" }] }] });
    expect(d.name).toHaveLength(120);
    expect(d.sections[0].fields[0].label).toHaveLength(300);
  });
  it("cleans table columns", () => {
    const f = normaliseImport({ sections: [{ title: "A", fields: [{ label: "Hazards", type: "table", columns: [{ label: "Hazard", type: "text" }, { label: "Risk", type: "choice", options: ["High", "Low"] }, { label: "Odd", type: "weird" }, { label: "", type: "text" }] }] }] }).sections[0].fields[0];
    expect(f.columns).toEqual([{ label: "Hazard", type: "text" }, { label: "Risk", type: "choice", options: ["High", "Low"] }, { label: "Odd", type: "text" }]);
  });
});

describe("draftToDefinition", () => {
  const draft = normaliseImport({ name: "Plant check", sections: [{ title: "Checks", fields: [{ label: "Guards fitted", type: "tick" }, { label: "Lights work", type: "yesno" }, { label: "Hours", type: "number" }, { label: "Intro", type: "heading", required: true }] }] });

  it("an inspection answers pass or fail, so a failed item can raise an action", () => {
    const d = draftToDefinition(draft, { purpose: "inspection" });
    expect(allFields(d.sections).map((f) => f.type)).toEqual(["passfail", "passfail", "number", "heading"]);
    expect(allFields(d.sections).find((f) => f.type === "heading")?.required).toBe(false);
    expect(definitionProblems(d)).toEqual([]);
  });

  it("a meeting template takes its kind and purpose", () => {
    const d = draftToDefinition(draft, { purpose: "meeting", meetingKind: "Toolbox talk" });
    expect(d).toMatchObject({ purpose: "toolbox", meetingKind: "Toolbox talk", category: "Toolbox talk", status: "draft" });
  });

  it("a form of any other purpose keeps the kinds of answer as read", () => {
    const d = draftToDefinition(draft, { purpose: "form", category: "Plant" });
    expect(allFields(d.sections).map((f) => f.type)).toEqual(["tick", "yesno", "number", "heading"]);
    expect(d.category).toBe("Plant");
  });

  it("an inspection with no pass or fail question cannot be published, and says why", () => {
    const d = draftToDefinition(normaliseImport({ sections: [{ title: "A", fields: [{ label: "Notes", type: "text" }] }] }), { purpose: "inspection" });
    expect(definitionProblems(d).join(" ")).toMatch(/pass or fail/);
  });

  it("an empty draft still gives a form the builder can open", () => {
    const d = draftToDefinition({ name: "", sections: [], notes: [], reader: "rules" }, { purpose: "form" });
    expect(d.name).toBe("Imported form");
    expect(d.sections).toHaveLength(1);
  });
});

describe("draftCounts", () => {
  it("counts questions and the ones to check, leaving instructions out", () => {
    const d = normaliseImport({ sections: [{ title: "A", fields: [{ label: "One", type: "text", confidence: "high" }, { label: "Two", type: "tick", confidence: "low" }, { label: "Note", type: "heading", confidence: "low" }] }] });
    expect(draftCounts(d)).toEqual({ questions: 2, toCheck: 1 });
  });
});
