"use client";

import { Select } from "@/components/app/Select";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachField } from "@/components/app/Attachments";
import { Modal } from "@/components/app/Modal";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, PageHeading, Pill } from "@/components/app/ui";
import { Disclaimer } from "@/components/env/bits";
import { useEnv } from "@/components/env/useEnv";
import { daysUntil, me } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { upsertCarrier, upsertFacility, verifyFacility } from "@/lib/env/ops";
import { DESTINATIONS, type CarrierProfile, type DestinationType, type Facility } from "@/lib/env/types";

export default function FacilitiesPage() {
  const v = useEnv();
  const { env } = v;
  const [fac, setFac] = useState<Facility | "new" | null>(null);
  const [car, setCar] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const canManage = v.allowed("verify");
  const facilities = env.facilities.filter((f) => !f.deletedAt);

  return (
    <>
      <PageHeading compact title="Facilities and carriers" sub="Where waste goes and who takes it. Each load is checked against these, so keep the licences current and say when you last checked them." />
      {err && <p role="alert" className="mb-4 rounded-lg border border-accent bg-accent/10 px-4 py-3 text-sm font-semibold">{err}</p>}

      <Card className="mb-6">
        <CardHead title="Receiving facilities" sub="Tips, recyclers and transfer stations" right={canManage ? <button type="button" onClick={() => setFac("new")} className={btnDark}><Icon name="plus" className="h-4 w-4" /> Add facility</button> : undefined} />
        {facilities.length === 0 ? (
          <EmptyState title="No facilities yet" body="Add each tip and recycler you use, with its EPA licence number and the waste classes it accepts." />
        ) : (
          <ul className="divide-y divide-line">
            {facilities.map((f) => (
              <li key={f.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold">{f.name} <span className="font-normal text-ink-soft">· {f.type}</span></p>
                  <p className="text-ink-soft">{f.licenceNo || "No licence number"} · accepts {f.accepts.map(v.className).join(", ") || "nothing recorded"}</p>
                  <p className="text-xs text-ink-soft">{f.address}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {f.verifiedAt ? <Pill tone="ok">Checked {fmtDate(f.verifiedAt)}</Pill> : <Pill tone="owed">Licence not verified</Pill>}
                  {canManage && !f.verifiedAt && <button type="button" onClick={() => setErr(v.envDo(`verified the licence of ${f.name}`, "all", (e, c) => verifyFacility(e, f.id, c)) ?? "")} className={btnLight}>I checked the licence</button>}
                  {canManage && <button type="button" onClick={() => setFac(f)} className={btnLight}>Edit</button>}
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHead title="Waste carriers" sub="Subcontractors who cart waste. Insurance comes from their subcontractor record." />
        <ul className="divide-y divide-line">
          {v.subs.map((s) => {
            const c = env.carriers.find((x) => x.subId === s.id);
            const pl = s.docs.find((d) => /public liability/i.test(d.kind));
            const epl = c?.eplExpires ? daysUntil(c.eplExpires) : null;
            return (
              <li key={s.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-4 text-sm">
                <div className="min-w-0">
                  <p className="font-semibold">{s.name} <span className="font-normal text-ink-soft">· {s.trade}</span></p>
                  <p className="text-ink-soft">
                    ABN {c?.abnCheckedAt ? `${c.abnActive ? "active" : "not active"}, checked ${fmtDate(c.abnCheckedAt)}` : "not checked"} · EPA licence {c?.eplNo ? `${c.eplNo}${c.eplExpires ? `, expires ${fmtDate(c.eplExpires)}` : ""}` : "none recorded"} · insurance {pl?.expires ? `to ${fmtDate(pl.expires)}` : "not on file"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {epl !== null && epl < 0 && <Pill tone="solid">Licence expired</Pill>}
                  {epl !== null && epl >= 0 && epl <= 30 && <Pill tone="owed">Licence due in {epl} days</Pill>}
                  {canManage && <button type="button" onClick={() => setCar(s.id)} className={btnLight}>{c ? "Edit details" : "Add waste details"}</button>}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      {fac && <FacilityModal fac={fac === "new" ? null : fac} onClose={() => setFac(null)} onSave={(f) => { setErr(v.envDo(`${fac === "new" ? "added" : "updated"} the facility ${f.name}`, "all", (e, c) => upsertFacility(e, f, c)) ?? ""); setFac(null); }} />}
      {car && <CarrierModal subId={car} onClose={() => setCar(null)} onSave={(c) => { setErr(v.envDo(`updated waste carrier details for ${v.subs.find((x) => x.id === c.subId)?.name ?? "a carrier"}`, "all", (e, ctx) => upsertCarrier(e, c, ctx)) ?? ""); setCar(null); }} />}
      <Disclaimer j={env.config.jurisdiction} />
    </>
  );
}

function FacilityModal({ fac, onClose, onSave }: { fac: Facility | null; onClose: () => void; onSave: (f: Omit<Facility, "id"> & { id?: string }) => void }) {
  const v = useEnv();
  const [d, setD] = useState({ name: fac?.name ?? "", address: fac?.address ?? "", type: (fac?.type ?? "Landfill") as DestinationType, licenceNo: fac?.licenceNo ?? "", accepts: fac?.accepts ?? ["gsw-non-putrescible"], sourceUrl: fac?.sourceUrl ?? "", evidence: fac?.evidence ?? [] });
  const [err, setErr] = useState("");
  const toggle = (c: string) => setD((x) => ({ ...x, accepts: x.accepts.includes(c) ? x.accepts.filter((y) => y !== c) : [...x.accepts, c] }));
  return (
    <Modal title={fac ? "Edit facility" : "Add facility"} sub="Check its licence on the EPA public register, then say so. Editing what it accepts clears the check." onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} className={field} /></Field>
        <Field label="Type"><Select value={d.type} onChange={(e) => setD({ ...d, type: e.target.value as DestinationType })} className={field}>{DESTINATIONS.filter((x) => !x.startsWith("Reuse")).map((x) => <option key={x}>{x}</option>)}</Select></Field>
        <Field label="Address" className="sm:col-span-2"><input value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} className={field} /></Field>
        <Field label="EPA licence number"><input value={d.licenceNo} onChange={(e) => setD({ ...d, licenceNo: e.target.value })} className={field} /></Field>
        <Field label="Where you checked" hint="link"><input value={d.sourceUrl} onChange={(e) => setD({ ...d, sourceUrl: e.target.value })} placeholder="https://" className={field} /></Field>
      </div>
      <fieldset className="mt-4">
        <legend className="text-sm font-medium">Waste classes it accepts</legend>
        <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {v.a.classes.map((c) => (
            <label key={c.code} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d.accepts.includes(c.code)} onChange={() => toggle(c.code)} className="h-4 w-4 accent-[var(--accent)]" /> {c.name}</label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4"><p className="mb-1 text-sm font-medium">Licence evidence</p><AttachField files={d.evidence} onChange={(evidence) => setD({ ...d, evidence })} label="Add licence copy" /></div>
      {err && <p role="alert" className="mt-3 text-sm font-semibold">{err}</p>}
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={btnLight}>Cancel</button>
        <button type="button" className={btnDark} onClick={() => {
          if (d.name.trim().length < 2) return setErr("Enter the facility name.");
          const changed = !fac || fac.accepts.join() !== d.accepts.join() || fac.licenceNo !== d.licenceNo;
          onSave({ ...(fac ?? {}), id: fac?.id, name: d.name.trim(), address: d.address.trim(), jurisdiction: fac?.jurisdiction ?? v.env.config.jurisdiction, type: d.type, licenceNo: d.licenceNo.trim(), accepts: d.accepts, sourceUrl: d.sourceUrl.trim(), evidence: d.evidence, verifiedAt: changed ? null : fac!.verifiedAt, verifiedBy: changed ? "" : fac!.verifiedBy });
        }}>Save facility</button>
      </div>
    </Modal>
  );
}

function CarrierModal({ subId, onClose, onSave }: { subId: string; onClose: () => void; onSave: (c: CarrierProfile) => void }) {
  const v = useEnv();
  const c = v.env.carriers.find((x) => x.subId === subId);
  const sub = v.subs.find((x) => x.id === subId);
  const [d, setD] = useState({ abn: c?.abn ?? "", abnCheckedAt: c?.abnCheckedAt ?? "", abnActive: c?.abnActive ?? null as boolean | null, eplNo: c?.eplNo ?? "", eplExpires: c?.eplExpires ?? "", vehicles: (c?.vehicles ?? []).join(", "), evidence: c?.evidence ?? [] });
  return (
    <Modal title={`Waste details for ${sub?.name ?? "carrier"}`} sub="Check the ABN on ABN Lookup and the licence on the EPA register, then record what you found and the date." onClose={onClose} wide>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ABN"><input value={d.abn} onChange={(e) => setD({ ...d, abn: e.target.value })} className={field} /></Field>
        <Field label="ABN checked on"><input type="date" value={d.abnCheckedAt} onChange={(e) => setD({ ...d, abnCheckedAt: e.target.value })} className={field} /></Field>
        <Field label="ABN status"><Select value={d.abnActive === null ? "" : d.abnActive ? "active" : "no"} onChange={(e) => setD({ ...d, abnActive: e.target.value === "" ? null : e.target.value === "active" })} className={field}><option value="">Not checked</option><option value="active">Active</option><option value="no">Not active</option></Select></Field>
        <Field label="Vehicles" hint="comma separated"><input value={d.vehicles} onChange={(e) => setD({ ...d, vehicles: e.target.value })} className={field} /></Field>
        <Field label="EPA licence number" hint="where the waste class needs one"><input value={d.eplNo} onChange={(e) => setD({ ...d, eplNo: e.target.value })} className={field} /></Field>
        <Field label="Licence expires"><input type="date" value={d.eplExpires} onChange={(e) => setD({ ...d, eplExpires: e.target.value })} className={field} /></Field>
      </div>
      <div className="mt-4"><p className="mb-1 text-sm font-medium">Evidence</p><AttachField files={d.evidence} onChange={(evidence) => setD({ ...d, evidence })} label="Add licence or ABN print" /></div>
      <div className="mt-4 flex justify-end gap-2">
        <button type="button" onClick={onClose} className={btnLight}>Cancel</button>
        <button type="button" className={btnDark} onClick={() => onSave({ subId, abn: d.abn.trim(), abnCheckedAt: d.abnCheckedAt || null, abnActive: d.abnActive, eplNo: d.eplNo.trim(), eplExpires: d.eplExpires || null, vehicles: d.vehicles.split(",").map((x) => x.trim()).filter(Boolean), verifiedBy: me.name, evidence: d.evidence })}>Save</button>
      </div>
    </Modal>
  );
}
