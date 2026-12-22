import { describe, expect, it } from "vitest";
import { signOnBlockers } from "../data";
import { canInductSelf } from "../roles";
import type { FormField } from "../form-engine";
import { detailProblems, detailSections, detailSummary, DETAIL_TYPES, slidesFromAi, questionsFromAi, inductionRegister, declarationText, DEFAULT_DECLARATION, OLD_PLACEHOLDER_DECLARATION, withSuppliedDeclaration, addMonths, contentProblems, daysBetween, inductionExpiry, inductionReminders, settleInducted, ensureInductions, hasUnpublishedChanges, inductedTo, moveItem, inductionFromTopics, withRedoneSite, inductionState, publishVersion, scoreAttempt, topicsOfInduction, type InductionContent, type Question, type SiteInduction } from "../induction";

const content = (over: Partial<InductionContent> = {}): InductionContent => ({
  title: "Marsh Ave induction",
  slides: [{ id: "s1", title: "Site rules", body: ["Hard hats at all times"], images: [] }],
  questions: [],
  passMark: 80,
  declaration: "I understand.",
  validMonths: null,
  ...over,
});
const draftOnly = (c = content()): SiteInduction => ({ id: "ind-p1", projectId: "p1", draft: c, versions: [] });
const rec = (over: Record<string, unknown> = {}) => ({ workerId: "w1", projectId: "p1", date: "2026-03-01", ...over });
const inductionWith = (...vs: { version: number; redo: boolean; validMonths?: number | null }[]) => ({
  versions: vs.map((v) => ({ version: v.version, publishedAt: "2026-01-01", by: "Sam", redo: v.redo, content: content({ validMonths: v.validMonths ?? null }) })),
});

describe("inductionState", () => {
  it("has none when the worker has no record for the site", () => {
    expect(inductionState({ records: [], workerId: "w1", projectId: "p1", today: "2026-12-22" }).state).toBe("none");
    expect(inductionState({ records: [rec({ projectId: "p2" }), rec({ workerId: "w2" })], workerId: "w1", projectId: "p1", today: "2026-12-22" }).state).toBe("none");
  });
  it("counts a record made before versions existed", () => {
    expect(inductionState({ records: [rec()], workerId: "w1", projectId: "p1", induction: inductionWith({ version: 1, redo: false }), today: "2026-12-22" }).state).toBe("valid");
    expect(inductionState({ records: [rec()], workerId: "w1", projectId: "p1", today: "2026-12-22" }).state).toBe("valid");
  });
  it("only asks for a redo when a later version says everyone must", () => {
    const ind = inductionWith({ version: 1, redo: false }, { version: 2, redo: false }, { version: 3, redo: true });
    expect(inductionState({ records: [rec({ version: 3 })], workerId: "w1", projectId: "p1", induction: ind, today: "2026-12-22" }).state).toBe("valid");
    expect(inductionState({ records: [rec({ version: 2 })], workerId: "w1", projectId: "p1", induction: ind, today: "2026-12-22" }).state).toBe("redo");
    expect(inductionState({ records: [rec()], workerId: "w1", projectId: "p1", induction: ind, today: "2026-12-22" }).state).toBe("redo");
    const gentle = inductionWith({ version: 1, redo: false }, { version: 2, redo: false });
    expect(inductionState({ records: [rec({ version: 1 })], workerId: "w1", projectId: "p1", induction: gentle, today: "2026-12-22" }).state).toBe("valid");
  });
  it("uses the newest record, so redoing it clears the redo", () => {
    const ind = inductionWith({ version: 1, redo: false }, { version: 2, redo: true });
    const records = [rec({ version: 1, date: "2026-03-01" }), rec({ version: 2, date: "2026-11-01" })];
    expect(inductionState({ records, workerId: "w1", projectId: "p1", induction: ind, today: "2026-12-22" }).state).toBe("valid");
  });
  it("expires after the months the site sets, never when none are set", () => {
    const year = inductionWith({ version: 1, redo: false, validMonths: 12 });
    expect(inductionState({ records: [rec({ date: "2026-03-01" })], workerId: "w1", projectId: "p1", induction: year, today: "2027-03-01" }).state).toBe("valid");
    expect(inductionState({ records: [rec({ date: "2026-03-01" })], workerId: "w1", projectId: "p1", induction: year, today: "2027-03-02" }).state).toBe("expired");
    expect(inductionState({ records: [rec({ date: "2020-01-01" })], workerId: "w1", projectId: "p1", induction: inductionWith({ version: 1, redo: false }), today: "2026-12-22" }).state).toBe("valid");
  });
  it("says redo before expired when both apply", () => {
    const ind = inductionWith({ version: 1, redo: false, validMonths: 1 }, { version: 2, redo: true, validMonths: 1 });
    expect(inductionState({ records: [rec({ date: "2025-01-01", version: 1 })], workerId: "w1", projectId: "p1", induction: ind, today: "2026-12-22" }).state).toBe("redo");
  });
});

