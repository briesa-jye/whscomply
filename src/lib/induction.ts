/**
 * Site induction (C18, slice I1): the content a builder builds for a site, its published versions, and the rules for whether a
 * worker's induction still counts. Pure functions, so every rule is tested without a screen.
 *
 * A site has one induction. The builder edits a draft and publishes it as a new version; workers only ever see published
 * versions. A worker's record names the version they did. When a new version is published the builder chooses whether everyone
 * must redo it (`redo`) or only new workers do. Records made before versions existed have no version and still count, unless a
 * later version asks everyone to redo it. Nothing here changes the hold point yet: `signOnBlockers` still reads `Worker.inducted`.
 */

import type { InductionRecord, Worker } from "./data";
import type { Attachment } from "./files";
import { answerText, definitionProblems, runProblems, takesAnswer, visibleFields, type Answers as FormAnswers, type FieldType, type FormDefinition, type FormField, type FormSection } from "./form-engine";
import { fmtDate } from "./format";
import type { Report } from "./reports";

export type Slide = {
  id: string;
  title: string;
  /** one entry per paragraph or bullet */
  body: string[];
  /** pictures, kept in the browser file store */
  images: Attachment[];
  notes?: string;
};

export type Option = { id: string; text: string; correct: boolean };

/** More than one correct option is allowed: the worker has to choose exactly the correct ones. */
export type Question = { id: string; text: string; options: Option[] };

export type InductionContent = {
  title: string;
  slides: Slide[];
  /** none is allowed: reading every slide and signing is then enough */
  questions: Question[];
  /** percent needed to pass, used only when there are questions */
  passMark: number;
  /** what the worker signs. The wording is for Levi to confirm. */
  declaration: string;
  /** months an induction stays valid, or null for as long as the site runs */
  validMonths: number | null;
  /**
   * Details the worker fills in before the declaration (emergency contact, medical conditions, licence number), built with the
   * same questions as the form builder. None is allowed. Part of the published version, so changing them is a new version.
   */
  details?: FormField[];
  /** the PowerPoint or PDF this was imported from, kept for reference */
  originalFile?: Attachment;
};

/** The kinds of question a builder can ask in an induction's details. No signature (the declaration is the signature), pass or fail or table. */
export const DETAIL_TYPES: FieldType[] = ["text", "number", "date", "time", "yesno", "tick", "choice", "multichoice", "photo", "heading"];

const DETAILS_ID = "details";
/** The details as one section, in the shape the form engine reads. No details gives no sections. */
export const detailSections = (c: Pick<InductionContent, "details">): FormSection[] => (c.details?.length ? [{ id: DETAILS_ID, title: "Your details", fields: c.details }] : []);

/** What stops the details being completed: the form engine's own rules, so they match every other form. */
export const detailProblems = (c: Pick<InductionContent, "details">, answers: FormAnswers) => runProblems(detailSections(c), answers);

/** The details as words for a register: "Emergency contact: Jo 0400 000 000; Medical: None". Questions that were hidden or not answered are left out. */
export function detailSummary(c: Pick<InductionContent, "details"> | undefined, answers: FormAnswers | undefined): string {
  if (!c || !answers) return "";
  return visibleFields(detailSections(c), answers)
    .filter(takesAnswer)
    .map((f) => [f.label, answerText(f, answers[f.id])] as const)
    .filter(([, a]) => a)
    .map(([l, a]) => `${l}: ${a}`)
    .join("; ");
}

/** Problems with the questions in an induction's details, in plain words. */
function detailContentProblems(fields: FormField[]): string[] {
  const out: string[] = [];
  const bad = fields.filter((f) => !DETAIL_TYPES.includes(f.type));
  for (const f of bad) out.push(`${f.label.trim() || "A question"}: that kind of answer is not available in an induction.`);
  const def = { id: "x", name: "x", purpose: "form", category: "", description: "", status: "draft", version: 1, sections: detailSections({ details: fields }) } as unknown as FormDefinition;
  // an induction may have no details at all, so "add at least one question" does not apply
  return [...out, ...definitionProblems(def).filter((p) => p !== "Add at least one question.")].map((p) => `Details: ${p}`);
}

