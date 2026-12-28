"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useStore } from "@/components/app/DemoStore";
import { SignatureCapture } from "@/components/app/SignatureCapture";
import { SignatureView } from "@/components/app/SignaturePad";
import { Card, CardHead, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { fmtDate } from "@/lib/format";

/** A worker reads a safe work method statement on their phone and signs it. */
export default function SignSwms() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  const me = s.workers.find((w) => w.id === s.settings.workerId);
  const x = s.swms.find((w) => w.id === id);
  const back = (
    <Link href="/me" className="inline-block text-xs font-semibold underline">
      Back to my profile
    </Link>
  );

  if (!me || !x || x.status !== "Active" || !x.required.includes(me.id))
    return (
      <Card>
        <EmptyState title="This SWMS is not waiting for you." body="Ask your supervisor if you should be on it." />
        <p className="px-5 pb-5 text-center">{back}</p>
      </Card>
    );

  const done = x.signed.includes(me.id);
  const sig = (x.signatures ?? []).find((g) => g.workerId === me.id && g.version === x.version);

  return (
    <div className="space-y-6">
      {back}
      <PageHeading title={x.title} sub={`${s.projects.find((p) => p.id === x.projectId)?.name ?? "Project"} · version ${x.version}${x.supervisor ? ` · supervisor ${x.supervisor}` : ""}`} />

      <Card>
        <CardHead title="Steps, hazards and controls" />
        <ol className="divide-y divide-line">
          {x.steps.map((step, i) => (
            <li key={step.id} className="space-y-1 px-5 py-4 text-sm">
              <p className="font-semibold">
                {i + 1}. {step.task}
              </p>
              <p>
                <span className="text-ink-soft">Hazard: </span>
                {step.hazard}
              </p>
              <p className="whitespace-pre-wrap">
                <span className="text-ink-soft">Controls: </span>
                {step.controls}
              </p>
            </li>
          ))}
        </ol>
      </Card>

      <Card>
        <CardHead
          title="Your signature"
          sub="Signing confirms you have read this and will work to it."
          right={done ? <Pill tone="ok">Signed</Pill> : <Pill tone="owed">To sign</Pill>}
        />
        <div className="p-5">
          {done ? (
            <div className="space-y-3">
              {sig?.path && <SignatureView path={sig.path} className="h-20 w-auto text-ink" />}
              {sig && (
                <p className="text-sm text-ink-soft">
                  Signed {fmtDate(sig.at.slice(0, 10))} {sig.at.slice(11)}.
                </p>
              )}
              {back}
            </div>
          ) : (
            <SignatureCapture name={me.name} signerKey={me.id} saveLabel="Sign this SWMS" onSign={(path) => s.signSwms(x.id, me.id, path)} />
          )}
        </div>
      </Card>
    </div>
  );
}
