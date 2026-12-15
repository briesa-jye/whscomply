"use client";

import { ADMIN_ONLY_PROJECTS, canCreateProjects } from "@/lib/roles";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { scopeOf, useStore } from "@/components/app/DemoStore";
import { projectSummary } from "@/components/app/projectSummary";
import { attentionOfScope } from "@/components/app/useAttention";
import {
  btnDark,
  Card,
  EmptyState,
  PageHeading,
  Pill,
  Stat,
} from "@/components/app/ui";
import { daysUntil, type Project } from "@/lib/data";
import { fmtDate } from "@/lib/format";

const FILTERS = [
  "Active",
  "Starting",
  "Live",
  "Handover",
  "Complete",
  "Archived",
] as const;
type Filter = (typeof FILTERS)[number];

/** Grid used by the header and every row, so the columns line up. */
const COLS =
  "md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1.1fr)_5.5rem_6rem_minmax(0,1.6fr)]";

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

export default function ProjectsPage() {
  const s = useStore();
  const [q, setQ] = useState("");
  const [f, setF] = useState<Filter>("Active");

  // each project worked out on its own, so the list reads the same whichever one the top bar has picked
  const rows = useMemo(
    () =>
      s.projects.map((p) => {
        const sc = scopeOf(s, p.id);
        const sum = projectSummary(sc, p);
        const attention = s.ready ? attentionOfScope(sc) : [];
        return { p, sum, attention };
      }),
    [s],
  );

  const active = rows.filter((r) => !r.p.closedAt);
  const inFilter = (p: Project) =>
    f === "Archived"
      ? !!p.closedAt
      : !p.closedAt && (f === "Active" || p.status === f);

  const counts = Object.fromEntries(
    FILTERS.map((x) => [
      x,
      rows.filter((r) =>
        x === "Archived"
          ? !!r.p.closedAt
          : !r.p.closedAt && (x === "Active" || r.p.status === x),
      ).length,
    ]),
  ) as Record<Filter, number>;

  const list = rows
    .filter(
      (r) =>
        inFilter(r.p) &&
        `${r.p.name} ${r.p.address} ${r.p.client} ${r.p.manager} ${r.p.stage}`
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort(
      (a, b) =>
        b.attention.length - a.attention.length ||
        a.p.name.localeCompare(b.p.name),
    );

  const onSite = active.reduce(
    (n, r) => n + r.sum.crewOnSite + r.sum.visitorsOn,
    0,
  );
  // an item that belongs to several projects (a subcontractor's insurance) counts once
  const toDo = new Set(active.flatMap((r) => r.attention.map((a) => a.id))).size;
  const overdue = active.reduce((n, r) => n + r.sum.overdueActions, 0);
  const needing = active.filter((r) => r.attention.length > 0).length;

  return (
    <>
      <PageHeading
        title="Projects"
        sub="Every project at a glance. Open one for its own dashboard, site access and details."
        actions={
          canCreateProjects(s) ? (
            <Link href="/dashboard/projects/new" className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> New project
            </Link>
          ) : undefined
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 max-lg:hidden sm:gap-4 lg:grid-cols-4">
        <Stat
          label="Active projects"
          value={String(active.length)}
          note={`${active.filter((r) => r.p.status === "Live").length} live`}
        />
        <Stat
          label="On site now"
          value={String(onSite)}
          note="workers and visitors, all projects"
        />
        <Stat
          label="Items needing attention"
          value={String(toDo)}
          note={
            needing
              ? `across ${plural(needing, "project")}`
              : "every project is clear"
          }
          tone={toDo ? "owed" : undefined}
        />
        <Stat
          label="Overdue actions"
          value={String(overdue)}
          note={overdue ? "needs chasing" : "none overdue"}
          tone={overdue ? "owed" : undefined}
        />
      </div>

      <Card>
        <div className="space-y-3 border-b border-line p-3">
          <label className="flex min-w-[12rem] items-center gap-2 rounded-full bg-bg px-3 py-2 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" className="h-4 w-4" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search projects"
              aria-label="Search projects"
              className="w-full bg-transparent text-ink outline-none placeholder:text-ink-soft"
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => setF(o)}
                aria-pressed={f === o}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${f === o ? "bg-ink text-bg" : "border border-line bg-surface hover:bg-tint"}`}
              >
                {o} <span className="opacity-70">{counts[o]}</span>
              </button>
            ))}
          </div>
        </div>

        {list.length === 0 ? (
          <EmptyState
            title={
              s.projects.length === 0
                ? "No projects yet."
                : f === "Archived"
                  ? "No archived projects."
                  : "No projects match."
            }
            body={
              s.projects.length === 0
                ? canCreateProjects(s)
                  ? "Create one to start recording SWMS, inductions and inspections."
                  : ADMIN_ONLY_PROJECTS
                : undefined
            }
          />
        ) : (
          <>
            <div
              className={`hidden items-center gap-4 border-b border-line bg-tint/60 px-5 py-2 md:grid ${COLS}`}
            >
              {["Project", "Client and stage", "Manager", "Status", "On site", "Needs attention"].map(
                (h) => (
                  <span
                    key={h}
                    className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft"
                  >
                    {h}
                  </span>
                ),
              )}
            </div>
            <ul>
              {list.map(({ p, sum, attention }) => {
                const day = daysUntil(p.start);
                const bits = [
                  sum.unsigned > 0 && `${sum.unsigned} unsigned`,
                  sum.overdueActions > 0 && `${sum.overdueActions} overdue`,
                  sum.lapsed > 0 && `${sum.lapsed} expired ticket${sum.lapsed === 1 ? "" : "s"}`,
                ].filter(Boolean);
                return (
                  <li key={p.id}>
                    <Link
                      href={`/dashboard/projects/${p.id}`}
                      className={`grid items-center gap-x-4 gap-y-1 max-md:grid-cols-[minmax(0,1fr)_auto] max-md:px-4 border-b border-line px-5 py-3 text-sm last:border-0 hover:bg-tint/60 ${COLS} ${attention.length > 0 && !p.closedAt ? "shadow-[inset_3px_0_0_var(--accent)]" : ""}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {p.name}
                        </span>
                        <span className="block truncate text-xs text-ink-soft">
                          {p.address}
                        </span>
                      </span>
                      <span className="min-w-0 text-xs text-ink-soft max-md:hidden md:text-sm md:text-ink">
                        <span className="block truncate">{p.client}</span>
                        <span className="block truncate text-xs text-ink-soft">
                          {p.stage}
                        </span>
                      </span>
                      <span className="min-w-0 truncate text-xs text-ink-soft max-md:hidden md:text-sm md:text-ink">
                        {p.manager}
                      </span>
                      <span className="justify-self-start">
                        <Pill
                          tone={
                            p.closedAt
                              ? "neutral"
                              : p.status === "Live"
                                ? "owed"
                                : "neutral"
                          }
                        >
                          {p.closedAt ? "Archived" : p.status}
                        </Pill>
                      </span>
                      <span className="text-xs max-md:hidden md:text-sm">
                        {p.closedAt ? (
                          <span className="text-ink-soft">
                            to {fmtDate(p.closedAt)}
                          </span>
                        ) : (
                          <>
                            <span className="font-semibold tabular-nums">
                              {sum.crewOnSite + sum.visitorsOn}
                            </span>
                            <span className="block text-xs text-ink-soft">
                              {day > 0 ? `starts in ${day}d` : `day ${-day}`}
                            </span>
                          </>
                        )}
                      </span>
                      <span className="min-w-0">
                        {p.closedAt ? (
                          <span className="text-xs text-ink-soft">
                            Read-only history
                          </span>
                        ) : attention.length === 0 ? (
                          <Pill tone="ok">All clear</Pill>
                        ) : (
                          <>
                            <Pill tone="owed">{attention.length} to do</Pill>
                            {bits.length > 0 && (
                              <span className="mt-1 block truncate text-xs text-ink-soft">
                                {bits.join(" · ")}
                              </span>
                            )}
                          </>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Card>

    </>
  );
}
