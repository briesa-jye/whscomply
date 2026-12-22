"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useScope } from "@/components/app/DemoStore";
import { MultiSelect } from "@/components/app/MultiSelect";
import { btnDark, btnLight, Card, CardHead, Field, field, PageHeading } from "@/components/app/ui";
import { subCapReason } from "@/lib/usage";

/** Add a subcontractor: who they are, and the projects to invite them to. They join a project by accepting its invitation. */
export default function AddSubPage() {
  const router = useRouter();
  const store = useScope();
  const { addSub, scopeId, all, projects: every } = store;
  const open = every.filter((p) => !p.closedAt);
  const [name, setName] = useState("");
  const [trade, setTrade] = useState("");
  const [contact, setContact] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [picked, setPicked] = useState<string[] | null>(null);
  const [tried, setTried] = useState(false);
  const [full, setFull] = useState<string | null>(null);
  const projectIds = picked ?? (all ? [] : [scopeId]);

  const problems = [
    !name.trim() && "Their business name",
    !trade.trim() && "Their trade",
    !contact.trim() && "A contact person",
    !/^\S+@\S+\.\S+$/.test(email.trim()) && "Their email, which they sign up with",
  ].filter((x): x is string => !!x);

  const save = () => {
    setTried(true);
    if (problems.length) return;
    const reason = subCapReason(store, projectIds);
    if (reason) return setFull(reason);
    const id = addSub({ name: name.trim(), trade: trade.trim(), contact: contact.trim(), phone: phone.trim(), email: email.trim(), projects: projectIds });
    if (!id) return setFull("This subcontractor could not be added.");
    router.push(`/dashboard/subcontractors/${id}`);
  };

  return (
    <>
      <Link href="/dashboard/subcontractors" className="mb-3 inline-block text-xs font-semibold underline">
        Back to subcontractors
      </Link>
      <PageHeading title="Add a subcontractor" sub="They get an invitation to each project. They join when they sign up with this email and accept." />
      <form
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Card>
          <CardHead title="Who they are" sub="Their insurances and licences are added on their own page afterwards." />
          {full && (
            <p role="alert" className="mx-5 mt-5 rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm">
              {full}
            </p>
          )}
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Field label="Business name">
              <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="off" className={field} />
            </Field>
            <Field label="Trade">
              <input value={trade} onChange={(e) => setTrade(e.target.value)} autoComplete="off" className={field} />
            </Field>
            <Field label="Contact">
              <input value={contact} onChange={(e) => setContact(e.target.value)} autoComplete="off" className={field} />
            </Field>
            <Field label="Phone" hint="optional">
              <input value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" autoComplete="off" className={field} />
            </Field>
            <Field label="Email" hint="they sign up with this" className="sm:col-span-2">
              <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="off" className={field} />
            </Field>
          </div>
        </Card>

        <Card>
          <CardHead title="Invite to projects" sub="Each project they accept shows on their page. You can invite them to more later." />
          <div className="p-5">
            <MultiSelect
              label="Invite to projects"
              noun="project"
              placeholder="Search projects"
              options={open.map((p) => ({ id: p.id, label: p.name }))}
              value={projectIds}
              onChange={setPicked}
            />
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
          <Link href="/dashboard/subcontractors" className={btnLight}>
            Cancel
          </Link>
          <button type="submit" className={btnDark}>
            Add subcontractor
          </button>
        </div>
      </form>
    </>
  );
}
