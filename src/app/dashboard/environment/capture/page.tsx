"use client";

import { aiHeaders } from "@/lib/ai-headers";
import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachField } from "@/components/app/Attachments";
import { btnDark, btnLight, Card, CardHead, Field, field, PageHeading } from "@/components/app/ui";
import { CheckList, Disclaimer, LevelPill } from "@/components/env/bits";
import { useEnv } from "@/components/env/useEnv";
import { toAiFile } from "@/lib/ai-client";
import { getFile, type Attachment } from "@/lib/files";
import { todayISO } from "@/lib/format";
import { LOW_CONFIDENCE, mapDocket, type DocketRead } from "@/lib/env/docket";
import { captureMovement, type CaptureInput } from "@/lib/env/ops";
import { DESTINATIONS, type DestinationType, type Unit } from "@/lib/env/types";
import type { MaterialGroup } from "@/lib/env/types";

const nowTime = () => new Date().toTimeString().slice(0, 5);
const VEHICLES = ["Skip truck", "Tipper / truck and dog", "Semi-trailer"];

type Form = {
  projectId: string;
  date: string;
  time: string;
  materialId: string;
  quantity: string;
  unit: Unit;
  binM3: string;
  weighbridge: boolean;
  ticketNo: string;
  carrierId: string;
  vehicle: string;
  vehicleRego: string;
  facilityId: string;
  destination: DestinationType;
  cost: string;
  distanceKm: string;
  sheetingM2: string;
  notes: string;
  suspect: boolean;
  liquid: boolean;
};

const num = (s: string) => {
  const n = Number(s.replace(/,/g, ""));
  return s.trim() !== "" && Number.isFinite(n) ? n : null;
};

