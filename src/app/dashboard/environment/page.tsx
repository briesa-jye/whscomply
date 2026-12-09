"use client";

import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { btnDark, btnLight, Card, CardHead, EmptyState, Field, field, PageHeading, Pill, Progress, Stat } from "@/components/app/ui";
import { CheckList, Disclaimer, StatusPill, UnverifiedBanner } from "@/components/env/bits";
import { dollars, tonnes, useEnv } from "@/components/env/useEnv";
import { fmtDate } from "@/lib/format";
import { markSetUp, projectLevyArea, setLevyArea, setTarget } from "@/lib/env/ops";
import { currentEmissions, diversion } from "@/lib/env/services";
import type { LevyArea } from "@/lib/env/types";

export default function EnvironmentOverview() {
  const v = useEnv();
  const { env } = v;
  const target = v.scopeId !== "all" ? env.targets.find((t) => t.projectId === v.scopeId) : undefined;
  const d = useMemo(() => diversion(v.loads, target?.diversionPct ?? null), [v.loads, target]);
  const em = currentEmissions(env.emissions).filter((e) => v.loads.some((m) => m.id === e.movementId));
  const emKg = em.reduce((s, e) => s + e.totalKg, 0);
  const levy = v.loads.reduce((s, m) => s + (m.levyEstimate ?? 0), 0);
  const noRate = v.loads.filter((m) => m.levyLiable && m.levyEstimate === null).length;
  const attention = v.loads.filter((m) => m.status === "flagged" || (m.status !== "verified" && m.checks?.level === "fail"));
  const toVerify = v.loads.filter((m) => m.status === "submitted").length;
  const factorDraft = env.config.factorSetId === "draft-2026";
  const project = v.project;
  const needsSetUp = !!project && !env.config.setUp.includes(project.id);

  return (
    <>
      <PageHeading
        compact
        title="Overview"
        sub={`${v.scopeLabel}. Every load of construction and demolition waste, whether it went somewhere lawful, what it cost and what was kept out of landfill.`}
        actions={
          <>
            <Link href="/dashboard/environment/capture" className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> Capture a load
            </Link>
            <Link href="/dashboard/environment/reports" className={btnLight}>Reports</Link>
          </>
        }
      />
      <UnverifiedBanner />

      {needsSetUp && project && <SetUp projectId={project.id} />}

      {env.movements.length === 0 ? (
        <Card>
          <EmptyState
            title="No loads recorded yet"
            body="Capture a skip or truck load from a docket, or load two demo projects (a Shellharbour demolition and rebuild and a Wollongong multi-unit build) to see how it works."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/dashboard/environment/capture" className={btnDark}>Capture a load</Link>
                <button type="button" onClick={() => v.loadEnvDemo()} className={btnLight}>Load the demo projects</button>
              </div>
            }
          />
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Waste recorded" value={tonnes(d.totalT)} note={`${v.loads.length} loads · ${d.estimatedShare}% of weight estimated`} />
            <Stat
              label="Diverted from landfill"
              value={`${d.divertedPct}%`}
              note={d.variance === null ? "No target set" : `${d.variance >= 0 ? "+" : ""}${d.variance} points against the ${target?.diversionPct}% target`}
              tone={d.variance !== null && d.variance < 0 ? "owed" : undefined}
            />
            <Stat label="Levy (estimate)" value={dollars(levy)} note={noRate ? `${noRate} load${noRate === 1 ? "" : "s"} with no rate loaded` : "The facility invoices the actual levy"} tone={noRate ? "owed" : undefined} />
            <Stat label="Emissions (estimate)" value={`${(Math.round(emKg / 100) / 10).toLocaleString("en-AU")} t CO2-e`} note={factorDraft ? "Placeholder factors. Not for reporting." : `${em.length} verified loads counted`} tone={factorDraft ? "owed" : undefined} />
          </div>

          {target && (
            <Card className="mt-4 p-5">
              <div className="mb-2 flex items-center justify-between text-sm">
                <p className="font-semibold">Diversion against the {target.source.toLowerCase()} target</p>
                <p className="tabular-nums text-ink-soft">{d.divertedPct}% of {target.diversionPct}%</p>
              </div>
              <Progress pct={Math.min(100, Math.round((d.divertedPct / Math.max(1, target.diversionPct)) * 100))} />
              <p className="mt-2 text-xs text-ink-soft">{target.note}</p>
            </Card>
          )}

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHead
                title="Needs attention"
                sub={attention.length ? `${attention.length} load${attention.length === 1 ? "" : "s"} failing a check or flagged` : `${toVerify} waiting for someone to verify`}
              />
              {attention.length === 0 ? (
                <p className="px-5 py-6 text-sm text-ink-soft">Nothing is failing a lawful-disposal check right now.</p>
              ) : (
                <ul className="divide-y divide-line">
                  {attention.slice(0, 5).map((m) => (
                    <li key={m.id} className="px-5 py-3">
                      <Link href={`/dashboard/environment/loads/${m.id}`} className="flex items-center justify-between gap-3 text-sm font-semibold hover:underline">
                        <span className="min-w-0 truncate">{fmtDate(m.date)} · {v.materialName(m.materialId)} · {tonnes(m.tonnes)}</span>
                        <StatusPill status={m.status} />
                      </Link>
                      <p className="mt-1 text-xs text-ink-soft">
                        {(m.checks?.items.filter((i) => i.level === "fail")[0]?.reason) ?? "Flagged for review."}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card>
              <CardHead title="By material" sub="Tonnes, from loads that are not drafts" />
              <ul className="divide-y divide-line">
                {d.byMaterial.slice(0, 6).map((x) => (
                  <li key={x.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <span>{v.materialName(x.id)}</span>
                    <span className="tabular-nums text-ink-soft">{tonnes(x.tonnes)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          <Card className="mt-4">
            <CardHead title="Latest loads" right={<Link href="/dashboard/environment/loads" className="text-sm font-semibold underline">All loads</Link>} />
            <ul className="divide-y divide-line">
              {v.loads.slice().sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((m) => (
                <li key={m.id}>
                  <Link href={`/dashboard/environment/loads/${m.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm hover:bg-tint/50">
                    <span className="min-w-0">
                      <span className="font-semibold">{v.materialName(m.materialId)}</span>{" "}
                      <span className="text-ink-soft">{tonnes(m.tonnes)} · {m.destination} · {fmtDate(m.date)}{v.all ? ` · ${v.projectName(m.projectId)}` : ""}</span>
                    </span>
                    <span className="flex items-center gap-2">
                      {m.checks && m.status !== "verified" && <Pill tone={m.checks.level === "pass" ? "ok" : m.checks.level === "warn" ? "owed" : "solid"}>{m.checks.level === "pass" ? "Checks pass" : m.checks.level === "warn" ? "Check" : "Fails"}</Pill>}
                      <StatusPill status={m.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          {attention[0]?.checks && (
            <Card className="mt-4">
              <CardHead title="Why the first one fails" sub="Every verdict shows its reason and what to do next" />
              <CheckList items={attention[0].checks.items} />
            </Card>
          )}
        </>
      )}
      <Disclaimer j={env.config.jurisdiction} />
    </>
  );
}

/** First-run for a project: confirm the levy area and set a target. Skippable. */
function SetUp({ projectId }: { projectId: string }) {
  const v = useEnv();
  const p = v.projects.find((x) => x.id === projectId)!;
  const found = projectLevyArea(v.env, p);
  const [area, setArea] = useState<LevyArea | "">(found.area ?? "");
  const [pct, setPct] = useState("70");
  const [err, setErr] = useState("");

  function finish() {
    const msg = v.envDo(`set up Environment and waste for ${p.name}`, p.id, (e, ctx) => {
      let n = area ? setLevyArea(e, p.id, area as LevyArea, ctx) : e;
      const x = Number(pct);
      if (pct.trim() !== "" && x >= 0 && x <= 100) n = setTarget(n, { projectId: p.id, diversionPct: x, source: "Internal", note: "Set when the project was set up." });
      return markSetUp(n, p.id);
    });
    setErr(msg ?? "");
  }

  return (
    <Card className="mb-6 p-5">
      <p className="font-display text-base font-extrabold">Set up {p.name}</p>
      <p className="mt-1 text-sm text-ink-soft">Two quick checks so levy and diversion are worked out properly. You can change them later.</p>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Levy area" hint={found.area ? `matched from the address: ${found.lga || "your pick"}` : "the address did not match a listed area"}>
          <Select value={area} onChange={(e) => setArea(e.target.value as LevyArea | "")} className={field}>
            <option value="">Not sure yet</option>
            <option value="Metropolitan">Metropolitan levy area</option>
            <option value="Regional">Regional levy area</option>
            <option value="None">Outside the levy area</option>
          </Select>
        </Field>
        <Field label="Diversion target" hint="% kept out of landfill, optional">
          <input value={pct} onChange={(e) => setPct(e.target.value.replace(/[^\d]/g, "").slice(0, 3))} inputMode="numeric" className={field} />
        </Field>
      </div>
      <p className="mt-3 text-xs text-ink-soft">
        Next: add the <Link href="/dashboard/environment/facilities" className="underline">carriers and facilities</Link> you use, then capture your first load.
      </p>
      {err && <p role="alert" className="mt-2 text-sm font-semibold">{err}</p>}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={finish} className={btnDark}>Finish set-up</button>
        <button type="button" onClick={() => v.envDo(`skipped Environment set-up for ${p.name}`, p.id, (e) => markSetUp(e, p.id))} className={btnLight}>Skip for now</button>
      </div>
    </Card>
  );
}
