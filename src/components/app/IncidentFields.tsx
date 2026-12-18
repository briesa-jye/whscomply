"use client";

import { AssigneeField } from "./AssigneeField";
import { Select } from "@/components/app/Select";
import type { ReactNode } from "react";
import type { Attachment } from "@/lib/files";
import {
  ENV_INCIDENT_KINDS,
  type EnvIncidentKind,
  type IncidentType,
  type InjuryOutcome,
  type Plant,
  type Project,
  type RiskLevel,
} from "@/lib/data";
import {
  BODY_PARTS,
  isLostOutcome,
  AFFECTED,
  kindOf,
  natureList,
  NOTIFIABLE_TESTS,
  OUTCOMES,
  outcomeIsNotifiable,
  REPORT_KINDS,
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
  /** a plant register id, "other" for something not on the register, "" before a choice */
  plantId: string;
  /** the name of plant that is not on the register */
  plantName: string;
  /** the dangerous event, from NOTIFIABLE_TESTS, or "other" */
  basis: string;
  /** what kind of environmental incident, "" before a choice */
  envKind: EnvIncidentKind | "";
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
  plantId: "",
  plantName: "",
  basis: "",
  envKind: "",
  files: [],
});

/** What is still missing, in plain words. Empty when the report can be saved. */
export function incidentProblems(v: IncidentValues): string[] {
  const out: string[] = [];
  if (!v.type) return ["Choose what type of incident it was."];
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
  if (k.outcome) need(!!v.outcome, "Classify the injury.");
  if (k.affected === "plant") {
    need(!!v.plantId, "Choose the plant or equipment.");
    if (v.plantId === "other")
      need(!!v.plantName.trim(), "Name the plant or equipment.");
  }
  if (k.affected) need(!!v.affected.trim(), AFFECTED[k.affected].problem);
  if (v.type === "Dangerous incident")
    need(!!v.basis, "Say what kind of event it was.");
  if (v.type === "Environmental incident")
    need(!!v.envKind, "Say what kind of environmental incident it was.");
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
    lostTime:
      k.outcome && isLostOutcome(v.outcome || undefined) ? true : undefined,
    affected: k.affected ? v.affected.trim() : undefined,
    plantId:
      k.affected === "plant" && v.plantId && v.plantId !== "other"
        ? v.plantId
        : undefined,
    plantName:
      k.affected === "plant" && v.plantId === "other"
        ? v.plantName.trim()
        : undefined,
    basis:
      v.type === "Dangerous incident" && v.basis && v.basis !== "other"
        ? [v.basis]
        : undefined,
    envKind:
      v.type === "Environmental incident" && v.envKind ? v.envKind : undefined,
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

export type PickablePlant = Pick<
  Plant,
  "id" | "name" | "projectId" | "serial" | "status"
>;

export function IncidentFields({
  v,
  set,
  projects,
  workers,
  plant,
  descriptionExtra,
}: {
  v: IncidentValues;
  set: (patch: Partial<IncidentValues>) => void;
  projects: Project[];
  /** people the hurt person can be picked from */
  workers: PickableWorker[];
  /** the plant register, for a plant or equipment incident */
  plant: PickablePlant[];
  /** a slot under the description, for the text tools */
  descriptionExtra?: ReactNode;
}) {
  const k = v.type ? kindOf(v.type) : null;
  const text =
    (key: keyof IncidentValues) => (e: { target: { value: string } }) =>
      set({ [key]: e.target.value } as Partial<IncidentValues>);
  const locations = projects.find((p) => p.id === v.projectId)?.locations ?? [];
  const pickable = workers.filter((w) => w.id);
  const onProject = plant.filter((p) => p.projectId === v.projectId);
  const chosen = OUTCOMES.find((o) => o.value === v.outcome);

  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <fieldset className="sm:col-span-2">
        <legend className="mb-2 text-sm font-medium">
          What type of incident was it?
        </legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {REPORT_KINDS.map((x) => (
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
              <span className="block text-sm font-semibold">{x.type}</span>
              <span className="mt-0.5 block text-xs text-ink-soft">
                {x.blurb}
              </span>
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-soft">
          A near miss or a hazard has its own report. Use Report a hazard or
          near miss.
        </p>
      </fieldset>

      {!k && (
        <p className="rounded-xl border border-dashed border-line px-4 py-3 text-sm text-ink-soft sm:col-span-2">
          Choose a type above and the rest of the report appears. It asks for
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
            <Select
              required
              value={v.projectId}
              onChange={(e) =>
                set({ projectId: e.target.value, plantId: "", plantName: "" })
              }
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
            <AssigneeField required value={v.reporter} onChange={(x) => text("reporter")({ target: { value: x } })} />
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
              <Select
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
              </Select>
              <span className="mt-1 block text-xs font-normal text-ink-soft">
                A dangerous incident is usually notifiable to the regulator. A
                person decides that on the incident page.
              </span>
            </Field>
          )}

          {k.affected === "plant" && (
            <>
              <Field
                label="Which plant or equipment?"
                className={v.plantId === "other" ? "" : "sm:col-span-2"}
              >
                <Select
                  required
                  value={v.plantId}
                  onChange={(e) =>
                    set({ plantId: e.target.value, plantName: "" })
                  }
                  className={field}
                >
                  <option value="" disabled>
                    {v.projectId
                      ? "Choose from the plant register"
                      : "Choose the project first"}
                  </option>
                  {onProject.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} · {p.serial}
                      {p.status === "In service"
                        ? ""
                        : ` (${p.status.toLowerCase()})`}
                    </option>
                  ))}
                  <option value="other">Not on the plant register</option>
                </Select>
                <span className="mt-1 block text-xs font-normal text-ink-soft">
                  The incident is recorded against the plant, so its record
                  shows it.
                </span>
              </Field>
              {v.plantId === "other" && (
                <Field label="Name or describe it">
                  <input
                    required
                    value={v.plantName}
                    onChange={text("plantName")}
                    className={field}
                    placeholder="Hired generator, grey, at the gate"
                  />
                </Field>
              )}
            </>
          )}

          {v.type === "Environmental incident" && (
            <Field label="What kind of environmental incident" className="sm:col-span-2">
              <Select
                required
                value={v.envKind}
                onChange={text("envKind")}
                className={field}
              >
                <option value="" disabled>
                  Choose
                </option>
                {ENV_INCIDENT_KINDS.map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </Select>
            </Field>
          )}

          {k.affected && (
            <Field label={AFFECTED[k.affected].ask} className="sm:col-span-2">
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
                <Select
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
                </Select>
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
              <Field
                label={v.type === "Illness" ? "Affects" : "Where on the body"}
              >
                <Select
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
                </Select>
              </Field>
              <Field
                label={
                  v.type === "Illness" ? "Kind of illness" : "Kind of injury"
                }
              >
                <Select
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
                </Select>
              </Field>
            </>
          )}

          {k.outcome && (
            <div className="sm:col-span-2">
              <Field label="How is the injury classified?">
                <Select
                  required
                  value={v.outcome}
                  onChange={(e) =>
                    set({ outcome: e.target.value as InjuryOutcome })
                  }
                  className={field}
                >
                  <option value="" disabled>
                    Choose
                  </option>
                  {OUTCOMES.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </Select>
                {chosen && (
                  <span className="mt-1 block text-xs font-normal text-ink-soft">
                    {chosen.note}
                  </span>
                )}
              </Field>
              {outcomeIsNotifiable(v.outcome) && (
                <div
                  role="status"
                  className="mt-3 rounded-xl border border-accent/60 bg-accent/10 px-4 py-3 text-sm"
                >
                  <p className="font-semibold">This is a notifiable incident</p>
                  <p className="mt-0.5 text-xs">
                    {v.outcome === "Fatality"
                      ? "A death must be notified to the regulator straight away."
                      : "Immediate treatment as an in-patient in a hospital must be notified to the regulator straight away."}{" "}
                    It will be flagged as notifiable when you submit this
                    report. Leave the site undisturbed, except to help someone
                    or make it safe.
                  </p>
                </div>
              )}
            </div>
          )}

          <p className={`sm:col-span-2 ${heading}`}>How serious</p>
          <Field label="What actually happened">
            <Select
              value={v.severity}
              onChange={text("severity")}
              className={field}
            >
              {RISKS.map((r) => (
                <option key={r}>{r}</option>
              ))}
            </Select>
          </Field>
          <Field label="What it could have been at worst">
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
              {v.type === "Illness" ? "Photos or files" : "Photos of the scene"}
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
