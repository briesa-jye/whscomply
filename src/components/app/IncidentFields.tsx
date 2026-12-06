"use client";

import type { ReactNode } from "react";
import type { Attachment } from "@/lib/files";
import {
  type IncidentType,
  type InjuryOutcome,
  type Project,
  type RiskLevel,
} from "@/lib/data";
import {
  BODY_PARTS,
  INCIDENT_GROUPS,
  INCIDENT_KINDS,
  isLostOutcome,
  kindOf,
  natureList,
  NOTIFIABLE_TESTS,
  OUTCOMES,
} from "@/lib/incidents";
import { AttachField } from "./Attachments";
import type { NewIncident } from "./DemoStore";
import { Field, field } from "./ui";

/**
 * The fields of an incident report, shared by the dashboard form and the subcontractor portal.
 * What is asked for follows the kind of incident: someone hurt gets who and how, damage gets what
 * was damaged, a dangerous incident gets what kind of event it was.
 */

export type IncidentValues = {
  type: IncidentType | "";
  title: string;
  projectId: string;
  location: string;
  date: string;
  time: string;
  reporter: string;
  description: string;
  immediate: string;
  severity: RiskLevel;
  potential: RiskLevel | "";
  /** others who saw it or were nearby, or "None" */
  people: string;
  /** a worker's id, "other" for someone not on the list, "" before a choice */
  workerId: string;
  name: string;
  employer: string;
  role: string;
  bodyPart: string;
  nature: string;
  outcome: InjuryOutcome | "";
  affected: string;
  /** the dangerous event, from NOTIFIABLE_TESTS, or "other" */
  basis: string;
  files: Attachment[];
};

export const emptyIncident = (
  projectId: string,
  reporter: string,
  date: string,
  time: string,
): IncidentValues => ({
  type: "",
  title: "",
  projectId,
  location: "",
  date,
  time,
  reporter,
  description: "",
  immediate: "",
  severity: "Medium",
  potential: "",
  people: "",
  workerId: "",
  name: "",
  employer: "",
  role: "",
  bodyPart: "",
  nature: "",
  outcome: "",
  affected: "",
  basis: "",
  files: [],
});

/** What is still missing, in plain words. Empty when the report can be saved. */
export function incidentProblems(v: IncidentValues): string[] {
  const out: string[] = [];
  if (!v.type) return ["Choose what kind of incident it was."];
  const k = kindOf(v.type);
  const need = (ok: boolean, text: string) => ok || out.push(text);
  need(!!v.title.trim(), "Say what happened in a line.");
  need(!!v.projectId, "Choose the project.");
  need(!!v.location.trim(), "Say where on site.");
  need(!!v.date && !!v.time, "Give the date and time.");
  need(!!v.reporter.trim(), "Say who is reporting it.");
  need(!!v.description.trim(), "Describe what happened.");
  need(!!v.immediate.trim(), "Say what was done straight away.");
  need(!!v.potential, "Say what it could have been at worst.");
  need(!!v.people.trim(), "List who saw it or was nearby, or write None.");
  if (k.people) {
    need(!!v.name.trim(), "Say who was hurt.");
    need(!!v.employer.trim(), "Say who employs them.");
    need(!!v.role.trim(), "Give their role.");
    need(!!v.bodyPart, "Say where on the body.");
    need(!!v.nature, "Say what kind of injury or illness.");
  }
  if (k.outcome) need(!!v.outcome, "Say how serious it was for them.");
  if (k.affected)
    need(
      !!v.affected.trim(),
      k.affected === "release"
        ? "Say what was released and where it went."
        : "Say what was damaged.",
    );
  if (v.type === "Dangerous incident")
    need(!!v.basis, "Say what kind of event it was.");
  need(v.files.length > 0, "Add at least one photo or file.");
  return out;
}

export function incidentFromValues(v: IncidentValues): NewIncident {
  const k = kindOf(v.type as IncidentType);
  return {
    projectId: v.projectId,
    type: v.type as IncidentType,
    title: v.title.trim(),
    date: v.date,
    time: v.time,
    location: v.location.trim(),
    reporter: v.reporter.trim(),
    people: v.people.trim(),
    description: v.description.trim(),
    severity: v.severity,
    immediate: v.immediate.trim(),
    potential: v.potential as RiskLevel,
    files: v.files,
    injured: k.people
      ? {
          name: v.name.trim(),
          employer: v.employer.trim(),
          role: v.role.trim(),
          workerId:
            v.workerId && v.workerId !== "other" ? v.workerId : undefined,
          bodyPart: v.bodyPart,
          nature: v.nature,
        }
      : undefined,
    outcome: k.outcome && v.outcome ? v.outcome : undefined,
    lostTime: k.outcome && isLostOutcome(v.outcome || undefined) ? true : undefined,
    affected: k.affected ? v.affected.trim() : undefined,
    basis:
      v.type === "Dangerous incident" && v.basis && v.basis !== "other"
        ? [v.basis]
        : undefined,
  };
}