describe("addMonths", () => {
  it("adds whole months and clamps to the end of a shorter month", () => {
    expect(addMonths("2026-03-01", 12)).toBe("2027-03-01");
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2026-11-15", 3)).toBe("2027-02-15");
    expect(addMonths("2026-03-01 08:30", 1)).toBe("2026-04-01");
  });
});

describe("scoreAttempt", () => {
  const qs: Question[] = [
    { id: "q1", text: "Hard hats?", options: [{ id: "a", text: "Always", correct: true }, { id: "b", text: "Never", correct: false }] },
    { id: "q2", text: "Pick the two exits", options: [{ id: "a", text: "North", correct: true }, { id: "b", text: "South", correct: true }, { id: "c", text: "Roof", correct: false }] },
  ];
  it("needs exactly the correct answers", () => {
    expect(scoreAttempt(qs, { q1: ["a"], q2: ["b", "a"] }, 80)).toEqual({ correct: 2, total: 2, percent: 100, passed: true });
    expect(scoreAttempt(qs, { q1: ["a"], q2: ["a"] }, 80)).toMatchObject({ correct: 1, percent: 50, passed: false });
    expect(scoreAttempt(qs, { q1: ["a"], q2: ["a", "b", "c"] }, 50)).toMatchObject({ correct: 1, passed: true });
    expect(scoreAttempt(qs, {}, 80)).toMatchObject({ correct: 0, percent: 0, passed: false });
  });
  it("passes when there are no questions", () => {
    expect(scoreAttempt([], {}, 80)).toEqual({ correct: 0, total: 0, percent: 100, passed: true });
  });
});

describe("contentProblems and publishing", () => {
  it("accepts content with slides and a declaration, with or without questions", () => {
    expect(contentProblems(content())).toEqual([]);
  });
  it("lists what is missing, in plain words", () => {
    expect(contentProblems(content({ title: " ", slides: [], declaration: "" }))).toEqual(["The induction needs a name.", "Add at least one slide.", "The declaration the worker signs is empty."]);
    expect(contentProblems(content({ slides: [{ id: "s", title: "", body: [" "], images: [] }] }))).toEqual(["Slide 1 is empty."]);
    const bad: Question = { id: "q", text: "", options: [{ id: "a", text: "", correct: false }] };
    expect(contentProblems(content({ questions: [bad] }))).toEqual(["Question 1 has no wording.", "Question 1 needs at least two answers.", "Question 1 has an answer with no wording.", "Question 1 needs a correct answer."]);
    expect(contentProblems(content({ questions: [{ id: "q", text: "x", options: [{ id: "a", text: "a", correct: true }, { id: "b", text: "b", correct: false }] }], passMark: 0 }))).toEqual(["The pass mark has to be a whole number from 1 to 100."]);
    expect(contentProblems(content({ validMonths: 0 }))).toHaveLength(1);
  });
  it("publishes the draft as version 1, then 2, keeping each version as it was", () => {
    const first = publishVersion(draftOnly(), "Sam", "2026-12-22", { redo: false });
    if (!first.ok) throw new Error("expected ok");
    expect(first.induction.versions).toHaveLength(1);
    expect(first.induction.versions[0]).toMatchObject({ version: 1, by: "Sam", publishedAt: "2026-12-22", redo: false });
    const edited = { ...first.induction, draft: content({ title: "Changed" }) };
    const second = publishVersion(edited, "Jo", "2027-01-05", { redo: true, note: " New assembly point " });
    if (!second.ok) throw new Error("expected ok");
    expect(second.induction.versions.map((v) => [v.version, v.redo, v.content.title])).toEqual([[1, false, "Marsh Ave induction"], [2, true, "Changed"]]);
    expect(second.induction.versions[1].note).toBe("New assembly point");
  });
  it("refuses to publish a draft that is not ready, and publishes nothing", () => {
    const si = draftOnly(content({ slides: [] }));
    expect(publishVersion(si, "Sam", "2026-12-22", { redo: false })).toEqual({ ok: false, problems: ["Add at least one slide."] });
    expect(si.versions).toEqual([]);
  });
  it("does not let later edits to the draft change a published version", () => {
    const first = publishVersion(draftOnly(), "Sam", "2026-12-22", { redo: false });
    if (!first.ok) throw new Error("expected ok");
    first.induction.draft.slides[0].title = "Edited after publishing";
    expect(first.induction.versions[0].content.slides[0].title).toBe("Site rules");
  });
});

