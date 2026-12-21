"use client";

import { RoleField } from "@/components/app/RoleField";
import { classedLicence } from "@/lib/worker-roles";
import { MultiSelect } from "@/components/app/MultiSelect";
import { AssigneeField } from "@/components/app/AssigneeField";
import { prepareImage } from "@/lib/files";
import { saveAttachment } from "@/lib/files";
import type { Attachment } from "@/lib/files";
import { AttachField } from "@/components/app/Attachments";
import { subCapReason, workerCapReason } from "@/lib/usage";
import { LocationField } from "@/components/app/LocationField";
import { Select } from "@/components/app/Select";
import { useState, type FormEvent, type ReactNode } from "react";
import {
  me,
  addDays,
  CONSEQUENCE,
  DOC_KINDS,
  EMPTY_REQUIREMENTS,
  HRCW_CATEGORIES,
  INSPECTION_TEMPLATES,
  LIKELIHOOD,
  RISK_CATEGORIES,
  SWMS_REVIEW_REASONS,
  TICKET_KINDS,
  rating,
  type ControlLevel,
  type IncidentType,
  type InjuryOutcome,
  type RiskLevel,
  type Swms,
} from "@/lib/data";
import {
  BODY_PARTS,
  CONTROL_LEVELS,
  INCIDENT_TYPES,
  isObservationType,
  natureList,
  OUTCOMES,
} from "@/lib/incidents";
import { todayISO, fmtDate } from "@/lib/format";
import type {
  AiFile,
  IncidentDraft,
  RiskDraft,
  ScanNotes,
  ScanResult,
  SwmsDraft,
} from "@/lib/ai-types";
import { AI_NOTE, aiBtn, AiPanel, AiProblem, Busy, FileButton, Sparkle, TextTools, useAi, AiFilled, useAiFill, filledItems } from "./ai";
import { Icon } from "../Icons";
import { useScope, type NewAction } from "./DemoStore";
import {
  emptyIncident,
  incidentFromValues,
  IncidentFields,
  incidentProblems,
  type IncidentValues,
} from "./IncidentFields";
import { Modal } from "./Modal";
import { btnDark, btnLight, Field, field, RiskPill } from "./ui";

export const fd = (e: FormEvent<HTMLFormElement>) => {
  e.preventDefault();
  const d = new FormData(e.currentTarget);
  return (k: string) => String(d.get(k) ?? "").trim();
};

export function Actions({
  onClose,
  submit,
  disabled,
}: {
  onClose: () => void;
  submit: string;
  disabled?: boolean;
}) {
  return (
    <div className="mt-6 flex justify-end gap-2">
      <button type="button" onClick={onClose} className={btnLight}>
        Cancel
      </button>
      <button type="submit" disabled={disabled} className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}>
        {submit}
      </button>
    </div>
  );
}

