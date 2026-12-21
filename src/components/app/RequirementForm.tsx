"use client";

import Link from "next/link";
import { useState } from "react";
import { useStore } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, PageHeading } from "@/components/app/ui";
import { DOC_KINDS, TICKET_KINDS } from "@/lib/data";
import {
  ownerKind,
  requirementBlockers,
  SUBJECT_LABEL,
  type Requirement,
  type RequirementSubject,
} from "@/lib/requirements";

const BACK = "/dashboard/settings?tab=requirements";
const SUBJECTS: RequirementSubject[] = ["subcontractor", "worker", "plant"];
const SUGGEST: Record<RequirementSubject, readonly string[]> = {
  subcontractor: DOC_KINDS,
  worker: TICKET_KINDS,
  plant: [],
};
const NAME_HELP: Record<RequirementSubject, string> = {
  subcontractor: "The document or accreditation, as the subcontractor will name it when they upload it.",
  worker: "The ticket or licence, as it is named on the worker's record.",
  plant: "The document, as it will be named on the plant's onboarding.",
};

/**
 * Add or change something this builder asks for, on top of the standard onboarding rules. A full page, like
 * every other creation form. Before saving it says how many of the people and plant already on file do not meet it.
 */
export function RequirementForm({ id, onDone }: { id?: string; onDone: () => void }) {
  const s = useStore();
  const have = id ? s.settings.requirements?.find((r) => r.id === id) : undefined;
  const [subject, setSubject] = useState<RequirementSubject>(have?.subject ?? "subcontractor");
  const [label, setLabel] = useState(have?.label ?? "");
  const [who, setWho] = useState<Requirement["who"]>(have?.who ?? "all");
  const [needsExpiry, setNeedsExpiry] = useState(have?.needsExpiry ?? true);
  const [projectIds, setProjectIds] = useState<string[]>(have?.projectIds ?? []);
  const [note, setNote] = useState(have?.note ?? "");
  const [tried, setTried] = useState(false);

  if (!s.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading</p>;
  if (id && !have)
    return (
      <Card>
        <EmptyState title="This requirement was not found." />
        <p className="px-5 pb-5 text-center text-sm">
          <Link href={BACK} className="font-semibold underline">
            Back to requirements
          </Link>
        </p>
      </Card>
    );

  const open = s.projects.filter((p) => !p.closedAt);
  const draft: Requirement = {
    id: id ?? "draft",
    subject,
    label: label.trim(),
    needsExpiry,
    who: subject === "subcontractor" ? "all" : who,
    projectIds,
    note: note.trim(),
    addedBy: "",
    addedAt: "",
  };
  const onProject = (list: string[]) => projectIds.length === 0 || list.some((p) => projectIds.includes(p));

  // who is already on file and would not meet it, so nobody is surprised at the gate
  const unmet = (() => {
    if (!draft.label) return null;
    if (subject === "worker") {
      const crew = s.workers.filter(
        (w) => onProject(w.projects) && (draft.who === "all" || ownerKind(w.company) === draft.who),
      );
      return { of: crew.length, miss: crew.filter((w) => requirementBlockers([draft], w.tickets).length).length, noun: "worker" };
    }
    if (subject === "subcontractor") {
      const subs = s.subs.filter((x) => onProject(x.projects));
      return { of: subs.length, miss: subs.filter((x) => requirementBlockers([draft], x.docs).length).length, noun: "subcontractor" };
    }
    const items = s.plant.filter(
      (p) =>
        p.onboarding?.status === "Approved" &&
        onProject([p.projectId]) &&
        (draft.who === "all" || ownerKind(p.ownerId) === draft.who),
    );
    return {
      of: items.length,
      miss: items.filter((p) => requirementBlockers([draft], p.onboarding!.docs.filter((d) => !d.later)).length).length,
      noun: "item of plant",
    };
  })();

  const problems: string[] = [];
  if (!draft.label) problems.push("Name of the ticket, document or accreditation");
  else if (
    (s.settings.requirements ?? []).some(
      (r) => r.id !== id && r.subject === subject && r.label.toLowerCase() === draft.label.toLowerCase() && r.who === draft.who,
    )
  )
    problems.push("This requirement is already on the list");

  const save = () => {
    setTried(true);
    if (problems.length) return;
    s.saveRequirement({ ...draft, id });
    onDone();
  };

  const toggle = (pid: string) =>
    setProjectIds((cur) => (cur.includes(pid) ? cur.filter((x) => x !== pid) : [...cur, pid]));

  return (
    <>
      <Link href={BACK} className="mb-3 inline-block text-xs font-semibold underline">
        Back to requirements
      </Link>
      <PageHeading
        title={have ? "Change requirement" : "Add a requirement"}
        sub="What you ask for on top of the standard onboarding rules. Each one is mandatory and needs its file."
      />
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Card>
          <CardHead title="What is required" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Asked of">
              <Select
                value={subject}
                onChange={(e) => setSubject(e.target.value as RequirementSubject)}
                className={field}
                disabled={!!have}
              >
                {SUBJECTS.map((k) => (
                  <option key={k} value={k}>
                    {SUBJECT_LABEL[k]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Name" hint={NAME_HELP[subject]}>
              <input
                list="requirement-names"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder={subject === "subcontractor" ? "For example: Federal safety accreditation" : ""}
                className={field}
              />
              <datalist id="requirement-names">
                {SUGGEST[subject].map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </Field>
            {subject !== "subcontractor" && (
              <Field label={subject === "worker" ? "Which workers" : "Which plant"}>
                <Select value={who} onChange={(e) => setWho(e.target.value as Requirement["who"])} className={field}>
                  <option value="all">{subject === "worker" ? "All workers" : "All plant"}</option>
                  <option value="own">{subject === "worker" ? "Our own staff" : "Our own plant"}</option>
                  <option value="contractor">{subject === "worker" ? "Contractors' workers" : "Contractors' plant"}</option>
                </Select>
              </Field>
            )}
            <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-medium">
              <input type="checkbox" checked={needsExpiry} onChange={(e) => setNeedsExpiry(e.target.checked)} />
              It has an expiry date
            </label>
            <Field label="Where to get it, or what is accepted" hint="Optional. Shown to the person asked for it." className="sm:col-span-2">
              <textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHead
            title="Where it applies"
            sub="Leave every project unticked to ask for it on all of them, or tick the projects that need it, for example the ones that have extra requirements."
          />
          <ul className="grid gap-2 p-5 sm:grid-cols-2">
            {open.map((p) => (
              <li key={p.id}>
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={projectIds.includes(p.id)} onChange={() => toggle(p.id)} />
                  {p.name}
                </label>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
            {projectIds.length === 0 ? "Applies on every project." : `Applies on ${projectIds.length} project${projectIds.length === 1 ? "" : "s"}.`}
          </p>
        </Card>

        {unmet && (
          <Card>
            <CardHead title="Who this affects now" />
            <div className="space-y-2 p-5 text-sm">
              {unmet.miss === 0 ? (
                <p>
                  Everyone already on file meets it ({unmet.of} {unmet.noun}
                  {unmet.of === 1 ? "" : "s"} checked).
                </p>
              ) : (
                <p className="rounded-xl bg-accent/15 px-4 py-3 font-medium">
                  {unmet.miss} of {unmet.of} {unmet.noun}
                  {unmet.of === 1 ? "" : "s"} on file {unmet.miss === 1 ? "does" : "do"} not meet it.
                  {subject === "worker" && " They cannot be approved or signed on until they do."}
                  {subject === "subcontractor" && " They cannot be approved, or approved for a site, until they do. Anyone already approved stays approved."}
                  {subject === "plant" && " Plant already approved keeps working. New plant has to supply it."}
                </p>
              )}
            </div>
          </Card>
        )}

        {tried && problems.length > 0 && (
          <ul className="space-y-1 rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium" role="alert">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Link href={BACK} className={btnLight}>
            Cancel
          </Link>
          <button type="submit" className={btnDark}>
            {have ? "Save changes" : "Add requirement"}
          </button>
        </div>
      </form>
    </>
  );
}
