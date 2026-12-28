"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useScope } from "@/components/app/DemoStore";
import { MultiSelect } from "@/components/app/MultiSelect";
import { RoleField } from "@/components/app/RoleField";
import { Select } from "@/components/app/Select";
import { usePortal } from "@/components/portal/usePortal";
import { btnDark, btnLight, Card, CardHead, Field, field } from "@/components/app/ui";
import { normaliseEmail } from "@/lib/invite-email";
import { workerCapReason } from "@/lib/usage";

const noSubscribe = () => () => {};

/**
 * Add a worker. Only their name, mobile and role are needed here: the worker (or whoever is entering it for them)
 * then puts their white card and licences on file in onboarding, and what the role needs is decided by the role.
 * A builder adds its own staff or a subcontractor's; a subcontractor adds its own crew and asks for site access.
 */
export function WorkerAddForm({
  mode,
  cancelHref,
  onDone,
}: {
  mode: "builder" | "portal";
  cancelHref: string;
  /** called with the new worker's id */
  onDone: (id: string) => void;
}) {
  const store = useScope();
  const portal = usePortal();
  const { subs, scopeId, all, projects: every } = store;
  const open = every.filter((p) => !p.closedAt);
  // /dashboard/people/new?sub=<id> opens with that subcontractor as the employer
  const asked = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("sub") ?? "",
    () => "",
  );

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [pickedCompany, setCompany] = useState<string | null>(null);
  const company = pickedCompany ?? (subs.some((x) => x.id === asked) ? asked : "own");
  const [builderProjects, setBuilderProjects] = useState<string[] | null>(null);
  const [siteIds, setSiteIds] = useState<string[] | null>(null);
  const [tried, setTried] = useState(false);
  const [full, setFull] = useState<string | null>(null);

  const projectIds = builderProjects ?? (all ? [] : [scopeId]);
  const requestFor = siteIds ?? portal.myProjects.map((p) => p.id);

  const problems = [
    !name.trim() && "Their full name",
    !phone.trim() && "Their mobile, so they can be sent their onboarding",
    !role.trim() && "Their role",
    !!email.trim() && !normaliseEmail(email) && "A real email address, or leave it blank",
  ].filter((x): x is string => !!x);

  const save = () => {
    setTried(true);
    if (problems.length) return;
    const who = { name: name.trim(), role: role.trim(), phone: phone.trim(), ...(email.trim() ? { email: normaliseEmail(email) as string } : {}) };
    if (mode === "builder") {
      const reason = workerCapReason(store, company, projectIds);
      if (reason) return setFull(reason);
      const id = store.addWorker({ ...who, company, projects: projectIds });
      if (id) onDone(id);
      return;
    }
    const id = portal.addWorker({ ...who, company: portal.subId, projects: [] });
    if (!id) return setFull("This worker could not be added.");
    // the builder approves each worker for each site, once their onboarding is done
    requestFor.forEach((pid) => portal.requestSiteAccess(id, pid));
    onDone(id);
  };

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        save();
      }}
    >
      <Card>
        <CardHead title="Who they are" sub="Their licences come next, from the worker or from you." />
        {full && (
          <p role="alert" className="mx-5 mt-5 rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm">
            {full}
          </p>
        )}
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Full name">
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={field} />
          </Field>
          <Field label="Mobile" hint={store.cloud ? "so they can be reached" : "their onboarding link goes here"}>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" className={field} />
          </Field>
          <Field label="Email" hint="optional, for reminders" className="sm:col-span-2">
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="off" className={field} />
          </Field>
          <Field label="Role" className="sm:col-span-2">
            <RoleField value={role} onChange={setRole} />
          </Field>
          {mode === "builder" && (
            <Field label="Employer" className="sm:col-span-2">
              <Select value={company} onChange={(e) => setCompany(e.target.value)} className={field}>
                <option value="own">Direct employee</option>
                {subs.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}
        </div>
      </Card>

      <Card>
        <CardHead
          title={mode === "builder" ? "Projects" : "Site access"}
          sub={
            mode === "builder"
              ? "The projects they work on. They can be added to more later."
              : "The builder approves each worker for each site, once their onboarding is finished."
          }
        />
        <div className="p-5">
          {mode === "builder" ? (
            <MultiSelect
              label="Assigned projects"
              noun="project"
              placeholder="Search projects"
              options={open.map((p) => ({ id: p.id, label: p.name }))}
              value={projectIds}
              onChange={setBuilderProjects}
            />
          ) : portal.myProjects.length === 0 ? (
            <p className="text-sm text-ink-soft">Accept a project invitation to ask for site access.</p>
          ) : (
            <MultiSelect
              label="Request site access for"
              noun="project"
              placeholder="Search projects"
              options={portal.myProjects.map((p) => ({ id: p.id, label: p.name }))}
              value={requestFor}
              onChange={setSiteIds}
            />
          )}
        </div>
      </Card>

      {tried && problems.length > 0 && (
        <div role="alert" className="rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium">
          <p>Still needed:</p>
          <ul className="mt-1 list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Link href={cancelHref} className={btnLight}>
          Cancel
        </Link>
        <button type="submit" className={btnDark}>
          Add worker and start onboarding
        </button>
      </div>
    </form>
  );
}
