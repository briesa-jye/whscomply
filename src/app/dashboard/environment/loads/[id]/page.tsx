"use client";

import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachField } from "@/components/app/Attachments";
import { Modal } from "@/components/app/Modal";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, Pill } from "@/components/app/ui";
import { CheckList, Disclaimer, LevelPill, StatusPill } from "@/components/env/bits";
import { dollars, tonnes, useEnv } from "@/components/env/useEnv";
import { fmtDate } from "@/lib/format";
import { attachLabReport, confirmClass, confirmTracking, flagMovement, restoreMovement, reviseMovement, softDeleteMovement, verifyMovement, projectLevyArea, recheck, type MovementPatch } from "@/lib/env/ops";
import { currentEmissions, estimateLevy } from "@/lib/env/services";
import { DESTINATIONS, type DestinationType, type Unit, type WasteMovement } from "@/lib/env/types";

export default function LoadDetail() {
  const { id } = useParams<{ id: string }>();
  const v = useEnv();
  const { env } = v;
  const m = env.movements.find((x) => x.id === id);
  const [err, setErr] = useState("");
  const [editing, setEditing] = useState(false);
  const [flagging, setFlagging] = useState(false);
  const [classPick, setClassPick] = useState("");
  const [ref, setRef] = useState("");
  const [why, setWhy] = useState("");

  if (!v.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading</p>;
  if (!m)
    return (
      <Card>
        <EmptyState title="That load was not found." action={<Link href="/dashboard/environment/loads" className={btnDark}>Back to loads</Link>} />
      </Card>
    );

  const cls = env.classifications.find((c) => c.id === m.classificationId);
  const tr = env.tracking.find((t) => t.id === m.trackingId);
  const em = currentEmissions(env.emissions).find((e) => e.movementId === m.id);
  const project = v.projects.find((p) => p.id === m.projectId);
  const area = projectLevyArea(env, project);
  const levy = estimateLevy({ date: m.date, tonnes: m.tonnes, destination: m.destination, classCode: cls?.confirmedClass ?? m.classCode }, area.area, v.a, env.rates);
  const canVerify = v.allowed("verify");
  const canCapture = v.allowed("capture");
  const run = (label: string, fn: Parameters<typeof v.envDo>[2], from = "", to = "") => setErr(v.envDo(label, m.projectId, fn, { from, to }) ?? "");
  const mat = v.materialName(m.materialId);
  const label = `${mat} load of ${fmtDate(m.date)}`;
  const failing = (m.checks?.items ?? []).filter((i) => i.level === "fail").length;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/dashboard/environment/loads" className="inline-flex items-center gap-1 text-ink-soft hover:text-ink">
          <Icon name="arrow" className="h-4 w-4 rotate-180" /> Loads
        </Link>
      </p>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-extrabold tracking-tight">{mat} · {tonnes(m.tonnes)}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {v.projectName(m.projectId)} · {fmtDate(m.date)} {m.time} · {m.destination} · {v.facilityName(m.facilityId)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            {m.deletedAt ? <Pill tone="neutral">Deleted</Pill> : <StatusPill status={m.status} />}
            {m.checks && m.status !== "verified" && <LevelPill level={m.checks.level} />}
            <Pill>Revision {m.rev}</Pill>
            {m.fromDocket && <Pill>Read from a docket</Pill>}
            {m.status === "verified" && <span className="text-xs text-ink-soft">Verified by {m.verifiedBy} on {fmtDate(m.verifiedAt ?? "")}</span>}
          </div>
        </div>
        {!m.deletedAt && (
          <div className="flex flex-wrap gap-2">
            {canVerify && m.status !== "verified" && (
              <button type="button" onClick={() => run(`verified the ${label}`, (e, c) => verifyMovement(e, m.id, c), "To verify", "Verified")} disabled={failing > 0} className={`${btnDark} disabled:opacity-40`} title={failing ? "A check is failing. Fix it or flag the load." : undefined}>
                <Icon name="check" className="h-4 w-4" /> Verify
              </button>
            )}
            {canVerify && m.status !== "flagged" && <button type="button" onClick={() => setFlagging(true)} className={btnLight}>Flag</button>}
            {canCapture && <button type="button" onClick={() => setEditing(true)} className={btnLight}><Icon name="pencil" className="h-4 w-4" /> Edit</button>}
            {canCapture && (
              <button type="button" onClick={() => { if (window.confirm("Delete this load? It stays on record, marked deleted, and is left out of totals.")) run(`deleted the ${label}`, (e, c) => softDeleteMovement(e, m.id, c), "Recorded", "Deleted"); }} className={btnLight}>Delete</button>
            )}
          </div>
        )}
        {m.deletedAt && canCapture && <button type="button" onClick={() => run(`restored the ${label}`, (e) => restoreMovement(e, m.id), "Deleted", "Restored")} className={btnLight}>Restore</button>}
      </div>
      {err && <p role="alert" className="mb-4 rounded-lg border border-accent bg-accent/10 px-4 py-3 text-sm font-semibold">{err}</p>}

      {m.checks && (
        <Card className="mb-4">
          <CardHead
            title="Lawful-disposal check"
            sub={`Run ${m.checks.ranAt.replace("T", " ")} against ${m.checks.versions.factorSet}${m.checks.versions.levy ? ` and levy rate ${m.checks.versions.levy}` : ""}`}
            right={canCapture && !m.deletedAt ? <button type="button" onClick={() => run(`re-ran the checks on the ${label}`, (e, c) => { const r = recheck(e, m, c); return { ...e, movements: e.movements.map((x) => (x.id === m.id ? r.movement : x)), tracking: e.tracking.map((t) => (t.id === r.tracking.id ? r.tracking : t)) }; })} className="text-sm font-semibold underline">Run again</button> : undefined}
          />
          <CheckList items={m.checks.items} />
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHead title="Waste class" sub="Suggested by the rules. A named person confirms it." right={cls?.confirmedClass ? <Pill tone="ok">Confirmed</Pill> : <Pill tone="owed">Suggestion</Pill>} />
          <div className="space-y-3 p-5 text-sm">
            <p>
              <span className="text-ink-soft">Suggested:</span> <strong>{v.className(cls?.suggestedClass ?? m.classCode)}</strong>
              {cls?.confirmedClass && (<><br /><span className="text-ink-soft">Confirmed:</span> <strong>{v.className(cls.confirmedClass)}</strong> by {cls.confirmedBy} on {fmtDate((cls.confirmedAt ?? "").slice(0, 10))}</>)}
            </p>
            {cls && (
              <details>
                <summary className="cursor-pointer font-semibold">How the rules got there</summary>
                <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-soft">{cls.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              </details>
            )}
            {cls?.needsAssessment && (
              <div className="rounded-lg bg-accent/10 p-3">
                <p className="font-semibold">A chemical assessment is needed</p>
                <p className="text-ink-soft">Upload the lab report. The module stores it and does not assess the chemistry.</p>
                <div className="mt-2">
                  <AttachField files={cls.labReports ?? []} onChange={(files) => { const added = files.filter((f) => !(cls.labReports ?? []).some((x) => x.id === f.id)); if (added.length) run(`attached a lab report to the ${label}`, (e, c) => attachLabReport(e, m.id, added, c)); }} label="Add lab report" disabled={!canCapture} />
                </div>
              </div>
            )}
            {canVerify && !m.deletedAt && (
              <div className="flex flex-wrap items-end gap-2">
                <Field label="Confirm the class" className="min-w-[12rem] flex-1">
                  <Select value={classPick || (cls?.confirmedClass ?? cls?.suggestedClass ?? m.classCode)} onChange={(e) => setClassPick(e.target.value)} className={field}>
                    {v.a.classes.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
                  </Select>
                </Field>
                <button type="button" onClick={() => run(`confirmed the class of the ${label}`, (e, c) => confirmClass(e, m.id, classPick || (cls?.confirmedClass ?? cls?.suggestedClass ?? m.classCode), c), "Suggested", "Confirmed")} className={btnDark}>Confirm</button>
              </div>
            )}
          </div>
        </Card>

        <Card>
          <CardHead title="EPA tracking" sub="A record of what was done in the EPA system. WHSComply does not submit anything to the EPA." right={tr ? <Pill tone={tr.required ? "owed" : "ok"}>{tr.required ? (tr.status === "Recorded" ? "Recorded" : "Required") : "Not required"}</Pill> : undefined} />
          <div className="space-y-3 p-5 text-sm">
            {tr ? (
              <>
                <ul className="list-disc space-y-1 pl-5 text-ink-soft">{tr.reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
                {tr.required && tr.checklist.length > 0 && (
                  <div className="rounded-lg bg-accent/10 p-3">
                    <p className="font-semibold">What to do in the EPA system</p>
                    <ol className="mt-1 list-decimal space-y-1 pl-5 text-ink-soft">{tr.checklist.map((s, i) => <li key={i}>{s}</li>)}</ol>
                  </div>
                )}
                {tr.confirmedAt && <p className="text-xs text-ink-soft">Confirmed by {tr.confirmedBy}{tr.externalRef ? ` · EPA reference ${tr.externalRef}` : ""}</p>}
                {canVerify && !m.deletedAt && (
                  <div className="flex flex-wrap items-end gap-2">
                    {tr.required && <Field label="EPA reference" className="min-w-[12rem] flex-1"><input value={ref || tr.externalRef} onChange={(e) => setRef(e.target.value)} className={field} /></Field>}
                    <button type="button" onClick={() => run(`confirmed the tracking decision on the ${label}`, (e, c) => confirmTracking(e, m.id, ref || tr.externalRef, c), "Unconfirmed", "Confirmed")} className={btnDark}>
                      {tr.required ? "Record the reference" : "Confirm: tracking not needed"}
                    </button>
                  </div>
                )}
              </>
            ) : <p className="text-ink-soft">Not assessed yet.</p>}
          </div>
        </Card>

        <Card>
          <CardHead title="Levy and cost" sub="An estimate. The facility invoices the actual levy." />
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 p-5 text-sm">
            <dt className="text-ink-soft">Levy area</dt><dd>{area.area ?? "Not matched, set it on the overview"}{area.manual ? " (picked by hand)" : area.lga ? ` (${area.lga})` : ""}</dd>
            <dt className="text-ink-soft">Estimate</dt>
            <dd>
              {levy.status === "estimate" ? `${dollars(levy.amount)} at $${levy.rate.ratePerTonne}/t${levy.rate.source.verified ? "" : " (rate not verified)"}` :
               levy.status === "no-rate" ? "Rate not loaded for this date. Add it under Rules and rates." :
               levy.status === "no-area" ? "Needs a levy area." : levy.reason}
            </dd>
            <dt className="text-ink-soft">Invoiced levy</dt><dd>{m.levyInvoiced === null ? "Not entered" : dollars(m.levyInvoiced)}</dd>
            {levy.status === "estimate" && m.levyInvoiced !== null && (<><dt className="text-ink-soft">Difference</dt><dd>{dollars(m.levyInvoiced - levy.amount)} invoiced vs estimate</dd></>)}
            <dt className="text-ink-soft">Disposal cost</dt><dd>{m.cost === null ? "Not entered" : dollars(m.cost)}</dd>
          </dl>
        </Card>

        <Card>
          <CardHead title="Emissions" sub="Scope 3 category 5, an estimate" />
          <div className="p-5 text-sm">
            {em ? (
              <>
                <p className="font-display text-2xl font-extrabold tabular-nums">{em.totalKg.toLocaleString("en-AU")} <span className="text-base font-bold text-ink-soft">kg CO2-e</span></p>
                <p className="mt-1 text-ink-soft">{em.method}</p>
                <p className="mt-1 text-xs text-ink-soft">Factor set {em.factorSetId}{env.config.factorSetId === "draft-2026" ? " (placeholder factors, not for reporting)" : ""}</p>
              </>
            ) : <p className="text-ink-soft">Worked out when the load is verified.</p>}
          </div>
        </Card>
      </div>

      <Card className="mt-4">
        <CardHead title="Evidence" sub="The original docket and photos are kept as uploaded" />
        <div className="p-5">
          <AttachField files={m.files} onChange={(files) => run(`updated the evidence on the ${label}`, (e, c) => reviseMovement(e, m.id, { files }, "evidence changed", c))} label="Add docket or photo" disabled={!canCapture || !!m.deletedAt} />
          {m.notes && <p className="mt-3 whitespace-pre-line text-sm text-ink-soft">{m.notes}</p>}
        </div>
      </Card>

      {m.revisions.length > 0 && (
        <Card className="mt-4">
          <CardHead title="Edit history" sub="Earlier versions are kept" />
          <ul className="divide-y divide-line text-sm">
            {[...m.revisions].reverse().map((r) => (
              <li key={r.rev} className="px-5 py-2.5">
                <span className="font-semibold">Revision {r.rev}</span> replaced by {r.by} on {r.at.replace("T", " ")}: {r.summary}
              </li>
            ))}
          </ul>
        </Card>
      )}

      {editing && <EditModal m={m} onClose={() => setEditing(false)} onSave={(patch, summary) => { run(`edited the ${label}`, (e, c) => reviseMovement(e, m.id, patch, summary, c), "Revision " + m.rev, "Revision " + (m.rev + 1)); setEditing(false); }} />}
      {flagging && (
        <Modal title="Flag this load" sub="It stays on record and shows as flagged until someone resolves it." onClose={() => setFlagging(false)}>
          <Field label="Why"><textarea value={why} onChange={(e) => setWhy(e.target.value)} rows={3} className={field} /></Field>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setFlagging(false)} className={btnLight}>Cancel</button>
            <button type="button" onClick={() => { run(`flagged the ${label}`, (e, c) => flagMovement(e, m.id, why, c), "Open", "Flagged"); setFlagging(false); setWhy(""); }} className={btnDark}>Flag it</button>
          </div>
        </Modal>
      )}
      <Disclaimer j={env.config.jurisdiction} />
    </>
  );
}

function EditModal({ m, onClose, onSave }: { m: WasteMovement; onClose: () => void; onSave: (p: MovementPatch, summary: string) => void }) {
  const v = useEnv();
  const [d, setD] = useState({ date: m.date, ticketNo: m.ticketNo, quantity: String(m.quantity), unit: m.unit as Unit, weighbridge: m.tonnesBasis === "weighbridge", facilityId: m.facilityId, destination: m.destination as DestinationType, carrierId: m.carrierId, cost: m.cost === null ? "" : String(m.cost), levyInvoiced: m.levyInvoiced === null ? "" : String(m.levyInvoiced), notes: m.notes });
  const [summary, setSummary] = useState("");
  const [err, setErr] = useState("");
  const n = (s: string) => (s.trim() === "" ? null : Number(s));
  return (
    <Modal title="Edit this load" sub="Saved as a new revision. The earlier version is kept, and a verified load goes back to unverified." onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Date"><input type="date" value={d.date} onChange={(e) => setD({ ...d, date: e.target.value })} className={field} /></Field>
        <Field label="Ticket number"><input value={d.ticketNo} onChange={(e) => setD({ ...d, ticketNo: e.target.value })} className={field} /></Field>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <Field label="Quantity"><input value={d.quantity} onChange={(e) => setD({ ...d, quantity: e.target.value })} inputMode="decimal" className={field} /></Field>
          <Field label="Unit"><Select value={d.unit} onChange={(e) => setD({ ...d, unit: e.target.value as Unit })} className={field}><option value="t">t</option><option value="m3">m³</option><option value="bin">bins</option></Select></Field>
        </div>
        {d.unit === "t" && <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-medium"><input type="checkbox" checked={d.weighbridge} onChange={(e) => setD({ ...d, weighbridge: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" /> Weighbridge weight</label>}
        <Field label="Facility"><Select value={d.facilityId} onChange={(e) => setD({ ...d, facilityId: e.target.value })} className={field}><option value="">None</option>{v.env.facilities.filter((f) => !f.deletedAt).map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}</Select></Field>
        <Field label="Where it went"><Select value={d.destination} onChange={(e) => setD({ ...d, destination: e.target.value as DestinationType })} className={field}>{DESTINATIONS.map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Carrier"><Select value={d.carrierId} onChange={(e) => setD({ ...d, carrierId: e.target.value })} className={field}><option value="">Own vehicles</option>{v.subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Cost" hint="$"><input value={d.cost} onChange={(e) => setD({ ...d, cost: e.target.value })} inputMode="decimal" className={field} /></Field>
        <Field label="Levy invoiced" hint="$, from the receipt"><input value={d.levyInvoiced} onChange={(e) => setD({ ...d, levyInvoiced: e.target.value })} inputMode="decimal" className={field} /></Field>
        <Field label="Notes" className="sm:col-span-2"><textarea value={d.notes} onChange={(e) => setD({ ...d, notes: e.target.value })} rows={2} className={field} /></Field>
        <Field label="What changed and why" className="sm:col-span-2"><input value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Weighbridge ticket arrived, corrected the weight" className={field} /></Field>
      </div>
      {err && <p role="alert" className="mt-3 text-sm font-semibold">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={btnLight}>Cancel</button>
        <button type="button" className={btnDark} onClick={() => {
          const q = Number(d.quantity);
          if (!(q > 0)) return setErr("Enter a quantity above zero.");
          if (summary.trim().length < 3) return setErr("Say what changed, so the history makes sense.");
          onSave({ date: d.date, ticketNo: d.ticketNo.trim(), quantity: q, unit: d.unit, weighbridge: d.unit === "t" && d.weighbridge, facilityId: d.facilityId, destination: d.destination, carrierId: d.carrierId, cost: n(d.cost), levyInvoiced: n(d.levyInvoiced), notes: d.notes }, summary.trim());
        }}>Save revision</button>
      </div>
    </Modal>
  );
}
