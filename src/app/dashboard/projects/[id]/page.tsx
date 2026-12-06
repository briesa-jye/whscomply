"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { CloseProjectModal } from "@/components/app/CloseProjectModal";
import { ALL, useStore } from "@/components/app/DemoStore";
import { ProjectDashboard } from "@/components/app/ProjectDashboard";
import { ProjectDetails } from "@/components/app/ProjectDetails";
import { SiteAccess } from "@/components/app/SiteAccess";
import {
  btnDark,
  btnLight,
  Card,
  EmptyState,
  PageHeading,
  Pill,
  TabBar,
} from "@/components/app/ui";
import { daysUntil } from "@/lib/data";
import { fmtDate } from "@/lib/format";

const TABS = ["Dashboard", "Site access", "Details"] as const;
type Tab = (typeof TABS)[number];

export default function ProjectDetail() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  const [tab, setTab] = useState<Tab>("Dashboard");
  const [closing, setClosing] = useState(false);
  const p = s.projects.find((x) => x.id === id);

  if (!s.ready)
    return (
      <p className="py-10 text-center text-sm text-ink-soft">
        Loading project
      </p>
    );
  if (!p)
    return (
      <Card>
        <EmptyState
          title="This project was not found."
          body="It may have been removed."
        />
        <p className="px-5 pb-5 text-center text-sm">
          <Link href="/dashboard/projects" className="font-semibold underline">
            Back to projects
          </Link>
        </p>
      </Card>
    );

  const selected = s.projectId === p.id;
  const day = daysUntil(p.start);
  const sub = [
    p.address,
    p.client,
    p.stage,
    p.closedAt
      ? `closed ${fmtDate(p.closedAt)}`
      : day > 0
        ? `starts in ${day} day${day === 1 ? "" : "s"}`
        : `day ${-day}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <Link
        href="/dashboard/projects"
        className="mb-3 inline-block text-xs font-semibold underline"
      >
        All projects
      </Link>
      <PageHeading
        title={p.name}
        sub={sub}
        actions={
          <>
            <Pill
              tone={
                p.closedAt ? "neutral" : p.status === "Live" ? "owed" : "neutral"
              }
            >
              {p.closedAt ? "Archived" : p.status}
            </Pill>
            {p.closedAt ? (
              <button
                type="button"
                onClick={() => {
                  if (
                    window.confirm(
                      `Reopen ${p.name}? It returns to your active projects. Subcontractors stay marked as finished and need inviting again.`,
                    )
                  )
                    s.reopenProject(p.id);
                }}
                className={btnLight}
              >
                Reopen
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => s.setProject(selected ? ALL : p.id)}
                  className={selected ? btnDark : btnLight}
                >
                  {selected ? "Showing only this project" : "Work in this project"}
                </button>
                <button
                  type="button"
                  onClick={() => setClosing(true)}
                  className={btnLight}
                >
                  Close project
                </button>
              </>
            )}
          </>
        }
      />

      {p.closedAt && (
        <p className="mb-4 rounded-xl bg-tint px-4 py-3 text-sm">
          This project is closed and stored: read-only history.
          {p.closeNote && ` ${p.closeNote}`}
        </p>
      )}

      <TabBar value={tab} options={[...TABS]} onChange={setTab} label="Project" />

      {tab === "Dashboard" ? (
        <ProjectDashboard
          project={p}
          onTab={(t) => setTab(t)}
        />
      ) : tab === "Site access" ? (
        <SiteAccess project={p} readOnly={!!p.closedAt} />
      ) : (
        <ProjectDetails project={p} readOnly={!!p.closedAt} />
      )}

      {closing && (
        <CloseProjectModal projectId={p.id} onClose={() => setClosing(false)} />
      )}
    </>
  );
}