export default function CapturePage() {
  const v = useEnv();
  const open = v.projects.filter((p) => !p.closedAt);
  const first = open.find((p) => p.id === v.scopeId) ?? open[0];
  const blank = (projectId: string): Form => ({
    projectId, date: todayISO(), time: nowTime(), materialId: "", quantity: "", unit: "t", binM3: "6", weighbridge: true, ticketNo: "",
    carrierId: "", vehicle: VEHICLES[0], vehicleRego: "", facilityId: "", destination: "Landfill", cost: "", distanceKm: "", sheetingM2: "", notes: "", suspect: false, liquid: false,
  });
  const [f, setF] = useState<Form>(() => blank(first?.id ?? ""));
  const [files, setFiles] = useState<Attachment[]>([]);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState<{ id: string } | null>(null);
  const [reading, setReading] = useState(false);
  const [aiMsg, setAiMsg] = useState("");
  const [ai, setAi] = useState<Record<string, number>>({});
  const fromDocket = useRef(false);
  const set = <K extends keyof Form>(k: K, val: Form[K]) => {
    setF((x) => ({ ...x, [k]: val }));
    setAi((a) => {
      if (!(k in a)) return a;
      const { [k as string]: _gone, ...rest } = a;
      void _gone;
      return rest;
    });
  };

  const facilities = v.env.facilities.filter((x) => !x.deletedAt);
  const groups = useMemo(() => {
    const m = new Map<MaterialGroup, typeof v.a.materials>();
    for (const x of v.a.materials) m.set(x.group, [...(m.get(x.group) ?? []), x]);
    return [...m];
  }, [v]);
  const material = v.a.materials.find((m) => m.id === f.materialId);
  const imageFiles = files.filter((x) => x.mime.startsWith("image/"));

  const cls = (k: string) => `${field}${ai[k] !== undefined && ai[k] < LOW_CONFIDENCE ? " !border-accent ring-2 ring-accent/40" : ""}`;
  const tag = (k: string) =>
    ai[k] !== undefined ? <span className="ml-1.5 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] font-semibold">AI suggestion{ai[k] < LOW_CONFIDENCE ? ", check this" : ""}</span> : null;

  async function readDocket() {
    setAiMsg("");
    setReading(true);
    try {
      const a = imageFiles[0];
      const blob = await getFile(a.id);
      if (!blob) throw new Error("That photo could not be loaded. Add it again.");
      const file = await toAiFile(new File([blob], a.name, { type: a.mime }));
      const res = await fetch("/api/ai/docket", {
        method: "POST",
        headers: await aiHeaders(),
        body: JSON.stringify({ file: { mediaType: file.mediaType, data: file.data } }),
      });
      const body = (await res.json().catch(() => ({}))) as { result?: DocketRead; error?: string; message?: string };
      if (!res.ok || !body.result) {
        setAiMsg(body.error === "not_configured" ? "The AI is not connected, so enter the docket by hand. Everything still works." : (body.message ?? "The docket could not be read. Enter it by hand."));
        return;
      }
      const d = body.result;
      const map = mapDocket(d, v.a, facilities, v.subs);
      setF((x) => ({
        ...x,
        date: d.date || x.date,
        time: d.time || x.time,
        materialId: map.materialId || x.materialId,
        quantity: d.quantity !== null ? String(d.quantity) : x.quantity,
        unit: d.unit || x.unit,
        weighbridge: d.unit === "t" ? d.weighbridge : x.weighbridge,
        ticketNo: d.ticketNo || x.ticketNo,
        cost: d.cost !== null ? String(d.cost) : x.cost,
        facilityId: map.facilityId || x.facilityId,
        destination: (map.facilityId && facilities.find((y) => y.id === map.facilityId)?.type) || x.destination,
        carrierId: map.carrierId || x.carrierId,
        vehicleRego: d.rego || x.vehicleRego,
      }));
      const c = d.confidence;
      setAi({
        ...(d.date ? { date: c.date } : {}), ...(map.materialId ? { materialId: c.material } : {}), ...(d.quantity !== null ? { quantity: c.quantity } : {}),
        ...(d.ticketNo ? { ticketNo: c.ticketNo } : {}), ...(d.cost !== null ? { cost: c.cost } : {}), ...(map.facilityId ? { facilityId: c.facility } : {}), ...(map.carrierId ? { carrierId: c.carrier } : {}),
      });
      fromDocket.current = true;
      setAiMsg("Read from the docket. These are suggestions: check every field before you save. Nothing is verified for you.");
    } catch (e) {
      setAiMsg(e instanceof Error ? e.message : "The docket could not be read. Enter it by hand.");
    } finally {
      setReading(false);
    }
  }

  function same() {
    const last = v.env.movements.filter((m) => !m.deletedAt).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
    if (!last) return setErr("There is no earlier load to copy.");
    setErr("");
    setF((x) => ({ ...x, projectId: last.projectId, materialId: last.materialId, unit: last.unit, binM3: String(last.binM3 ?? 6), weighbridge: last.tonnesBasis === "weighbridge", carrierId: last.carrierId, vehicle: last.vehicle, vehicleRego: last.vehicleRego, facilityId: last.facilityId, destination: last.destination, distanceKm: last.distanceKm === null ? "" : String(last.distanceKm), date: todayISO(), time: nowTime(), ticketNo: "", quantity: "", cost: "" }));
  }

  function save(another: boolean) {
    setErr("");
    const q = num(f.quantity);
    if (!f.projectId) return setErr("Pick a project.");
    if (!f.materialId) return setErr("Pick the material.");
    if (q === null || q <= 0) return setErr("Enter how much, more than zero.");
    if (f.unit === "bin" && !(num(f.binM3) ?? 0)) return setErr("Enter the bin size in cubic metres.");
    const input: CaptureInput = {
      projectId: f.projectId, date: f.date, time: f.time, materialId: f.materialId, quantity: q, unit: f.unit, binM3: f.unit === "bin" ? (num(f.binM3) ?? 0) : undefined,
      weighbridge: f.unit === "t" && f.weighbridge, ticketNo: f.ticketNo, carrierId: f.carrierId, vehicle: f.vehicle, vehicleRego: f.vehicleRego, facilityId: f.facilityId,
      destination: f.destination, cost: num(f.cost), distanceKm: num(f.distanceKm), sheetingM2: num(f.sheetingM2), notes: f.notes, files,
      liquid: f.liquid, suspectContamination: f.suspect, fromDocket: fromDocket.current,
    };
    let id = "";
    const msg = v.envDo(`recorded a ${material?.name.toLowerCase() ?? "waste"} load`, f.projectId, (env, ctx) => {
      const r = captureMovement(env, input, ctx);
      id = r.movement.id;
      return r.env;
    }, { from: "No record", to: `${q} ${f.unit}` });
    if (msg) return setErr(msg);
    setSaved({ id });
    fromDocket.current = false;
    setAi({});
    setAiMsg("");
    setFiles([]);
    setF((x) => (another ? { ...x, ticketNo: "", quantity: "", cost: "", notes: "", suspect: false, liquid: false, sheetingM2: "", time: nowTime() } : blank(x.projectId)));
  }

  const justSaved = saved ? v.env.movements.find((m) => m.id === saved.id) : undefined;

  if (!open.length)
    return (
      <>
        <PageHeading compact title="Capture a load" sub="Add a project first, then record its waste." />
        <Link href="/dashboard/projects" className={btnDark}>Go to projects</Link>
      </>
    );

  return (
    <>
      <PageHeading
        compact
        title="Capture a load"
        sub="A skip or truck load, from the docket. Takes about a minute. You can fix anything later and every edit is kept."
        actions={<button type="button" onClick={same} className={btnLight}><Icon name="clock" className="h-4 w-4" /> Same as last load</button>}
      />

      {justSaved && (
        <Card className="mb-6">
          <CardHead
            title="Load saved"
            sub={`${v.materialName(justSaved.materialId)} · ${justSaved.tonnes} t · saved, not yet verified`}
            right={justSaved.checks && <LevelPill level={justSaved.checks.level} />}
          />
          {justSaved.checks && <CheckList items={justSaved.checks.items} />}
          <div className="flex flex-wrap gap-2 border-t border-line px-5 py-3">
            <Link href={`/dashboard/environment/loads/${justSaved.id}`} className={btnDark}>Open the load</Link>
            <button type="button" onClick={() => setSaved(null)} className={btnLight}>Dismiss</button>
          </div>
        </Card>
      )}

      <form onSubmit={(e) => { e.preventDefault(); save(false); }} className="space-y-6" noValidate>
        <Card className="p-5">
          <p className="font-display text-base font-extrabold">1. The docket</p>
          <p className="mt-1 text-sm text-ink-soft">Photograph the skip or tip docket. The AI can read it for you, but you check every field.</p>
          <div className="mt-3">
            <AttachField files={files} onChange={setFiles} label="Add docket photo" />
          </div>
          {imageFiles.length > 0 && (
            <button type="button" onClick={readDocket} disabled={reading} className={`${btnLight} mt-3`}>
              <Icon name="sparkle" className="h-4 w-4" /> {reading ? "Reading the docket" : "Read the docket with AI"}
            </button>
          )}
          {aiMsg && <p role="status" className="mt-3 rounded-lg bg-tint px-3 py-2 text-sm">{aiMsg}</p>}
        </Card>

        <Card className="p-5">
          <p className="font-display text-base font-extrabold">2. What and how much</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Project">
              <Select value={f.projectId} onChange={(e) => set("projectId", e.target.value)} className={field}>
                {open.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><input type="date" value={f.date} onChange={(e) => set("date", e.target.value)} className={cls("date")} />{tag("date")}</Field>
              <Field label="Time"><input type="time" value={f.time} onChange={(e) => set("time", e.target.value)} className={field} /></Field>
            </div>
            <Field label="Material" className="sm:col-span-2">
              <Select value={f.materialId} onChange={(e) => set("materialId", e.target.value)} className={cls("materialId")}>
                <option value="">Choose the material</option>
                {groups.map(([g, list]) => (
                  <optgroup key={g} label={g}>{list.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</optgroup>
                ))}
              </Select>
              {tag("materialId")}
              {material?.hint && <span className="mt-1 block text-xs font-normal text-ink-soft">{material.hint}</span>}
            </Field>
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <Field label="Quantity">
                <input value={f.quantity} onChange={(e) => set("quantity", e.target.value)} inputMode="decimal" className={cls("quantity")} placeholder="0" />
                {tag("quantity")}
              </Field>
              <Field label="Unit">
                <Select value={f.unit} onChange={(e) => set("unit", e.target.value as Unit)} className={field}>
                  <option value="t">tonnes</option><option value="m3">m³</option><option value="bin">bins</option>
                </Select>
              </Field>
            </div>
            {f.unit === "bin" ? (
              <Field label="Bin size" hint="m³ per bin"><input value={f.binM3} onChange={(e) => set("binM3", e.target.value)} inputMode="decimal" className={field} /></Field>
            ) : f.unit === "t" ? (
              <label className="flex items-center gap-2 self-end pb-2.5 text-sm font-medium">
                <input type="checkbox" checked={f.weighbridge} onChange={(e) => set("weighbridge", e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Weighed on a weighbridge
              </label>
            ) : null}
          </div>
          {f.unit !== "t" && <p className="mt-2 text-xs text-ink-soft">Volumes and bins are turned into tonnes with an indicative density, and shown as estimated until a weighbridge ticket is entered.</p>}
          {f.materialId === "acm" && (
            <Field label="Sheeting in the load" hint="m², if it is sheeting" className="mt-4 block">
              <input value={f.sheetingM2} onChange={(e) => set("sheetingM2", e.target.value)} inputMode="decimal" className={`${field} max-w-xs`} />
            </Field>
          )}
          <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
            <label className="flex items-center gap-2"><input type="checkbox" checked={f.suspect} onChange={(e) => set("suspect", e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Might be contaminated, or from unknown fill</label>
            <label className="flex items-center gap-2"><input type="checkbox" checked={f.liquid} onChange={(e) => set("liquid", e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> It is a liquid, or has free liquid</label>
          </div>
        </Card>

        <Card className="p-5">
          <p className="font-display text-base font-extrabold">3. Who took it and where it went</p>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            <Field label="Carrier">
              <Select value={f.carrierId} onChange={(e) => set("carrierId", e.target.value)} className={cls("carrierId")}>
                <option value="">Our own vehicles</option>
                {v.subs.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </Select>
              {tag("carrierId")}
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Vehicle">
                <Select value={f.vehicle} onChange={(e) => set("vehicle", e.target.value)} className={field}>{VEHICLES.map((x) => <option key={x}>{x}</option>)}</Select>
              </Field>
              <Field label="Rego"><input value={f.vehicleRego} onChange={(e) => set("vehicleRego", e.target.value)} className={`${field} uppercase`} autoCapitalize="characters" /></Field>
            </div>
            <Field label="Receiving facility">
              <Select
                value={f.facilityId}
                onChange={(e) => {
                  const fac = facilities.find((x) => x.id === e.target.value);
                  setF((x) => ({ ...x, facilityId: e.target.value, destination: (fac?.type as DestinationType) ?? x.destination }));
                  setAi((a) => { const { facilityId: _g, ...r } = a; void _g; return r; });
                }}
                className={cls("facilityId")}
              >
                <option value="">None or not listed</option>
                {facilities.map((x) => <option key={x.id} value={x.id}>{x.name}{x.verifiedAt ? "" : " (not verified)"}</option>)}
              </Select>
              {tag("facilityId")}
              <Link href="/dashboard/environment/facilities" className="mt-1 block text-xs font-normal underline">Add a facility</Link>
            </Field>
            <Field label="Where it went">
              <Select value={f.destination} onChange={(e) => set("destination", e.target.value as DestinationType)} className={field}>
                {DESTINATIONS.map((d) => <option key={d}>{d}</option>)}
              </Select>
            </Field>
            <Field label="Ticket or docket number"><input value={f.ticketNo} onChange={(e) => set("ticketNo", e.target.value)} className={cls("ticketNo")} />{tag("ticketNo")}</Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Cost" hint="$"><input value={f.cost} onChange={(e) => set("cost", e.target.value)} inputMode="decimal" className={cls("cost")} />{tag("cost")}</Field>
              <Field label="Distance" hint="km to facility"><input value={f.distanceKm} onChange={(e) => set("distanceKm", e.target.value)} inputMode="decimal" className={field} /></Field>
            </div>
            <Field label="Notes" className="sm:col-span-2"><textarea value={f.notes} onChange={(e) => set("notes", e.target.value)} rows={2} className={field} /></Field>
          </div>
        </Card>

        {err && <p role="alert" className="rounded-lg border border-accent bg-accent/10 px-4 py-3 text-sm font-semibold">{err}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={btnDark}>Save load</button>
          <button type="button" onClick={() => save(true)} className={btnLight}>Save and add another</button>
        </div>
      </form>
      <Disclaimer j={v.env.config.jurisdiction} />
    </>
  );
}
