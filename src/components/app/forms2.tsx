"use client";

import { AssigneeField } from "./AssigneeField";
import { LocationField } from "@/components/app/LocationField";
import type { Attachment } from "@/lib/files";
import { AttachField } from "@/components/app/Attachments";
import { Select } from "@/components/app/Select";
import { useState } from "react";
import {
  me,
  DRILL_KINDS,
  PERMIT_CHECKS,
  type PermitKind,
} from "@/lib/data";
import { addDays, type Doc } from "@/lib/data";
import { todayISO } from "@/lib/format";
import { useScope, useStore } from "./DemoStore";
import { Actions, fd, ProjectField, Shell } from "./forms";
import { Field, field } from "./ui";

/** A one-field dialog for "when was it done" and "when is it next due". */
export function DateModal({
  title,
  sub,
  label,
  initial,
  submit,
  onClose,
  onSave,
}: {
  title: string;
  sub?: string;
  label: string;
  initial: string;
  submit: string;
  onClose: () => void;
  onSave: (d: string) => void;
}) {
  return (
    <Shell title={title} sub={sub} onClose={onClose}>
      <form
        onSubmit={(e) => {
          const g = fd(e);
          onSave(g("date"));
          onClose();
        }}
      >
        <Field label={label}>
          <input
            name="date"
            type="date"
            required
            defaultValue={initial}
            className={field}
          />
        </Field>
        <Actions onClose={onClose} submit={submit} />
      </form>
    </Shell>
  );
}

