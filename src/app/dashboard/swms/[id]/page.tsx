"use client";

import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { StepForm, SwmsDetailsForm, SwmsReviewForm, WorkerForm, type StepDraft } from "@/components/app/forms";
import { SwmsSign } from "@/components/app/SwmsSign";
import { SignatureView } from "@/components/app/SignaturePad";
import { SwmsReviewPanel } from "@/components/app/ai-tools";
import {
  Avatar,
  btnDark,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  Pill,
  Progress,
  RiskPill,
} from "@/components/app/ui";
import { expiryOf, me, type SwmsStep } from "@/lib/data";
import { activationBlockers, advice, reviewOverdue, signatureOf } from "@/lib/swms";
import { fmtDate, todayISO } from "@/lib/format";

export default function SwmsDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const s = useStore();
  const [adding, setAdding] = useState(false);
  const [editStep, setEditStep] = useState<SwmsStep | null>(null);
  const [details, setDetails] = useState(false);
  const [newWorker, setNewWorker] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [signing, setSigning] = useState<string | null>(null);
  const x = s.swms.find((w) => w.id === id);

  if (!s.ready)
    return (
      <p className="py-10 text-center text-sm text-ink-soft">Loading SWMS</p>
    );
  if (!x)
    return (
      <Card>
        <EmptyState
          title="This SWMS was not found."
          action={
            <Link href="/dashboard/swms" className={btnDark}>
              Back to SWMS
            </Link>
          }
        />
      </Card>
    );

  const project = s.projects.find((p) => p.id === x.projectId);
  const riskOptions = s.risks
    .filter((r) => r.projectId === x.projectId && r.status !== "Closed")
    .map((r) => ({ id: r.id, label: r.hazard }));
  const crew = x.required
    .map((wid) => s.workers.find((w) => w.id === wid))
    .filter((w): w is NonNullable<typeof w> => !!w);
  const candidates = s.workers.filter(
    (w) => w.projects.includes(x.projectId) && !x.required.includes(w.id),
  );
  const done = crew.filter((w) => x.signed.includes(w.id)).length;
  const editable = x.status !== "Superseded";
  const allSigned = crew.length > 0 && done === crew.length;
  const blockers = activationBlockers(x);
  /** takes the person to the place that fixes a blocker: a form, or the part of the page */
  const fixBlocker = (text: string) => {
    const go = (id: string) => {
      const el = document.getElementById(id);
      // no worker is on this project yet, so the form to add one opens right here
      if (!el && id === "swms-workers") return setNewWorker(true);
      el?.scrollIntoView({ behavior: "smooth", block: "center" });
      el?.classList.add("ring-2", "ring-accent");
      window.setTimeout(() => el?.classList.remove("ring-2", "ring-accent"), 1800);
    };
    if (/at least one work step/.test(text)) setAdding(true);
    else if (/no hazard or no controls/.test(text)) go("swms-steps");
    else if (/kind of high risk|supervises/.test(text)) setDetails(true);
    else if (/Assign the workers/.test(text)) go("swms-workers");
  };
  const tips = advice(x);
  const overdue = reviewOverdue(x, todayISO());
  const signer = signing ? s.workers.find((w) => w.id === signing) : undefined;
  const req = x.requirements;

  return (
    <>
      <p className="mb-3 text-sm">
        <Link
          href="/dashboard/swms"
          className="font-semibold text-ink-soft hover:text-ink"
        >
          SWMS
        </Link>{" "}
        <span className="text-ink-soft">/</span> {x.title}
      </p>

      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
            {x.title}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">
            {project?.name} · version {x.version} · owner {x.owner} · updated{" "}
            {fmtDate(x.updated)}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Pill
              tone={
                x.status === "Active"
                  ? "ok"
                  : x.status === "Draft"
                    ? "owed"
                    : "neutral"
              }
            >
              {x.status}
            </Pill>
            {x.highRisk && (
              <Pill tone="solid">High risk construction work</Pill>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <button type="button" onClick={() => window.print()} className={btnLight}>
            <Icon name="download" className="h-4 w-4" /> Print or save as PDF
          </button>
          {x.status !== "Superseded" && (
            <button type="button" onClick={() => setReviewing(true)} className={btnLight}>
              Record a review
            </button>
          )}
          {x.status === "Draft" && (
            <button
              type="button"
              disabled={blockers.length > 0}
              title={blockers.length ? "Fix what is listed below first" : undefined}
              onClick={() => s.updateSwms(x.id, { status: "Active" })}
              className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
            >
              <Icon name="check" className="h-4 w-4" /> Activate
            </button>
          )}
          {x.status === "Active" && (
            <button
              type="button"
              onClick={() =>
                router.push(`/dashboard/swms/${s.newVersion(x.id)}`)
              }
              className={btnLight}
            >
              New version
            </button>
          )}
        </div>
      </div>

      {overdue && (
        <p className="mb-6 rounded-xl border border-line bg-tint/60 px-4 py-3 text-sm print:hidden">
          The review of this SWMS was due {fmtDate(x.reviewDue!)}. Review it and record the result.
        </p>
      )}

      {x.status === "Draft" && blockers.length > 0 && (
        <div className="mb-6 rounded-2xl border border-line bg-surface p-4 print:hidden">
          <p className="text-sm font-semibold">Before you can activate it</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
            {blockers.map((b) => (
              <li key={b}>
                <button type="button" onClick={() => fixBlocker(b)} className="text-left underline decoration-ink-soft/50 underline-offset-2 hover:decoration-ink">
                  {b}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
      {x.status !== "Superseded" && tips.length > 0 && (
        <div className="mb-6 rounded-2xl border border-line bg-surface p-4 print:hidden">
          <p className="text-sm font-semibold">Worth fixing</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-soft">{tips.map((b) => <li key={b}>{b}</li>)}</ul>
        </div>
      )}

      {x.status === "Superseded" && (
        <p className="mb-6 rounded-xl border border-line bg-tint/60 px-4 py-3 text-sm">
          This version was replaced. It is kept so you can show what was in
          force on the days it was signed.
        </p>
      )}

      {x.status !== "Superseded" && (
        <div className="mb-6">
          <SwmsReviewPanel swms={x} />
        </div>
      )}

      <div id="swms-steps" className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHead
            title="Work steps, hazards and controls"
            sub={`${x.steps.length} step${x.steps.length === 1 ? "" : "s"}`}
            right={
              editable && (
                <button
                  type="button"
                  onClick={() => setAdding(true)}
                  className={`${btnLight} !px-3 !py-1.5 text-xs`}
                >
                  <Icon name="plus" className="h-3.5 w-3.5" /> Add step
                </button>
              )
            }
          />
          <ol>
            {x.steps.map((st, i) => (
              <li
                key={st.id}
                className="border-b border-line px-5 py-4 last:border-0"
              >
                <div className="flex items-start gap-3">
                  <span className="mt-0.5 font-mono text-xs text-ink-soft">
                    0{i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="font-semibold">{st.task}</p>
                      <RiskPill level={st.risk} />
                    </div>
                    <p className="mt-2 text-xs font-bold uppercase tracking-wider text-ink-soft">
                      Hazard
                    </p>
                    <p className="text-sm">{st.hazard}</p>
                    <p className="mt-2 text-xs font-bold uppercase tracking-wider text-ink-soft">
                      Controls
                    </p>
                    <p className="text-sm text-ink-soft">{st.controls}</p>
                    {st.riskId && (() => {
                      const rk = s.risks.find((r) => r.id === st.riskId);
                      return rk ? (
                        <p className="mt-2 text-xs text-ink-soft">
                          Controls the risk <Link href="/dashboard/risks" className="font-semibold underline">{rk.hazard}</Link> in the register
                        </p>
                      ) : null;
                    })()}
                    {(st.residual || st.responsible || st.monitoring) && (
                      <dl className="mt-3 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                        {st.residual && (
                          <div>
                            <dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">Risk after controls</dt>
                            <dd><RiskPill level={st.residual} /></dd>
                          </div>
                        )}
                        {st.responsible && (
                          <div>
                            <dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">In place by</dt>
                            <dd className="text-ink-soft">{st.responsible}</dd>
                          </div>
                        )}
                        {st.monitoring && (
                          <div className="sm:col-span-2">
                            <dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">How it is checked</dt>
                            <dd className="text-ink-soft">{st.monitoring}</dd>
                          </div>
                        )}
                      </dl>
                    )}
                  </div>
                  {editable && (
                    <button
                      type="button"
                      aria-label={`Change step ${i + 1}`}
                      onClick={() => setEditStep(st)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink print:hidden"
                    >
                      <Icon name="pencil" className="h-4 w-4" />
                    </button>
                  )}
                  {editable && x.steps.length > 1 && (
                    <button
                      type="button"
                      aria-label={`Remove step ${i + 1}`}
                      onClick={() => s.removeStep(x.id, st.id)}
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink"
                    >
                      <Icon name="trash" className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </Card>


        <div className="space-y-6">
        <Card>
          <CardHead
            title="Sign-on"
            sub={
              x.status === "Active"
                ? "Everyone assigned must sign v" + x.version
                : "Activate the SWMS to collect signatures"
            }
            right={
              <Pill tone={allSigned ? "ok" : "owed"}>
                {done} of {crew.length} signed
              </Pill>
            }
          />
          <div className="px-5 py-3">
            <Progress
              pct={crew.length ? Math.round((done / crew.length) * 100) : 0}
              tone={allSigned ? "ink" : "accent"}
            />
          </div>
          {crew.length === 0 ? (
            <EmptyState
              title="Nobody is assigned."
              body={
                candidates.length > 0
                  ? "Add workers from the project below."
                  : "The people who sign a SWMS are workers, which is a different list from your staff team. Add one here and they go on this project and this SWMS."
              }
              action={
                candidates.length === 0 ? (
                  <button type="button" onClick={() => setNewWorker(true)} className={btnDark}>
                    Add a worker
                  </button>
                ) : undefined
              }
            />
          ) : (
            <ul>
              {crew.map((w, i) => {
                const signed = x.signed.includes(w.id);
                const lapsed = w.tickets.some(
                  (t) => expiryOf(t.expires, 0) === "expired",
                );
                return (
                  <li
                    key={w.id}
                    className={`flex items-center gap-3 border-t border-line px-5 py-3 ${signed ? "" : "bg-accent/[0.07] shadow-[inset_3px_0_0_var(--accent)]"}`}
                  >
                    <Avatar
                      initials={w.name
                        .split(" ")
                        .map((n) => n[0])
                        .join("")}
                      tone={(i % 3) as 0 | 1 | 2}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {w.name}
                      </span>
                      <span className="block text-xs text-ink-soft">
                        {w.role}
                        {lapsed && " · expired ticket"}
                        {signed && (() => { const g = signatureOf(x, w.id); return g ? ` · signed ${fmtDate(g.at.slice(0, 10))} ${g.at.slice(11)}${g.by ? `, entered by ${g.by}` : ""}` : " · signed (earlier record)"; })()}
                      </span>
                    </span>
                    {signed ? (
                      <span className="flex items-center gap-2">
                        {(() => { const g = signatureOf(x, w.id); return g?.path ? <SignatureView path={g.path} className="h-8 w-auto text-ink" /> : null; })()}
                        <Pill tone="ok">Signed</Pill>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={x.status !== "Active"}
                        onClick={() => setSigning(w.id)}
                        className={`${btnDark} !px-3 !py-1.5 text-xs disabled:cursor-not-allowed disabled:opacity-40`}
                      >
                        Sign
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {editable && candidates.length > 0 && (
            <div id="swms-workers" className="border-t border-line bg-bg px-5 py-3">
              <label className="text-xs font-semibold text-ink-soft">
                Add a worker to this SWMS
                <Select
                  className="mt-1 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink"
                  value=""
                  onChange={(e) =>
                    e.target.value &&
                    s.updateSwms(x.id, {
                      required: [...x.required, e.target.value],
                    })
                  }
                >
                  <option value="">Choose a worker</option>
                  {candidates.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}, {w.role}
                    </option>
                  ))}
                </Select>
              </label>
              <button type="button" onClick={() => setNewWorker(true)} className="mt-2 text-xs font-semibold underline">
                Or add a new worker
              </button>
            </div>
          )}
          <p className="flex items-center gap-2 border-t border-line px-5 py-3 text-xs text-ink-soft">
            <Icon name="lock" className="h-3.5 w-3.5" />
            Changing, adding or removing a step clears signatures so the crew signs the new
            method.
          </p>
        </Card>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHead
            title="Details"
            sub="What the work is and what it needs"
            right={editable && <button type="button" onClick={() => setDetails(true)} className={`${btnLight} !px-3 !py-1.5 text-xs print:hidden`}>Edit</button>}
          />
          <dl className="grid gap-x-6 gap-y-3 px-5 py-4 text-sm sm:grid-cols-2">
            <Row k="High risk work" v={(x.categories ?? []).join("; ") || (x.highRisk ? "" : "Not high risk")} />
            <Row k="Supervisor" v={x.supervisor} />
            <Row k="Where" v={x.location} />
            <Row k="Plant and equipment" v={req?.plant} />
            <Row k="Licences and tickets" v={req?.tickets} />
            <Row k="Permits" v={req?.permits} />
            <Row k="Materials and chemicals" v={req?.materials} />
            <Row k="PPE" v={req?.ppe} />
            <Row k="In an emergency" v={req?.emergency} />
            <Row k="Review by" v={x.reviewDue ? fmtDate(x.reviewDue) : ""} />
          </dl>
        </Card>

        <Card>
          <CardHead title="Reviews" sub="Each time it was checked, and why" />
          {(x.reviews ?? []).length === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-soft">No review recorded yet.</p>
          ) : (
            <ul className="divide-y divide-line">
              {(x.reviews ?? []).map((r) => (
                <li key={r.id} className="px-5 py-3 text-sm">
                  <p className="font-semibold">{r.reason}</p>
                  <p className="text-xs text-ink-soft">{fmtDate(r.at.slice(0, 10))} · {r.by} · {r.outcome}</p>
                  {r.note && <p className="mt-1 text-ink-soft">{r.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-6">
        <CardHead title="Related" sub="What uses this SWMS, and what it controls" />
        <ul className="divide-y divide-line text-sm">
          {(() => {
            const rows: { k: string; label: string; href: string }[] = [];
            for (const p of s.permits.filter((q) => q.swmsId === x.id))
              rows.push({ k: "Permit", label: `${p.title} (${p.status.toLowerCase()})`, href: "/dashboard/permits" });
            for (const tk of s.tasks.filter((q) => q.swmsId === x.id))
              rows.push({ k: "Programme task", label: tk.name, href: "/dashboard/programme" });
            const seen = new Set<string>();
            for (const st of x.steps)
              if (st.riskId && !seen.has(st.riskId)) {
                seen.add(st.riskId);
                const rk = s.risks.find((q) => q.id === st.riskId);
                if (rk) rows.push({ k: "Risk", label: rk.hazard, href: "/dashboard/risks" });
              }
            for (const i of s.incidents.filter((q) => q.review?.swmsIds?.includes(x.id)))
              rows.push({ k: "Incident checked against it", label: i.title, href: `/dashboard/incidents/${i.id}` });
            return rows.length === 0 ? (
              <li className="px-5 py-4 text-ink-soft">Nothing is linked yet. Link it from a programme task, a permit or a risk.</li>
            ) : (
              rows.map((r, n) => (
                <li key={n} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="min-w-0">
                    <span className="block text-xs text-ink-soft">{r.k}</span>
                    <span className="block truncate font-medium">{r.label}</span>
                  </span>
                  <Link href={r.href} className="text-xs font-semibold underline">Open</Link>
                </li>
              ))
            );
          })()}
        </ul>
      </Card>

      {adding && (
        <StepForm
          risks={riskOptions}
          onClose={() => setAdding(false)}
          onSave={(st) => s.addStep(x.id, st)}
        />
      )}
      {editStep && (
        <StepForm
          risks={riskOptions}
          initial={editStep}
          onClose={() => setEditStep(null)}
          onSave={(st: StepDraft) => s.updateStep(x.id, editStep.id, { ...st, residual: st.residual, responsible: st.responsible, monitoring: st.monitoring, riskId: st.riskId })}
        />
      )}
      {newWorker && (
        <WorkerForm
          projectId={x.projectId}
          onClose={() => setNewWorker(false)}
          onAdded={(wid) => s.updateSwms(x.id, { required: [...x.required, wid] })}
        />
      )}
      {details && <SwmsDetailsForm swms={x} onClose={() => setDetails(false)} onSave={(patch) => s.updateSwms(x.id, patch)} />}
      {reviewing && <SwmsReviewForm onClose={() => setReviewing(false)} onSave={(r) => s.addSwmsReview(x.id, r)} />}
      {signing && signer && (
        <SwmsSign
          swms={x}
          worker={signer}
          onClose={() => setSigning(null)}
          onSign={(path) => s.signSwms(x.id, signer.id, path, me.name)}
        />
      )}

      {/* the page as it prints: a document an auditor or principal contractor can read */}
      <div className="iso-doc hidden print:block">
        <h1 style={{ fontSize: "20px", fontWeight: 700 }}>Safe work method statement: {x.title}</h1>
        <p>
          {project?.name} · version {x.version} · {x.status} · owner {x.owner} · printed {fmtDate(todayISO())}
        </p>
        <table>
          <tbody>
            <tr><th>High risk work</th><td>{(x.categories ?? []).join("; ") || (x.highRisk ? "Not recorded" : "Not high risk construction work")}</td></tr>
            <tr><th>Supervisor</th><td>{x.supervisor || "Not recorded"}</td></tr>
            <tr><th>Where</th><td>{x.location || "Not recorded"}</td></tr>
            <tr><th>Plant and equipment</th><td>{req?.plant || "None recorded"}</td></tr>
            <tr><th>Licences and tickets</th><td>{req?.tickets || "None recorded"}</td></tr>
            <tr><th>Permits</th><td>{req?.permits || "None recorded"}</td></tr>
            <tr><th>Materials and chemicals</th><td>{req?.materials || "None recorded"}</td></tr>
            <tr><th>PPE</th><td>{req?.ppe || "None recorded"}</td></tr>
            <tr><th>In an emergency</th><td>{req?.emergency || "Not recorded"}</td></tr>
            <tr><th>Review by</th><td>{x.reviewDue ? fmtDate(x.reviewDue) : "Not set"}</td></tr>
          </tbody>
        </table>
        <h2 style={{ fontSize: "15px", fontWeight: 700, margin: "16px 0 6px" }}>Work steps, hazards and controls</h2>
        <table>
          <thead>
            <tr><th>#</th><th>Task</th><th>Hazard</th><th>Risk before</th><th>Controls</th><th>Risk after</th><th>In place by</th><th>How it is checked</th></tr>
          </thead>
          <tbody>
            {x.steps.map((st, i) => (
              <tr key={st.id}>
                <td>{i + 1}</td><td>{st.task}</td><td>{st.hazard}</td><td>{st.risk}</td><td>{st.controls}</td><td>{st.residual ?? ""}</td><td>{st.responsible ?? ""}</td><td>{st.monitoring ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <h2 style={{ fontSize: "15px", fontWeight: 700, margin: "16px 0 6px" }}>Signed by</h2>
        <table>
          <thead><tr><th>Name</th><th>Role</th><th>Signed</th><th>Version</th><th>Signature</th></tr></thead>
          <tbody>
            {crew.map((w) => {
              const g = signatureOf(x, w.id);
              return (
                <tr key={w.id}>
                  <td>{w.name}</td><td>{w.role}</td>
                  <td>{x.signed.includes(w.id) ? (g ? `${fmtDate(g.at.slice(0, 10))} ${g.at.slice(11)}` : "Signed (earlier record)") : "Not signed"}</td>
                  <td>{g ? g.version : ""}</td>
                  <td>{g?.path ? <SignatureView path={g.path} className="h-8 w-auto" /> : g ? "Typed" : ""}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {(x.reviews ?? []).length > 0 && (
          <>
            <h2 style={{ fontSize: "15px", fontWeight: 700, margin: "16px 0 6px" }}>Reviews</h2>
            <table>
              <thead><tr><th>Date</th><th>Reason</th><th>Result</th><th>By</th><th>Notes</th></tr></thead>
              <tbody>
                {(x.reviews ?? []).map((r) => (
                  <tr key={r.id}><td>{fmtDate(r.at.slice(0, 10))}</td><td>{r.reason}</td><td>{r.outcome}</td><td>{r.by}</td><td>{r.note}</td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>
    </>
  );
}

function Row({ k, v }: { k: string; v?: string }) {
  return (
    <div>
      <dt className="text-xs font-bold uppercase tracking-wider text-ink-soft">{k}</dt>
      <dd className={v ? "" : "text-ink-soft"}>{v || "Not recorded"}</dd>
    </div>
  );
}