export type PublishedVersion = {
  version: number;
  /** yyyy-mm-dd */
  publishedAt: string;
  by: string;
  content: InductionContent;
  /** everyone inducted before this version has to do it again */
  redo: boolean;
  /** what changed, shown to the people who must redo it */
  note?: string;
};

export type SiteInduction = {
  id: string;
  projectId: string;
  draft: InductionContent;
  versions: PublishedVersion[];
};

export const DEFAULT_PASS_MARK = 80;
/** The wording supplied for the declaration. "(Builder)" is replaced by the builder's company name when it is shown. */
export const DEFAULT_DECLARATION = "I agree to follow the site rules outlined by (Builder), and declare that I have completed this induction.";
/** The placeholder used before the wording was supplied. Sites that still have it are moved to the wording above. */
export const OLD_PLACEHOLDER_DECLARATION = "I have taken part in the induction for this site and I understand it.";

/** The declaration as a worker sees it: "(Builder)" or "{builder}" becomes the company's name. */
export const declarationText = (text: string, builderName: string) => text.replace(/\(Builder\)|\{builder\}/gi, builderName.trim() || "the builder");

/** A site that still has the placeholder declaration gets the supplied wording, in its draft and its published versions (nobody signed legal wording yet). */
export function withSuppliedDeclaration(si: SiteInduction): SiteInduction {
  const fix = (c: InductionContent): InductionContent => (c.declaration === OLD_PLACEHOLDER_DECLARATION ? { ...c, declaration: DEFAULT_DECLARATION } : c);
  const draft = fix(si.draft);
  const versions = si.versions.map((v) => (v.content.declaration === OLD_PLACEHOLDER_DECLARATION ? { ...v, content: fix(v.content) } : v));
  return draft === si.draft && versions.every((v, i) => v === si.versions[i]) ? si : { ...si, draft, versions };
}

export const latestVersion = (si: Pick<SiteInduction, "versions">): PublishedVersion | undefined => si.versions[si.versions.length - 1];

/* ---------- is a worker's induction still good? ---------- */

export type InductionState = "valid" | "none" | "redo" | "expired";

type RecordLike = Pick<InductionRecord, "workerId" | "projectId" | "date"> & { version?: number };

