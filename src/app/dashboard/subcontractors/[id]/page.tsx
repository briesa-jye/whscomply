"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { requirementsFor, subRequirementBlockers } from "@/lib/requirements";
import { passportFor } from "@/lib/passport";
import { Select } from "@/components/app/Select";
import { useState } from "react";
import { WorkerLogin } from "@/components/app/WorkerLogin";
import { CopyInvite } from "@/components/app/CopyInvite";
import { subCapReason } from "@/lib/usage";
import { Icon } from "@/components/Icons";
import { useScope, useStore } from "@/components/app/DemoStore";
import { DocForm } from "@/components/app/forms";
import { WorkerDirectory } from "@/components/app/WorkerDirectory";
import { InvitedWorkers } from "@/components/app/WorkerInvites";
import { btnLight, Card, PageHeading, Pill } from "@/components/app/ui";
import { daysUntil, expiryOf, type Subcontractor } from "@/lib/data";
import { prequalOf } from "@/lib/sub-overview";
import { AttachField } from "@/components/app/Attachments";
import { fmtDate } from "@/lib/format";

/** One contractor in full: documents, prequalification, projects and approval. The list is the overview; this is where the work is done. */
export default function SubDetailPage() {
  const { id } = useParams<{ id: string }>();
  const s = useScope();
  const all = useStore();
  const [docFor, setDocFor] = useState<Subcontractor | null>(null);
  const x = all.subs.find((y) => y.id === id);
  const back = (
    <Link href="/dashboard/subcontractors" className="mb-3 inline-block text-xs font-semibold underline">
      Back to subcontractors
    </Link>
  );
  if (!all.ready) return null;
  if (!x)
    return (
      <>
        {back}
        <Card>
          <p className="p-5 text-sm">That subcontractor was not found.</p>
        </Card>
      </>
    );
  // what this builder adds for every subcontractor, which has to be supplied before approval
  const unmet = (y: Subcontractor) => subRequirementBlockers(requirementsFor(all.settings.requirements, "subcontractor"), y).length > 0;
  const lapsed = x.docs.some((d) => expiryOf(d.expires, 0) === "expired");
  const workers = s.workers.filter((w) => w.company === x.id);
  const crew = workers.length;
  const prequal = prequalOf(x);
  const prequalDone = prequal.filter((q) => q.done).length;
  const ready = prequalDone === prequal.length;
  return (
    <>
      {back}
      <PageHeading title="Subcontractor" sub="Documents, prequalification, projects, approval and their workers." />
      <div className="max-w-3xl">
              <Card>
                <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                  <div className="min-w-0">
                    <h2 className="truncate font-display text-lg font-extrabold tracking-tight">
                      {x.name}
                    </h2>
                    <p className="truncate text-xs text-ink-soft">
                      {x.trade} · {x.contact} · {x.email || x.phone || "no contact"} · {crew}{" "}
                      worker{crew === 1 ? "" : "s"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5">
                  {(() => { const pp = passportFor(x, s.workers.filter((w) => w.company === x.id), s.settings.warnDays); return <Pill tone={pp.level === "ready" ? "green" : pp.level === "nearly" ? "amber" : "red"}>Passport {pp.score}%</Pill>; })()}
                  <Pill tone={x.approved && !lapsed ? "ok" : "owed"}>
                    {lapsed
                      ? "Paperwork lapsed"
                      : x.approved
                        ? "Approved"
                        : "Pending"}
                  </Pill>
                  </div>
                </div>
                <ul>
                  {x.docs.length === 0 && (
                    <li className="px-5 py-4 text-sm text-ink-soft">
                      No documents on file.
                    </li>
                  )}
                  {x.docs.map((d) => {
                    const e = expiryOf(d.expires, s.settings.warnDays);
                    return (
                      <li
                        key={d.id}
                        className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line px-5 py-3 last:border-0"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">
                            {d.kind}
                          </span>
                          <span className="block text-xs text-ink-soft">
                            {d.expires
                              ? `Expires ${fmtDate(d.expires)}`
                              : "No expiry"}
                          </span>
                        </span>
                        <Pill
                          tone={
                            e === "expired"
                              ? "solid"
                              : e === "soon"
                                ? "owed"
                                : "ok"
                          }
                        >
                          {e === "expired"
                            ? `Expired ${-daysUntil(d.expires as string)}d ago`
                            : e === "soon"
                              ? `${daysUntil(d.expires as string)} days`
                              : "Current"}
                        </Pill>
                        <button
                          type="button"
                          aria-label={`Remove ${d.kind}`}
                          onClick={() => s.removeDoc(x.id, d.id)}
                          className="text-ink-soft hover:text-ink"
                        >
                          <Icon name="close" className="h-4 w-4" />
                        </button>
                        <div className="w-full">
                          <AttachField
                            files={d.files ?? []}
                            onChange={(files) => s.setDocFiles(x.id, d.id, files)}
                            label="Certificate"
                            compact
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
                <details className="group border-t border-line">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-3 text-sm font-semibold">
                    Prequalification
                    <span className="flex items-center gap-2">
                      <Pill tone={ready ? "ok" : "owed"}>
                        {prequalDone} of {prequal.length} checked
                      </Pill>
                      <span className="font-mono text-lg transition-transform group-open:rotate-45">
                        +
                      </span>
                    </span>
                  </summary>
                  <ul className="space-y-1.5 px-5 pb-4">
                    {prequal.map((q) => (
                      <li key={q.id}>
                        <label className="flex cursor-pointer items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={q.done}
                            onChange={(e) =>
                              s.setPrequal(x.id, q.id, e.target.checked)
                            }
                            className="mt-1 accent-[var(--ink)]"
                          />
                          {q.text}
                        </label>
                      </li>
                    ))}
                  </ul>
                </details>
                <div className="flex flex-wrap items-center gap-2 border-t border-line px-5 py-3 text-xs">
                  <label className="flex items-center gap-2 font-semibold">
                    Invite to project
                    <Select
                      value=""
                      onChange={(e) => {
                        if (!e.target.value) return;
                        const full = subCapReason(all, [e.target.value], x.id);
                        if (full) window.alert(full);
                        else all.inviteSub(x.id, e.target.value);
                      }}
                      className="rounded-lg border border-line bg-bg px-2 py-1.5 text-xs font-normal"
                    >
                      <option value="">Choose…</option>
                      {all.projects
                        .filter((pr) => !x.projects.includes(pr.id) && !pr.closedAt)
                        .map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.name}
                          </option>
                        ))}
                    </Select>
                  </label>
                  {!x.claimed && <Pill>Not signed up yet</Pill>}
                  {all.invites
                    .filter((i) => i.subId === x.id && i.status === "Declined")
                    .map((i) => (
                      <Pill key={i.id} tone="owed">
                        Declined{" "}
                        {all.projects.find((pr) => pr.id === i.projectId)?.name}
                      </Pill>
                    ))}
                </div>
                {(x.projects.length > 0 ||
                  all.invites.some(
                    (i) =>
                      i.subId === x.id &&
                      (i.status === "Pending" || i.status === "Finished"),
                  )) && (
                  <ul className="flex flex-wrap gap-2 border-t border-line px-5 py-3 text-xs">
                    {x.projects.map((pid) => {
                      const name = all.projects.find((pr) => pr.id === pid)?.name;
                      const asked = all.invites.find(
                        (i) =>
                          i.subId === x.id &&
                          i.projectId === pid &&
                          i.status === "Accepted" &&
                          i.finishRequested,
                      );
                      return (
                        <li
                          key={pid}
                          className={`inline-flex items-center gap-1.5 rounded-full py-1 pl-3 pr-1.5 font-semibold ${asked ? "bg-accent/25" : "bg-tint"}`}
                        >
                          {asked ? `${name}: says work is complete` : `On ${name}`}
                          <button
                            type="button"
                            aria-label={`Mark ${x.name} finished on ${name}`}
                            title="Work is complete. Release them from this project"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Mark ${x.name} as finished on ${name}? Their crew come off the project and are signed off site. Everything they signed stays on record.`,
                                )
                              )
                                all.finishSubOnProject(x.id, pid);
                            }}
                            className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-line"
                          >
                            <Icon name="check" className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${x.name} from ${name}`}
                            title="Remove from this project"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove ${x.name} from ${name}? Their crew are taken off the project and signed off site. Signed SWMS and inductions stay on record.`,
                                )
                              )
                                all.removeSubFromProject(x.id, pid);
                            }}
                            className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-line"
                          >
                            <Icon name="close" className="h-3 w-3" />
                          </button>
                        </li>
                      );
                    })}
                    {all.invites
                      .filter((i) => i.subId === x.id && i.status === "Finished")
                      .map((i) => (
                        <li
                          key={i.id}
                          className="inline-flex items-center rounded-full border border-line px-3 py-1 text-ink-soft"
                        >
                          Finished {all.projects.find((pr) => pr.id === i.projectId)?.name}
                          {i.finishedAt && ` · ${fmtDate(i.finishedAt)}`}
                        </li>
                      ))}
                    {all.invites
                      .filter((i) => i.subId === x.id && i.status === "Pending")
                      .map((i) => {
                        const name = all.projects.find(
                          (pr) => pr.id === i.projectId,
                        )?.name;
                        return (
                          <li
                            key={i.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-ink-soft py-1 pl-3 pr-1.5 font-semibold text-ink-soft"
                          >
                            Invited to {name}
                            <CopyInvite id={i.id} />
                            <button
                              type="button"
                              aria-label={`Cancel the invitation to ${name}`}
                              title="Cancel invitation"
                              onClick={() => all.cancelInvite(i.id)}
                              className="flex h-5 w-5 items-center justify-center rounded-full hover:bg-tint"
                            >
                              <Icon name="close" className="h-3 w-3" />
                            </button>
                          </li>
                        );
                      })}
                  </ul>
                )}
                {!x.approved && subRequirementBlockers(requirementsFor(all.settings.requirements, "subcontractor"), x).length > 0 && (
                  <ul className="space-y-1 border-t border-line bg-accent/15 px-5 py-3 text-sm font-medium">
                    {subRequirementBlockers(requirementsFor(all.settings.requirements, "subcontractor"), x).map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                )}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-bg px-5 py-3">
                  <button
                    type="button"
                    onClick={() => setDocFor(x)}
                    className={`${btnLight} !px-3 !py-1.5 text-xs`}
                  >
                    <Icon name="plus" className="h-3.5 w-3.5" /> Add document
                  </button>
                  <Link href={`/dashboard/people/new?sub=${x.id}`} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                    <Icon name="plus" className="h-3.5 w-3.5" /> Add worker
                  </Link>
                  <button
                    type="button"
                    disabled={!x.approved && (lapsed || !ready || unmet(x))}
                    title={
                      !x.approved && lapsed
                        ? "Renew the lapsed documents first"
                        : !x.approved && !ready
                          ? "Complete the prequalification checks first"
                          : !x.approved && unmet(x)
                            ? "Supply what is listed above first"
                            : ""
                    }
                    onClick={() => s.setApproved(x.id, !x.approved)}
                    className="text-xs font-semibold underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-40"
                  >
                    {x.approved ? "Withdraw approval" : "Approve for site"}
                  </button>
                </div>
              </Card>
              <section className="mt-6 space-y-3" aria-labelledby="sub-workers">
                <div className="flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <h2 id="sub-workers" className="font-display text-lg font-extrabold tracking-tight">
                      Their workers ({crew})
                    </h2>
                    <p className="text-xs text-ink-soft">Everyone {x.name} has on the books, on every project.</p>
                  </div>
                  <Link href={`/dashboard/people?sub=${x.id}`} className="text-xs font-semibold underline">
                    Open in Personnel
                  </Link>
                </div>
                <WorkerLogin workerId={x.id} email={x.email} role="Subcontractor" />
                <InvitedWorkers company={x.id} />
                <WorkerDirectory workers={workers} showCompany={false} emptyBody="Add their workers with the Add worker button above." />
              </section>
      </div>
      {docFor && <DocForm name={docFor.name} onClose={() => setDocFor(null)} onSave={(d) => s.addDoc(docFor.id, d)} />}
    </>
  );
}
