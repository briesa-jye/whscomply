"use client";

import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import { useScope } from "@/components/app/DemoStore";
import { CopyLink, useOrigin } from "@/components/app/induction/WorkerLink";
import { MultiSelect } from "@/components/app/MultiSelect";
import { Select } from "@/components/app/Select";
import { usePortal } from "@/components/portal/usePortal";
import { btnDark, btnLight, Card, CardHead, Field, field, Pill } from "@/components/app/ui";
import type { WorkerInvite } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { mailtoHref, workerInviteEmail } from "@/lib/invite-email";
import { inviteIsOpen, inviteMessage, inviteStatusText, inviteTarget, smsHref, workerInvitePath } from "@/lib/worker-invites";

const never = () => () => {};

/** A company's name: the builder, or a subcontractor by id. */
function useCompanyName() {
  const s = useScope();
  return (company: string) => (company === "own" ? s.settings.company.name : (s.subs.find((x) => x.id === company)?.name ?? s.settings.company.name));
}

/** Who the text comes from: the builder, or the subcontractor when it is inviting its own crew. */
const senderOf = (i: Pick<WorkerInvite, "company" | "via">, name: (c: string) => string) => (i.via === "builder" ? name("own") : name(i.company));

/** Copy the link, or open the messages or mail app with the invite ready to send. The demo cannot send a text or an email by itself. */
export function InviteActions({ invite }: { invite: Pick<WorkerInvite, "id" | "mobile" | "email" | "company" | "via"> }) {
  const origin = useOrigin();
  const name = useCompanyName();
  const url = origin ? `${origin}${workerInvitePath(invite.id)}` : "";
  const from = senderOf(invite, name);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {invite.mobile && (
        <a
          href={url ? smsHref(invite.mobile, inviteMessage(from, url)) : undefined}
          aria-disabled={!url}
          className={btnDark}
          title="Opens your messages with the invite ready to send"
        >
          Text it to them
        </a>
      )}
      {invite.email && (
        <a
          href={url ? mailtoHref(invite.email, workerInviteEmail(from, url)) : undefined}
          aria-disabled={!url}
          className={invite.mobile ? btnLight : btnDark}
          title="Opens your email with the invite ready to send"
        >
          Email it to them
        </a>
      )}
      <CopyLink url={url} />
    </div>
  );
}

/**
 * Invite a worker by mobile or email. The supervisor enters only where to send it, the employer and the projects: the worker puts
 * in their own name, role, white card and licences from the link. A subcontractor invites its own crew and asks for site access instead.
 */