/** yyyy-mm-dd plus whole months, clamped to the end of a shorter month. */
export function addMonths(day: string, months: number): string {
  const [y, m, d] = day.slice(0, 10).split("-").map(Number);
  const total = m - 1 + months;
  const year = y + Math.floor(total / 12);
  const month = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${year}-${p(month + 1)}-${p(Math.min(d, last))}`;
}

/**
 * Whether a worker's latest induction for a site still counts.
 * none: no record. redo: a later version asks everyone to redo it. expired: older than the site's validity.
 */
export function inductionState(input: { records: RecordLike[]; workerId: string; projectId: string; induction?: Pick<SiteInduction, "versions">; today: string }): { state: InductionState; record?: RecordLike } {
  const mine = input.records.filter((r) => r.workerId === input.workerId && r.projectId === input.projectId);
  if (mine.length === 0) return { state: "none" };
  // the newest record, then the highest version
  const record = mine.reduce((a, b) => (b.date.slice(0, 10) > a.date.slice(0, 10) || (b.date.slice(0, 10) === a.date.slice(0, 10) && (b.version ?? 0) > (a.version ?? 0)) ? b : a));
  const had = record.version ?? 0;
  const versions = input.induction?.versions ?? [];
  if (versions.some((v) => v.version > had && v.redo)) return { state: "redo", record };
  const months = versions.length ? versions[versions.length - 1].content.validMonths : null;
  if (months && addMonths(record.date, months) < input.today.slice(0, 10)) return { state: "expired", record };
  return { state: "valid", record };
}

/* ---------- answering the questions ---------- */

export type Answers = Record<string, string[]>;

export function scoreAttempt(questions: Question[], answers: Answers, passMark: number): { correct: number; total: number; percent: number; passed: boolean } {
  const total = questions.length;
  if (total === 0) return { correct: 0, total: 0, percent: 100, passed: true };
  const correct = questions.filter((q) => {
    const want = q.options.filter((o) => o.correct).map((o) => o.id).sort();
    const got = [...(answers[q.id] ?? [])].sort();
    return want.length === got.length && want.every((id, i) => id === got[i]);
  }).length;
  const percent = Math.round((correct / total) * 100);
  return { correct, total, percent, passed: percent >= passMark };
}

/* ---------- checking and publishing ---------- */

/** What stops this content being published, in plain words. Empty when it is ready. */
export function contentProblems(c: InductionContent): string[] {
  const out: string[] = [];
  if (!c.title.trim()) out.push("The induction needs a name.");
  if (c.slides.length === 0) out.push("Add at least one slide.");
  c.slides.forEach((s, i) => {
    if (!s.title.trim() && s.body.every((b) => !b.trim()) && s.images.length === 0) out.push(`Slide ${i + 1} is empty.`);
  });
  c.questions.forEach((q, i) => {
    const n = i + 1;
    if (!q.text.trim()) out.push(`Question ${n} has no wording.`);
    if (q.options.length < 2) out.push(`Question ${n} needs at least two answers.`);
    if (q.options.some((o) => !o.text.trim())) out.push(`Question ${n} has an answer with no wording.`);
    if (!q.options.some((o) => o.correct)) out.push(`Question ${n} needs a correct answer.`);
  });
  if (c.questions.length && !(Number.isInteger(c.passMark) && c.passMark >= 1 && c.passMark <= 100)) out.push("The pass mark has to be a whole number from 1 to 100.");
  if (c.validMonths !== null && !(Number.isInteger(c.validMonths) && c.validMonths >= 1)) out.push("Months valid has to be a whole number, or blank for the life of the site.");
  if (!c.declaration.trim()) out.push("The declaration the worker signs is empty.");
  if (c.details?.length) out.push(...detailContentProblems(c.details));
  return out;
}

/** Publishes the draft as the next version. Refuses, with the reasons, when the draft is not ready. */
export function publishVersion(si: SiteInduction, by: string, today: string, opts: { redo: boolean; note?: string }): { ok: true; induction: SiteInduction } | { ok: false; problems: string[] } {
  const problems = contentProblems(si.draft);
  if (problems.length) return { ok: false, problems };
  const next: PublishedVersion = {
    version: (latestVersion(si)?.version ?? 0) + 1,
    publishedAt: today.slice(0, 10),
    by,
    content: structuredClone(si.draft),
    redo: opts.redo,
    ...(opts.note?.trim() ? { note: opts.note.trim() } : {}),
  };
  return { ok: true, induction: { ...si, versions: [...si.versions, next] } };
}

/* ---------- the eight topics each site already has ---------- */

export const siteInductionId = (projectId: string) => `ind-${projectId}`;

/**
 * Up: a site's topic list becomes its first induction, one slide per topic, published as version 1. Records made so far have no
 * version, so they still count. The topic list is left where it is, so this can be undone.
 */
export function inductionFromTopics(projectId: string, projectName: string, topics: string[], today: string, by = "Moved from the topic list"): SiteInduction {
  const content: InductionContent = {
    title: `${projectName} site induction`,
    slides: topics.map((t, i) => ({ id: `s${i + 1}`, title: t, body: [], images: [] })),
    questions: [],
    passMark: DEFAULT_PASS_MARK,
    declaration: DEFAULT_DECLARATION,
    validMonths: null,
  };
  return { id: siteInductionId(projectId), projectId, draft: content, versions: [{ version: 1, publishedAt: today.slice(0, 10), by, content: structuredClone(content), redo: false }] };
}

/** Down: the topic list a site's induction came from, in order. */
export const topicsOfInduction = (si: Pick<SiteInduction, "draft" | "versions">): string[] =>
  (latestVersion(si)?.content ?? si.draft).slides.map((s) => s.title);

/** Gives every site an induction. Existing ones are left alone; a site without one gets its topic list as version 1. */
export function ensureInductions(projects: { id: string; name: string; inductionTopics: string[] }[], existing: SiteInduction[] | undefined, today: string): SiteInduction[] {
  const was = existing ?? [];
  const fixed = was.map(withSuppliedDeclaration);
  const have = fixed.every((x, i) => x === was[i]) ? was : fixed;
  const missing = projects.filter((p) => !have.some((i) => i.projectId === p.id)).map((p) => inductionFromTopics(p.id, p.name, p.inductionTopics, today));
  return missing.length ? [...have, ...missing] : have;
}

/* ---------- publishing changes who is inducted ---------- */

/** The workers inducted to a site now: the ones a "redo" publish sends back through it. */
export const inductedTo = <W extends Pick<Worker, "inducted">>(workers: W[], projectId: string): W[] => workers.filter((w) => w.inducted.includes(projectId));

/** Workers after a publish that asks everyone to redo the induction: none of them is inducted to the site until they do it again. Their old records stay as history. */
export const withRedoneSite = <W extends Pick<Worker, "inducted">>(workers: W[], projectId: string): W[] =>
  workers.map((w) => (w.inducted.includes(projectId) ? { ...w, inducted: w.inducted.filter((p) => p !== projectId) } : w));

/** Whether the draft differs from what workers see now (or nothing has been published). */
export function hasUnpublishedChanges(si: Pick<SiteInduction, "draft" | "versions">): boolean {
  const last = latestVersion(si);
  // no details and an empty list are the same thing
  const same = (c: InductionContent) => {
    const { details, ...rest } = c;
    return JSON.stringify([rest, details ?? []]);
  };
  return !last || same(last.content) !== same(si.draft);
}

/** A blank slide or question, for the builder's Add buttons. */
export const newId = (prefix: string) => `${prefix}${Math.random().toString(36).slice(2, 8)}`;
export const blankSlide = (): Slide => ({ id: newId("s"), title: "", body: [], images: [] });
export const blankQuestion = (): Question => ({ id: newId("q"), text: "", options: [{ id: newId("o"), text: "", correct: true }, { id: newId("o"), text: "", correct: false }] });
export const blankOption = (): Option => ({ id: newId("o"), text: "", correct: false });

/** Moves the item at `from` to `to` (both clamped), without changing the list passed in. */
export function moveItem<T>(list: T[], from: number, to: number): T[] {
  if (from < 0 || from >= list.length) return list;
  const target = Math.max(0, Math.min(list.length - 1, to));
  const next = [...list];
  const [x] = next.splice(from, 1);
  next.splice(target, 0, x);
  return next;
}

/* ---------- keeping Worker.inducted in step with the records ---------- */

/** When a record stops counting, or null if the site's induction does not expire. Records before versions existed follow the latest validity. */
export function inductionExpiry(record: Pick<InductionRecord, "date">, induction?: Pick<SiteInduction, "versions">): string | null {
  const months = induction?.versions.length ? induction.versions[induction.versions.length - 1].content.validMonths : null;
  return months ? addMonths(record.date, months) : null;
}

/**
 * Worker.inducted is what the gate, the check-in, the Assistant and the plant pre-start read. This keeps it true to the records:
 * a worker with a record for a site is inducted there only while that record still counts (not superseded by a "redo" version,
 * not expired). A worker with no record for a site is left as they are, so people inducted before records existed stay inducted.
 * Returns the same list, untouched, when nothing changes.
 */
export function settleInducted<W extends { id: string; inducted: string[] }>(workers: W[], records: RecordLike[], inductions: Pick<SiteInduction, "projectId" | "versions">[], today: string): W[] {
  if (records.length === 0) return workers;
  const byWorker = new Map<string, RecordLike[]>();
  for (const r of records) byWorker.set(r.workerId, [...(byWorker.get(r.workerId) ?? []), r]);
  let changed = false;
  const next = workers.map((w) => {
    const mine = byWorker.get(w.id);
    if (!mine) return w;
    let inducted = w.inducted;
    for (const projectId of new Set(mine.map((r) => r.projectId))) {
      const ok = inductionState({ records: mine, workerId: w.id, projectId, induction: inductions.find((i) => i.projectId === projectId), today }).state === "valid";
      const has = inducted.includes(projectId);
      if (ok && !has) inducted = [...inducted, projectId];
      else if (!ok && has) inducted = inducted.filter((p) => p !== projectId);
    }
    if (inducted === w.inducted) return w;
    changed = true;
    return { ...w, inducted };
  });
  return changed ? next : workers;
}

export type InductionReminder = { projectId: string; redo: string[]; expired: string[]; soon: { workerId: string; expires: string }[] };

/** Per site: who has to do the induction again (a new version, or it ran out) and whose runs out within `warnDays`. Only workers allocated to the site who have a record. */
export function inductionReminders(input: { projects: { id: string }[]; workers: { id: string; projects: string[] }[]; records: RecordLike[]; inductions: Pick<SiteInduction, "projectId" | "versions">[]; today: string; warnDays: number }): InductionReminder[] {
  const out: InductionReminder[] = [];
  for (const p of input.projects) {
    const induction = input.inductions.find((i) => i.projectId === p.id);
    const r: InductionReminder = { projectId: p.id, redo: [], expired: [], soon: [] };
    for (const w of input.workers.filter((x) => x.projects.includes(p.id))) {
      const { state, record } = inductionState({ records: input.records, workerId: w.id, projectId: p.id, induction, today: input.today });
      if (state === "redo") r.redo.push(w.id);
      else if (state === "expired") r.expired.push(w.id);
      else if (state === "valid" && record) {
        const expires = inductionExpiry(record, induction);
        if (expires && daysBetween(input.today, expires) <= input.warnDays) r.soon.push({ workerId: w.id, expires });
      }
    }
    if (r.redo.length || r.expired.length || r.soon.length) out.push(r);
  }
  return out;
}

/** Whole days from one yyyy-mm-dd to another (negative if the second is earlier). */
export function daysBetween(from: string, to: string): number {
  const t = (d: string) => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));
  return Math.round((t(to) - t(from)) / 86_400_000);
}

/** Where a worker stands on a site's induction, read straight from the store's lists. */
export const workerInductionState = (s: { inductions: RecordLike[]; siteInductions?: SiteInduction[] }, workerId: string, projectId: string, today: string): InductionState =>
  inductionState({ records: s.inductions, workerId, projectId, induction: s.siteInductions?.find((i) => i.projectId === projectId), today }).state;

/* ---------- the register, for an audit ---------- */

const HOW = { self: "Own phone", supervised: "With a supervisor" } as const;

/**
 * Every signed induction for a site, and who is not inducted now and why, as a report that exports to CSV or PDF.
 * Records from before versions existed say so rather than guessing a version.
 */
export function inductionRegister(input: {
  projectId: string;
  projectName: string;
  workers: { id: string; name: string; role?: string; projects: string[]; inducted: string[] }[];
  records: InductionRecord[];
  induction?: Pick<SiteInduction, "versions">;
  today: string;
}): Report {
  const who = new Map(input.workers.map((w) => [w.id, w.name]));
  const mine = input.records.filter((r) => r.projectId === input.projectId).sort((a, b) => a.date.localeCompare(b.date));
  const live = input.induction ? latestVersion(input.induction) : undefined;
  const status = (workerId: string, rec: InductionRecord) => {
    const newest = inductionState({ records: input.records, workerId, projectId: input.projectId, induction: input.induction, today: input.today });
    if (newest.record !== rec) return "Earlier record";
    return { valid: "Current", redo: "Has to redo it (new version)", expired: "Expired", none: "" }[newest.state];
  };
  const blocks: Report["blocks"] = [];
  if (mine.length)
    blocks.push({
      kind: "table",
      heading: "Signed inductions",
      columns: ["Date", "Worker", "Version", "How", "Score", "Details", "Signed as", "Inducted by", "Valid until", "Status now"],
      rows: mine.map((r) => [
        fmtDate(r.date),
        who.get(r.workerId) ?? "Unknown worker",
        r.version ? String(r.version) : "Before versions",
        r.mode ? HOW[r.mode] : "Recorded before versions",
        r.score !== undefined ? `${r.score}%` : "No questions",
        detailSummary(input.induction?.versions.find((v) => v.version === r.version)?.content, r.detailAnswers),
        r.signedAs,
        r.by,
        (() => {
          const e = inductionExpiry(r, input.induction);
          return e ? fmtDate(e) : "No expiry";
        })(),
        status(r.workerId, r),
      ]),
    });
  else blocks.push({ kind: "text", text: "Signed inductions: none recorded for this site." });

  const crew = input.workers.filter((w) => w.projects.includes(input.projectId));
  const stateOf = (id: string) => inductionState({ records: input.records, workerId: id, projectId: input.projectId, induction: input.induction, today: input.today }).state;
  const reason = { none: "Not inducted yet", redo: "Has to redo it, the induction changed", expired: "Induction expired", valid: "Not inducted yet" } as const;
  // what the gate uses is Worker.inducted, so that decides who is waiting
  const waiting = crew.filter((w) => !w.inducted.includes(input.projectId));
  if (waiting.length) blocks.push({ kind: "table", heading: "Allocated workers not inducted now", columns: ["Worker", "Role", "Why"], rows: waiting.map((w) => [w.name, w.role ?? "", reason[stateOf(w.id)]]) });
  const noRecord = crew.filter((w) => w.inducted.includes(input.projectId) && !mine.some((r) => r.workerId === w.id));
  if (noRecord.length) blocks.push({ kind: "text", text: `${noRecord.map((w) => w.name).join(", ")} ${noRecord.length === 1 ? "is" : "are"} marked as inducted from before signed records were kept, so there is no record to show.` });
  return {
    title: `Site induction register, ${input.projectName}`,
    subtitle: `${input.projectName}. ${live ? `Version ${live.version} live since ${fmtDate(live.publishedAt)}` : "No version published"}. ${mine.length} signed ${mine.length === 1 ? "record" : "records"}. To ${fmtDate(input.today)}`,
    blocks,
  };
}

/**
 * Turns the AI's suggested questions into questions for the builder to review. A question is dropped if it has no wording, fewer than
 * two answers, an answer with no wording, or no correct answer, so nothing half-made reaches the draft. Each gets new ids.
 */
export function questionsFromAi(raw: unknown, max = 10): Question[] {
  const list = (raw && typeof raw === "object" && Array.isArray((raw as { questions?: unknown }).questions) ? (raw as { questions: unknown[] }).questions : []) as {
    text?: unknown;
    options?: { text?: unknown; correct?: unknown }[];
  }[];
  const out: Question[] = [];
  for (const q of list) {
    const text = typeof q?.text === "string" ? q.text.trim() : "";
    const options = (Array.isArray(q?.options) ? q.options : []).map((o) => ({ text: typeof o?.text === "string" ? o.text.trim() : "", correct: o?.correct === true }));
    if (!text || options.length < 2 || options.some((o) => !o.text) || !options.some((o) => o.correct)) continue;
    out.push({ id: newId("q"), text, options: options.map((o) => ({ id: newId("o"), text: o.text, correct: o.correct })) });
    if (out.length >= max) break;
  }
  return out;
}

/**
 * Turns the AI's reading of a PDF into slides for the builder to check. A slide with no title and no points is dropped; a slide with
 * points but no title borrows its first point. At most 40 slides, each with at most 12 points. Pictures are never brought across.
 */
export function slidesFromAi(raw: unknown, max = 40): { title: string; slides: Slide[]; notes: string[] } {
  const r = (raw && typeof raw === "object" ? raw : {}) as { title?: unknown; slides?: unknown; notes?: unknown };
  const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  const slides: Slide[] = [];
  for (const x of Array.isArray(r.slides) ? (r.slides as { title?: unknown; body?: unknown; notes?: unknown }[]) : []) {
    const body = (Array.isArray(x?.body) ? x.body : []).map(text).filter(Boolean).slice(0, 12);
    let title = text(x?.title);
    if (!title && body.length) title = body.shift() as string;
    if (!title && !body.length) continue;
    const notes = text(x?.notes);
    slides.push({ id: newId("s"), title, body, images: [], ...(notes ? { notes } : {}) });
    if (slides.length >= max) break;
  }
  return { title: text(r.title), slides, notes: (Array.isArray(r.notes) ? r.notes : []).map(text).filter(Boolean).slice(0, 10) };
}