describe("the eight topics a site already has", () => {
  const topics = ["Site rules", "Emergency procedures", "Report an incident"];
  it("becomes the first induction, one slide per topic, published as version 1", () => {
    const si = inductionFromTopics("p1", "14 Marsh Ave", topics, "2026-12-22");
    expect(si).toMatchObject({ id: "ind-p1", projectId: "p1" });
    expect(si.draft.title).toBe("14 Marsh Ave site induction");
    expect(si.versions).toHaveLength(1);
    expect(si.versions[0]).toMatchObject({ version: 1, redo: false });
    expect(si.versions[0].content.slides.map((s) => s.title)).toEqual(topics);
    expect(contentProblems(si.draft)).toEqual([]);
  });
  it("gets the topics back the same, so it can be undone", () => {
    expect(topicsOfInduction(inductionFromTopics("p1", "x", topics, "2026-12-22"))).toEqual(topics);
    expect(topicsOfInduction(inductionFromTopics("p1", "x", [], "2026-12-22"))).toEqual([]);
  });
  it("leaves workers inducted before it as valid", () => {
    const si = inductionFromTopics("p1", "x", topics, "2026-12-22");
    expect(inductionState({ records: [rec({ date: "2025-06-01" })], workerId: "w1", projectId: "p1", induction: si, today: "2026-12-22" }).state).toBe("valid");
  });
});

describe("ensureInductions", () => {
  const projects = [{ id: "p1", name: "A", inductionTopics: ["x"] }, { id: "p2", name: "B", inductionTopics: ["y", "z"] }];
  it("gives each site without one an induction from its topics, and leaves existing ones alone", () => {
    const mine = publishVersion(draftOnly(content({ title: "Mine" })), "Sam", "2026-01-01", { redo: false });
    if (!mine.ok) throw new Error("expected ok");
    const list = ensureInductions(projects, [mine.induction], "2026-12-22");
    expect(list.map((i) => i.projectId)).toEqual(["p1", "p2"]);
    expect(list[0].draft.title).toBe("Mine");
    expect(list[1].draft.slides.map((s) => s.title)).toEqual(["y", "z"]);
  });
  it("returns the same list when nothing is missing, and copes with no list at all", () => {
    const once = ensureInductions(projects, undefined, "2026-12-22");
    expect(ensureInductions(projects, once, "2026-12-23")).toBe(once);
    expect(ensureInductions([], undefined, "2026-12-22")).toEqual([]);
  });
});

describe("a publish that asks everyone to redo it", () => {
  const w = (id: string, inducted: string[]) => ({ id, inducted });
  const crew = [w("a", ["p1", "p2"]), w("b", ["p2"]), w("c", [])];
  it("lists who is inducted to the site now", () => {
    expect(inductedTo(crew, "p1").map((x) => x.id)).toEqual(["a"]);
    expect(inductedTo(crew, "p2").map((x) => x.id)).toEqual(["a", "b"]);
  });
  it("takes only that site off the workers, and leaves the rest as they were", () => {
    const after = withRedoneSite(crew, "p1");
    expect(after.map((x) => x.inducted)).toEqual([["p2"], ["p2"], []]);
    expect(after[1]).toBe(crew[1]);
    expect(crew[0].inducted).toEqual(["p1", "p2"]);
  });
});