export function PermitForm({ onClose }: { onClose: () => void }) {
  const { addPermit, all, scopeId } = useScope();
  const [photos, setPhotos] = useState<Attachment[]>([]);
  const [pid, setPid] = useState(all ? "" : scopeId);
  const [kind, setKind] = useState<PermitKind>("Hot work");
  const st = useStore();
  const tasksHere = st.tasks.filter((t) => t.projectId === pid);
  const swmsHere = st.swms.filter((w) => w.projectId === pid && w.status !== "Superseded");
  return (
    <Shell
      title="Request a permit to work"
      sub="The checks below must all be ticked before the permit can be approved"
      onClose={onClose}
      wide
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          addPermit({
            projectId: g("projectId"),
            kind,
            title: g("title"),
            location: g("location"),
            requestedBy: g("requestedBy"),
            issuedTo: g("issuedTo"),
            from: g("from"),
            until: g("until"),
            taskId: g("taskId") || undefined,
            swmsId: g("swmsId") || undefined,
            files: photos,
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Type of permit" className="sm:col-span-2">
          <Select
            value={kind}
            onChange={(e) => setKind(e.target.value as PermitKind)}
            className={field}
          >
            {(Object.keys(PERMIT_CHECKS) as PermitKind[]).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </Field>
        <ul className="rounded-xl border border-line bg-bg p-3 text-xs text-ink-soft sm:col-span-2">
          {PERMIT_CHECKS[kind].map((c) => (
            <li key={c} className="py-0.5">
              • {c}
            </li>
          ))}
        </ul>
        <Field label="Work to be done" className="sm:col-span-2">
          <input
            name="title"
            required
            className={field}
            placeholder="Cutting starter bars"
          />
        </Field>
        <ProjectField onChange={setPid} />
        <Field label="Location">
          <LocationField projectId={pid} name="location" required />
        </Field>
        <Field label="Requested by">
          <input
            name="requestedBy"
            required
            defaultValue={me.name}
            className={field}
          />
        </Field>
        <Field label="Issued to">
          <AssigneeField name="issuedTo" required placeholder="Person doing the work, or search" />
        </Field>
        <Field label="Valid from">
          <input
            name="from"
            type="date"
            required
            defaultValue={todayISO()}
            className={field}
          />
        </Field>
        <Field label="Valid until">
          <input
            name="until"
            type="date"
            required
            defaultValue={todayISO()}
            className={field}
          />
        </Field>
        <Field label="Programme task" hint="so the permit shows against the work">
          <Select name="taskId" defaultValue="" className={field} disabled={!pid}>
            <option value="">{pid ? "Not linked" : "Choose the project first"}</option>
            {tasksHere.map((t) => (
              <option key={t.id} value={t.id}>{t.name}</option>
            ))}
          </Select>
        </Field>
        <Field label="SWMS that covers it" hint="the permit does not replace the SWMS">
          <Select name="swmsId" defaultValue="" className={field} disabled={!pid}>
            <option value="">{pid ? "Not linked" : "Choose the project first"}</option>
            {swmsHere.map((w) => (
              <option key={w.id} value={w.id}>{w.title}{w.status === "Draft" ? " (draft)" : ""}</option>
            ))}
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <AttachField files={photos} onChange={setPhotos} />
        </div>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Request permit" />
        </div>
      </form>
    </Shell>
  );
}

export function DrillForm({ onClose }: { onClose: () => void }) {
  const { addDrill } = useScope();
  const [photos, setPhotos] = useState<Attachment[]>([]);
  return (
    <Shell title="Record an emergency check" onClose={onClose}>
      <form
        onSubmit={(e) => {
          const g = fd(e);
          addDrill({
            projectId: g("projectId"),
            kind: g("kind"),
            date: g("date"),
            by: g("by"),
            notes: g("notes"),
            nextDue: g("nextDue"),
            files: photos,
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Type">
          <Select name="kind" className={field}>
            {DRILL_KINDS.map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </Field>
        <ProjectField />
        <Field label="Date held">
          <input
            name="date"
            type="date"
            required
            defaultValue={todayISO()}
            className={field}
          />
        </Field>
        <Field label="Next due">
          <input
            name="nextDue"
            type="date"
            required
            defaultValue={addDays(90)}
            className={field}
          />
        </Field>
        <Field label="Run by" className="sm:col-span-2">
          <AssigneeField name="by" required defaultValue={me.name} />
        </Field>
        <Field label="What was found" hint="optional" className="sm:col-span-2">
          <textarea name="notes" rows={3} className={field} />
        </Field>
        <div className="sm:col-span-2">
          <AttachField files={photos} onChange={setPhotos} />
        </div>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Save record" />
        </div>
      </form>
    </Shell>
  );
}

export function VisitorForm({
  onClose,
  projectId,
}: {
  onClose: () => void;
  /** Fixes the visit to one project, so the form does not ask for it. */
  projectId?: string;
}) {
  const { signInVisitor } = useScope();
  return (
    <Shell
      title="Sign in a visitor"
      sub="Visitors are inducted to the site rules before they enter"
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          signInVisitor({
            projectId: g("projectId"),
            name: g("name"),
            company: g("company"),
            purpose: g("purpose"),
            host: g("host"),
            inducted: g("inducted") === "yes",
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Full name">
          <input name="name" required className={field} />
        </Field>
        <Field label="Company">
          <input name="company" required className={field} />
        </Field>
        {projectId ? (
          <input type="hidden" name="projectId" value={projectId} />
        ) : (
          <ProjectField />
        )}
        <Field label="Purpose of visit">
          <input name="purpose" required className={field} />
        </Field>
        <Field label="Host on site">
          <AssigneeField name="host" required defaultValue={me.name} />
        </Field>
        <Field label="Visitor induction given?">
          <Select name="inducted" defaultValue="yes" className={field}>
            <option value="yes">Yes</option>
            <option value="no">No, escorted at all times</option>
          </Select>
        </Field>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Sign in" />
        </div>
      </form>
    </Shell>
  );
}

export function DocumentForm({ onClose }: { onClose: () => void }) {
  const { addDocument, projects } = useScope();
  return (
    <Shell
      title="Add a document"
      sub="Policies, procedures and plans that workers must read and sign"
      onClose={onClose}
    >
      <form
        onSubmit={(e) => {
          const g = fd(e);
          addDocument({
            projectId: g("projectId"),
            title: g("title"),
            category: g("category") as Doc["category"],
            version: g("version"),
            owner: g("owner"),
            reviewDue: g("reviewDue"),
          });
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field label="Title" className="sm:col-span-2">
          <input name="title" required className={field} />
        </Field>
        <Field label="Type">
          <Select name="category" className={field}>
            {["Policy", "Procedure", "Plan", "Form"].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </Select>
        </Field>
        <Field label="Applies to">
          <Select name="projectId" defaultValue="all" className={field}>
            <option value="all">Whole business</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Version">
          <input name="version" required defaultValue="1.0" className={field} />
        </Field>
        <Field label="Owner">
          <AssigneeField name="owner" required defaultValue={me.name} />
        </Field>
        <Field label="Next review" className="sm:col-span-2">
          <input
            name="reviewDue"
            type="date"
            required
            defaultValue={addDays(365)}
            className={field}
          />
        </Field>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Add document" />
        </div>
      </form>
    </Shell>
  );
}

/** The handback: the person who did the work confirms it is finished and the area is safe, then the permit closes. */
export function PermitCloseForm({
  title,
  onClose,
  onSave,
}: {
  title: string;
  onClose: () => void;
  onSave: (c: { complete: boolean; safe: boolean; isolations: boolean; note: string }) => void;
}) {
  const [c, setC] = useState({ complete: false, safe: false, isolations: false });
  const ready = c.complete && c.safe && c.isolations;
  const tick = (k: keyof typeof c, label: string) => (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" checked={c[k]} onChange={(e) => setC({ ...c, [k]: e.target.checked })} className="mt-0.5 h-4 w-4" />
      {label}
    </label>
  );
  return (
    <Shell title="Close out the permit" sub={title} onClose={onClose}>
      <form
        onSubmit={(e) => {
          const g = fd(e);
          if (!ready) return;
          onSave({ ...c, note: g("note") });
          onClose();
        }}
        className="space-y-4"
      >
        {tick("complete", "The work is finished, or has been stopped")}
        {tick("safe", "The area is safe: tools and materials removed, guards back, nothing left hot or open")}
        {tick("isolations", "Isolations, barriers and signs have been removed or handed back")}
        <Field label="Note" hint="anything left to do, or anything the next shift should know">
          <textarea name="note" rows={3} className={field} />
        </Field>
        <p className="text-xs text-ink-soft">Your name and the time are recorded with this.</p>
        <Actions onClose={onClose} submit="Close out permit" disabled={!ready} />
      </form>
    </Shell>
  );
}
