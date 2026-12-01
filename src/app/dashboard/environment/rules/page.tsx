"use client";

import { Select } from "@/components/app/Select";
import { useState } from "react";
import { btnDark, btnLight, Card, CardHead, Field, field, PageHeading, Pill } from "@/components/app/ui";
import { Disclaimer, UnverifiedBanner } from "@/components/env/bits";
import { useEnv } from "@/components/env/useEnv";
import { FACTOR_SETS, factorSetFor } from "@/lib/env/jurisdictions";
import { addWorkspaceRate, recalcEmissions, setDensity } from "@/lib/env/ops";
import type { LevyArea, Source } from "@/lib/env/types";

const Src = ({ s }: { s: Source }) => (
  <span className="text-xs text-ink-soft">
    <a href={s.url} target="_blank" rel="noopener noreferrer" className="underline">{s.doc}</a>
    {s.section ? `, ${s.section}` : ""} · {s.retrieved ? `read ${s.retrieved}` : "not retrieved yet"}
    {s.note ? ` · ${s.note}` : ""}
  </span>
);

const Status = ({ s }: { s: Source }) => (s.verified ? <Pill tone="ok">Verified</Pill> : <Pill tone="owed">Not verified</Pill>);

export default function RulesPage() {
  const v = useEnv();
  const { env, a } = v;
  const set = factorSetFor(env.config.factorSetId);
  const canRef = v.allowed("manageReference");
  const [err, setErr] = useState("");
  const [rate, setRate] = useState({ area: "Metropolitan" as LevyArea, rate: "", from: "2026-07-01", to: "2027-06-30" });
  const rates = [...env.rates, ...a.levyRates].filter((r) => r.jurisdiction === a.jurisdiction);
  const superseded = env.emissions.filter((e) => e.supersededBy).length;

  return (
    <>
      <PageHeading compact title="Rules and rates" sub={`${a.name} (${a.regulator}). Every rate, threshold and factor the module uses is data, with its source and whether anyone has checked it. A record keeps the version that applied on its date.`} />
      <UnverifiedBanner />
      {err && <p role="alert" className="mb-4 rounded-lg border border-accent bg-accent/10 px-4 py-3 text-sm font-semibold">{err}</p>}

      <Card className="mb-4">
        <CardHead title="Waste levy rates" sub="Per tonne, by levy area. Rates change on 1 July each year." />
        <ul className="divide-y divide-line text-sm">
          {rates.map((r) => (
            <li key={r.id} className="flex flex-wrap items-start justify-between gap-2 px-5 py-3">
              <div className="min-w-0">
                <p className="font-semibold">{r.area} · ${r.ratePerTonne.toFixed(2)} per tonne <span className="font-normal text-ink-soft">· {r.effectiveFrom} to {r.effectiveTo ?? "now"}</span></p>
                <Src s={r.source} />
              </div>
              <div className="flex gap-2">{r.workspace && <Pill>Added here</Pill>}<Status s={r.source} /></div>
            </li>
          ))}
        </ul>
        <div className="border-t border-line p-5">
          <p className="text-sm font-semibold">No rate is loaded from 1 July 2026</p>
          <p className="mt-0.5 text-xs text-ink-soft">Loads dated after the last rate show &ldquo;rate not loaded&rdquo; instead of reusing last year&rsquo;s rate. Add the new rate from the EPA page when it is published.</p>
          {canRef ? (
            <form className="mt-3 grid gap-3 sm:grid-cols-5" onSubmit={(e) => {
              e.preventDefault();
              const n = Number(rate.rate);
              if (!(n > 0)) return setErr("Enter the rate per tonne.");
              if (rate.to < rate.from) return setErr("The end date is before the start date.");
              setErr(v.envDo(`added a ${rate.area} levy rate of $${n}/t from ${rate.from}`, "all", (x, c) => addWorkspaceRate(x, { jurisdiction: a.jurisdiction, area: rate.area, ratePerTonne: n, effectiveFrom: rate.from, effectiveTo: rate.to, source: { doc: "Entered in this workspace from the EPA page", url: "https://www.epa.nsw.gov.au/your-environment/waste/waste-levy", retrieved: null, verified: false, note: "Check against the EPA before use." } }, c)) ?? "");
            }}>
              <Field label="Area"><Select value={rate.area} onChange={(e) => setRate({ ...rate, area: e.target.value as LevyArea })} className={field}><option>Metropolitan</option><option>Regional</option></Select></Field>
              <Field label="$ per tonne"><input value={rate.rate} onChange={(e) => setRate({ ...rate, rate: e.target.value })} inputMode="decimal" className={field} /></Field>
              <Field label="From"><input type="date" value={rate.from} onChange={(e) => setRate({ ...rate, from: e.target.value })} className={field} /></Field>
              <Field label="To"><input type="date" value={rate.to} onChange={(e) => setRate({ ...rate, to: e.target.value })} className={field} /></Field>
              <div className="flex items-end"><button type="submit" className={btnDark}>Add rate</button></div>
            </form>
          ) : <p className="mt-2 text-xs text-ink-soft">Only an Owner or Admin can add a rate.</p>}
        </div>
      </Card>

      <Card className="mb-4">
        <CardHead title="Tracking rules" sub="When a load needs to be tracked in the EPA system" />
        <ul className="divide-y divide-line text-sm">
          {a.tracking.map((r) => (
            <li key={r.id} className="px-5 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <p className="font-semibold">{r.requirement}</p><Status s={r.source} />
              </div>
              <p className="text-xs text-ink-soft">{r.thresholdKg ? `${r.thresholdKg} kg` : ""}{r.thresholdKg && r.thresholdM2 ? " or " : ""}{r.thresholdM2 ? `${r.thresholdM2} m²` : ""}{r.leavesState ? "leaves the state" : ""} · from {r.effectiveFrom}</p>
              <Src s={r.source} />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mb-4">
        <CardHead title="Emission factors" sub={`${set.name} · ${set.scope}`} right={<Status s={set.source} />} />
        <div className="space-y-3 p-5 text-sm">
          <p className="text-ink-soft">{set.source.note}</p>
          <Src s={set.source} />
          <details>
            <summary className="cursor-pointer font-semibold">Factors in this set ({set.factors.length})</summary>
            <div className="mt-2 max-h-72 overflow-auto rounded-lg border border-line">
              <table className="w-full text-left text-xs">
                <thead className="sticky top-0 bg-tint"><tr><th className="px-3 py-2">Category</th><th className="px-3 py-2">Treatment</th><th className="px-3 py-2 text-right">kg CO2-e per tonne</th></tr></thead>
                <tbody>{set.factors.map((f, i) => <tr key={i} className="border-t border-line"><td className="px-3 py-1.5">{f.category}</td><td className="px-3 py-1.5">{f.treatment}</td><td className="px-3 py-1.5 text-right tabular-nums">{f.kgCO2ePerTonne}</td></tr>)}</tbody>
              </table>
            </div>
          </details>
          {canRef && (
            <div className="flex flex-wrap items-center gap-3">
              <Select aria-label="Factor set" value={env.config.factorSetId} onChange={(e) => setErr(v.envDo(`recalculated emissions with ${e.target.value}`, "all", (x, c) => recalcEmissions(x, e.target.value, c), { from: env.config.factorSetId, to: e.target.value }) ?? "")} className={`${field} max-w-xs`}>
                {FACTOR_SETS.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
              </Select>
              <button type="button" onClick={() => setErr(v.envDo("recalculated emissions", "all", (x, c) => recalcEmissions(x, x.config.factorSetId, c)) ?? "")} className={btnLight}>Recalculate verified loads</button>
              <span className="text-xs text-ink-soft">{superseded} earlier figure{superseded === 1 ? "" : "s"} kept for the record</span>
            </div>
          )}
        </div>
      </Card>

      <Card className="mb-4">
        <CardHead title="Levy areas" sub="Matched from the project address. Confirm each against the EPA list." />
        <ul className="divide-y divide-line text-sm">
          {a.levyAreas.map((l) => (
            <li key={l.lga} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2.5">
              <span><span className="font-semibold capitalize">{l.lga}</span> <span className="text-ink-soft">· {l.area} · {l.places.slice(0, 4).join(", ")}{l.places.length > 4 ? "…" : ""}</span></span>
              <Status s={l.source} />
            </li>
          ))}
        </ul>
      </Card>

      <Card className="mb-4">
        <CardHead title="Waste classes" sub="Suggestions come from these. A person confirms every class." />
        <ul className="divide-y divide-line text-sm">
          {a.classes.map((c) => (
            <li key={c.code} className="px-5 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2"><p className="font-semibold">{c.name}</p><Status s={c.source} /></div>
              <p className="text-ink-soft">{c.description}</p>
              <Src s={c.source} />
            </li>
          ))}
        </ul>
      </Card>

      <Card>
        <CardHead title="Densities" sub="Used only when a load has no weighbridge ticket. Loads using them show as estimated." />
        <ul className="divide-y divide-line text-sm">
          {a.materials.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-2">
              <span>{m.name} <span className="text-ink-soft">· default {m.density} t/m³</span></span>
              <input aria-label={`Density for ${m.name}`} defaultValue={env.config.densities[m.id] ?? ""} placeholder={String(m.density)} inputMode="decimal" disabled={!canRef}
                onBlur={(e) => { const n = Number(e.target.value); const next = e.target.value.trim() === "" ? null : n > 0 && n < 10 ? n : undefined; if (next === undefined) return setErr("Density must be between 0 and 10 t/m³."); if ((env.config.densities[m.id] ?? null) !== next) setErr(v.envDo(`set the density of ${m.name}`, "all", (x) => setDensity(x, m.id, next)) ?? ""); }}
                className="w-24 rounded-lg border border-line bg-bg px-2 py-1.5 text-right text-sm tabular-nums" />
            </li>
          ))}
        </ul>
      </Card>
      <Disclaimer j={env.config.jurisdiction} />
    </>
  );
}