describe("builder helpers", () => {
  it("knows when the draft differs from what workers see", () => {
    expect(hasUnpublishedChanges(draftOnly())).toBe(true);
    const first = publishVersion(draftOnly(), "Sam", "2026-12-22", { redo: false });
    if (!first.ok) throw new Error("expected ok");
    expect(hasUnpublishedChanges(first.induction)).toBe(false);
    expect(hasUnpublishedChanges({ ...first.induction, draft: content({ title: "Other" }) })).toBe(true);
  });
  it("moves items without changing the original list", () => {
    const list = ["a", "b", "c"];
    expect(moveItem(list, 2, 0)).toEqual(["c", "a", "b"]);
    expect(moveItem(list, 0, 1)).toEqual(["b", "a", "c"]);
    expect(moveItem(list, 0, -1)).toEqual(["a", "b", "c"]);
    expect(moveItem(list, 0, 9)).toEqual(["b", "c", "a"]);
    expect(moveItem(list, 5, 0)).toBe(list);
    expect(list).toEqual(["a", "b", "c"]);
  });
});

describe("settleInducted: Worker.inducted follows the records", () => {
  const today = "2026-12-22";
  const w = (id: string, inducted: string[]) => ({ id, inducted });
  const yearly = inductionWith({ version: 1, redo: false, validMonths: 12 });
  const inds = [{ projectId: "p1", ...yearly }];
  it("leaves people with no record alone, even when they are marked inducted", () => {
    const crew = [w("a", ["p1"]), w("b", [])];
    expect(settleInducted(crew, [rec({ workerId: "z" })], inds, today)).toBe(crew);
    expect(settleInducted(crew, [], inds, today)).toBe(crew);
  });
  it("returns the same list when every record still counts", () => {
    const crew = [w("a", ["p1"])];
    expect(settleInducted(crew, [rec({ workerId: "a", date: "2026-06-01" })], inds, today)).toBe(crew);
  });
  it("takes a site off a worker whose induction has expired, and puts it back when it counts again", () => {
    const crew = [w("a", ["p1", "p2"])];
    const old = [rec({ workerId: "a", date: "2025-06-01" })];
    const out = settleInducted(crew, old, inds, today);
    expect(out[0].inducted).toEqual(["p2"]);
    const longer = [{ projectId: "p1", ...inductionWith({ version: 1, redo: false, validMonths: 36 }) }];
    expect(settleInducted(out, old, longer, today)[0].inducted).toEqual(["p2", "p1"]);
  });
  it("takes a site off a worker a later version asks to redo it, and leaves other sites alone", () => {
    const ind = [{ projectId: "p1", ...inductionWith({ version: 1, redo: false }, { version: 2, redo: true }) }];
    const crew = [w("a", ["p1", "p2"]), w("b", ["p1"])];
    const out = settleInducted(crew, [rec({ workerId: "a", version: 1 }), rec({ workerId: "b", version: 2 })], ind, today);
    expect(out.map((x) => x.inducted)).toEqual([["p2"], ["p1"]]);
    expect(out[1]).toBe(crew[1]);
  });
  it("does not change the workers it was given", () => {
    const crew = [w("a", ["p1"])];
    settleInducted(crew, [rec({ workerId: "a", date: "2020-01-01" })], inds, today);
    expect(crew[0].inducted).toEqual(["p1"]);
  });
});

