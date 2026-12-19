"use client";

import { dueByRisk } from "@/lib/actions";
import { useState } from "react";
import type { IncidentDraft, ScanNotes } from "@/lib/ai-types";
import { me, type RiskLevel } from "@/lib/data";
import { todayISO, fmtDate } from "@/lib/format";
import { isObservationType } from "@/lib/incidents";
import { aiBtn, AiPanel, AiProblem, Busy, FileButton, Sparkle, TextTools, useAi, AiFilled, filledItems, useAiFill } from "./ai";
import { useScope } from "./DemoStore";
import { Actions, Shell } from "./forms";
import {
  emptyObservation,
  ObservationFields,
  observationFromValues,
  observationProblems,
  type ObservationValues,
} from "./ObservationFields";
import { field } from "./ui";

/**
 * The dashboard's hazard and near miss report. It is apart from the incident report because
 * nobody was hurt and nothing was damaged: it is shorter, and it is the report a site wants more of.
 */
export function ObservationForm({
  onClose,
  onReported,
}: {
  onClose: () => void;
  onReported?: (id: string) => void;
}) {
  const {
    reportIncident,
    addAction,
    scopeId,
    all,
    projects: every,
  } = useScope();
  const ai = useAi();
  const projects = every.filter((p) => !p.closedAt);
  const [story, setStory] = useState("");
  const [v, setV] = useState<ObservationValues>(() =>
    emptyObservation(all ? "" : scopeId, me.name, todayISO(), "09:00"),
  );
  const [acts, setActs] = useState<{ t: string; on: boolean }[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const [notObservation, setNotObservation] = useState("");
  const patch = (p: Partial<ObservationValues>) =>
    setV((x) => ({ ...x, ...p }));
  const filled = useAiFill(v, patch);

  const fill = async () => {
    const r = await ai.run<IncidentDraft>("incident", {
      text: story,
      today: todayISO(),
    });
    if (!r) return;
    // an injury or damage is an incident, not a near miss or a hazard
    setNotObservation(
      isObservationType(r.type)
        ? ""
        : `This reads like ${/^[aeiou]/i.test(r.type) ? "an" : "a"} ${r.type.toLowerCase()}. If someone was hurt or something was damaged, close this and report an incident instead.`,
    );
    filled.fill((p) => ({
      ...p,
      type: isObservationType(r.type)
        ? (r.type as ObservationValues["type"])
        : p.type,
      title: r.title || p.title,
      potential: (r.potential as RiskLevel) || p.potential,
      location: r.location || p.location,
      people: r.people || p.people,
      description: r.description || p.description,
      immediate: r.immediate || p.immediate,
      date: r.date || p.date,
      time: r.time || p.time,
    }));
    setActs(r.actions.map((t) => ({ t, on: true })));
  };

  return (
    <Shell
      title="Report a hazard or near miss"
      sub="Something unsafe you noticed, or something that nearly caused harm. Reporting these early is how incidents are prevented."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const problems = observationProblems(v);
          setMissing(problems);
          if (problems.length) return;
          const id = reportIncident(observationFromValues(v));
          for (const a of acts.filter((x) => x.on))
            addAction({
              projectId: v.projectId,
              title: a.t,
              source: "Incident",
              sourceLabel: v.title,
              sourceId: id,
              owner: v.reporter,
              due: dueByRisk(v.potential as RiskLevel),
            });
          onReported?.(id);
          onClose();
        }}
        className="space-y-6"
      >
        <AiPanel
          title="Describe it, then tap AI fill"
          hint="Type it, use your keyboard's microphone, or scan notes. Include what you saw, where and what was done."
        >
          <textarea
            value={story}
            onChange={(e) => setStory(e.target.value)}
            rows={3}
            aria-label="What you saw"
            placeholder="A pallet of blocks was left on the Level 3 edge with no edge protection. I moved it back and told Ryan."
            className={field}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={ai.busy || story.trim().length < 10}
              onClick={() => void fill()}
              className={aiBtn}
            >
              <Sparkle /> AI fill
            </button>
            <FileButton
              label="Scan notes"
              accept="image/*"
              disabled={ai.busy}
              onError={(m) => ai.setProblem({ code: "file", message: m })}
              onFile={async (f) => {
                const r = await ai.run<ScanNotes>("scanNotes", {}, f);
                if (r?.text) setStory((x) => `${x}${x ? "\n" : ""}${r.text}`);
              }}
            />
            {ai.busy && <Busy label="Working" />}
          </div>
          <AiProblem problem={ai.problem} />
          <AiFilled
            items={filledItems(filled.keys, { ...v, date: v.date && fmtDate(v.date) }, {
              type: "Type",
              title: "What you saw, in a line",
              description: "Description",
              location: "Where on site",
              date: "Date",
              time: "Time",
              immediate: "Done straight away",
              potential: "Could have been at worst",
              people: "Who saw it",
            })}
            onUndo={() => {
              filled.undo();
              setActs([]);
              setNotObservation("");
            }}
          />
          {notObservation && (
            <p
              role="status"
              className="rounded-xl border border-accent/60 bg-accent/10 px-3 py-2 text-sm"
            >
              {notObservation}
            </p>
          )}
          {acts.length > 0 && (
            <fieldset>
              <legend className="mb-1 text-xs font-bold uppercase tracking-wider text-ink-soft">
                Raise these corrective actions too
              </legend>
              <ul className="space-y-1.5">
                {acts.map((a, i) => (
                  <li key={i}>
                    <label className="flex cursor-pointer items-start gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={a.on}
                        onChange={(e) =>
                          setActs(
                            acts.map((x, k) =>
                              k === i ? { ...x, on: e.target.checked } : x,
                            ),
                          )
                        }
                        className="mt-1 accent-[var(--ink)]"
                      />
                      {a.t}
                    </label>
                  </li>
                ))}
              </ul>
            </fieldset>
          )}
        </AiPanel>

        <ObservationFields
          v={v}
          set={patch}
          projects={projects}
          descriptionExtra={
            <TextTools
              value={v.description}
              onChange={(t) => patch({ description: t })}
            />
          }
        />

        {missing.length > 0 && (
          <div
            role="alert"
            className="rounded-xl border border-accent/60 bg-accent/10 px-4 py-3 text-sm"
          >
            <p className="font-semibold">Not quite finished</p>
            <ul className="mt-1 list-disc pl-5 text-xs">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          </div>
        )}
        <Actions onClose={onClose} submit="Report it" />
      </form>
    </Shell>
  );
}
