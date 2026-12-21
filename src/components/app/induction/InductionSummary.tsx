"use client";

import Link from "next/link";
import { useStore } from "@/components/app/DemoStore";
import { Pill } from "@/components/app/ui";
import { hasUnpublishedChanges, latestVersion } from "@/lib/induction";
import { canBuildInductions } from "@/lib/roles";
import { WorkerLink } from "./WorkerLink";

/** What a site's induction is now, a way to build it, and the link and QR code workers use. The topics are the published slides. */
export function InductionSummary({ projectId }: { projectId: string }) {
  const s = useStore();
  const project = s.projects.find((p) => p.id === projectId);
  const si = s.siteInductions?.find((x) => x.projectId === projectId);
  if (!project) return null;
  const live = si ? latestVersion(si) : undefined;
  const content = live?.content ?? si?.draft;
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="font-mono text-[11px] uppercase tracking-widest text-ink-soft">Induction content</p>
        <Link href={`/dashboard/inductions/${projectId}`} className="text-xs font-semibold underline">
          {canBuildInductions(s) ? "Build or edit" : "View"}
        </Link>
      </div>
      {si && (
        <p className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
          {live ? <Pill tone="ok">Version {live.version} live</Pill> : <Pill tone="owed">Not published</Pill>}
          {live && hasUnpublishedChanges(si) && <Pill tone="owed">Draft has changes</Pill>}
          <span>
            {content?.slides.length ?? 0} slides, {content?.questions.length ?? 0} questions
            {content?.validMonths ? `, valid ${content.validMonths} months` : ""}
          </span>
        </p>
      )}
      <ol className="space-y-1.5 text-sm">
        {project.inductionTopics.map((t, i) => (
          <li key={`${i}-${t}`} className="flex items-start gap-2">
            <span className="w-5 shrink-0 font-mono text-xs text-ink-soft">{i + 1}</span>
            <span className="flex-1">{t}</span>
          </li>
        ))}
      </ol>
      {live && <WorkerLink projectId={projectId} siteName={project.name} />}
    </div>
  );
}