describe("expiry and reminders", () => {
  const today = "2026-12-22";
  it("finds when a record stops counting", () => {
    expect(inductionExpiry({ date: "2026-03-01" }, inductionWith({ version: 1, redo: false, validMonths: 12 }))).toBe("2027-03-01");
    expect(inductionExpiry({ date: "2026-03-01" }, inductionWith({ version: 1, redo: false }))).toBeNull();
    expect(inductionExpiry({ date: "2026-03-01" }, undefined)).toBeNull();
  });
  it("counts whole days between dates", () => {
    expect(daysBetween("2026-12-22", "2026-12-22")).toBe(0);
    expect(daysBetween("2026-12-22", "2027-01-21")).toBe(30);
    expect(daysBetween("2026-12-22", "2026-12-20")).toBe(-2);
  });
  it("lists who must redo it, whose has run out and whose runs out soon, for allocated workers with a record", () => {
    const ind = [{ projectId: "p1", ...inductionWith({ version: 1, redo: false, validMonths: 12 }, { version: 2, redo: true, validMonths: 12 }) }];
    const crew = [
      { id: "redo", projects: ["p1"] },
      { id: "expired", projects: ["p1"] },
      { id: "soon", projects: ["p1"] },
      { id: "fine", projects: ["p1"] },
      { id: "none", projects: ["p1"] },
      { id: "elsewhere", projects: ["p2"] },
    ];
    const records = [
      rec({ workerId: "redo", version: 1, date: "2026-10-01" }),
      rec({ workerId: "expired", version: 2, date: "2025-11-01" }),
      rec({ workerId: "soon", version: 2, date: "2026-01-10" }),
      rec({ workerId: "fine", version: 2, date: "2026-12-01" }),
      rec({ workerId: "elsewhere", version: 1, date: "2020-01-01" }),
    ];
    const r = inductionReminders({ projects: [{ id: "p1" }, { id: "p2" }], workers: crew, records, inductions: ind, today, warnDays: 30 });
    expect(r).toEqual([{ projectId: "p1", redo: ["redo"], expired: ["expired"], soon: [{ workerId: "soon", expires: "2027-01-10" }] }]);
  });
  it("is empty when the site's induction does not expire and nothing changed", () => {
    expect(inductionReminders({ projects: [{ id: "p1" }], workers: [{ id: "a", projects: ["p1"] }], records: [rec({ workerId: "a" })], inductions: [{ projectId: "p1", ...inductionWith({ version: 1, redo: false }) }], today, warnDays: 30 })).toEqual([]);
  });
});

describe("who may do an induction on a phone, and what the gate says", () => {
  it("lets a worker do only their own, a subcontractor account nobody's, and the builder's shared device anyone's", () => {
    expect(canInductSelf({ settings: { account: "worker", workerId: "w1" } }, "w1")).toBe(true);
    expect(canInductSelf({ settings: { account: "worker", workerId: "w1" } }, "w2")).toBe(false);
    expect(canInductSelf({ settings: { account: "subcontractor" } }, "w1")).toBe(false);
    expect(canInductSelf({ settings: {} }, "w1")).toBe(true);
  });
  it("says why a worker is not inducted when it is known", () => {
    const w = { tickets: [{ id: "t", kind: "General construction induction (white card)", number: "1", expires: null }], inducted: [] as string[] };
    expect(signOnBlockers(w, "p1")).toEqual(["Needs a site induction first"]);
    expect(signOnBlockers(w, "p1", undefined, true, [], "none")).toEqual(["Needs a site induction first"]);
    expect(signOnBlockers(w, "p1", undefined, true, [], "redo")).toEqual(["Needs to redo the site induction, it has changed"]);
    expect(signOnBlockers(w, "p1", undefined, true, [], "expired")).toEqual(["Site induction has expired"]);
    expect(signOnBlockers({ ...w, inducted: ["p1"] }, "p1", undefined, true, [], "redo")).toEqual([]);
  });
});

