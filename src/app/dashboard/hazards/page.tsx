"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAddOpen } from "@/components/app/useAddOpen";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { BarList, ChartCard, ColumnChart } from "@/components/app/charts";
import { flowNavigates } from "@/components/app/Modal";
import { ObservationForm } from "@/components/app/ObservationForm";
import {
  btnDark,
  Card,
  Chips,
  EmptyState,
  PageHeading,
  Pill,
  RiskPill,
  Stat,
} from "@/components/app/ui";
import { INCIDENT_FLOW, type Incident } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import {
  daysOpen,
  incidentMeasures,
  isLeading,
  nextToDo,
  observationColumns,
  OBSERVATION_SERIES,
  potentialCounts,
  stageCounts,
} from "@/lib/incidents";

const FILTERS = ["Open", "Closed", "All"] as const;
const KINDS = ["Every type", "Near miss", "Hazard"] as const;
type Kind = (typeof KINDS)[number];
const SPANS = ["6 months", "12 months"] as const;

const pct = (n: number, max: number) => (max ? (n / max) * 100 : 0);

/**
 * The register of hazards and near misses: the warnings. It is apart from the incident register
 * because nobody was hurt and nothing was damaged. The records are the same kind as incidents, so
 * each one opens on the same page and follows the same short steps.
 */
