"use client";

import Link from "next/link";
import { useState } from "react";
import { TicketForm } from "@/components/app/forms";
import { InvitedWorkers } from "@/components/app/WorkerInvites";
import { ExpiryPill } from "@/components/portal/ExpiryPill";
import { usePortal } from "@/components/portal/usePortal";
import { btnDark, btnLight, Card, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { onboardingState } from "@/lib/worker-onboarding";

export default function PortalCrew() {
  const p = usePortal();
  const [ticketFor, setTicketFor] = useState<string | null>(null);
  const forWorker = p.crew.find((w) => w.id === ticketFor);

  return (
    <>
      <PageHeading
        title="My crew"
        sub="Your workers, their tickets, and which sites they are approved for and inducted to. Request site access for each worker; the builder approves it."
        actions={
          <Link href={p.cloud ? "/portal/crew/new?manual=1" : "/portal/crew/new"} className={btnDark}>
            {p.cloud ? "Add a worker" : "Invite a worker"}
          </Link>
        }
      />

      <div className="mb-6 empty:hidden">
        {!p.cloud && <InvitedWorkers company={p.subId} />}
      </div>

      {p.crew.length ? (
        <div className="grid gap-6 md:grid-cols-2">
          {p.crew.map((w) => (
            <Card key={w.id}>
              <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-extrabold tracking-tight">
                    {w.name}
                  </h2>
                  <p className="text-xs text-ink-soft">
                    {w.role}
                    {w.phone && ` · ${w.phone}`}
                  </p>
                  {onboardingState(w) === "waiting" && (
                    <p className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                      <Pill tone="owed">Onboarding needed</Pill>
                      <Link href={`/portal/crew/${w.id}/onboarding`} className="font-semibold underline">
                        Open onboarding
                      </Link>
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setTicketFor(w.id)}
                  className={btnLight}
                >
                  Add ticket
                </button>
              </div>
              {w.tickets.length ? (
                <ul className="divide-y divide-line">
                  {w.tickets.map((t) => (
                    <li
                      key={t.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold">{t.kind}</span>
                        <span className="block text-xs text-ink-soft">
                          {t.classes?.length ? `Class ${t.classes.join(", ")} · ` : ""}
                          {t.number}
                        </span>
                      </span>
                      <ExpiryPill expires={t.expires} warn={p.warn} />
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="px-5 py-4 text-sm text-ink-soft">
                  No tickets on file. Open their onboarding to add the white card and licences.
                </p>
              )}
              <ul className="divide-y divide-line border-t border-line bg-tint/50">
                {p.myProjects.length === 0 && (
                  <li className="px-5 py-3 text-xs text-ink-soft">
                    Accept a project invitation to request site access.
                  </li>
                )}
                {p.myProjects.map((pr) => {
                  const allocated = w.projects.includes(pr.id);
                  const req = p.siteRequests
                    .filter((r) => r.workerId === w.id && r.projectId === pr.id)
                    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt))[0];
                  return (
                    <li
                      key={pr.id}
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-2.5"
                    >
                      <span className="min-w-0 flex-1 text-xs text-ink-soft">
                        {pr.name}
                        {!allocated && req?.status === "Declined" && req.note && (
                          <span className="block">Declined: {req.note}</span>
                        )}
                      </span>
                      {allocated ? (
                        w.inducted.includes(pr.id) ? (
                          <Pill tone="ok">Inducted</Pill>
                        ) : (
                          <Pill tone="owed">Approved, not inducted</Pill>
                        )
                      ) : req?.status === "Pending" ? (
                        <>
                          <Pill tone="neutral">Waiting for the builder</Pill>
                          <button
                            type="button"
                            onClick={() => p.cancelSiteRequest(req.id)}
                            className="text-xs font-semibold underline"
                          >
                            Withdraw
                          </button>
                        </>
                      ) : (
                        <>
                          {req?.status === "Declined" && (
                            <Pill tone="owed">Declined</Pill>
                          )}
                          <button
                            type="button"
                            onClick={() => p.requestSiteAccess(w.id, pr.id)}
                            className={`${btnLight} !px-3 !py-1 text-xs`}
                          >
                            {req?.status === "Declined"
                              ? "Ask again"
                              : "Request site access"}
                          </button>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <EmptyState
            title="No workers yet"
            body="Add the people who will work on site, with their white card and licences."
          />
        </Card>
      )}

      {forWorker && (
        <TicketForm
          name={forWorker.name}
          onClose={() => setTicketFor(null)}
          onSave={(t) => p.addTicket(forWorker.id, t)}
        />
      )}
    </>
  );
}