describe("the supplied declaration wording", () => {
  it("puts the builder's name where (Builder) is", () => {
    expect(declarationText(DEFAULT_DECLARATION, "Northgate Builders")).toBe("I agree to follow the site rules outlined by Northgate Builders, and declare that I have completed this induction.");
    expect(declarationText("Rules of {builder} and (builder).", "Acme")).toBe("Rules of Acme and Acme.");
    expect(declarationText(DEFAULT_DECLARATION, " ")).toContain("outlined by the builder,");
  });
  it("is what a new induction gets", () => {
    expect(inductionFromTopics("p1", "x", ["a"], "2026-12-22").draft.declaration).toBe(DEFAULT_DECLARATION);
  });
  it("moves a site that still has the placeholder to the wording, draft and versions, and leaves anything else alone", () => {
    const old = inductionFromTopics("p1", "x", ["a"], "2026-12-22");
    old.draft.declaration = OLD_PLACEHOLDER_DECLARATION;
    old.versions[0].content.declaration = OLD_PLACEHOLDER_DECLARATION;
    const fixed = withSuppliedDeclaration(old);
    expect(fixed.draft.declaration).toBe(DEFAULT_DECLARATION);
    expect(fixed.versions[0].content.declaration).toBe(DEFAULT_DECLARATION);
    const custom = draftOnly(content({ declaration: "My own wording." }));
    expect(withSuppliedDeclaration(custom)).toBe(custom);
    expect(ensureInductions([{ id: "p1", name: "x", inductionTopics: [] }], [old], "2026-12-22")[0].draft.declaration).toBe(DEFAULT_DECLARATION);
  });
});

describe("the induction register for an audit", () => {
  const today = "2026-12-22";
  const ind = inductionWith({ version: 1, redo: false, validMonths: 12 }, { version: 2, redo: true, validMonths: 12 });
  const crew = [
    { id: "a", name: "Ann", role: "Carpenter", projects: ["p1"], inducted: ["p1"] },
    { id: "b", name: "Bob", role: "Labourer", projects: ["p1"], inducted: [] },
    { id: "c", name: "Cy", role: "Rigger", projects: ["p1"], inducted: ["p1"] },
    { id: "d", name: "Di", role: "Painter", projects: ["p2"], inducted: [] },
  ];
  const records = [
    { id: "r1", projectId: "p1", workerId: "a", date: "2026-03-01", by: "Sam", topics: 8, signedAs: "Ann Lee", version: 1, mode: "supervised" as const },
    { id: "r2", projectId: "p1", workerId: "a", date: "2026-11-01", by: "Ann", topics: 8, signedAs: "Ann Lee", version: 2, score: 90, mode: "self" as const },
    { id: "r3", projectId: "p1", workerId: "b", date: "2026-02-01", by: "Sam", topics: 8, signedAs: "Bob Ray", version: 1, mode: "supervised" as const },
    { id: "r4", projectId: "p2", workerId: "d", date: "2026-02-01", by: "Sam", topics: 8, signedAs: "Di", version: 1 },
  ];
  const rep = inductionRegister({ projectId: "p1", projectName: "14 Marsh Ave", workers: crew, records, induction: ind, today });
  it("lists every record for the site, oldest first, saying how, which version, the score and until when", () => {
    const t = rep.blocks[0];
    if (t.kind !== "table") throw new Error("expected a table");
    expect(t.columns).toEqual(["Date", "Worker", "Version", "How", "Score", "Details", "Signed as", "Inducted by", "Valid until", "Status now"]);
    expect(t.rows.map((r) => [r[1], r[2], r[3], r[4], r[9]])).toEqual([
      ["Bob", "1", "With a supervisor", "No questions", "Has to redo it (new version)"],
      ["Ann", "1", "With a supervisor", "No questions", "Earlier record"],
      ["Ann", "2", "Own phone", "90%", "Current"],
    ]);
    expect(t.rows[2][8]).toBe("1 Nov 2027");
  });
  it("lists who is not inducted now with the reason, and mentions people marked inducted with no record", () => {
    const w = rep.blocks[1];
    if (w.kind !== "table") throw new Error("expected a table");
    expect(w.rows).toEqual([["Bob", "Labourer", "Has to redo it, the induction changed"]]);
    const note = rep.blocks[2];
    expect(note).toMatchObject({ kind: "text" });
    expect(note.kind === "text" && note.text).toContain("Cy is marked as inducted from before signed records were kept");
  });
  it("has a title and subtitle for the page", () => {
    expect(rep.title).toBe("Site induction register, 14 Marsh Ave");
    expect(rep.subtitle).toContain("Version 2 live since 1 Jan 2026");
    expect(rep.subtitle).toContain("3 signed records");
  });
  it("says so plainly when nothing has been recorded", () => {
    const empty = inductionRegister({ projectId: "p1", projectName: "X", workers: [], records: [], today });
    expect(empty.blocks).toEqual([{ kind: "text", text: "Signed inductions: none recorded for this site." }]);
    expect(empty.subtitle).toContain("No version published");
  });
});