/** A project picker that starts on the project chosen in the top bar. */
export function ProjectField({ name = "projectId", onChange }: { name?: string; onChange?: (id: string) => void }) {
  const { projects: every, scopeId, all } = useScope();
  const projects = every.filter((p) => !p.closedAt);
  return (
    <Field label="Project">
      <Select
        name={name}
        required
        defaultValue={all ? "" : scopeId}
        onChange={(e) => onChange?.(e.target.value)}
        className={field}
      >
        {all && (
          <option value="" disabled>
            Choose a project
          </option>
        )}
        {projects.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </Select>
    </Field>
  );
}

export function Shell({
  title,
  sub,
  onClose,
  children,
  wide,
}: {
  title: string;
  sub?: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <Modal title={title} sub={sub} onClose={onClose} wide={wide}>
      {children}
    </Modal>
  );
}

/* ---------- projects ---------- */

/* ---------- SWMS ---------- */

const RISKS: RiskLevel[] = ["Low", "Medium", "High", "Extreme"];

export function SwmsForm({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated?: (id: string) => void;
}) {
  const { addSwms, scopeId, all, projects } = useScope();
  const ai = useAi();
  const [story, setStory] = useState("");
  const [title, setTitle] = useState("");
  const [highRisk, setHighRisk] = useState("yes");
  const [cats, setCats] = useState<string[]>([]);
  const [projectId, setProjectId] = useState(all ? "" : scopeId);
  const [drafted, setDrafted] = useState<
    { task: string; hazard: string; controls: string; risk: string }[]
  >([]);

  const filled = useAiFill({ title, highRisk, drafted }, (p) => {
    if (p.title !== undefined) setTitle(p.title);
    if (p.highRisk !== undefined) setHighRisk(p.highRisk);
    if (p.drafted !== undefined) setDrafted(p.drafted);
  });

  const draft = async () => {
    const r = await ai.run<SwmsDraft>("swms", {
      text: story,
      project: projects.find((p) => p.id === projectId)?.name ?? "",
    });
    if (!r || !r.steps.length) return;
    filled.fill({ ...(r.title ? { title: r.title } : {}), highRisk: r.highRisk ? "yes" : "no", drafted: r.steps });
  };

  return (
    <Shell
      title="New SWMS"
      sub="Describe the work and let the AI draft the steps, or write the first step yourself."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          const steps = drafted.length
            ? drafted.map((x) => ({ ...x, risk: x.risk as RiskLevel }))
            : [
                {
                  task: g("task"),
                  hazard: g("hazard"),
                  controls: g("controls"),
                  risk: g("risk") as RiskLevel,
                },
              ];
          const id = addSwms({
            title: g("title"),
            projectId: g("projectId"),
            highRisk: g("highRisk") === "yes",
            owner: g("owner"),
            steps,
            categories: g("highRisk") === "yes" ? cats : [],
            supervisor: g("supervisor"),
            location: g("location"),
          });
          onCreated?.(id);
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="sm:col-span-2 lg:col-span-6">
          <AiPanel
            title="Draft it with AI"
            hint="Describe the job in your own words. Include the location, equipment and who is involved."
          >
            <textarea
              value={story}
              onChange={(e) => setStory(e.target.value)}
              rows={3}
              aria-label="Describe the work"
              placeholder="Re-sheeting the roof of a two storey townhouse, 6 m above ground, with a crew of 3 and a telehandler."
              className={field}
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={ai.busy || story.trim().length < 10}
                onClick={() => void draft()}
                className={aiBtn}
              >
                <Sparkle /> AI fill
              </button>
              {ai.busy && <Busy label="Drafting the steps" />}
            </div>
            <AiProblem problem={ai.problem} />
            <AiFilled
              onUndo={filled.undo}
              items={filled.keys.map((k): [string, string] =>
                k === "title" ? ["Title", title] : k === "highRisk" ? ["High-risk construction work", highRisk === "yes" ? "Yes" : "No"] : ["Steps", `${drafted.length} steps, listed below`],
              )}
            />
            {drafted.length > 0 && (
              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-ink-soft">
                  {drafted.length} steps drafted. {AI_NOTE}
                </p>
                <ol className="space-y-2">
                  {drafted.map((st, i) => (
                    <li
                      key={i}
                      className="rounded-xl border border-line bg-surface p-3 text-sm"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="font-semibold">
                          {i + 1}. {st.task}
                        </p>
                        <span className="flex items-center gap-2">
                          <RiskPill level={st.risk} />
                          <button
                            type="button"
                            aria-label={`Remove step ${i + 1}`}
                            onClick={() =>
                              setDrafted(drafted.filter((_, k) => k !== i))
                            }
                            className="text-ink-soft hover:text-ink"
                          >
                            <Icon name="close" className="h-4 w-4" />
                          </button>
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-soft">
                        <span className="font-semibold text-ink">Hazard:</span>{" "}
                        {st.hazard}
                      </p>
                      <p className="mt-1 text-xs text-ink-soft">
                        <span className="font-semibold text-ink">
                          Controls:
                        </span>{" "}
                        {st.controls}
                      </p>
                    </li>
                  ))}
                </ol>
              </div>
            )}
          </AiPanel>
        </div>

        <Field label="Title" className="sm:col-span-2 lg:col-span-6">
          <input
            name="title"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className={field}
            placeholder="Roof sheeting at height"
          />
        </Field>
        <Field label="Project" className="lg:col-span-2">
          <Select
            name="projectId"
            required
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className={field}
          >
            {all && (
              <option value="" disabled>
                Choose a project
              </option>
            )}
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Owner" className="lg:col-span-2">
          <AssigneeField name="owner" required defaultValue={me.name} />
        </Field>
        <Field
          label="Is this high risk construction work?"
          className="sm:col-span-2 lg:col-span-2"
        >
          <Select
            name="highRisk"
            value={highRisk}
            onChange={(e) => setHighRisk(e.target.value)}
            className={field}
          >
            <option value="yes">Yes, a SWMS is required</option>
            <option value="no">No, a voluntary SWMS</option>
          </Select>
        </Field>

        {highRisk === "yes" && (
          <div className="sm:col-span-2 lg:col-span-6">
            <p className="mb-1 text-sm font-medium">Kind of high risk construction work</p>
            <MultiSelect label="Kinds of high risk work" noun="kind" placeholder="Choose from the regulation list" options={HRCW_CATEGORIES.map((c) => ({ id: c, label: c }))} value={cats} onChange={setCats} max={2} />
          </div>
        )}
        <Field label="Supervisor" className="lg:col-span-3">
          <AssigneeField name="supervisor" />
        </Field>
        <Field label="Where on site" className="lg:col-span-3">
          <input name="location" className={field} placeholder="Level 3, east elevation" />
        </Field>

        {drafted.length === 0 && (
          <>
            <Field label="First task" className="sm:col-span-2 lg:col-span-6">
              <input name="task" required className={field} />
            </Field>
            <Field label="Hazard" className="lg:col-span-4">
              <input name="hazard" required className={field} />
            </Field>
            <Field label="Risk before controls" className="lg:col-span-2">
              <Select name="risk" defaultValue="High" className={field}>
                {RISKS.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </Select>
            </Field>
            <Field label="Controls" className="sm:col-span-2 lg:col-span-6">
              <textarea name="controls" required rows={3} className={field} />
            </Field>
          </>
        )}
        <div className="sm:col-span-2 lg:col-span-6">
          <Actions onClose={onClose} submit="Create SWMS" />
        </div>
      </form>
    </Shell>
  );
}

export type StepDraft = {
  task: string;
  hazard: string;
  controls: string;
  risk: RiskLevel;
  residual?: RiskLevel;
  responsible?: string;
  monitoring?: string;
  riskId?: string;
};

/** Adds a step, or changes one when `initial` is given. */
export function StepForm({
  onClose,
  onSave,
  initial,
  risks = [],
}: {
  onClose: () => void;
  onSave: (s: StepDraft) => void;
  initial?: StepDraft;
  /** the project's register, so a step can point at the risk it controls */
  risks?: { id: string; label: string }[];
}) {
  return (
    <Shell
      title={initial ? "Change a step" : "Add a step"}
      sub="Adding, changing or removing a step clears the signatures, so the crew signs the new method."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          onSave({
            task: g("task"),
            hazard: g("hazard"),
            controls: g("controls"),
            risk: g("risk") as RiskLevel,
            residual: (g("residual") || undefined) as RiskLevel | undefined,
            responsible: g("responsible") || undefined,
            monitoring: g("monitoring") || undefined,
            riskId: g("riskId") || undefined,
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <Field label="Task" className="sm:col-span-2 lg:col-span-6">
          <input name="task" required defaultValue={initial?.task} className={field} />
        </Field>
        <Field label="Hazard and what could happen" className="sm:col-span-2 lg:col-span-4">
          <input name="hazard" required defaultValue={initial?.hazard} className={field} />
        </Field>
        <Field label="Risk before controls" className="lg:col-span-2">
          <Select name="risk" defaultValue={initial?.risk ?? "Medium"} className={field}>
            {RISKS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <Field label="Controls" hint="remove it, change it, guard it, then rules and PPE" className="sm:col-span-2 lg:col-span-4">
          <textarea name="controls" required rows={3} defaultValue={initial?.controls} className={field} />
        </Field>
        <Field label="Risk after controls" className="lg:col-span-2">
          <Select name="residual" defaultValue={initial?.residual ?? ""} className={field}>
            <option value="">Not rated</option>
            {RISKS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <Field label="Who makes sure the controls are in place" className="lg:col-span-2">
          <input name="responsible" defaultValue={initial?.responsible} placeholder="Foreman, scaffolder in charge" className={field} />
        </Field>
        <Field label="How the controls are checked while work goes on" className="sm:col-span-2 lg:col-span-4">
          <input name="monitoring" defaultValue={initial?.monitoring} placeholder="Foreman inspects edge protection at the start of each shift and after wind" className={field} />
        </Field>
        {risks.length > 0 && (
          <Field label="Risk it controls" hint="from the risk register, so a change to one shows in the other" className="sm:col-span-2 lg:col-span-6">
            <Select name="riskId" defaultValue={initial?.riskId ?? ""} className={field}>
              <option value="">Not linked</option>
              {risks.map((r) => (
                <option key={r.id} value={r.id}>{r.label}</option>
              ))}
            </Select>
          </Field>
        )}
        <div className="sm:col-span-2 lg:col-span-6">
          <Actions onClose={onClose} submit={initial ? "Save step" : "Add step"} />
        </div>
      </form>
    </Shell>
  );
}

/** The details a SWMS needs besides its steps: the kind of high risk work, who supervises, where, and what the work needs. */
export function SwmsDetailsForm({
  swms,
  onClose,
  onSave,
}: {
  swms: Swms;
  onClose: () => void;
  onSave: (patch: Partial<Swms>) => void;
}) {
  const r = swms.requirements ?? EMPTY_REQUIREMENTS;
  const [cats, setCats] = useState<string[]>(swms.categories ?? []);
  const text = (name: keyof typeof r, label: string, hint: string) => (
    <Field label={label} className="lg:col-span-3">
      <textarea name={name} rows={2} defaultValue={r[name]} placeholder={hint} className={field} />
    </Field>
  );
  return (
    <Shell title="SWMS details" sub="What kind of work this is, who supervises it, and what it needs on site." onClose={onClose} wide>
      <form
        onSubmit={(e) => {
          const g = fd(e);
          onSave({
            categories: cats,
            supervisor: g("supervisor"),
            location: g("location"),
            reviewDue: g("reviewDue") || undefined,
            requirements: {
              plant: g("plant"),
              tickets: g("tickets"),
              permits: g("permits"),
              materials: g("materials"),
              ppe: g("ppe"),
              emergency: g("emergency"),
            },
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6"
      >
        <div className="sm:col-span-2 lg:col-span-6">
          <p className="mb-1 text-sm font-medium">Kind of high risk construction work</p>
          <MultiSelect
            label="Kinds of high risk work"
            noun="kind"
            placeholder="Choose from the regulation list"
            options={HRCW_CATEGORIES.map((c) => ({ id: c, label: c }))}
            value={cats}
            onChange={setCats}
            max={2}
          />
        </div>
        <Field label="Supervisor" hint="the person who supervises the work" className="lg:col-span-2">
          <AssigneeField name="supervisor" defaultValue={swms.supervisor ?? ""} />
        </Field>
        <Field label="Where on site" className="lg:col-span-2">
          <input name="location" defaultValue={swms.location} placeholder="Level 3, east elevation" className={field} />
        </Field>
        <Field label="Review by" className="lg:col-span-2">
          <input name="reviewDue" type="date" defaultValue={swms.reviewDue} className={field} />
        </Field>
        {text("plant", "Plant and equipment", "Scissor lift, telehandler, 2 x 6 m ladders")}
        {text("tickets", "Licences and tickets needed", "High risk licence: scaffolding basic, white card")}
        {text("permits", "Permits needed", "Work at height permit, hot work permit")}
        {text("materials", "Materials and chemicals", "Colorbond sheets, sealant (SDS in the register)")}
        {text("ppe", "PPE", "Harness, hard hat, gloves, safety boots")}
        {text("emergency", "In an emergency", "Rescue plan, first aid kit, muster point, who calls 000")}
        <div className="sm:col-span-2 lg:col-span-6">
          <Actions onClose={onClose} submit="Save details" />
        </div>
      </form>
    </Shell>
  );
}

/** A record that the SWMS was reviewed, and whether the review changed it. */
export function SwmsReviewForm({
  onClose,
  onSave,
}: {
  onClose: () => void;
  onSave: (r: { by: string; reason: string; outcome: "No change needed" | "Revised"; note: string }) => void;
}) {
  return (
    <Shell title="Record a review" sub="Keep a record each time the SWMS is reviewed, and why." onClose={onClose}>
      <form
        onSubmit={(e) => {
          const g = fd(e);
          onSave({ by: g("by"), reason: g("reason"), outcome: g("outcome") as "No change needed" | "Revised", note: g("note") });
          onClose();
        }}
        className="grid gap-4"
      >
        <Field label="Why was it reviewed">
          <Select name="reason" className={field}>
            {SWMS_REVIEW_REASONS.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>
        <Field label="Result">
          <Select name="outcome" className={field}>
            <option>No change needed</option>
            <option>Revised</option>
          </Select>
        </Field>
        <Field label="What was found" hint="optional">
          <textarea name="note" rows={3} className={field} />
        </Field>
        <Field label="Reviewed by">
          <AssigneeField name="by" required defaultValue={me.name} />
        </Field>
        <p className="text-xs text-ink-soft">If the review changed the method, start a new version from the SWMS page so the crew signs it again.</p>
        <Actions onClose={onClose} submit="Save review" />
      </form>
    </Shell>
  );
}

/* ---------- risk register ---------- */

type RiskDefaults = {
  hazard?: string;
  category?: string;
  likelihood?: number;
  consequence?: number;
  controls?: string;
  resL?: number;
  resC?: number;
  owner?: string;
  review?: string;
  projectId?: string;
};

export function RiskForm({
  onClose,
  initial,
  onSave,
}: {
  onClose: () => void;
  initial?: RiskDefaults;
  onSave?: (v: {
    hazard: string;
    category: string;
    likelihood: number;
    consequence: number;
    controls: string;
    resL: number;
    resC: number;
    owner: string;
    review: string;
    projectId: string;
    files?: Attachment[];
  }) => void;
}) {
  const { addRisk, all } = useScope();
  const [photos, setPhotos] = useState<Attachment[]>([]);
  const ai = useAi();
  const [hazard, setHazard] = useState(initial?.hazard ?? "");
  const [category, setCategory] = useState(
    initial?.category ?? RISK_CATEGORIES[0],
  );
  const [controls, setControls] = useState(initial?.controls ?? "");
  const [l, setL] = useState(initial?.likelihood ?? 3);
  const [c, setC] = useState(initial?.consequence ?? 3);
  const [rl, setRl] = useState(initial?.resL ?? 2);
  const [rc, setRc] = useState(initial?.resC ?? 3);
  const editing = !!onSave;

  const filled = useAiFill({ category, l, c, rl, rc, controls }, (p) => {
    if (p.category !== undefined) setCategory(p.category);
    if (p.l !== undefined) setL(p.l);
    if (p.c !== undefined) setC(p.c);
    if (p.rl !== undefined) setRl(p.rl);
    if (p.rc !== undefined) setRc(p.rc);
    if (p.controls !== undefined) setControls(p.controls);
  });
  const filledText: Record<string, [string, string]> = {
    category: ["Category", category],
    l: ["Likelihood before controls", LIKELIHOOD[l - 1]],
    c: ["Consequence before controls", CONSEQUENCE[c - 1]],
    rl: ["Likelihood after controls", LIKELIHOOD[rl - 1]],
    rc: ["Consequence after controls", CONSEQUENCE[rc - 1]],
    controls: ["Controls in place", controls],
  };

  const suggest = async () => {
    const r = await ai.run<RiskDraft>("risk", { hazard });
    if (!r) return;
    filled.fill({ category: r.category, l: r.likelihood, c: r.consequence, rl: r.resL, rc: r.resC, controls: r.controls });
  };

  const scale = (
    name: string,
    value: number,
    set: (n: number) => void,
    labels: string[],
  ) => (
    <Select
      name={name}
      value={value}
      onChange={(e) => set(Number(e.target.value))}
      className={field}
    >
      {labels.map((t, i) => (
        <option key={t} value={i + 1}>
          {i + 1}. {t}
        </option>
      ))}
    </Select>
  );

  return (
    <Shell
      title={editing ? "Edit risk" : "Add a risk"}
      sub="Rated on a 5 by 5 matrix: likelihood times consequence"
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          const v = {
            hazard,
            category,
            likelihood: l,
            consequence: c,
            controls,
            resL: rl,
            resC: rc,
            owner: g("owner"),
            review: g("review"),
            projectId: g("projectId") || initial?.projectId || "",
            // editing keeps the photos already on the risk, which are managed on its row
            ...(onSave ? {} : { files: photos }),
          };
          if (onSave) onSave(v);
          else addRisk({ ...v, status: "Open" });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Hazard" className="sm:col-span-2">
          <input
            name="hazard"
            required
            value={hazard}
            onChange={(e) => setHazard(e.target.value)}
            className={field}
            placeholder="Unprotected edge on the roof"
          />
        </Field>
        <div className="sm:col-span-2">
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
            <Sparkle />
            <p className="min-w-0 flex-1 text-xs text-ink-soft">
              Type the hazard, then let the AI fill the category, ratings and controls.
            </p>
            <button
              type="button"
              disabled={ai.busy || hazard.trim().length < 5}
              onClick={() => void suggest()}
              className={aiBtn}
            >
              <Sparkle /> AI fill
            </button>
            {ai.busy && <Busy label="Assessing" />}
          </div>
          <div className="mt-2 space-y-2">
            <AiProblem problem={ai.problem} />
            <AiFilled onUndo={filled.undo} items={filled.keys.map((k) => filledText[k])} />
          </div>
        </div>
        {editing ? (
          <input type="hidden" name="projectId" value={initial?.projectId} />
        ) : (
          <ProjectField />
        )}
        <Field label="Category">
          <Select
            name="category"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className={field}
          >
            {RISK_CATEGORIES.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        </Field>

        <div className="rounded-2xl border border-line bg-bg p-4 sm:col-span-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">Before controls</p>
            <RiskPill level={rating(l, c)} />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Likelihood">{scale("l", l, setL, LIKELIHOOD)}</Field>
            <Field label="Consequence">
              {scale("c", c, setC, CONSEQUENCE)}
            </Field>
          </div>
        </div>

        <Field label="Controls in place" className="sm:col-span-2">
          <textarea
            name="controls"
            required
            rows={3}
            value={controls}
            onChange={(e) => setControls(e.target.value)}
            className={field}
          />
        </Field>

        <div className="rounded-2xl border border-line bg-bg p-4 sm:col-span-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-bold">After controls (residual)</p>
            <RiskPill level={rating(rl, rc)} />
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <Field label="Likelihood">
              {scale("rl", rl, setRl, LIKELIHOOD)}
            </Field>
            <Field label="Consequence">
              {scale("rc", rc, setRc, CONSEQUENCE)}
            </Field>
          </div>
        </div>

        <Field label="Owner">
          <AssigneeField name="owner" required defaultValue={initial?.owner ?? me.name} />
        </Field>
        <Field label="Next review">
          <input
            name="review"
            type="date"
            required
            defaultValue={initial?.review ?? todayISO()}
            className={field}
          />
        </Field>
        {!editing && (
          <div className="sm:col-span-2">
            <AttachField files={photos} onChange={setPhotos} />
          </div>
        )}
        {all && !editing && (
          <p className="text-xs text-ink-soft sm:col-span-2">
            Pick the project the risk belongs to. Switching the top bar to one
            project fills this in for you.
          </p>
        )}
        <div className="sm:col-span-2">
          <Actions
            onClose={onClose}
            submit={editing ? "Save risk" : "Add risk"}
          />
        </div>
      </form>
    </Shell>
  );
}

/* ---------- toolbox talks ---------- */

export function InspectionStartForm({
  onClose,
  onStarted,
}: {
  onClose: () => void;
  onStarted: (id: string) => void;
}) {
  const { startInspection, customTemplates } = useScope();
  return (
    <Shell
      title="Start an inspection"
      sub="Pick a checklist. Failed items raise a corrective action automatically."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          const id = startInspection(g("projectId"), g("kind"), g("inspector"));
          onClose();
          onStarted(id);
        }}
        className="grid gap-4"
      >
        <ProjectField />
        <Field label="Checklist">
          <Select name="kind" className={field} defaultValue="Daily site walk">
            {[
              ...Object.keys(INSPECTION_TEMPLATES),
              ...customTemplates.map((t) => t.name),
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </Field>
        <Field label="Inspector">
          <AssigneeField name="inspector" required defaultValue={me.name} />
        </Field>
        <Actions onClose={onClose} submit="Start inspection" />
      </form>
    </Shell>
  );
}

/* ---------- incidents ---------- */

const REPORT_LABELS = {
  type: "Type of incident",
  title: "What happened, in a line",
  description: "Description",
  location: "Where on site",
  date: "Date",
  time: "Time",
  immediate: "Done straight away",
  severity: "Severity",
  potential: "Could have been at worst",
  people: "Who saw it",
  name: "Person hurt",
  employer: "Employer",
  role: "Role",
  bodyPart: "Body part",
  nature: "Injury or illness",
  outcome: "Outcome",
  affected: "What was affected",
};

export function IncidentForm({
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
    workers,
    subs,
    plant,
    settings,
  } = useScope();
  const ai = useAi();
  const projects = every.filter((p) => !p.closedAt);
  const [story, setStory] = useState("");
  const [observation, setObservation] = useState(false);
  const [v, setV] = useState<IncidentValues>(() =>
    emptyIncident(all ? "" : scopeId, me.name, todayISO(), "09:00"),
  );
  const [hint, setHint] = useState<{
    reason: string;
    notifiable: boolean | null;
  } | null>(null);
  const [acts, setActs] = useState<{ t: string; on: boolean }[]>([]);
  const [missing, setMissing] = useState<string[]>([]);
  const patch = (p: Partial<IncidentValues>) => setV((x) => ({ ...x, ...p }));
  const filled = useAiFill(v, patch);

  const pickable = workers
    .filter((w) => !v.projectId || w.projects.includes(v.projectId))
    .map((w) => ({
      id: w.id,
      name: w.name,
      role: w.role,
      employer:
        w.company === "own"
          ? settings.company.name
          : (subs.find((x) => x.id === w.company)?.name ?? "Contractor"),
    }));

  const fill = async () => {
    const r = await ai.run<IncidentDraft>("incident", {
      text: story,
      today: todayISO(),
    });
    if (!r) return;
    // a near miss or a hazard has its own report
    setObservation(isObservationType(r.type));
    const type =
      INCIDENT_TYPES.includes(r.type as IncidentType) &&
      !isObservationType(r.type)
        ? (r.type as IncidentType)
        : "";
    const who = r.injuredName.trim().toLowerCase();
    const worker = who
      ? workers.find((w) => w.name.toLowerCase() === who)
      : undefined;
    filled.fill((p) => ({
      ...p,
      title: r.title || p.title,
      type: type || p.type,
      severity: (r.severity as RiskLevel) || p.severity,
      potential: (r.potential as RiskLevel) || p.potential,
      location: r.location || p.location,
      people: r.people || p.people,
      description: r.description || p.description,
      immediate: r.immediate || p.immediate,
      date: r.date || p.date,
      time: r.time || p.time,
      workerId: worker ? worker.id : who ? "other" : p.workerId,
      name: r.injuredName || p.name,
      employer: worker
        ? worker.company === "own"
          ? settings.company.name
          : (subs.find((x) => x.id === worker.company)?.name ?? p.employer)
        : p.employer,
      role: worker ? worker.role : p.role,
      bodyPart: BODY_PARTS.includes(r.bodyPart) ? r.bodyPart : p.bodyPart,
      nature:
        type && natureList(type).includes(r.nature) ? r.nature : p.nature,
      outcome: OUTCOMES.some((o) => o.value === r.outcome)
        ? (r.outcome as InjuryOutcome)
        : p.outcome,
      affected: r.affected || p.affected,
    }));
    setHint({ reason: r.notifiableReason, notifiable: r.notifiable });
    setActs(r.actions.map((t) => ({ t, on: true })));
  };

  return (
    <Shell
      title="Report an incident"
      sub="Type it, use your keyboard's microphone, or photograph handwritten notes. AI fill does the rest."
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const problems = incidentProblems(v);
          setMissing(problems);
          if (problems.length) return;
          const id = reportIncident(incidentFromValues(v));
          for (const a of acts.filter((x) => x.on))
            addAction({
              projectId: v.projectId,
              title: a.t,
              source: "Incident",
              sourceLabel: v.title,
              owner: v.reporter,
              due: addDays(3),
            });
          onReported?.(id);
          onClose();
        }}
        className="space-y-6"
      >
        <AiPanel
          title="Describe it, then tap AI fill"
          hint="Type it, use your keyboard's microphone, or scan notes. Include what happened, where, who was hurt and what was done."
        >
          <textarea
            value={story}
            onChange={(e) => setStory(e.target.value)}
            rows={3}
            aria-label="What happened"
            placeholder="Tom Becker cut his left hand on a sheet metal edge in the Stage 2 plant room around 2 this afternoon. Dana cleaned and dressed it and he went back to work."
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
            items={filledItems(filled.keys, { ...v, date: v.date && fmtDate(v.date), outcome: (OUTCOMES.find((o) => o.value === v.outcome)?.label ?? "") as typeof v.outcome }, REPORT_LABELS)}
            onUndo={() => {
              filled.undo();
              setHint(null);
              setActs([]);
              setObservation(false);
            }}
          />
          {observation && (
            <p
              role="status"
              className="rounded-xl border border-accent/60 bg-accent/10 px-3 py-2 text-sm"
            >
              This reads like a near miss or a hazard. Close this and use Report
              a hazard or near miss, which is shorter. If someone was hurt or
              something was damaged, choose the type below.
            </p>
          )}
          {hint && (
            <div className="rounded-xl border border-line bg-surface p-3 text-sm">
              <p className="font-semibold">
                {hint.notifiable === true
                  ? "This may be notifiable to the regulator"
                  : hint.notifiable === false
                    ? "Probably not notifiable"
                    : "Notifiability is unclear"}
              </p>
              {hint.reason && (
                <p className="mt-0.5 text-xs text-ink-soft">{hint.reason}</p>
              )}
              <p className="mt-1 text-xs text-ink-soft">
                {AI_NOTE} You decide this on the incident page, with the
                regulator&apos;s tests in front of you.
              </p>
            </div>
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

        <IncidentFields
          v={v}
          set={patch}
          projects={projects}
          workers={pickable}
          plant={plant}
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
        <Actions onClose={onClose} submit="Report incident" />
      </form>
    </Shell>
  );
}

/* ---------- actions ---------- */

export function ActionForm({
  onClose,
  fixed,
  onSave,
}: {
  onClose: () => void;
  /** When set, the action is tied to a record (an incident, say) and the project is not asked for. */
  fixed?: {
    projectId: string;
    source: NewAction["source"];
    sourceLabel: string;
    sourceId?: string;
  };
  onSave?: (a: NewAction) => void;
}) {
  const { addAction, all, scopeId } = useScope();
  const [photos, setPhotos] = useState<Attachment[]>([]);
  const [pid, setPid] = useState(fixed?.projectId ?? (all ? "" : scopeId));
  return (
    <Shell title="New corrective action" onClose={onClose}>
      <form
        onSubmit={(e) => {
          const g = fd(e);
          (onSave ?? addAction)({
            projectId: fixed?.projectId ?? g("projectId"),
            title: g("title"),
            source: fixed?.source ?? "Manual",
            sourceLabel: fixed?.sourceLabel ?? "Raised manually",
            sourceId: fixed?.sourceId,
            owner: g("owner"),
            due: g("due"),
            files: photos,
            requirePhoto: g("requirePhoto") === "on" || undefined,
            location: g("location") || undefined,
            control:
              fixed?.source === "Incident"
                ? (g("control") as ControlLevel)
                : undefined,
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Action" className="sm:col-span-2">
          <input name="title" required className={field} />
        </Field>
        {fixed?.source === "Incident" && (
          <Field label="How strong is this fix?" className="sm:col-span-2">
            <Select name="control" required defaultValue="" className={field}>
              <option value="" disabled>
                Choose
              </option>
              {CONTROL_LEVELS.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.value}: {c.note}
                </option>
              ))}
            </Select>
            <span className="mt-1 block text-xs font-normal text-ink-soft">
              Prefer removing the hazard or keeping people away from it over
              rules and protective equipment.
            </span>
          </Field>
        )}
        {!fixed && <ProjectField onChange={setPid} />}
        <Field label="Owner">
          <AssigneeField name="owner" required defaultValue={me.name} />
        </Field>
        <Field label="Due">
          <input
            name="due"
            type="date"
            required
            defaultValue={todayISO()}
            className={field}
          />
        </Field>
        <Field label="Where on site">
          <LocationField projectId={pid} name="location" />
        </Field>
        <label className="flex cursor-pointer items-start gap-3 self-end rounded-xl border border-line px-3.5 py-3 text-sm">
          <input type="checkbox" name="requirePhoto" className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
          <span>
            <span className="block font-semibold">A photo is needed to close it</span>
            <span className="block text-xs text-ink-soft">It stays open until someone attaches proof</span>
          </span>
        </label>
        <div className="sm:col-span-2">
          <AttachField files={photos} onChange={setPhotos} />
        </div>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Add action" />
        </div>
      </form>
    </Shell>
  );
}

/* ---------- people ---------- */

export function WorkerForm({
  onClose,
  projectId,
  onAdded,
}: {
  onClose: () => void;
  /** the project to tick on the form, when it is opened from a record that belongs to one */
  projectId?: string;
  /** called with the new worker's id, so the record that asked for them can use them straight away */
  onAdded?: (id: string) => void;
}) {
  const store = useScope();
  const { addWorker, subs, scopeId, all, projects: every } = store;
  const [full, setFull] = useState<string | null>(null);
  const [role, setRole] = useState("");
  const projects = every.filter((p) => !p.closedAt);
  return (
    <Shell
      title="Add a worker"
      sub="Their white card and licences are put on file in onboarding, which the worker or you finish from Workers and tickets"
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          const picked = projects
            .filter((p) => g(`p-${p.id}`) === "on")
            .map((p) => p.id);
          const reason = workerCapReason(store, g("company"), picked);
          if (reason) return setFull(reason);
          if (!role.trim()) return setFull("Choose their role.");
          const id = addWorker({
            name: g("name"),
            role: role.trim(),
            company: g("company"),
            phone: g("phone"),
            projects: picked,
          });
          onAdded?.(id);
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        {full && (
          <p role="alert" className="rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm sm:col-span-2">
            {full}
          </p>
        )}
        <Field label="Full name">
          <input name="name" required className={field} />
        </Field>
        <Field label="Role or trade">
          <RoleField value={role} onChange={setRole} />
        </Field>
        <Field label="Employer">
          <Select name="company" defaultValue="own" className={field}>
            <option value="own">Direct employee</option>
            {subs.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Mobile" hint="optional">
          <input name="phone" className={field} />
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium">Assigned projects</legend>
          <div className="mt-2">
            <MultiSelect label="Assigned projects" noun="project" prefix="p-" placeholder="Search projects" options={projects.map((p) => ({ id: p.id, label: p.name }))} defaultSelected={projectId ? [projectId] : all ? [] : [scopeId]} />
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Add worker" />
        </div>
      </form>
    </Shell>
  );
}

const nearest = (v: string, list: string[]) => {
  const n = v.toLowerCase();
  const words = n.split(/[^a-z]+/).filter((w) => w.length > 3);
  let best = "";
  let score = 0;
  for (const l of list) {
    const t = l.toLowerCase();
    const sc =
      (t.includes(n) || n.includes(t) ? 5 : 0) +
      words.filter((w) => t.includes(w)).length;
    if (sc > score) {
      score = sc;
      best = l;
    }
  }
  return best;
};

export function TicketForm({
  name,
  onClose,
  onSave,
}: {
  name: string;
  onClose: () => void;
  onSave: (t: { kind: string; number: string; expires: string | null; classes?: string[] }) => void;
}) {
  const ai = useAi();
  const [kind, setKind] = useState(TICKET_KINDS[0]);
  const [classes, setClasses] = useState<string[]>([]);
  const lic = classedLicence(kind);
  const [number, setNumber] = useState("");
  const [expires, setExpires] = useState("");
  const [note, setNote] = useState("");

  const scan = async (f: AiFile) => {
    const r = await ai.run<ScanResult>("scan", {}, f);
    if (!r) return;
    const match = nearest(r.kind, TICKET_KINDS);
    setKind(match || r.kind || TICKET_KINDS[0]);
    setNumber(r.number);
    setExpires(r.expires ?? "");
    const first = name.toLowerCase().split(/\s+/)[0];
    const warn =
      r.holder && first && !r.holder.toLowerCase().includes(first)
        ? `The name on the document is "${r.holder}", which does not look like ${name}. Check it is the right card. `
        : "";
    setNote(`${warn}${r.notes}`.trim());
  };

  return (
    <Shell
      title={`Add a ticket for ${name}`}
      sub="White cards do not expire. Leave the date blank."
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (lic && classes.length === 0) return;
          onSave({ kind, number, expires: expires || null, ...(lic ? { classes } : {}) });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <AiPanel
            title="Scan the card"
            hint="Photograph a white card, licence or certificate and the AI reads the details."
          >
            <div className="flex flex-wrap items-center gap-2">
              <FileButton
                label="Photograph or upload"
                disabled={ai.busy}
                onFile={scan}
                onError={(m) => ai.setProblem({ code: "file", message: m })}
              />
              {ai.busy && <Busy label="Reading the card" />}
            </div>
            <AiProblem problem={ai.problem} />
            {note && (
              <p className="rounded-xl border border-line bg-surface p-3 text-xs">
                {note} {AI_NOTE}
              </p>
            )}
          </AiPanel>
        </div>
        <Field label="Ticket or licence" className="sm:col-span-2">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className={field}
          >
            {[
              ...(TICKET_KINDS.includes(kind) ? [] : [kind]),
              ...TICKET_KINDS,
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </Field>
        {lic?.classes && (
          <fieldset className="sm:col-span-2">
            <legend className="text-sm font-medium">
              Class <span className="font-normal text-ink-soft">tick every one on the card</span>
            </legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {lic.classes.map((c) => (
                <label key={c.code} className="flex items-start gap-2 rounded-xl border border-line px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={classes.includes(c.code)}
                    onChange={(e) => setClasses(e.target.checked ? [...classes, c.code] : classes.filter((x) => x !== c.code))}
                    className="mt-0.5 h-4 w-4 accent-[var(--accent)]"
                  />
                  <span>
                    <span className="font-semibold">{c.code}</span> <span className="text-ink-soft">{c.label}</span>
                  </span>
                </label>
              ))}
            </div>
            {classes.length === 0 && <p className="mt-1.5 text-xs font-semibold">Tick at least one class.</p>}
          </fieldset>
        )}
        <Field label="Number">
          <input
            required
            value={number}
            onChange={(e) => setNumber(e.target.value)}
            className={field}
          />
        </Field>
        <Field label="Expiry" hint="optional">
          <input
            type="date"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
            className={field}
          />
        </Field>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Save ticket" />
        </div>
      </form>
    </Shell>
  );
}

export function SubForm({ onClose }: { onClose: () => void }) {
  const store = useScope();
  const { addSub, scopeId, all, projects: every } = store;
  const [full, setFull] = useState<string | null>(null);
  const projects = every.filter((p) => !p.closedAt);
  return (
    <Shell
      title="Add a subcontractor"
      sub="They get an invitation to each project. They join when they sign up with this email and accept"
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          const reason = subCapReason(store, projects.filter((x) => g(`p-${x.id}`) === "on").map((x) => x.id));
          if (reason) return setFull(reason);
          addSub({
            name: g("name"),
            trade: g("trade"),
            contact: g("contact"),
            phone: g("phone"),
            email: g("email"),
            projects: projects
              .filter((p) => g(`p-${p.id}`) === "on")
              .map((p) => p.id),
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        {full && (
          <p role="alert" className="rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm sm:col-span-2">
            {full}
          </p>
        )}
        <Field label="Business name">
          <input name="name" required className={field} />
        </Field>
        <Field label="Trade">
          <input name="trade" required className={field} />
        </Field>
        <Field label="Contact">
          <input name="contact" required className={field} />
        </Field>
        <Field label="Phone" hint="optional">
          <input name="phone" className={field} />
        </Field>
        <Field label="Email" hint="they sign up with this">
          <input name="email" type="email" required className={field} />
        </Field>
        <fieldset className="sm:col-span-2">
          <legend className="text-sm font-medium">Invite to</legend>
          <div className="mt-2">
            <MultiSelect label="Invite to projects" noun="project" prefix="p-" placeholder="Search projects" options={projects.map((p) => ({ id: p.id, label: p.name }))} defaultSelected={all ? [] : [scopeId]} />
          </div>
        </fieldset>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Add subcontractor" />
        </div>
      </form>
    </Shell>
  );
}

export function DocForm({
  name,
  onClose,
  onSave,
}: {
  name: string;
  onClose: () => void;
  onSave: (d: { kind: string; expires: string | null; files: Attachment[] }) => void;
}) {
  const ai = useAi();
  const [kind, setKind] = useState(DOC_KINDS[0]);
  const [expires, setExpires] = useState("");
  const [note, setNote] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const [fileError, setFileError] = useState("");

  // a scanned certificate is kept with the document as well as read, whether or not the reading works
  const keep = async (f: File) => {
    setFileError("");
    try {
      const saved = await saveAttachment(await prepareImage(f));
      setFiles((now) => [...now, saved]);
    } catch (x) {
      setFileError((x as Error).message || "Could not save that file.");
    }
  };

  const scan = async (f: AiFile) => {
    const r = await ai.run<ScanResult>("scan", {}, f);
    if (!r) return;
    setKind(nearest(r.kind, DOC_KINDS) || DOC_KINDS[0]);
    setExpires(r.expires ?? "");
    const first = name.toLowerCase().split(/\s+/)[0];
    const warn =
      r.holder && first && !r.holder.toLowerCase().includes(first)
        ? `The insured name is "${r.holder}", which does not match ${name}. `
        : "";
    setNote(`${warn}${r.notes}`.trim());
  };

  return (
    <Shell title={`Add a document for ${name}`} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave({ kind, expires: expires || null, files });
          onClose();
        }}
        className="grid gap-4"
      >
        <AiPanel
          title="Scan the certificate"
          hint="Photograph or upload an insurance or workers' compensation certificate and the AI reads the expiry."
        >
          <div className="flex flex-wrap items-center gap-2">
            <FileButton
              label="Photograph or upload"
              disabled={ai.busy}
              onFile={scan}
              onPick={keep}
              onError={(m) => ai.setProblem({ code: "file", message: m })}
            />
            {ai.busy && <Busy label="Reading the document" />}
          </div>
          <AiProblem problem={ai.problem} />
          {note && (
            <p className="rounded-xl border border-line bg-surface p-3 text-xs">
              {note} {AI_NOTE}
            </p>
          )}
        </AiPanel>
        <Field label="Document">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value)}
            className={field}
          >
            {DOC_KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </Field>
        <Field label="Expiry" hint="optional">
          <input
            type="date"
            value={expires}
            onChange={(e) => setExpires(e.target.value)}
            className={field}
          />
        </Field>
        <div>
          <p className="mb-1.5 text-sm font-semibold">Certificate or file</p>
          <AttachField files={files} onChange={setFiles} label="Upload the certificate" />
          {fileError && (
            <p role="alert" className="mt-1 text-xs font-semibold">
              {fileError}
            </p>
          )}
        </div>
        <Actions onClose={onClose} submit="Save document" />
      </form>
    </Shell>
  );
}