export default function HazardsPage() {
  const s = useScope();
  const router = useRouter();
  const [f, setF] = useState<(typeof FILTERS)[number]>("Open");
  const [kind, setKind] = useState<Kind>("Every type");
  const [q, setQ] = useState("");
  const [span, setSpan] = useState<(typeof SPANS)[number]>("6 months");
  const [adding, setAdding] = useAddOpen();

  const everything = s.incidentsIn;
  const all = useMemo(() => everything.filter(isLeading), [everything]);
  const harm = everything.length - all.length;
  const m = useMemo(() => incidentMeasures(all), [all]);
  const cols = useMemo(
    () => observationColumns(all, span === "6 months" ? 6 : 12),
    [all, span],
  );
  const near = all.filter((i) => i.type === "Near miss").length;
  const hazards = all.length - near;
  const stages = stageCounts(all);
  const maxStage = Math.max(1, ...Object.values(stages));
  const worst = potentialCounts(all);
  const maxWorst = Math.max(1, ...worst.map((w) => w.n));

  const actionsFor = (i: Incident) =>
    s.actionsIn.filter(
      (a) =>
        a.source === "Incident" &&
        a.sourceLabel === i.title &&
        a.projectId === i.projectId,
    );

  const list = all
    .filter(
      (i) =>
        (f === "All" ||
          (f === "Closed" ? i.status === "Closed" : i.status !== "Closed")) &&
        (kind === "Every type" || i.type === kind) &&
        `${i.title} ${i.type} ${i.location} ${i.reporter}`
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  return (
    <>
      <PageHeading
        title="Hazards and near misses"
        sub="Unsafe conditions noticed and events that nearly caused harm. These are the reports a site wants more of: each one is a chance to fix something before it hurts someone."
        actions={
          <button
            type="button"
            onClick={() => setAdding(true)}
            className={btnDark}
          >
            <Icon name="plus" className="h-4 w-4" /> Report hazard or near miss
          </button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label="Open reports"
          value={String(m.open)}
          note={
            m.open
              ? `oldest open is ${m.oldest} day${m.oldest === 1 ? "" : "s"}`
              : "nothing open"
          }
          tone={m.oldest !== null && m.oldest > 14 ? "owed" : undefined}
        />
        <Stat
          label="Near misses"
          value={String(near)}
          note="happened, with no harm"
        />
        <Stat
          label="Hazards"
          value={String(hazards)}
          note="noticed before anything happened"
        />
        <Stat
          label="Reports to each incident"
          value={harm ? (all.length / harm).toFixed(1) : String(all.length)}
          note={
            harm
              ? `${all.length} warnings, ${harm} incidents`
              : "warnings, with no incidents"
          }
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <ChartCard
          title="Reports by month"
          sub="Near misses and hazards reported. A rising line means people are speaking up."
        >
          <div className="px-5 pt-4">
            <Chips value={span} options={[...SPANS]} onChange={setSpan} />
          </div>
          <ColumnChart cols={cols} series={OBSERVATION_SERIES} unit="report" />
        </ChartCard>
        <ChartCard
          title="What it could have been"
          sub="Worst credible outcome of each report"
        >
          <BarList
            rows={worst.map((w) => ({
              key: w.level,
              label: w.level,
              pct: pct(w.n, maxWorst),
              note: String(w.n),
              hot: (w.level === "Extreme" || w.level === "High") && w.n > 0,
            }))}
          />
        </ChartCard>
      </div>

      <div className="mb-6">
        <ChartCard
          title="Where they are"
          sub="Each report by the step it has reached"
        >
          <BarList
            rows={INCIDENT_FLOW.map((st) => ({
              key: st,
              label: st,
              pct: pct(stages[st], maxStage),
              note: String(stages[st]),
            }))}
          />
        </ChartCard>
      </div>

      <Card>
        <div className="space-y-3 border-b border-line px-5 py-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Chips value={f} options={[...FILTERS]} onChange={setF} />
            <span className="text-xs text-ink-soft">
              {list.length} report{list.length === 1 ? "" : "s"}
            </span>
          </div>
          <label className="flex items-center gap-2 rounded-full bg-bg px-3 py-2 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" className="h-4 w-4" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search title, location or reporter"
              aria-label="Search hazards and near misses"
              className="w-full bg-transparent text-ink outline-none placeholder:text-ink-soft"
            />
          </label>
          <Chips value={kind} options={[...KINDS]} onChange={setKind} />
        </div>
        {list.length === 0 ? (
          <EmptyState
            title="No hazards or near misses here."
            body="Reporting them early is the cheapest way to find what could hurt someone."
          />
        ) : (
          <ul>
            {list.map((i) => {
              const todo = nextToDo(i, actionsFor(i));
              return (
                <li key={i.id} className="border-b border-line last:border-0">
                  <Link
                    href={`/dashboard/incidents/${i.id}`}
                    className="grid items-center gap-3 px-5 py-4 transition-colors hover:bg-tint/60 md:grid-cols-[2fr_1.2fr_auto]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {i.title}
                      </span>
                      <span className="block truncate text-xs text-ink-soft">
                        {s.all &&
                          `${s.projects.find((p) => p.id === i.projectId)?.name} · `}
                        {fmtDate(i.date)} {i.time} · {i.location}
                      </span>
                      <span className="mt-1.5 flex flex-wrap gap-2">
                        <Pill tone="neutral">{i.type}</Pill>
                        {i.potential && (
                          <span className="flex items-center gap-1.5 text-xs text-ink-soft">
                            could have been <RiskPill level={i.potential} />
                          </span>
                        )}
                      </span>
                    </span>
                    <span className="min-w-0">
                      <span className="flex flex-wrap items-center gap-2">
                        <Pill tone={i.status === "Closed" ? "ok" : "owed"}>
                          {i.status}
                        </Pill>
                        {i.status !== "Closed" && (
                          <span className="text-xs text-ink-soft">
                            {daysOpen(i)}d open
                          </span>
                        )}
                      </span>
                      {todo && (
                        <span className="mt-1 block truncate text-xs text-ink-soft">
                          Next: {todo}
                        </span>
                      )}
                    </span>
                    <span className="flex items-center gap-2 justify-self-end">
                      {i.notifiable === true && (
                        <Pill tone="solid">Notifiable</Pill>
                      )}
                      <Icon name="arrow" className="h-4 w-4 text-ink-soft" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
      {adding && (
        <ObservationForm
          onClose={() => setAdding(false)}
          onReported={(id) => {
            flowNavigates();
            router.push(`/dashboard/incidents/${id}`);
          }}
        />
      )}
    </>
  );
}
