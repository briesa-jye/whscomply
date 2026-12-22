"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope, useStore } from "@/components/app/DemoStore";
import { SubForm } from "@/components/app/forms";
import { btnDark, Card, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { passportFor } from "@/lib/passport";
import { subOverview } from "@/lib/sub-overview";

const SHOWN = 3;

/** The overview: each contractor with how they stand and where they work. Everything else is on the contractor's own page. */
export default function SubsPage() {
  const s = useScope();
  const all = useStore();
  const [adding, setAdding] = useState(false);

  return (
    <>
      <PageHeading
        title="Subcontractors"
        sub="Prequalify before they start and keep their insurances and licences current. Only approved subcontractors should be on site. Open one to see their documents and projects."
        actions={
          <button type="button" onClick={() => setAdding(true)} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> Add subcontractor
          </button>
        }
      />
      {s.subsIn.length === 0 ? (
        <Card>
          <EmptyState title="No subcontractors on this project." />
        </Card>
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {s.subsIn.map((x) => {
              const o = subOverview(x, s.settings.warnDays);
              const crew = s.workers.filter((w) => w.company === x.id);
              const pp = passportFor(x, crew, s.settings.warnDays);
              const names = x.projects.map((pid) => all.projects.find((p) => p.id === pid)?.name).filter((n): n is string => !!n);
              const invitedTo = all.invites.filter((i) => i.subId === x.id && i.status === "Pending").map((i) => all.projects.find((p) => p.id === i.projectId)?.name).filter((n): n is string => !!n);
              return (
                <li key={x.id}>
                  <Link href={`/dashboard/subcontractors/${x.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 px-5 py-4 hover:bg-tint/40 focus-visible:bg-tint/40">
                    <span className="min-w-0 flex-1 basis-64">
                      <span className="block truncate font-display text-base font-extrabold tracking-tight">{x.name}</span>
                      <span className="block truncate text-xs text-ink-soft">
                        {x.trade} · {x.contact}
                        {(x.email || x.phone) && ` · ${x.email || x.phone}`}
                      </span>
                      <span className={`mt-1 block text-xs ${o.level === "lapsed" ? "font-semibold" : "text-ink-soft"}`}>{o.summary}</span>
                    </span>
                    <span className="flex flex-wrap items-center gap-1.5 text-xs">
                      <Pill tone={o.level === "approved" ? "ok" : "owed"}>{o.label}</Pill>
                      <Pill tone={pp.level === "ready" ? "green" : pp.level === "nearly" ? "amber" : "red"}>Passport {pp.score}%</Pill>
                      <Pill tone="neutral">
                        {crew.length} {crew.length === 1 ? "worker" : "workers"}
                      </Pill>
                      {!x.claimed && <Pill>Not signed up yet</Pill>}
                    </span>
                    <span className="flex basis-full flex-wrap items-center gap-1.5 text-xs sm:basis-72">
                      {names.length === 0 && invitedTo.length === 0 && <span className="text-ink-soft">Not on any project</span>}
                      {names.slice(0, SHOWN).map((n) => (
                        <span key={n} className="rounded-full bg-tint px-2.5 py-1 font-semibold">
                          {n}
                        </span>
                      ))}
                      {names.length > SHOWN && <span className="text-ink-soft">+{names.length - SHOWN} more</span>}
                      {invitedTo.map((n) => (
                        <span key={n} className="rounded-full border border-dashed border-ink-soft px-2.5 py-1 font-semibold text-ink-soft">
                          Invited to {n}
                        </span>
                      ))}
                    </span>
                    <Icon name="arrow" className="hidden h-4 w-4 shrink-0 text-ink-soft sm:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
      {adding && <SubForm onClose={() => setAdding(false)} />}
    </>
  );
}
