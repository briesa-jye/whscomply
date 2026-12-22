"use client";

import { useState } from "react";
import { FormBody } from "@/components/app/FormFields";
import { btnDark, btnLight, Card, CardHead, Field, field, Pill } from "@/components/app/ui";
import type { Answers as FormAnswers, RunProblem } from "@/lib/form-engine";
import { declarationText, detailProblems, detailSections, scoreAttempt, type Answers, type InductionContent } from "@/lib/induction";
import { SlidePicture } from "./SlidePicture";

export type PlayerResult = { percent: number; signedAs: string; answers: Answers; /** answers to the details the induction asked for */ detailAnswers: FormAnswers };

/**
 * What a worker goes through: each slide in turn (no skipping ahead), then the questions if there are any, then their details if the site asks for any, then the declaration.
 * Used to preview an induction now, and by the worker and the supervisor later. `onDone` gets the result; nothing is saved here.
 */
export function InductionPlayer({ content, workerName, builderName = "", onDone, doneLabel = "Finish" }: { content: InductionContent; workerName: string; /** the company whose site it is, for "(Builder)" in the declaration */ builderName?: string; onDone: (r: PlayerResult) => void; doneLabel?: string }) {
  const n = content.slides.length;
  const hasQuestions = content.questions.length > 0;
  const [step, setStep] = useState(0); // 0..n-1 slides, n questions (if any), then the declaration
  const hasDetails = detailSections(content).length > 0;
  const questionsStep = hasQuestions ? n : -1;
  const detailsStep = hasDetails ? n + (hasQuestions ? 1 : 0) : -1;
  const declarationStep = n + (hasQuestions ? 1 : 0) + (hasDetails ? 1 : 0);
  const afterQuestions = hasDetails ? detailsStep : declarationStep;
  const [answers, setAnswers] = useState<Answers>({});
  const [details, setDetails] = useState<FormAnswers>({});
  const [detailBad, setDetailBad] = useState<RunProblem[]>([]);
  const [result, setResult] = useState<ReturnType<typeof scoreAttempt> | null>(null);
  const [sig, setSig] = useState("");

  const first = workerName.toLowerCase().split(/\s+/)[0];
  const signed = sig.trim().length >= 3 && sig.trim().toLowerCase().includes(first);

  if (n === 0) return <Card><p className="p-5 text-sm text-ink-soft">This induction has no slides yet.</p></Card>;

  if (step < n) {
    const slide = content.slides[step];
    return (
      <Card>
        <CardHead title={slide.title || `Slide ${step + 1}`} sub={`Slide ${step + 1} of ${n}`} right={<Pill tone="neutral">{content.title}</Pill>} />
        <div className="space-y-4 p-5">
          {slide.body.length > 0 && (
            <ul className="list-disc space-y-1.5 pl-5 text-sm">
              {slide.body.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ul>
          )}
          {slide.images.map((a) => (
            <SlidePicture key={a.id} a={a} />
          ))}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button type="button" disabled={step === 0} onClick={() => setStep(step - 1)} className={`${btnLight} disabled:opacity-40`}>
              Back
            </button>
            <button type="button" onClick={() => setStep(step + 1)} className={btnDark}>
              {step === n - 1 ? (hasQuestions ? "On to the questions" : hasDetails ? "On to your details" : "On to the declaration") : "Next"}
            </button>
          </div>
        </div>
      </Card>
    );
  }

  if (step === questionsStep) {
    return (
      <Card>
        <CardHead title="Questions" sub={result && !result.passed ? undefined : `You need ${content.passMark}% to pass.`} />
        {result && !result.passed ? (
          <div className="space-y-4 p-5">
            <p className="text-sm">
              You got {result.correct} of {result.total} ({result.percent}%). The pass mark is {content.passMark}%. Go back through the slides, then try again.
            </p>
            <button
              type="button"
              onClick={() => {
                setResult(null);
                setAnswers({});
                setStep(0);
              }}
              className={btnDark}
            >
              Start again from the first slide
            </button>
          </div>
        ) : (
          <form
            className="space-y-5 p-5"
            onSubmit={(e) => {
              e.preventDefault();
              const r = scoreAttempt(content.questions, answers, content.passMark);
              setResult(r);
              if (r.passed) setStep(afterQuestions);
            }}
          >
            {content.questions.map((q, qi) => {
              const many = q.options.filter((o) => o.correct).length > 1;
              return (
                <fieldset key={q.id} className="space-y-2">
                  <legend className="text-sm font-semibold">
                    {qi + 1}. {q.text} {many && <span className="font-normal text-ink-soft">(choose all that apply)</span>}
                  </legend>
                  {q.options.map((o) => {
                    const on = (answers[q.id] ?? []).includes(o.id);
                    return (
                      <label key={o.id} className={`flex cursor-pointer items-start gap-3 rounded-xl border px-3 py-2.5 text-sm ${on ? "border-ink bg-tint/50" : "border-line"}`}>
                        <input
                          type={many ? "checkbox" : "radio"}
                          name={q.id}
                          checked={on}
                          onChange={(e) =>
                            setAnswers((a) => {
                              const cur = a[q.id] ?? [];
                              return { ...a, [q.id]: many ? (e.target.checked ? [...cur, o.id] : cur.filter((x) => x !== o.id)) : [o.id] };
                            })
                          }
                          className="mt-0.5 accent-[var(--ink)]"
                        />
                        {o.text}
                      </label>
                    );
                  })}
                </fieldset>
              );
            })}
            <div className="flex items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(n - 1)} className={btnLight}>
                Back to the slides
              </button>
              <button type="submit" disabled={content.questions.some((q) => !(answers[q.id] ?? []).length)} className={`${btnDark} disabled:opacity-40`}>
                Check my answers
              </button>
            </div>
          </form>
        )}
      </Card>
    );
  }

  if (step === detailsStep) {
    const sections = detailSections(content);
    return (
      <Card>
        <CardHead title="Before you sign" sub="Your answers are kept with your induction record." />
        <form
          className="space-y-2 p-5 pt-0"
          onSubmit={(e) => {
            e.preventDefault();
            const p = detailProblems(content, details);
            setDetailBad(p);
            if (!p.length) setStep(declarationStep);
          }}
        >
          <FormBody sections={sections} answers={details} setAnswers={(a) => setDetails(a)} problems={detailBad} />
          {detailBad.length > 0 && <p role="alert" className="text-sm font-semibold text-red-700">{detailBad.length} {detailBad.length === 1 ? "thing needs" : "things need"} an answer before you can go on.</p>}
          <div className="flex items-center justify-between gap-3 pt-2">
            <button type="button" onClick={() => setStep(hasQuestions ? questionsStep : n - 1)} className={btnLight}>
              Back
            </button>
            <button type="submit" className={btnDark}>
              On to the declaration
            </button>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <Card>
      <CardHead title="Declaration" sub={result ? `Questions passed: ${result.percent}%` : undefined} />
      <form
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          if (signed) onDone({ percent: result?.percent ?? 100, signedAs: sig.trim(), answers, detailAnswers: details });
        }}
      >
        <p className="text-sm">{declarationText(content.declaration, builderName)}</p>
        <Field label={`Type your full name to sign: ${workerName}`}>
          <input value={sig} onChange={(e) => setSig(e.target.value)} placeholder={workerName} className={field} autoComplete="off" />
        </Field>
        <div className="flex items-center justify-between gap-3">
          <button type="button" onClick={() => setStep(hasDetails ? detailsStep : hasQuestions ? questionsStep : n - 1)} className={btnLight}>
            Back
          </button>
          <button type="submit" disabled={!signed} className={`${btnDark} disabled:opacity-40`}>
            {doneLabel}
          </button>
        </div>
      </form>
    </Card>
  );
}
