/**
 * Reading a company's own form (Word, PDF, photo or pasted text) into a draft form.
 *
 * Two readers feed the same draft: the AI (server task `formImport`, whose output is cleaned by `normaliseImport`)
 * and a plain rule-based reader for text and Word files (`blocksToDraft`), which works with no AI connected.
 * A draft is only ever a proposal. It is shown on a review screen, opened in the builder, and is not usable until a
 * person publishes it. Pure functions, so every rule is tested without a screen or a model.
 */

import type { MeetingKind } from "./data";
import { FIELD_TYPE_LIST, purposeForKind, type ColumnType, type FieldType, type FormDefinition, type FormField, type FormPurpose, type FormSection, type TableColumn } from "./form-engine";
import { newId, type IdMaker } from "./form-library";

export type Confidence = "high" | "medium" | "low";

export type DraftColumn = { label: string; type: ColumnType; options?: string[] };

export type DraftField = {
  label: string;
  type: FieldType;
  required: boolean;
  options?: string[];
  columns?: DraftColumn[];
  help?: string;
  unit?: string;
  confidence: Confidence;
  /** the wording in the original this came from, so the reviewer can check it */
  source: string;
  /** why this kind of answer was chosen, in plain words */
  why: string;
};

export type DraftSection = { title: string; fields: DraftField[] };

export type ImportDraft = {
  name: string;
  sections: DraftSection[];
  /** what could not be read, or what to look at */
  notes: string[];
  reader: "ai" | "rules";
};

/* ---------- blocks: the original, as structure ---------- */

export type Block =
  | { kind: "heading"; text: string }
  | { kind: "para"; text: string }
  | { kind: "item"; text: string; boxed: boolean }
  | { kind: "table"; rows: string[][] };

const BOX = "\u2610\u25A1\u2751\u2752\u274F\u274D\u25FB\u25A2";
const BOX_START = new RegExp(`^\\s*(?:[${BOX}]|\\[\\s?[xX]?\\s?\\]|\\(\\s?[xX]?\\s?\\))\\s*`);
const BULLET_START = /^\s*(?:[-*\u2022\u25CF\u25CB\u25AA\u2013]|\d{1,3}(?:\.\d{1,3})*[.)]|[a-z][.)])\s+/;
const BLANK_RUN = /[_\u2026.\u2014-]{4,}\s*$/;

