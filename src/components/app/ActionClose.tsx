"use client";

import { useState } from "react";
import type { Action } from "@/lib/data";
import { closeProblem } from "@/lib/registers";
import { useStore } from "./DemoStore";
import { Actions, fd, Shell } from "./forms";
import { Field, field } from "./ui";

/**
 * Ticking an action off asks what was done, and records who and when. Reopening is one press.
 * `request` is what the tick box calls; `dialog` is what to render.
 */
export function useActionClose() {
  const s = useStore();
  const [closing, setClosing] = useState<Action | null>(null);
  const [blocked, setBlocked] = useState<string | null>(null);
  return {
    blocked,
    request: (a: Action) => {
      if (a.status === "Done") {
        setBlocked(null);
        s.toggleAction(a.id);
        return;
      }
      const problem = closeProblem(a);
      setBlocked(problem ? `${a.title}: ${problem}` : null);
      if (!problem) setClosing(a);
    },
    dialog: closing && (
      <Shell title="Close this action" sub={closing.title} onClose={() => setClosing(null)}>
        <form
          onSubmit={(e) => {
            const g = fd(e);
            s.completeAction(closing.id, g("note"));
            setClosing(null);
          }}
        >
          <Field label="What was done" hint="so the next person, or an auditor, can see it was fixed">
            <textarea name="note" required minLength={5} rows={4} className={field} />
          </Field>
          <p className="mt-2 text-xs text-ink-soft">Your name and the time are recorded with this.</p>
          <Actions onClose={() => setClosing(null)} submit="Mark done" />
        </form>
      </Shell>
    ),
  };
}