const RISKS: RiskLevel[] = ["Low", "Medium", "High", "Extreme"];

const heading = "text-xs font-bold uppercase tracking-wider text-ink-soft";

export type PickableWorker = {
  id: string;
  name: string;
  role: string;
  employer: string;
};

export function IncidentFields({
  v,
  set,
  projects,
  workers,
  descriptionExtra,
}: {
  v: IncidentValues;
  set: (patch: Partial<IncidentValues>) => void;
  projects: Project[];
  /** people the hurt person can be picked from */
  workers: PickableWorker[];
  /** a slot under the description, for the text tools */
  descriptionExtra?: ReactNode;
}) {
  const k = v.type ? kindOf(v.type) : null;
  const text =
    (key: keyof IncidentValues) =>
    (e: { target: { value: string } }) =>
      set({ [key]: e.target.value } as Partial<IncidentValues>);
  const locations =
    projects.find((p) => p.id === v.projectId)?.locations ?? [];
  const pickable = workers.filter((w) => w.id);

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium">
          What kind of incident was it?
        </legend>
        <div className="space-y-4">
          {INCIDENT_GROUPS.map((g) => (
            <div key={g}>
              <p className={`mb-1.5 ${heading}`}>{g}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {INCIDENT_KINDS.filter((x) => x.group === g).map((x) => (
                  <button
                    key={x.type}
                    type="button"
                    aria-pressed={v.type === x.type}
                    onClick={() => set({ type: x.type })}
                    className={`rounded-xl border px-4 py-3 text-left transition-colors ${
                      v.type === x.type
                        ? "border-ink bg-tint ring-1 ring-ink"
                        : "border-line bg-surface hover:bg-tint/60"
                    }`}
                  >
                    <span className="block text-sm font-semibold">
                      {x.type}
                    </span>
                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {x.blurb}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      {!k && (
        <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-ink-soft sm:col-span-2">
          Choose a kind above and the rest of the report appears. It asks for
          different things depending on what happened.
        </p>
      )}

      {k && (
        <>
          <p className={`sm:col-span-2 ${heading}`}>What happened</p>
          <Field label="In a line" className="sm:col-span-2">
            <input
              required
              value={v.title}
              onChange={text("title")}
              className={field}
              placeholder="Tie dropped from Level 3"
            />
          </Field>
          <Field label="Project">
            <select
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
            </select>
          </Field>
          <Field label="Location on site">
            <input
              required
              list="incident-locations"
              value={v.location}
              onChange={text("location")}
              className={field}
              placeholder="Level 3, grid C4"
            />
            <datalist id="incident-locations">
              {locations.map((l) => (
                <option key={l} value={l} />
              ))}
            </datalist>
          </Field>
          <Field label="Date">
            <input
              type="date"
              required
              value={v.date}
              onChange={text("date")}
              className={field}
            />
          </Field>
          <Field label="Time">
            <input
              type="time"
              required
              value={v.time}
              onChange={text("time")}
              className={field}
            />
          </Field>
          <Field label="Reported by" className="sm:col-span-2">
            <input
              required
              value={v.reporter}
              onChange={text("reporter")}
              className={field}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label="Description">
              <textarea
                required
                rows={4}
                value={v.description}
                onChange={text("description")}
                className={field}
                placeholder="What happened, in the order it happened. Facts only."
              />
            </Field>
            {descriptionExtra && <div className="mt-2">{descriptionExtra}</div>}
          </div>
          <Field
            label="What was done straight away"
            hint="first aid, made safe, area barricaded"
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

          {v.type === "Dangerous incident" && (
            <Field label="What kind of event was it?" className="sm:col-span-2">
              <select
                required
                value={v.basis}
                onChange={text("basis")}
                className={field}
              >
                <option value="" disabled>
                  Choose the event
                </option>
                {NOTIFIABLE_TESTS.filter(
                  (t) => t.group === "Dangerous incident",
                ).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.text}
                  </option>
                ))}
                <option value="other">
                  Another event that put someone at serious risk
                </option>
              </select>
              <span className="mt-1 block text-xs font-normal text-ink-soft">
                A dangerous incident is usually notifiable to the regulator. A
                person decides that on the incident page.
              </span>
            </Field>
          )}

          {k.affected && (
            <Field
              label={
                k.affected === "release"
                  ? "What was released, how much, and where did it go?"
                  : "What was damaged, and how badly?"
              }
              className="sm:col-span-2"
            >
              <textarea
                required
                rows={2}
                value={v.affected}
                onChange={text("affected")}
                className={field}
              />
            </Field>
          )}

          {k.people && (
            <>
              <p className={`sm:col-span-2 ${heading}`}>
                {v.type === "Illness" ? "Who is unwell" : "Who was hurt"}
              </p>
              <Field label="Person" className="sm:col-span-2">
                <select
                  required
                  value={v.workerId}
                  onChange={(e) => {
                    const id = e.target.value;
                    const w = pickable.find((x) => x.id === id);
                    set(
                      w
                        ? {
                            workerId: id,
                            name: w.name,
                            role: w.role,
                            employer: w.employer,
                          }
                        : { workerId: id, name: "", role: "", employer: "" },
                    );
                  }}
                  className={field}
                >
                  <option value="" disabled>
                    Choose a person
                  </option>
                  {pickable.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}, {w.employer}
                    </option>
                  ))}
                  <option value="other">Someone else</option>
                </select>
              </Field>
              {v.workerId && (
                <>
                  <Field label="Name">
                    <input
                      required
                      value={v.name}
                      onChange={text("name")}
                      readOnly={v.workerId !== "other"}
                      className={field}
                    />
                  </Field>
                  <Field label="Employer">
                    <input
                      required
                      value={v.employer}
                      onChange={text("employer")}
                      readOnly={v.workerId !== "other"}
                      className={field}
                    />
                  </Field>
                  <Field label="Role">
                    <input
                      required
                      value={v.role}
                      onChange={text("role")}
                      readOnly={v.workerId !== "other"}
                      className={field}
                    />
                  </Field>
                  <span className="hidden sm:block" />
                </>
              )}
              <Field label={v.type === "Illness" ? "Affects" : "Where on the body"}>
                <select
                  required
                  value={v.bodyPart}
                  onChange={text("bodyPart")}
                  className={field}
                >
                  <option value="" disabled>
                    Choose
                  </option>
                  {BODY_PARTS.map((b) => (
                    <option key={b}>{b}</option>
                  ))}
                </select>
              </Field>
              <Field label={v.type === "Illness" ? "Kind of illness" : "Kind of injury"}>
                <select
                  required
                  value={v.nature}
                  onChange={text("nature")}
                  className={field}
                >
                  <option value="" disabled>
                    Choose
                  </option>
                  {natureList(v.type as IncidentType).map((n) => (
                    <option key={n}>{n}</option>
                  ))}
                </select>
              </Field>
            </>
          )}

          {k.outcome && (
            <fieldset className="sm:col-span-2">
              <legend className="mb-1.5 text-sm font-medium">
                How serious was it for them?
              </legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {OUTCOMES.map((o) => (
                  <label
                    key={o.value}
                    className={`flex cursor-pointer items-start gap-3 rounded-xl border px-4 py-3 ${
                      v.outcome === o.value
                        ? "border-ink bg-tint ring-1 ring-ink"
                        : "border-line bg-surface hover:bg-tint/60"
                    }`}
                  >
                    <input
                      type="radio"
                      name="outcome"
                      required
                      checked={v.outcome === o.value}
                      onChange={() => set({ outcome: o.value })}
                      className="mt-1 accent-[var(--ink)]"
                    />
                    <span>
                      <span className="block text-sm font-semibold">
                        {o.value}
                      </span>
                      <span className="block text-xs text-ink-soft">
                        {o.note}
                      </span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          )}

          <p className={`sm:col-span-2 ${heading}`}>How serious</p>
          <Field label="What actually happened">
            <select
              value={v.severity}
              onChange={text("severity")}
              className={field}
            >
              {RISKS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </select>
          </Field>
          <Field label="What it could have been at worst">
            <select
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
            </select>
            <span className="mt-1 block text-xs font-normal text-ink-soft">
              A dropped tie that hurt no one can still be a High. How far the
              investigation goes depends on this.
            </span>
          </Field>

          <Field
            label="Others who saw it or were nearby"
            hint="names, or write None"
            className="sm:col-span-2"
          >
            <input
              required
              value={v.people}
              onChange={text("people")}
              className={field}
            />
          </Field>

          <div className="sm:col-span-2">
            <p className="mb-1.5 text-sm font-medium">
              {v.type === "Illness"
                ? "Photos or files"
                : "Photos of the scene"}
              <span className="ml-1 font-normal text-ink-soft">
                (at least one, taken before it is cleaned up)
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
