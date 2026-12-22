"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/Icons";
import { AttachField } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, CardHead, Field, field, Pill, TabBar } from "@/components/app/ui";
import { Question as DetailQuestion } from "@/components/app/FormBuilder";
import { blankField } from "@/lib/form-library";
import { INDUCTION_TOPICS } from "@/lib/data";
import {
  blankOption,
  blankQuestion,
  blankSlide,
  contentProblems,
  declarationText,
  DEFAULT_PASS_MARK,
  DETAIL_TYPES,
  detailSections,
  hasUnpublishedChanges,
  inductedTo,
  latestVersion,
  moveItem,
  newId,
  type InductionContent,
  type Question,
  type Slide,
} from "@/lib/induction";
import { canBuildInductions, INDUCTION_ADMIN_ONLY } from "@/lib/roles";
import { InductionPlayer } from "./InductionPlayer";
import { PdfImport } from "./PdfImport";
import { PowerPointImport, type Imported } from "./PowerPointImport";
import { SuggestQuestions } from "./SuggestQuestions";

const TABS = ["Slides", "Questions", "Details", "Settings", "Preview", "Publish"] as const;
type Tab = (typeof TABS)[number];

const small = "rounded-lg border border-line bg-surface px-2 py-1 text-xs font-semibold disabled:opacity-30";

