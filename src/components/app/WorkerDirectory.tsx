"use client";

import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { Avatar, Card, Chips, EmptyState, Pill } from "@/components/app/ui";
import type { Worker } from "@/lib/data";
import { filterPersonnel, PERSONNEL_STATUSES, ticketHealth, type PersonnelStatus, type PersonnelView } from "@/lib/personnel";
import { onboardingState } from "@/lib/worker-onboarding";

/**
 * A list of workers, each opening their profile. Used by Personnel and by a subcontractor's own page, so the two
 * never differ. `top` sits above the search, for the choice of whose workers to show.
 */
export function WorkerDirectory({
  workers,
  view = "all",
  sub = "",
  showCompany = true,
  top,
  emptyBody,
}: {
  workers: Worker[];
  view?: PersonnelView;
  sub?: string;
  /** show each worker's employer, or (on that employer's own page) the projects they are on */
  showCompany?: boolean;
  top?: ReactNode;
  emptyBody: string;
}) {
  const s = useScope();
  const [f, setF] = useState<PersonnelStatus>("All");
  const [q, setQ] = useState("");

  const onSiteIds = useMemo(() => new Set(s.projects.flatMap((p) => p.onSite)), [s.projects]);
  const companyName = (id: string) => (id === "own" ? s.settings.company.name : (s.subs.find((x) => x.id === id)?.name ?? "Unknown"));
  const projectNames = (w: Worker) => w.projects.map((id) => s.projects.find((p) => p.id === id)?.name).filter(Boolean).join(", ");
  const list = filterPersonnel(workers, { view, sub, q, status: f, onSite: onSiteIds, warnDays: s.settings.warnDays, companyName });

  return (
    <>
      <Card>
        {top}
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
          <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-full bg-bg px-3 py-2 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" className="h-4 w-4" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder={showCompany ? "Search name, trade or company" : "Search name or trade"}
              aria-label="Search workers"
              className="w-full bg-transparent text-ink outline-none placeholder:text-ink-soft"
            />
          </label>
          <Chips value={f} options={PERSONNEL_STATUSES} onChange={setF} label="Status" />
        </div>

        {list.length === 0 ? (
          <EmptyState title="No workers match." body={emptyBody} />
        ) : (
          <ul>
            {list.map((w, i) => {
              const h = ticketHealth(w, s.settings.warnDays);
              return (
                <li key={w.id} className="border-b border-line last:border-0">
                  <Link
                    href={`/dashboard/people/${w.id}`}
                    className="grid w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-tint/60 md:grid-cols-[1.6fr_1.2fr_1fr_auto]"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Avatar
                        initials={w.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                        tone={(i % 3) as 0 | 1 | 2}
                      />
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {w.name}
                        </span>
                        <span className="block truncate text-xs text-ink-soft">
                          {w.role}
                        </span>
                      </span>
                    </span>
                    <span className="truncate text-sm text-ink-soft">
                      {showCompany ? companyName(w.company) : projectNames(w) || "No project yet"}
                    </span>
                    <span className="flex flex-wrap gap-1.5">
                      {onSiteIds.has(w.id) && (
                        <Pill tone="neutral">On site</Pill>
                      )}
                      {onboardingState(w) === "waiting" && <Pill tone="owed">Onboarding needed</Pill>}
                      <Pill tone={h === "ok" ? "ok" : "owed"}>
                        {h === "expired"
                          ? "Ticket expired"
                          : h === "soon"
                            ? "Expiring"
                            : "Valid"}
                      </Pill>
                    </span>
                    <Icon name="arrow" className="h-4 w-4 justify-self-end text-ink-soft" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