const clean = (s: string) => s.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim();

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s
    .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n: string) => ENTITIES[n])
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)));
const stripTags = (s: string) => clean(decode(s.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")));

/** Pasted or extracted plain text as blocks. Lines with tabs or bars in a row are a table. */
export function textToBlocks(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const out: Block[] = [];
  let rows: string[][] = [];
  const flush = () => {
    // a lone line of three or more cells is the header of a table to fill in
    if (rows.length >= 2 || (rows.length === 1 && rows[0].length >= 3)) out.push({ kind: "table", rows });
    else for (const r of rows) out.push({ kind: "para", text: r.join(" ") });
    rows = [];
  };
  for (const raw of lines) {
    const line = raw.replace(/\s+$/, "");
    if (!line.trim()) {
      flush();
      continue;
    }
    if (/\t/.test(line) || /\s\|\s|^\s*\|.*\|\s*$/.test(line)) {
      const cells = line.split(/\t|\|/).map(clean);
      // the outer bars of a bar table are borders, not cells
      if (/^\s*\|/.test(line)) cells.shift();
      if (/\|\s*$/.test(line)) cells.pop();
      if (cells.some(Boolean) && cells.length >= 2) {
        // a markdown divider row is not a row
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        continue;
      }
    }
    flush();
    const t = clean(line);
    if (BOX_START.test(line)) out.push({ kind: "item", text: clean(line.replace(BOX_START, "")), boxed: true });
    else if (BULLET_START.test(line)) out.push({ kind: "item", text: clean(line.replace(BULLET_START, "")), boxed: false });
    else out.push({ kind: "para", text: t });
  }
  flush();
  return out;
}

/** The plain HTML a Word file is turned into (headings, paragraphs, lists, tables) as blocks. */
export function htmlToBlocks(html: string): Block[] {
  const out: Block[] = [];
  const re = /<(h[1-6]|p|ul|ol|table)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) {
    const tag = m[1].toLowerCase();
    const inner = m[2];
    if (tag[0] === "h") {
      const t = stripTags(inner);
      if (t) out.push({ kind: "heading", text: t });
    } else if (tag === "p") {
      const t = stripTags(inner);
      if (!t) continue;
      const boldOnly = /^\s*<(strong|b)>[\s\S]*<\/\1>\s*$/i.test(inner) && !/<\/(strong|b)>[\s\S]*<(strong|b)>/i.test(inner) && t.length <= 70 && !/[.?]$/.test(t);
      if (boldOnly) out.push({ kind: "heading", text: t });
      else if (BOX_START.test(t)) out.push({ kind: "item", text: clean(t.replace(BOX_START, "")), boxed: true });
      else out.push({ kind: "para", text: t });
    } else if (tag === "ul" || tag === "ol") {
      for (const li of inner.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        const t = stripTags(li[1]);
        if (!t) continue;
        out.push({ kind: "item", text: clean(t.replace(BOX_START, "")), boxed: BOX_START.test(t) });
      }
    } else {
      const rows: string[][] = [];
      for (const tr of inner.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
        const cells = [...tr[1].matchAll(/<t[dh]\b[^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => stripTags(c[1]));
        if (cells.some(Boolean)) rows.push(cells);
      }
      if (rows.length) out.push({ kind: "table", rows });
    }
  }
  return out;
}

/** Blocks back to plain text, tables with bars between cells. This is what the AI is sent for a Word file. */
export function blocksToText(blocks: Block[]): string {
  return blocks
    .map((b) => {
      if (b.kind === "heading") return `# ${b.text}`;
      if (b.kind === "item") return `${b.boxed ? "[ ] " : "- "}${b.text}`;
      if (b.kind === "table") return b.rows.map((r) => r.join(" | ")).join("\n");
      return b.text;
    })
    .join("\n");
}

/* ---------- deciding the kind of answer ---------- */

type Guess = { type: FieldType; label: string; confidence: Confidence; why: string; options?: string[]; unit?: string };

const YES_NO = /\b(?:yes\s*[/\\,|]\s*no(?:\s*[/\\,|]\s*(?:n\/?a|not applicable))?|y\s*[/\\]\s*n(?:\s*[/\\]\s*n\/?a)?)\b/i;
const PASS_FAIL = /\b(?:pass\s*[/\\,|]\s*fail(?:\s*[/\\,|]\s*(?:n\/?a|not applicable))?|satisfactory\s*[/\\,|]\s*unsatisfactory(?:\s*[/\\,|]\s*n\/?a)?|compliant\s*[/\\,|]\s*non-?\s?compliant(?:\s*[/\\,|]\s*n\/?a)?|ok\s*[/\\,|]\s*not ok(?:\s*[/\\,|]\s*n\/?a)?)\b/i;
const OPTION_LIST = /[\s(:-]+((?:[A-Za-z][\w'-]*(?: [A-Za-z][\w'-]*){0,2})(?:\s*\/\s*[A-Za-z][\w'-]*(?: [A-Za-z][\w'-]*){0,2}){2,5})\s*\)?\s*$/;
const UNIT = /\((kg|g|t|mm|cm|m|km|km\/h|m\/s|kpa|mpa|psi|bar|kw|v|a|l|ml|°c|c|%|db|lux|ppm|mg\/m3)\)\s*:?\s*$/i;

/** Decide the kind of answer from the wording, and say why. */
export function guessType(rawLabel: string, opts: { boxed?: boolean; blank?: boolean } = {}): Guess {
  const label = clean(rawLabel.replace(BLANK_RUN, "").replace(/\s*:\s*$/, ""));
  const lower = label.toLowerCase();

  const pf = label.match(PASS_FAIL);
  if (pf) return { type: "passfail", label: clean(label.replace(PASS_FAIL, "").replace(/[()[\]\s:/-]+$/, "")), confidence: "high", why: `It lists "${pf[0]}", so it is pass, fail or N/A.` };
  const yn = label.match(YES_NO);
  if (yn) return { type: "yesno", label: clean(label.replace(YES_NO, "").replace(/[()[\]\s:/-]+$/, "")), confidence: "high", why: `It lists "${yn[0]}", so it is yes, no or N/A.` };

  if (/^(print(ed)? )?name\b|\bname of\b|\bfull name\b/.test(lower) && !/signature|signed/.test(lower)) return { type: "text", label, confidence: "high", why: "A name is written out." };
  if (/\b(signature|signed by|sign off|sign-off|signed)\b/.test(lower)) return { type: "signature", label, confidence: "high", why: "The wording asks for a signature." };
  if (/\b(photo|photograph|picture|attach|attachment)\b/.test(lower)) return { type: "photo", label, confidence: "medium", why: "The wording asks for a photo or attachment." };
  // "in date" is a check on something, not a place to write a date
  if (/\bdate\b/.test(lower) && !/\b(update|validate|mandate|candidate)\b|\b(in|out of|up to|up-to) date\b|\?$/.test(lower)) return { type: "date", label, confidence: "high", why: "The wording asks for a date." };
  if (/\btime\b/.test(lower) && !/\b(sometime|times|lifetime|timetable)\b/.test(lower)) return { type: "time", label, confidence: "medium", why: "The wording asks for a time." };

  const unit = label.match(UNIT);
  if (unit) return { type: "number", label: clean(label.replace(UNIT, "")), unit: unit[1], confidence: "medium", why: `A measurement in ${unit[1]}, so a number.` };
  if (/^(number of|no\.? of|how many|qty|quantity)\b/.test(lower)) return { type: "number", label, confidence: "medium", why: "It asks for a count or quantity, so a number." };

  const list = label.match(OPTION_LIST);
  if (list) {
    const options = list[1].split("/").map(clean).filter(Boolean);
    if (options.length >= 3 && options.every((o) => o.length <= 24)) return { type: "choice", label: clean(label.slice(0, list.index).replace(/[:(\s-]+$/, "")) || label, options, confidence: "medium", why: `It lists ${options.length} answers separated by slashes, so the person picks one.` };
  }

  if (opts.boxed) return { type: "tick", label, confidence: "high", why: "It has a box to tick." };
  if (/\?$/.test(label)) return { type: "yesno", label, confidence: "medium", why: "It is a question, so yes, no or N/A. Change it if it needs a written answer." };
  if (opts.blank) return { type: "text", label, confidence: "high", why: "A line is left to write on." };
  if (/\b(comments?|notes?|details?|description|describe|reason|remarks|actions? taken|other)\b/.test(lower)) return { type: "text", label, confidence: "high", why: "The wording asks for a written answer." };
  return { type: "tick", label, confidence: "low", why: "It reads as a statement to confirm. Check whether it needs ticking, pass or fail, or writing." };
}

const ANSWER_WORDS = /^(yes|no|n\/?a|not applicable|pass|fail|ok|not ok|y|n|satisfactory|unsatisfactory|compliant|non-?\s?compliant|done|tick|checked|✓|✔)$/i;
const isAnswerHeader = (c: string) => ANSWER_WORDS.test(c.trim());

function columnType(label: string): ColumnType {
  const l = label.toLowerCase();
  if (/\bdate\b/.test(l)) return "date";
  if (/^(qty|quantity|no\.?|number|count|total)\b|\((kg|mm|m|km|%)\)/.test(l)) return "number";
  return "text";
}

/* ---------- the rule-based reader ---------- */

const looksLikeHeading = (t: string) => {
  if (t.length < 3 || t.length > 70 || /[.?!]$/.test(t)) return false;
  const letters = t.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 3 && letters === letters.toUpperCase()) return true;
  return /:$/.test(t) && t.length <= 50;
};

function fieldFromTableRow(first: string, header: string[], answerCols: number[], rowCells: string[]): DraftField {
  const isYesNo = header.some((h) => /^(yes|y)$/i.test(h.trim()));
  const isPass = header.some((h) => /^(pass|satisfactory|compliant|ok)$/i.test(h.trim()));
  const type: FieldType = isPass ? "passfail" : isYesNo ? "yesno" : "tick";
  const answers = answerCols.map((i) => header[i]).join(" / ");
  return {
    label: first,
    type,
    required: true,
    confidence: "high",
    source: rowCells.filter(Boolean).join(" | "),
    why: type === "tick" ? "A row with a box column, so a tick." : `The table has the columns ${answers}, so this row is ${type === "passfail" ? "pass, fail or N/A" : "yes, no or N/A"}.`,
  };
}

/** Turn the blocks of a document into a draft form, using only the shape of the page. */
export function blocksToDraft(blocks: Block[], fileName = ""): ImportDraft {
  const notes: string[] = [];
  const sections: DraftSection[] = [];
  let current: DraftSection | null = null;
  const into = (title = "Questions") => (current ??= (sections.push({ title, fields: [] }), sections[sections.length - 1]));
  const open = (title: string) => {
    current = { title, fields: [] };
    sections.push(current);
  };

  const firstHeading = blocks.find((b) => b.kind === "heading");
  let name = firstHeading?.kind === "heading" ? firstHeading.text : "";
  let usedTitle = !!name;

  const push = (f: DraftField) => into().fields.push(f);

  blocks.forEach((b, idx) => {
    if (b.kind === "heading") {
      // the first heading is the form's name, not a section
      if (usedTitle && b === firstHeading && !sections.length && !current) {
        usedTitle = false;
        return;
      }
      open(b.text.replace(/:$/, ""));
      return;
    }
    if (b.kind === "item") {
      const g = guessType(b.text, { boxed: b.boxed });
      push({ label: g.label, type: g.type, required: true, options: g.options, unit: g.unit, confidence: g.confidence, source: b.text, why: g.why });
      return;
    }
    if (b.kind === "para") {
      const next = blocks[idx + 1];
      // a short line before items or a table is a section title
      // (a line ending in a colon is a title only when items or a table follow, otherwise it is a place to write)
      const titled = /:$/.test(b.text) ? next?.kind === "item" || next?.kind === "table" : next && (next.kind === "item" || next.kind === "table" || next.kind === "para");
      if (looksLikeHeading(b.text) && titled) {
        if (!name && !sections.length) name = b.text.replace(/:$/, "");
        else open(b.text.replace(/:$/, ""));
        return;
      }
      // "Label: ______" or a bare "Label:" is a place to write
      const blank = BLANK_RUN.test(b.text) || /:$/.test(b.text);
      if ((blank || /^[A-Za-z][\w /&'-]{1,40}:\s*\S{0,3}$/.test(b.text)) && b.text.length <= 80) {
        const g = guessType(b.text, { blank: true });
        push({ label: g.label, type: g.type, required: g.type !== "text" || !/comment|notes?|other/i.test(g.label), options: g.options, unit: g.unit, confidence: g.confidence, source: b.text, why: g.why });
        return;
      }
      if (!name && !sections.length && b.text.length <= 70) {
        name = b.text;
        return;
      }
      if (b.text.length > 12) push({ label: b.text.length > 60 ? "Instructions" : b.text, type: "heading", required: false, help: b.text.length > 60 ? b.text : undefined, confidence: "medium", source: b.text, why: "Printed text with no place to answer, so it is kept as an instruction." });
      return;
    }
    // a table
    const [header, ...body] = b.rows;
    if (!header) return;
    const answerCols = header.map((h, i) => (i > 0 && isAnswerHeader(h) ? i : -1)).filter((i) => i >= 0);
    const labelCol = 0;
    if (answerCols.length) {
      for (const r of body) if (r[labelCol]?.trim()) push(fieldFromTableRow(r[labelCol].trim(), header, answerCols, r));
      const extra = header.findIndex((h, i) => i > 0 && !isAnswerHeader(h) && /comment|note|action|remark/i.test(h));
      if (extra > 0) notes.push(`The "${header[extra]}" column of a table became a note on each question.`);
      return;
    }
    const blankBody = body.length > 0 && body.every((r) => r.slice(1).every((c) => !c.trim())) && header.length >= 2;
    const emptyRows = body.length === 0 || body.every((r) => r.every((c) => !c.trim()));
    if (emptyRows || (header.length >= 3 && body.length <= 2)) {
      push({
        label: sections.length ? current?.title ?? "Table" : header[0] || "Table",
        type: "table",
        required: false,
        columns: header.filter(Boolean).map((h) => ({ label: h, type: columnType(h) })),
        confidence: "medium",
        source: header.join(" | "),
        why: "A table to fill in, so a table with rows that can be added.",
      });
      return;
    }
    if (blankBody) {
      // a list of things in the first column, each to be answered in the rest of the row
      for (const r of body) if (r[0]?.trim()) {
        const g = guessType(r[0].trim());
        push({ label: g.label, type: g.type, required: true, options: g.options, confidence: "low", source: r.filter(Boolean).join(" | "), why: `A row of a table with blank cells. ${g.why}` });
      }
      return;
    }
    notes.push(`A table of ${body.length} filled rows starting "${header.join(" | ")}" was left as written text. Check whether it should be a table to fill in.`);
    push({ label: header.filter(Boolean).join(" / ") || "Table", type: "heading", required: false, help: [header, ...body].map((r) => r.join(" | ")).join("\n"), confidence: "low", source: header.join(" | "), why: "A table that is already filled in, kept as an instruction." });
  });

  const kept = sections.filter((s) => s.fields.length);
  if (!kept.length) notes.push("No questions could be found. The document may be a scan or image, or have no list of checks.");
  if (!name) name = fileName.replace(/\.[a-z0-9]+$/i, "").replace(/[_-]+/g, " ").trim();
  return { name: name || "Imported form", sections: kept, notes, reader: "rules" };
}

/* ---------- cleaning what the AI sends back ---------- */

const TYPES = new Set<string>(FIELD_TYPE_LIST.map((t) => t.id));
const COLUMN_TYPES = new Set<string>(["text", "number", "date", "choice", "yesno"]);
const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const rec = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** The AI's answer, made safe: unknown kinds of answer become written answers, and everything is length-limited. */
export function normaliseImport(raw: unknown, fallbackName = ""): ImportDraft {
  const r = rec(raw);
  const sections: DraftSection[] = [];
  const notes = arr(r.notes).map((n) => str(n, 300)).filter(Boolean).slice(0, 12);
  for (const s of arr(r.sections).slice(0, 30)) {
    const sr = rec(s);
    const fields: DraftField[] = [];
    for (const f of arr(sr.fields).slice(0, 120)) {
      const fr = rec(f);
      const label = str(fr.label, 300);
      if (!label) continue;
      const claimed = str(fr.type, 20);
      const known = TYPES.has(claimed);
      let type = (known ? claimed : "text") as FieldType;
      let options = arr(fr.options).map((o) => str(o, 80)).filter(Boolean).slice(0, 20);
      if ((type === "choice" || type === "multichoice") && options.length < 2) {
        type = "text";
        options = [];
      }
      const columns: DraftColumn[] =
        type === "table"
          ? arr(fr.columns)
              .slice(0, 12)
              .map((c) => {
                const cr = rec(c);
                const ct = str(cr.type, 12);
                const opts = arr(cr.options).map((o) => str(o, 60)).filter(Boolean).slice(0, 12);
                const t = (COLUMN_TYPES.has(ct) ? ct : "text") as ColumnType;
                return { label: str(cr.label, 80), type: t === "choice" && opts.length < 2 ? "text" : t, ...(t === "choice" && opts.length >= 2 ? { options: opts } : {}) };
              })
              .filter((c) => c.label)
          : [];
      if (type === "table" && !columns.length) type = "text";
      const conf = str(fr.confidence, 8);
      const confidence: Confidence = conf === "high" || conf === "low" ? conf : "medium";
      fields.push({
        label,
        type,
        required: typeof fr.required === "boolean" ? fr.required : type !== "heading",
        ...(options.length && (type === "choice" || type === "multichoice") ? { options } : {}),
        ...(columns.length ? { columns } : {}),
        ...(str(fr.help, 600) ? { help: str(fr.help, 600) } : {}),
        ...(str(fr.unit, 16) && type === "number" ? { unit: str(fr.unit, 16) } : {}),
        // a kind of answer the product does not have is flagged, not hidden
        confidence: known ? confidence : "low",
        source: str(fr.source, 300),
        why: str(fr.why, 240) || (known ? "" : `The kind of answer "${claimed}" is not available, so it is a written answer.`),
      });
    }
    if (fields.length) sections.push({ title: str(sr.title, 120) || "Questions", fields });
  }
  if (!sections.length) notes.push("No questions could be found in that.");
  return { name: str(r.name, 120) || fallbackName.replace(/\.[a-z0-9]+$/i, "") || "Imported form", sections, notes, reader: "ai" };
}

/* ---------- from a draft to a form ---------- */

export type ImportTarget = { purpose: FormPurpose; meetingKind?: MeetingKind; category?: string };

/** A form in the builder's own shape, as a draft that is not usable until published. */
export function draftToDefinition(draft: ImportDraft, target: ImportTarget, extra: { fileName?: string; today?: string; makeId?: IdMaker } = {}): FormDefinition {
  const makeId = extra.makeId ?? newId;
  const purpose = target.meetingKind ? purposeForKind(target.meetingKind) : target.purpose;
  // an inspection answers pass, fail or N/A so a failed item can raise an action
  const toInspection = (t: FieldType): FieldType => (purpose === "inspection" && (t === "tick" || t === "yesno") ? "passfail" : t);
  const sections: FormSection[] = draft.sections
    .filter((s) => s.fields.length)
    .map((s) => ({
      id: makeId(),
      title: s.title.trim() || "Questions",
      fields: s.fields.map((f): FormField => {
        const type = toInspection(f.type);
        const columns: TableColumn[] | undefined = f.columns?.map((c) => ({ id: makeId(), label: c.label, type: c.type, ...(c.options ? { options: c.options } : {}) }));
        return {
          id: makeId(),
          label: f.label,
          type,
          required: type === "heading" ? false : f.required,
          ...(f.options && (type === "choice" || type === "multichoice") ? { options: f.options } : {}),
          ...(columns && type === "table" ? { columns } : {}),
          ...(f.help ? { help: f.help } : {}),
          ...(f.unit && type === "number" ? { unit: f.unit } : {}),
        };
      }),
    }));
  return {
    id: makeId(),
    name: draft.name.trim() || "Imported form",
    purpose,
    category: target.meetingKind ?? target.category ?? (purpose === "inspection" ? "Inspection" : "Safety"),
    description: "",
    status: "draft",
    version: 0,
    source: { kind: "ai-import", ...(extra.fileName ? { fileName: extra.fileName } : {}), importedAt: extra.today ?? new Date().toISOString().slice(0, 10) },
    sections: sections.length ? sections : [{ id: makeId(), title: "Questions", fields: [] }],
    ...(target.meetingKind ? { meetingKind: target.meetingKind } : {}),
  };
}

/** How many questions a draft has, and how many a reviewer should look at first. */
export function draftCounts(d: ImportDraft): { questions: number; toCheck: number } {
  const fields = d.sections.flatMap((s) => s.fields).filter((f) => f.type !== "heading");
  return { questions: fields.length, toCheck: fields.filter((f) => f.confidence !== "high").length };
}
