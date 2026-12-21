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
  /** the PowerPoint this was imported from, kept for reference */
  originalFile?: Attachment;
};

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
/** Placeholder: Levi confirms the declaration wording. */
export const DEFAULT_DECLARATION = "I have taken part in the induction for this site and I understand it.";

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
  const have = existing ?? [];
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
  return !last || JSON.stringify(last.content) !== JSON.stringify(si.draft);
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