describe("questionsFromAi", () => {
  const good = { text: "Where is the assembly point?", options: [{ text: "North gate", correct: true }, { text: "The roof", correct: false }] };
  it("keeps well-formed questions, with new ids, and tidies the wording", () => {
    const out = questionsFromAi({ questions: [{ text: "  Hat?  ", options: [{ text: " Yes ", correct: true }, { text: "No", correct: false }] }, good] });
    expect(out.map((q) => [q.text, q.options.map((o) => [o.text, o.correct])])).toEqual([
      ["Hat?", [["Yes", true], ["No", false]]],
      ["Where is the assembly point?", [["North gate", true], ["The roof", false]]],
    ]);
    expect(new Set(out.flatMap((q) => [q.id, ...q.options.map((o) => o.id)])).size).toBe(6);
    expect(contentProblems(content({ questions: out }))).toEqual([]);
  });
  it("drops a question with no wording, one answer, a blank answer, or no correct answer", () => {
    const out = questionsFromAi({
      questions: [
        { text: "", options: good.options },
        { text: "One answer", options: [{ text: "x", correct: true }] },
        { text: "Blank answer", options: [{ text: "x", correct: true }, { text: " ", correct: false }] },
        { text: "No right answer", options: [{ text: "x", correct: false }, { text: "y", correct: false }] },
        { text: "Truthy but not true", options: [{ text: "x", correct: "yes" }, { text: "y", correct: false }] },
        good,
      ],
    });
    expect(out.map((q) => q.text)).toEqual(["Where is the assembly point?"]);
  });
  it("allows more than one correct answer, caps the number, and copes with rubbish", () => {
    const many = { text: "Pick the exits", options: [{ text: "N", correct: true }, { text: "S", correct: true }, { text: "Roof", correct: false }] };
    expect(questionsFromAi({ questions: [many] })[0].options.filter((o) => o.correct)).toHaveLength(2);
    expect(questionsFromAi({ questions: [good, good, good] }, 2)).toHaveLength(2);
    for (const bad of [null, undefined, 5, "x", {}, { questions: "x" }, { questions: [null, 3, {}] }]) expect(questionsFromAi(bad)).toEqual([]);
  });
});

describe("slidesFromAi", () => {
  it("makes slides with new ids and no pictures, tidying the wording", () => {
    const out = slidesFromAi({ title: " Site induction ", slides: [{ title: " Rules ", body: [" Hat on ", "", "Boots on"], notes: " Say this " }, { title: "Exits", body: ["North gate"] }], notes: ["Page 3 had a map"] });
    expect(out.title).toBe("Site induction");
    expect(out.slides.map((x) => [x.title, x.body, x.notes, x.images])).toEqual([["Rules", ["Hat on", "Boots on"], "Say this", []], ["Exits", ["North gate"], undefined, []]]);
    expect(new Set(out.slides.map((x) => x.id)).size).toBe(2);
    expect(out.notes).toEqual(["Page 3 had a map"]);
  });
  it("lets a slide with points and no title borrow its first point, and drops an empty slide", () => {
    const out = slidesFromAi({ slides: [{ title: "", body: ["Assembly point", "North gate"] }, { title: " ", body: [] }, { title: "Only a title", body: [] }] });
    expect(out.slides.map((x) => [x.title, x.body])).toEqual([["Assembly point", ["North gate"]], ["Only a title", []]]);
  });
  it("caps the number of slides and points, and copes with rubbish", () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ title: `S${i}`, body: Array.from({ length: 20 }, (_, k) => `p${k}`) }));
    const out = slidesFromAi({ slides: many });
    expect(out.slides).toHaveLength(40);
    expect(out.slides[0].body).toHaveLength(12);
    for (const bad of [null, undefined, 5, "x", {}, { slides: "x" }, { slides: [null, 3, {}] }]) expect(slidesFromAi(bad).slides).toEqual([]);
  });
});

