"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/components/app/DemoStore";
import { InductionPlayer, type PlayerResult } from "@/components/app/induction/InductionPlayer";
import { btnDark, Card, PageHeading } from "@/components/app/ui";
import { me } from "@/lib/data";
import { latestVersion } from "@/lib/induction";
import { canDo } from "@/lib/roles";

/** A supervisor takes a worker through the site's induction, on a tablet at the gate or in the site office. The same slides and questions as on the worker's own phone. */
export default function SupervisedInductionPage() {
  const { projectId, workerId } = useParams<{ projectId: string; workerId: string }>();
  const s = useStore();
  const [result, setResult] = useState<"saved" | "refused" | null>(null);
  const project = s.projects.find((p) => p.id === projectId);
  const worker = s.workers.find((w) => w.id === workerId);
  const live = latestVersion(s.siteInductions?.find((x) => x.projectId === projectId) ?? { versions: [] });
  const back = (
    <Link href="/dashboard/inductions" className="mb-3 inline-block text-xs font-semibold underline">
      Back to inductions
    </Link>
  );

  if (!s.ready) return null;
  if (!project || !worker) return <>{back}<Card><p className="p-5 text-sm">That site or worker was not found.</p></Card></>;
  if (!canDo(s.members, "approve")) return <>{back}<Card><p className="p-5 text-sm">Only an Owner, Admin or Site manager can run an induction with a worker. The worker can do it on their own phone.</p></Card></>;
  if (!live) return <>{back}<Card><p className="p-5 text-sm">This site&apos;s induction is not published yet. Publish it first.</p></Card></>;

  function done(r: PlayerResult) {
    const ok = s.recordInduction({
      projectId,
      workerId,
      by: me.name,
      signedAs: r.signedAs,
      mode: "supervised",
      ...(live && live.content.questions.length ? { score: r.percent } : {}),
      ...(Object.keys(r.detailAnswers).length ? { detailAnswers: r.detailAnswers } : {}),
    });
    setResult(ok ? "saved" : "refused");
  }

  return (
    <>
      {back}
      <PageHeading title={`Induct ${worker.name}`} sub={`${project.name}, version ${live.version}. Sit with the worker, go through each slide, and have them type their own name at the end.`} />
      {result === "saved" ? (
        <Card>
          <div className="space-y-3 p-5 text-sm">
            <p className="font-semibold">{worker.name} is inducted to {project.name}.</p>
            <Link href="/dashboard/inductions" className={btnDark}>
              Back to inductions
            </Link>
          </div>
        </Card>
      ) : (
        <>
          {result === "refused" && <p role="alert" className="mb-3 text-sm font-semibold text-red-700">That induction could not be recorded.</p>}
          <InductionPlayer content={live.content} workerName={worker.name} builderName={s.settings.company.name} doneLabel="Sign and complete induction" onDone={done} />
        </>
      )}
    </>
  );
}