/** The full-page builder for one site's induction. Edits a draft that is kept as you type; nothing reaches workers until it is published. */
export function InductionBuilder({ projectId }: { projectId: string }) {
  const s = useScope();
  const project = s.projects.find((p) => p.id === projectId);
  const si = s.siteInductions?.find((x) => x.projectId === projectId);
  const can = canBuildInductions(s);

  const [draft, setDraft] = useState<InductionContent | undefined>(si?.draft);
  const [tab, setTab] = useState<Tab>("Slides");
  const [importing, setImporting] = useState<"pptx" | "pdf" | null>(null);
  const [saved, setSaved] = useState(true);
  const save = s.saveInductionDraft;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(draft);

  // keep the draft as you type, a moment after you stop, and when you leave the page
  const edit = (fn: (d: InductionContent) => InductionContent) => {
    setDraft((d) => {
      if (!d) return d;
      const next = fn(d);
      latest.current = next;
      return next;
    });
    setSaved(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      if (latest.current) save(projectId, latest.current);
      setSaved(true);
    }, 500);
  };
  useEffect(
    () => () => {
      if (timer.current) {
        clearTimeout(timer.current);
        if (latest.current) save(projectId, latest.current);
      }
    },
    [projectId, save],
  );

  if (!project || !si || !draft) return <Card><p className="p-5 text-sm">That site was not found.</p></Card>;

  const editable = can;
  const problems = contentProblems(draft);
  const last = latestVersion(si);
  const changed = hasUnpublishedChanges({ draft, versions: si.versions });
  const others = s.siteInductions?.filter((x) => x.projectId !== projectId) ?? [];

  const setSlide = (i: number, patch: Partial<Slide>) => edit((d) => ({ ...d, slides: d.slides.map((x, k) => (k === i ? { ...x, ...patch } : x)) }));
  const setQuestion = (i: number, fn: (q: Question) => Question) => edit((d) => ({ ...d, questions: d.questions.map((x, k) => (k === i ? fn(x) : x)) }));

  function bringIn(r: Imported) {
    edit((d) => ({
      ...d,
      title: d.title.trim() && d.slides.length ? d.title : r.title || d.title,
      slides: r.mode === "replace" ? r.slides : [...d.slides, ...r.slides],
      originalFile: r.original ?? d.originalFile,
    }));
    setImporting(null);
    setTab("Slides");
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {last ? <Pill tone="ok">Version {last.version} is live</Pill> : <Pill tone="owed">Not published</Pill>}
          {changed && last && <Pill tone="owed">Changes not published</Pill>}
          <span className="text-xs text-ink-soft" aria-live="polite">{editable ? (saved ? "Draft saved" : "Saving…") : "Read only"}</span>
        </div>
        {editable && (
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => setImporting("pptx")} className={btnLight}>
              Import a PowerPoint
            </button>
            <button type="button" onClick={() => setImporting("pdf")} className={btnLight}>
              Import a PDF
            </button>
          </div>
        )}
      </div>
      {!editable && <p className="text-sm text-ink-soft">{INDUCTION_ADMIN_ONLY}</p>}

      {importing === "pptx" && editable && <PowerPointImport hasSlides={draft.slides.length > 0} onImport={bringIn} onCancel={() => setImporting(null)} />}
      {importing === "pdf" && editable && <PdfImport hasSlides={draft.slides.length > 0} onImport={bringIn} onCancel={() => setImporting(null)} />}

      <TabBar label="Induction sections" value={tab} options={[...TABS]} onChange={setTab} />

      {tab === "Slides" && (
        <div className="space-y-4">
          {draft.slides.length === 0 && (
            <Card>
              <div className="space-y-3 p-5 text-sm">
                <p>No slides yet. Import a PowerPoint or a PDF, add slides by hand, or start from one of these.</p>
                {editable && (
                  <div className="flex flex-wrap gap-2">
                    <button type="button" className={btnLight} onClick={() => edit((d) => ({ ...d, slides: INDUCTION_TOPICS.map((t) => ({ id: newId("s"), title: t, body: [], images: [] })) }))}>
                      The standard topics
                    </button>
                    {others.map((o) => {
                      const from = s.projects.find((p) => p.id === o.projectId);
                      return (
                        <button key={o.id} type="button" className={btnLight} onClick={() => edit((d) => ({ ...d, slides: structuredClone((latestVersion(o)?.content ?? o.draft).slides) }))}>
                          Copy from {from?.name ?? "another site"}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </Card>
          )}
          {draft.slides.map((sl, i) => (
            <Card key={sl.id}>
              <CardHead
                title={`Slide ${i + 1}`}
                right={
                  editable && (
                    <div className="flex items-center gap-1.5">
                      <button type="button" className={small} disabled={i === 0} aria-label={`Move slide ${i + 1} up`} onClick={() => edit((d) => ({ ...d, slides: moveItem(d.slides, i, i - 1) }))}>Up</button>
                      <button type="button" className={small} disabled={i === draft.slides.length - 1} aria-label={`Move slide ${i + 1} down`} onClick={() => edit((d) => ({ ...d, slides: moveItem(d.slides, i, i + 1) }))}>Down</button>
                      <button type="button" className={small} aria-label={`Remove slide ${i + 1}`} onClick={() => edit((d) => ({ ...d, slides: d.slides.filter((_, k) => k !== i) }))}>
                        <Icon name="close" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                }
              />
              <div className="space-y-3 p-5">
                <Field label="Title">
                  <input value={sl.title} disabled={!editable} onChange={(e) => setSlide(i, { title: e.target.value })} className={`${field} mt-1`} />
                </Field>
                <Field label="Text" hint="one point to a line">
                  <textarea rows={4} value={sl.body.join("\n")} disabled={!editable} onChange={(e) => setSlide(i, { body: e.target.value.split("\n") })} className={`${field} mt-1`} />
                </Field>
                <div>
                  <p className="mb-1 text-sm font-medium">Pictures</p>
                  <AttachField files={sl.images} onChange={(images) => setSlide(i, { images })} accept="image/*" label="Add a picture" disabled={!editable} />
                </div>
              </div>
            </Card>
          ))}
          {editable && (
            <button type="button" className={btnLight} onClick={() => edit((d) => ({ ...d, slides: [...d.slides, blankSlide()] }))}>
              Add a slide
            </button>
          )}
        </div>
      )}

      {tab === "Questions" && (
        <div className="space-y-4">
          <Card>
            <p className="p-5 text-sm text-ink-soft">
              Questions are optional. With none, a worker reads every slide and signs the declaration. With questions, they must reach the pass mark ({draft.passMark}%) first and can try again.
            </p>
          </Card>
          {editable && <SuggestQuestions draft={draft} editable={editable} onAdd={(q) => edit((d) => ({ ...d, questions: [...d.questions, q] }))} />}
          {draft.questions.map((q, i) => (
            <Card key={q.id}>
              <CardHead
                title={`Question ${i + 1}`}
                right={
                  editable && (
                    <div className="flex items-center gap-1.5">
                      <button type="button" className={small} disabled={i === 0} aria-label={`Move question ${i + 1} up`} onClick={() => edit((d) => ({ ...d, questions: moveItem(d.questions, i, i - 1) }))}>Up</button>
                      <button type="button" className={small} disabled={i === draft.questions.length - 1} aria-label={`Move question ${i + 1} down`} onClick={() => edit((d) => ({ ...d, questions: moveItem(d.questions, i, i + 1) }))}>Down</button>
                      <button type="button" className={small} aria-label={`Remove question ${i + 1}`} onClick={() => edit((d) => ({ ...d, questions: d.questions.filter((_, k) => k !== i) }))}>
                        <Icon name="close" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )
                }
              />
              <div className="space-y-3 p-5">
                <Field label="Question">
                  <input value={q.text} disabled={!editable} onChange={(e) => setQuestion(i, (x) => ({ ...x, text: e.target.value }))} className={`${field} mt-1`} />
                </Field>
                <fieldset className="space-y-2">
                  <legend className="text-sm font-medium">Answers <span className="font-normal text-ink-soft">(tick each correct one)</span></legend>
                  {q.options.map((o, oi) => (
                    <div key={o.id} className="flex items-center gap-2">
                      <input type="checkbox" aria-label={`Answer ${oi + 1} is correct`} checked={o.correct} disabled={!editable} onChange={(e) => setQuestion(i, (x) => ({ ...x, options: x.options.map((y) => (y.id === o.id ? { ...y, correct: e.target.checked } : y)) }))} className="accent-[var(--ink)]" />
                      <input aria-label={`Answer ${oi + 1}`} value={o.text} disabled={!editable} onChange={(e) => setQuestion(i, (x) => ({ ...x, options: x.options.map((y) => (y.id === o.id ? { ...y, text: e.target.value } : y)) }))} className={field} />
                      {editable && q.options.length > 2 && (
                        <button type="button" aria-label={`Remove answer ${oi + 1}`} className="text-ink-soft hover:text-ink" onClick={() => setQuestion(i, (x) => ({ ...x, options: x.options.filter((y) => y.id !== o.id) }))}>
                          <Icon name="close" className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </fieldset>
                {editable && q.options.length < 6 && (
                  <button type="button" className={btnLight} onClick={() => setQuestion(i, (x) => ({ ...x, options: [...x.options, blankOption()] }))}>
                    Add an answer
                  </button>
                )}
              </div>
            </Card>
          ))}
          {editable && (
            <button type="button" className={btnLight} onClick={() => edit((d) => ({ ...d, questions: [...d.questions, blankQuestion()] }))}>
              Add a question
            </button>
          )}
        </div>
      )}

      {tab === "Details" && (
        <div className="space-y-4">
          <Card>
            <p className="p-5 text-sm text-ink-soft">
              Details are optional. Add a question here and every worker answers it after the slides and questions, before they sign the declaration. Use it for things like an emergency contact, medical conditions the site should know about, or a licence number. The answers are kept with the worker&apos;s induction record and shown in the register. A change to these questions is part of a new version when you publish.
            </p>
          </Card>
          {(draft.details ?? []).length > 0 && (
            <Card>
              <ul className="divide-y divide-line">
                {(draft.details ?? []).map((f, i, all) => (
                  <DetailQuestion
                    key={f.id}
                    sections={detailSections(draft)}
                    f={f}
                    k={i}
                    last={i === all.length - 1}
                    types={DETAIL_TYPES}
                    onChange={(nf) => edit((d) => ({ ...d, details: (d.details ?? []).map((x) => (x.id === f.id ? nf : x)) }))}
                    onMove={(by) => edit((d) => ({ ...d, details: moveItem(d.details ?? [], i, i + by) }))}
                    onRemove={() => edit((d) => ({ ...d, details: (d.details ?? []).filter((x) => x.id !== f.id) }))}
                  />
                ))}
              </ul>
            </Card>
          )}
          {editable && (
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnLight} onClick={() => edit((d) => ({ ...d, details: [...(d.details ?? []), blankField("text")] }))}>
                Add a question
              </button>
              <button type="button" className={btnLight} onClick={() => edit((d) => ({ ...d, details: [...(d.details ?? []), blankField("heading")] }))}>
                Add a heading or instruction
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "Settings" && (
        <Card>
          <CardHead title="Settings" />
          <div className="space-y-4 p-5">
            <Field label="Name of the induction">
              <input value={draft.title} disabled={!editable} onChange={(e) => edit((d) => ({ ...d, title: e.target.value }))} className={`${field} mt-1`} />
            </Field>
            <Field label="Pass mark" hint="percent, used only when there are questions">
              <input type="number" min={1} max={100} value={draft.passMark} disabled={!editable} onChange={(e) => edit((d) => ({ ...d, passMark: Number(e.target.value) || DEFAULT_PASS_MARK }))} className={`${field} mt-1 max-w-32`} />
            </Field>
            <Field label="Valid for" hint="months. Leave blank to last for the life of the site">
              <input type="number" min={1} value={draft.validMonths ?? ""} disabled={!editable} onChange={(e) => edit((d) => ({ ...d, validMonths: e.target.value === "" ? null : Number(e.target.value) }))} className={`${field} mt-1 max-w-32`} />
            </Field>
            <Field label="What the worker signs">
              <textarea rows={3} value={draft.declaration} disabled={!editable} onChange={(e) => edit((d) => ({ ...d, declaration: e.target.value }))} className={`${field} mt-1`} />
            </Field>
            <p className="text-xs text-ink-soft">Write (Builder) where your company name goes. Workers see: {declarationText(draft.declaration, s.settings.company.name)}</p>
            {draft.originalFile && <p className="text-xs text-ink-soft">Imported from {draft.originalFile.name}.</p>}
          </div>
        </Card>
      )}

      {tab === "Preview" && (
        <div className="space-y-3">
          <p className="text-sm text-ink-soft">This is what a worker sees. Nothing you do here is recorded.</p>
          <PreviewRun content={draft} builderName={s.settings.company.name} />
        </div>
      )}

      {tab === "Publish" && (
        <PublishPanel
          projectId={projectId}
          problems={problems}
          changed={changed}
          version={last?.version}
          inducted={inductedTo(s.workers, projectId).length}
          editable={editable}
          flush={() => {
            if (timer.current) clearTimeout(timer.current);
            if (latest.current) save(projectId, latest.current);
            setSaved(true);
          }}
        />
      )}
    </div>
  );
}

function PreviewRun({ content, builderName }: { content: InductionContent; builderName: string }) {
  const [round, setRound] = useState(0);
  const [done, setDone] = useState(false);
  if (done)
    return (
      <Card>
        <div className="space-y-3 p-5 text-sm">
          <p className="font-semibold">That is the whole induction.</p>
          <button type="button" className={btnLight} onClick={() => { setDone(false); setRound((r) => r + 1); }}>
            Run it again
          </button>
        </div>
      </Card>
    );
  return <InductionPlayer key={round} content={content} workerName="Preview Worker" builderName={builderName} doneLabel="Finish preview" onDone={() => setDone(true)} />;
}

function PublishPanel({ projectId, problems, changed, version, inducted, editable, flush }: { projectId: string; problems: string[]; changed: boolean; version?: number; inducted: number; editable: boolean; flush: () => void }) {
  const s = useScope();
  const [redo, setRedo] = useState(false);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState<string[]>([]);
  const [done, setDone] = useState<string | null>(null);
  const first = version === undefined;

  function publish() {
    flush();
    const r = s.publishInduction(projectId, { redo, note });
    if (!r.ok) return setMsg(r.problems);
    setMsg([]);
    setDone(`Version ${r.version} is live.${r.redone ? ` ${r.redone} ${r.redone === 1 ? "worker has" : "workers have"} to do it again before they sign on.` : ""}`);
  }

  return (
    <Card>
      <CardHead title="Publish" sub={first ? "Workers cannot start this induction until it is published." : `Version ${version} is live now.`} />
      <div className="space-y-4 p-5 text-sm">
        {done && <p role="status" className="rounded-xl border border-line bg-tint/50 p-3 font-semibold">{done}</p>}
        {problems.length > 0 ? (
          <div>
            <p className="mb-1 font-semibold">Fix these before publishing</p>
            <ul className="list-disc space-y-0.5 pl-5">
              {problems.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        ) : !changed && !first ? (
          <p className="text-ink-soft">There are no changes since version {version}.</p>
        ) : (
          <>
            {!first && (
              <fieldset className="space-y-2">
                <legend className="font-semibold">Who does the new version?</legend>
                <label className="flex items-start gap-2">
                  <input type="radio" name="redo" checked={!redo} onChange={() => setRedo(false)} className="mt-0.5 accent-[var(--ink)]" />
                  <span>Only workers who have not been inducted yet. Everyone already inducted stays inducted.</span>
                </label>
                <label className="flex items-start gap-2">
                  <input type="radio" name="redo" checked={redo} onChange={() => setRedo(true)} className="mt-0.5 accent-[var(--ink)]" />
                  <span>
                    Everyone, including the {inducted} {inducted === 1 ? "worker" : "workers"} inducted now. They cannot sign on until they do it again. Their earlier records are kept.
                  </span>
                </label>
              </fieldset>
            )}
            {!first && (
              <Field label="What changed" hint="shown to the people who have to redo it">
                <input value={note} onChange={(e) => setNote(e.target.value)} className={`${field} mt-1`} />
              </Field>
            )}
            {msg.length > 0 && (
              <ul role="alert" className="list-disc space-y-0.5 pl-5 font-semibold text-red-700">
                {msg.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
            )}
            <button type="button" disabled={!editable} onClick={publish} className={`${btnDark} disabled:opacity-40`}>
              {first ? "Publish version 1" : redo ? `Publish version ${(version ?? 0) + 1} and ask everyone to redo it` : `Publish version ${(version ?? 0) + 1}`}
            </button>
          </>
        )}
        <Link href="/dashboard/inductions" className="mt-1 block text-xs font-semibold underline">
          Back to inductions
        </Link>
      </div>
    </Card>
  );
}
