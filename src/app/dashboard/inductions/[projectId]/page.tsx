"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useStore } from "@/components/app/DemoStore";
import { InductionBuilder } from "@/components/app/induction/InductionBuilder";
import { PageHeading } from "@/components/app/ui";

export default function BuildInductionPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const s = useStore();
  const name = s.projects.find((p) => p.id === projectId)?.name;
  return (
    <>
      <Link href="/dashboard/inductions" className="mb-3 inline-block text-xs font-semibold underline">
        Back to inductions
      </Link>
      <PageHeading title={name ? `${name} induction` : "Induction"} sub="Build what a worker goes through before they can sign on to this site. Keep it as a draft, preview it, then publish it." />
      {/* the builder copies the draft into its own state, so it waits until the saved data has been read, not the demo data shown before that */}
      {s.ready && <InductionBuilder key={projectId} projectId={projectId} />}
    </>
  );
}
