"use client";

import { useState } from "react";
import { AiPanel, AiProblem, aiBtn, Busy, Sparkle, useAi, AI_NOTE } from "@/components/app/ai";
import { btnLight } from "@/components/app/ui";
import { questionsFromAi, type InductionContent, type Question } from "@/lib/induction";
import type { InductionQuestionsDraft } from "@/lib/ai-types";

/**
 * Asks the AI for questions on what the slides say. Nothing is added until the builder chooses it, and what is added can still be edited.
 * With no AI key on the server the panel says so and the builder writes questions by hand as before.
 */
export function SuggestQuestions({ draft, onAdd, editable }: { draft: InductionContent; onAdd: (q: Question) => void; editable: boolean }) {
  const ai = useAi();
  const [list, setList] = useState<Question[]>([]);
  const [empty, setEmpty] = useState(false);
  const hasText = draft.slides.some((s) => s.title.trim() || s.body.some((l) => l.trim()));

  async function ask() {
    setEmpty(false);
    const r = await ai.run<InductionQuestionsDraft>("inductionQuestions", {
      title: draft.title,
      count: 5,
      // text only: the pictures stay on this device
      slides: draft.slides.map((s, i) => ({ n: i + 1, title: s.title, body: s.body.filter((l) => l.trim()), notes: s.notes ?? "" })),
    });
    if (!r) return;
    const found = questionsFromAi(r);
    setList(found);
    setEmpty(found.length === 0);
  }

  return (
    <AiPanel title="Suggest questions from the slides" hint="The AI reads the slide text only (not pictures) and suggests questions. Check each one against your slides before you add it.">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={aiBtn} disabled={!editable || !hasText || ai.busy} onClick={ask}>
          <Sparkle /> {list.length ? "Suggest more" : "Suggest 5 questions"}
        </button>
        {ai.busy && <Busy label="Reading your slides" />}
        {!hasText && <span className="text-xs text-ink-soft">Add some slide text first.</span>}
      </div>
      <AiProblem problem={ai.problem} />
      {empty && <p className="text-sm text-ink-soft">The AI did not give any questions that could be used. Try again, or write your own.</p>}
      {list.map((q) => (
        <div key={q.id} className="rounded-xl border border-line bg-bg p-3">
          <p className="text-sm font-semibold">{q.text}</p>
          <ul className="mt-1.5 space-y-0.5 text-sm">
            {q.options.map((o) => (
              <li key={o.id} className={o.correct ? "font-semibold" : "text-ink-soft"}>
                {o.correct ? "Correct: " : "Not correct: "}
                {o.text}
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className={btnLight}
              disabled={!editable}
              onClick={() => {
                onAdd(q);
                setList((l) => l.filter((x) => x.id !== q.id));
              }}
            >
              Add to the induction
            </button>
            <button type="button" className={btnLight} onClick={() => setList((l) => l.filter((x) => x.id !== q.id))}>
              Leave out
            </button>
          </div>
        </div>
      ))}
      {list.length > 0 && <p className="text-xs text-ink-soft">{AI_NOTE}</p>}
    </AiPanel>
  );
}
