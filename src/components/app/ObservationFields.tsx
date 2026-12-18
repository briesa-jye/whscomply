"use client";

import { AssigneeField } from "./AssigneeField";
import { Select } from "@/components/app/Select";
import type { ReactNode } from "react";
import type { Attachment } from "@/lib/files";
import type { IncidentType, Project, RiskLevel } from "@/lib/data";
import { OBSERVATION_KINDS } from "@/lib/incidents";
import { AttachField } from "./Attachments";
import type { NewIncident } from "./DemoStore";
import { Field, field } from "./ui";

/**
 * The fields of a hazard or near miss report, shared by the dashboard form and the subcontractor
 * portal. It is a lighter report than an incident: nobody was hurt and nothing was damaged, so it
 * asks what was seen, where, what was done and how bad it could have been.
 */

export type ObservationValues = {
  type: Extract<IncidentType, "Near miss" | "Hazard"> | "";
  title: string;
  projectId: string;
  location: string;
  date: string;
  time: string;
  reporter: string;
  description: string;
  immediate: string;
  potential: RiskLevel | "";
  /** who was involved or nearby, for a near miss */
  people: string;
  files: Attachment[];
};

export const emptyObservation = (
  projectId: string,
  reporter: string,
  date: string,
  time: string,
): ObservationValues => ({
  type: "",
  title: "",
  projectId,
  location: "",
  date,
  time,
  reporter,
  description: "",
  immediate: "",
  potential: "",
  people: "",
  files: [],
});

/** What is still missing, in plain words. Empty when the report can be saved. */
export function observationProblems(v: ObservationValues): string[] {
  const out: string[] = [];
  if (!v.type) return ["Choose whether it is a near miss or a hazard."];
  const need = (ok: boolean, text: string) => ok || out.push(text);
  need(!!v.title.trim(), "Say what it was in a line.");
  need(!!v.projectId, "Choose the project.");
  need(!!v.location.trim(), "Say where on site.");
  need(!!v.date && !!v.time, "Give the date and time.");
  need(!!v.reporter.trim(), "Say who is reporting it.");
  need(!!v.description.trim(), "Describe what you saw or what happened.");
  need(!!v.immediate.trim(), "Say what was done about it.");
  need(!!v.potential, "Say how bad it could have been.");
  if (v.type === "Near miss")
    need(!!v.people.trim(), "List who was involved or nearby, or write None.");
  need(v.files.length > 0, "Add at least one photo or file.");
  return out;
}

export function observationFromValues(v: ObservationValues): NewIncident {
  return {
    projectId: v.projectId,
    type: v.type as IncidentType,
    title: v.title.trim(),
    date: v.date,
    time: v.time,
    location: v.location.trim(),
    reporter: v.reporter.trim(),
    people: v.type === "Near miss" ? v.people.trim() : "",
    description: v.description.trim(),
    // nothing happened, so what actually happened is low and the worst case carries the weight
    severity: "Low",
    immediate: v.immediate.trim(),
    potential: v.potential as RiskLevel,
    files: v.files,
  };
}

const RISKS: RiskLevel[] = ["Low", "Medium", "High", "Extreme"];

export function ObservationFields({
  v,
  set,
  projects,
  descriptionExtra,
}: {
  v: ObservationValues;
  set: (patch: Partial<ObservationValues>) => void;
  projects: Project[];
  /** a slot under the description, for the text tools */
  descriptionExtra?: ReactNode;
}) {
  const text =
    (key: keyof ObservationValues) => (e: { target: { value: string } }) =>
      set({ [key]: e.target.value } as Partial<ObservationValues>);
  const locations = projects.find((p) => p.id === v.projectId)?.locations ?? [];
  const hazard = v.type === "Hazard";

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium">
          What are you reporting?
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {OBSERVATION_KINDS.map((x) => (
            <button
              key={x.type}
              type="button"
              aria-pressed={v.type === x.type}
              onClick={() => set({ type: x.type as ObservationValues["type"] })}
              className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                v.type === x.type
                  ? "border-ink bg-tint ring-1 ring-ink"
                  : "border-line bg-surface hover:bg-tint/60"
              }`}
            >
              <span className="block text-sm font-semibold">{x.type}</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                {x.blurb}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          If someone was hurt or something was damaged, report an incident
          instead.
        </p>
      </fieldset>

      {!v.type && (
        <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-ink-soft sm:col-span-2">
          Choose one above and the rest of the report appears.
        </p>
      )}

      {v.type && (
        <>
          <Field
            label={hazard ? "What is the hazard?" : "What nearly happened?"}
            hint="in a line"
            className="sm:col-span-2"
          >
            <input
              required
              value={v.title}
              onChange={text("title")}
              className={field}
              placeholder={
                hazard
                  ? "Unguarded edge on Level 3 stair void"
                  : "Brick dropped from Level 3 into the walkway"
              }
            />
          </Field>
          <Field label="Project">
            <Select
              required
              value={v.projectId}
              onChange={text("projectId")}
              className={field}
            >
              <option value="" disabled>
                Choose a project
              </option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Location on site">
            <input
              required
              list="observation-locations"
              value={v.location}
              onChange={text("location")}
              className={field}
              placeholder="Level 3, grid C4"
            />
            <datalist id="observation-locations">
              {locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </Field>
          <Field label={hazard ? "Date seen" : "Date"}>
            <input
              type="date"
              required
              value={v.date}
              onChange={text("date")}
              className={field}
            />
          </Field>
          <Field label={hazard ? "Time seen" : "Time"}>
            <input
              type="time"
              required
              value={v.time}
              onChange={text("time")}
              className={field}
            />
          </Field>
          <Field label="Reported by" className="sm:col-span-2">
            <AssigneeField required value={v.reporter} onChange={(x) => text("reporter")({ target: { value: x } })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={hazard ? "What did you see?" : "What happened?"}>
              <textarea
                required
                rows={4}
                value={v.description}
                onChange={text("description")}
                className={field}
                placeholder={
                  hazard
                    ? "What is unsafe, where it is and who could be affected."
                    : "What happened, in the order it happened, and why it did not cause harm."
                }
              />
            </Field>
            {descriptionExtra && <div className="mt-2">{descriptionExtra}</div>}
          </div>
          <Field
            label="What was done about it"
            hint="made safe, barricaded, told the supervisor, or nothing yet"
            className="sm:col-span-2"
          >
            <textarea
              required
              rows={2}
              value={v.immediate}
              onChange={text("immediate")}
              className={field}
            />
          </Field>
          <Field label="How bad could it have been?">
            <Select
              required
              value={v.potential}
              onChange={text("potential")}
              className={field}
            >
              <option value="" disabled>
                Choose
              </option>
              {RISKS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
            <span className="mt-1 block text-xs font-normal text-ink-soft">
              The worst credible outcome. A brick that fell where no one was
              standing can still be a High.
            </span>
          </Field>
          {v.type === "Near miss" ? (
            <Field
              label="Who was involved or nearby"
              hint="names, or write None"
            >
              <input
                required
                value={v.people}
                onChange={text("people")}
                className={field}
              />
            </Field>
          ) : (
            <span className="hidden sm:block" />
          )}
          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">
              Photos
              <span className="ml-1 font-normal text-ink-soft">
                (at least one)
              </span>
            </p>
            <AttachField
              files={v.files}
              onChange={(files) => set({ files })}
              label="Add photos or files"
            />
          </div>
        </>
      )}
    </div>
  );
}