export function WorkerInviteForm({ mode, backHref, manualHref }: { mode: "builder" | "portal"; backHref: string; manualHref: string }) {
  const store = useScope();
  const portal = usePortal();
  const { subs, scopeId, all, projects: every } = store;
  const open = every.filter((p) => !p.closedAt);
  // /dashboard/people/new?sub=<id> opens with that subcontractor as the employer
  const asked = useSyncExternalStore(never, () => new URLSearchParams(window.location.search).get("sub") ?? "", () => "");

  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [pickedCompany, setCompany] = useState<string | null>(null);
  const company = mode === "portal" ? portal.subId : (pickedCompany ?? (subs.some((x) => x.id === asked) ? asked : "own"));
  const [builderProjects, setBuilderProjects] = useState<string[] | null>(null);
  const [siteIds, setSiteIds] = useState<string[] | null>(null);
  const [problems, setProblems] = useState<string[]>([]);
  const [sent, setSent] = useState<string | null>(null);

  const projectIds = mode === "builder" ? (builderProjects ?? (all ? [] : [scopeId])) : (siteIds ?? portal.myProjects.map((p) => p.id));

  function send() {
    const r = store.inviteWorker({ mobile, email, company, projects: projectIds, via: mode });
    if (!r.ok) return setProblems(r.problems);
    setProblems([]);
    setSent(r.id);
  }

  const invite = sent ? store.workerInvites?.find((x) => x.id === sent) : undefined;
  if (invite)
    return (
      <div className="space-y-6">
        <Card>
          <CardHead title={`Invite ready for ${inviteTarget(invite)}`} sub="They open the link on their phone, put in their name and role, then their white card and licences." />
          <div className="space-y-4 p-5">
            <InviteActions invite={invite} />
            <p className="text-xs text-ink-soft">WHSCOMPLY does not send the text or email for you yet. Text it and Email it open your messages or mail app with the invite ready to send. Otherwise copy the link and send it yourself. It shows under Invited, waiting for them to finish.</p>
          </div>
        </Card>
        <div className="flex flex-wrap justify-end gap-2">
          <Link href={backHref} className={btnLight}>
            Back
          </Link>
          <button
            type="button"
            className={btnDark}
            onClick={() => {
              setSent(null);
              setMobile("");
              setEmail("");
            }}
          >
            Invite another worker
          </button>
        </div>
      </div>
    );

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        send();
      }}
    >
      <Card>
        <CardHead title="Where to send it" sub="A mobile, an email or both. The worker fills in their own name, role, white card and licences. You only say where to send it." />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Field label="Mobile">
            <input value={mobile} onChange={(e) => setMobile(e.target.value)} inputMode="tel" autoComplete="off" placeholder="0412 345 678" className={field} />
          </Field>
          <Field label="Email">
            <input value={email} onChange={(e) => setEmail(e.target.value)} type="email" autoComplete="off" placeholder="name@company.com.au" className={field} />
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
        <CardHead title={mode === "builder" ? "Projects" : "Site access"} sub={mode === "builder" ? "The projects they work on. They can be added to more later." : "The builder approves each worker for each site, once their onboarding is finished."} />
        <div className="p-5">
          {mode === "builder" ? (
            <MultiSelect label="Assigned projects" noun="project" placeholder="Search projects" options={open.map((p) => ({ id: p.id, label: p.name }))} value={projectIds} onChange={setBuilderProjects} />
          ) : portal.myProjects.length === 0 ? (
            <p className="text-sm text-ink-soft">Accept a project invitation to ask for site access.</p>
          ) : (
            <MultiSelect label="Request site access for" noun="project" placeholder="Search projects" options={portal.myProjects.map((p) => ({ id: p.id, label: p.name }))} value={projectIds} onChange={setSiteIds} />
          )}
        </div>
      </Card>

      {problems.length > 0 && (
        <div role="alert" className="rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium">
          <ul className="list-disc pl-5">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href={manualHref} className="text-sm font-semibold underline">
          Add a worker by hand instead
        </Link>
        <div className="flex gap-2">
          <Link href={backHref} className={btnLight}>
            Cancel
          </Link>
          <button type="submit" className={btnDark}>
            Create invite
          </button>
        </div>
      </div>
    </form>
  );
}

/** Invites that have not been finished, and the ones that were, so a supervisor can see who has still to fill in their details. */
export function InvitedWorkers({ company }: { company?: string }) {
  const s = useScope();
  const name = useCompanyName();
  const mine = (s.workerInvites ?? []).filter((i) => inviteIsOpen(i) && (company === "subs" ? i.company !== "own" : company ? i.company === company : true));
  if (mine.length === 0) return null;
  return (
    <Card>
      <CardHead title="Invited" sub="Sent to a worker's mobile or email. They are added to your workers once they have put in their details." />
      <ul className="divide-y divide-line">
        {mine.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold">{inviteTarget(i)}</span>
              <span className="block text-xs text-ink-soft">
                {name(i.company)} · invited {fmtDate(i.invitedAt.slice(0, 10))} by {i.invitedBy}
              </span>
            </span>
            <Pill tone={i.status === "Opened" ? "neutral" : "owed"}>{inviteStatusText(i)}</Pill>
            <InviteActions invite={i} />
            <button type="button" className="text-xs font-semibold underline" onClick={() => s.cancelWorkerInvite(i.id)}>
              Cancel invite
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