describe("details the worker fills in", () => {
  const f = (over: Partial<FormField>): FormField => ({ id: "f1", label: "Emergency contact", type: "text", required: true, ...over });
  const details = [f({}), f({ id: "f2", label: "Medical conditions", required: false, type: "text" }), f({ id: "f3", label: "Dietary", type: "choice", options: ["None", "Vegan"], required: false })];

  it("has no details by default, and an empty list is the same as none when checking for changes", () => {
    expect(detailSections(content())).toEqual([]);
    expect(detailProblems(content(), {})).toEqual([]);
    const si = { draft: content({ details: [] }), versions: [{ version: 1, publishedAt: "2026-01-01", by: "Sam", redo: false, content: content() }] };
    expect(hasUnpublishedChanges(si)).toBe(false);
    expect(hasUnpublishedChanges({ ...si, draft: content({ details }) })).toBe(true);
  });
  it("makes one section called Your details", () => {
    expect(detailSections(content({ details }))).toEqual([{ id: "details", title: "Your details", fields: details }]);
  });
  it("needs a required question answered, with the form engine's wording", () => {
    const c = content({ details });
    expect(detailProblems(c, {}).map((p) => p.message)).toEqual(["Emergency contact: needs an answer."]);
    expect(detailProblems(c, { f1: { value: "Jo 0400 000 000" } })).toEqual([]);
    expect(detailProblems(c, { f1: { value: "Jo" }, f3: { value: "Meat" } }).map((p) => p.message)).toEqual(["Dietary: pick one of the listed answers."]);
  });
  it("publishing needs sound details: wording, at least two answers to pick from, and kinds an induction allows", () => {
    expect(contentProblems(content({ details }))).toEqual([]);
    const probs = contentProblems(content({ details: [f({ label: "" }), f({ id: "f2", label: "Pick", type: "choice", options: ["Only one"] }), f({ id: "f3", label: "Sign here", type: "signature" }), f({ id: "f4", label: "Checks", type: "passfail" })] }));
    expect(probs).toContain("Details: Every question needs wording.");
    expect(probs).toContain("Details: Pick: give at least two answers to pick from.");
    expect(probs).toContain("Details: Sign here: that kind of answer is not available in an induction.");
    expect(probs).toContain("Details: Checks: that kind of answer is not available in an induction.");
    expect(probs.some((p) => p.includes("Add at least one question"))).toBe(false);
    expect(DETAIL_TYPES).not.toContain("signature");
  });
  it("summarises answers in words, leaving out what was not answered", () => {
    const c = content({ details });
    expect(detailSummary(c, { f1: { value: "Jo 0400 000 000" }, f2: { value: "" }, f3: { value: "Vegan" } })).toBe("Emergency contact: Jo 0400 000 000; Dietary: Vegan");
    expect(detailSummary(c, undefined)).toBe("");
    expect(detailSummary(undefined, { f1: { value: "x" } })).toBe("");
  });
  it("shows the answers in the register, by the version the worker did", () => {
    const ind = { versions: [{ version: 1, publishedAt: "2026-01-01", by: "Sam", redo: false, content: content() }, { version: 2, publishedAt: "2026-06-01", by: "Sam", redo: false, content: content({ details }) }] };
    const rep = inductionRegister({
      projectId: "p1",
      projectName: "X",
      workers: [{ id: "a", name: "Ann", projects: ["p1"], inducted: ["p1"] }, { id: "b", name: "Bob", projects: ["p1"], inducted: ["p1"] }],
      records: [
        { id: "r1", projectId: "p1", workerId: "a", date: "2026-02-01", by: "Sam", topics: 1, signedAs: "Ann", version: 1 },
        { id: "r2", projectId: "p1", workerId: "b", date: "2026-07-01", by: "Bob", topics: 1, signedAs: "Bob", version: 2, mode: "self", detailAnswers: { f1: { value: "Cy 0411 111 111" } } },
      ],
      induction: ind,
      today: "2026-12-22",
    });
    const t = rep.blocks[0];
    if (t.kind !== "table") throw new Error("expected a table");
    expect(t.columns[5]).toBe("Details");
    expect(t.rows.map((r) => [r[1], r[5]])).toEqual([["Ann", ""], ["Bob", "Emergency contact: Cy 0411 111 111"]]);
  });
});
