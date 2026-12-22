"use client";

import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useStore } from "@/components/app/DemoStore";
import { InductionPlayer, type PlayerResult } from "@/components/app/induction/InductionPlayer";
import { btnDark, btnLight, Card, CardHead } from "@/components/app/ui";
import { todayISO } from "@/lib/format";
import { latestVersion, workerInductionState } from "@/lib/induction";
import { canInductSelf } from "@/lib/roles";

/** A worker does a site's induction on their own phone, from the link or QR code. They read every slide, answer any questions, and sign by typing their name. */
export default function WorkerInductionPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const asked = useSearchParams().get("w");
  const s = useStore();
  const [picked, setPicked] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [refused, setRefused] = useState(false);

  if (!s.ready) return null;
  const project = s.projects.find((p) => p.id === projectId);
  const live = latestVersion(s.siteInductions?.find((x) => x.projectId === projectId) ?? { versions: [] });
  if (!project || !live) return <Card><p className="p-5 text-sm">This site&apos;s induction is not available yet. Ask the site manager.</p></Card>;
  if (s.settings.account === "subcontractor") return <Card><p className="p-5 text-sm">Each worker does their own induction on their own phone. Send them this link.</p></Card>;

  // a worker signed in as themselves, a link sent to one person, or a name chosen on a shared device at the gate
  const id = s.settings.account === "worker" ? s.settings.workerId : (picked ?? asked);
  const worker = id ? s.workers.find((w) => w.id === id && w.projects.includes(projectId)) : undefined;
  const today = todayISO();

  if (!worker) {
    const here = s.workers.filter((w) => w.projects.includes(projectId));
    return (
      <Card>
        <CardHead title={`${project.name} induction`} sub="Choose your name to start." />
        {here.length === 0 ? (
          <p className="p-5 text-sm">No workers are allocated to this site yet. Ask the site manager.</p>
        ) : (
          <ul className="divide-y divide-line">
            {here.map((w) => (
              <li key={w.id}>
                <button type="button" onClick={() => setPicked(w.id)} className="flex w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm hover:bg-tint/50">
                  <span className="font-semibold">{w.name}</span>
                  <span className="text-xs text-ink-soft">{w.inducted.includes(projectId) ? "Inducted" : workerInductionState(s, w.id, projectId, today) === "none" ? "Not inducted yet" : "To redo"}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    );
  }

  function done(r: PlayerResult) {
    if (!worker) return;
    const ok = s.recordInduction({
      projectId,
      workerId: worker.id,
      by: worker.name,
      signedAs: r.signedAs,
      mode: "self",
      ...(live?.content.questions.length ? { score: r.percent } : {}),
      ...(Object.keys(r.detailAnswers).length ? { detailAnswers: r.detailAnswers } : {}),
    });
    setSaved(ok);
    setRefused(!ok);
  }

  if (saved)
    return (
      <Card>
        <CardHead title="You are inducted" />
        <div className="space-y-3 p-5 text-sm">
          <p>
            {worker.name}, you have completed the {project.name} induction. You can sign on at the gate once your tickets are current.
          </p>
          {s.settings.account === "worker" && (
            <Link href="/me" className={btnDark}>
              Back to my profile
            </Link>
          )}
        </div>
      </Card>
    );

  if (worker.inducted.includes(projectId) && !refused)
    return (
      <Card>
        <CardHead title={`${project.name} induction`} />
        <div className="space-y-3 p-5 text-sm">
          <p>{worker.name}, you are already inducted to this site. You do not need to do it again.</p>
          {s.settings.account !== "worker" && (
            <button type="button" onClick={() => setPicked("")} className={btnLight}>
              Someone else
            </button>
          )}
        </div>
      </Card>
    );

  if (!canInductSelf(s, worker.id)) return <Card><p className="p-5 text-sm">You can only do your own induction.</p></Card>;

  return (
    <div className="space-y-3">
      {refused && <p role="alert" className="text-sm font-semibold text-red-700">That induction could not be recorded.</p>}
      <p className="text-sm text-ink-soft">
        {project.name} induction for <strong>{worker.name}</strong>
      </p>
      <InductionPlayer content={live.content} workerName={worker.name} builderName={s.settings.company.name} doneLabel="Sign and finish" onDone={done} />
    </div>
  );
}
