"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { useAddOpen } from "@/components/app/useAddOpen";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { IncidentForm } from "@/components/app/forms";
import { BarList, ChartCard, ColumnChart } from "@/components/app/charts";
import { flowNavigates } from "@/components/app/Modal";
import {
  btnDark,
  btnLight,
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
  causeCounts,
  daysOpen,
  incidentColumns,
  incidentMeasures,
  INCIDENT_KINDS,
  INCIDENT_TYPES,
  isLeading,
  isLostOutcome,
  isObservationType,
  isLostTime,
  nextToDo,
  outcomeLabel,
  potentialCounts,
  stageCounts,
  typeCounts,
  WARNING_SERIES,
} from "@/lib/incidents";

const FILTERS = ["Open", "Closed", "All"] as const;
const REPORT_TYPES = INCIDENT_TYPES.filter((t) => !isObservationType(t));
const KINDS = ["Every type", ...REPORT_TYPES] as const;
type Kind = (typeof KINDS)[number];
const SPANS = ["6 months", "12 months"] as const;

const pct = (n: number, max: number) => (max ? (n / max) * 100 : 0);

export default function IncidentsPage() {
  const s = useScope();
  const router = useRouter();
  const [f, setF] = useState<(typeof FILTERS)[number]>("Open");
  const [kind, setKind] = useState<Kind>("Every type");
  const [q, setQ] = useState("");
  const [span, setSpan] = useState<(typeof SPANS)[number]>("6 months");
  const [adding, setAdding] = useAddOpen();

  // hazards and near misses have their own register, but they feed the warnings graph
  const everything = s.incidentsIn;
  const all = useMemo(
    () => everything.filter((i) => !isLeading(i)),
    [everything],
  );
  const m = useMemo(() => incidentMeasures(all), [all]);
  const warned = useMemo(() => incidentMeasures(everything), [everything]);
  const cols = useMemo(
    () => incidentColumns(everything, span === "6 months" ? 6 : 12),
    [everything, span],
  );
  const types = typeCounts(all).filter((t) => !isObservationType(t.type));
  const maxType = Math.max(1, ...types.map((t) => t.n));
  const stages = stageCounts(all);
  const maxStage = Math.max(1, ...Object.values(stages));
  const causes = causeCounts(all).slice(0, 5);
  const maxCause = Math.max(1, ...causes.map((c) => c.n));
  const worst = potentialCounts(all);
  const maxWorst = Math.max(1, ...worst.map((w) => w.n));
  const lastLti = all
    .filter(isLostTime)
    .sort((a, b) => b.date.localeCompare(a.date))[0];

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
        `${i.title} ${i.type} ${i.location} ${i.reporter} ${i.injured?.name ?? ""}`
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));

  return (
    <>
      <PageHeading
        title="Incidents"
        sub="Injuries, illnesses, damage, plant incidents and dangerous incidents. Each one follows the same steps until it is closed out, and how far it goes depends on what happened and what could have happened. Hazards and near misses are in their own register."
        actions={
          <>
            <Link href="/dashboard/hazards" className={btnLight}>
              Hazards and near misses
            </Link>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={btnDark}
            >
              <Icon name="plus" className="h-4 w-4" /> Report incident
            </button>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat
          label="Open incidents"
          value={String(m.open)}
          note={
            m.awaiting
              ? `${m.awaiting} to assess for notifiability`
              : m.notifiable
                ? `${m.notifiable} notifiable on record`
                : "none waiting on you"
          }
          tone={m.awaiting ? "owed" : undefined}
        />
        <Stat
          label="Days since a lost time injury"
          value={m.sinceLti === null ? "None" : String(m.sinceLti)}
          note={
            lastLti
              ? `last on ${fmtDate(lastLti.date)}`
              : "no lost time injuries recorded"
          }
        />
        <Stat
          label="Near misses and hazards"
          value={String(warned.warnings)}
          note={
            m.injuries
              ? `${(warned.warnings / m.injuries).toFixed(1)} for every injury or illness`
              : "reported, with no injuries"
          }
        />
        <Stat
          label="Average days to close"
          value={m.avgClose === null ? "n/a" : String(m.avgClose)}
          note={
            m.oldest !== null
              ? `oldest open is ${m.oldest} day${m.oldest === 1 ? "" : "s"}`
              : "nothing open"
          }
          tone={m.oldest !== null && m.oldest > 30 ? "owed" : undefined}
        />
      </div>

      <div className="mb-6 grid gap-6 lg:grid-cols-[2fr_1fr]">
        <ChartCard
          title="Incidents by month"
          sub="Warnings reported, against harm and damage. More warnings and less harm is the direction you want."
        >
          <div className="px-5 pt-4">
            <Chips value={span} options={[...SPANS]} onChange={setSpan} />
          </div>
          <ColumnChart cols={cols} series={WARNING_SERIES} unit="report" />
        </ChartCard>
        <ChartCard title="By type" sub="Every report in this view">
          <BarList
            rows={types.map((t) => ({
              key: t.type,
              label: t.type,
              pct: pct(t.n, maxType),
              note: String(t.n),
              hot:
                t.n > 0 &&
                (t.type === "Dangerous incident" || t.type === "Injury"),
            }))}
          />
        </ChartCard>
      </div>

      <div className="mb-6 grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        <ChartCard
          title="Where they are"
          sub="Each incident by the step it has reached"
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
        <ChartCard
          title="Why they happen"
          sub="The most common cause factors found"
        >
          {causes.length === 0 ? (
            <EmptyState
              title="No causes recorded yet."
              body="They appear as investigations are finished."
            />
          ) : (
            <BarList
              rows={causes.map((c) => ({
                key: c.label,
                label: c.label,
                pct: pct(c.n, maxCause),
                note: String(c.n),
              }))}
            />
          )}
        </ChartCard>
        <ChartCard
          title="What it could have been"
          sub="Worst credible outcome, however it ended"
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
              placeholder="Search title, type, location, reporter or person"
              aria-label="Search incidents"
              className="w-full bg-transparent text-ink outline-none placeholder:text-ink-soft"
            />
          </label>
          <Chips value={kind} options={[...KINDS]} onChange={setKind} />
        </div>
        {list.length === 0 ? (
          <EmptyState
            title="No incidents here."
            body="Near misses and hazards are in their own register."
          />
        ) : (
          <ul>
            {list.map((i) => {
              const todo = nextToDo(i, actionsFor(i));
              const kindInfo = INCIDENT_KINDS.find((k) => k.type === i.type);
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
                        {i.injured?.name && ` · ${i.injured.name}`}
                      </span>
                      <span className="mt-1.5 flex flex-wrap gap-2">
                        <Pill tone="neutral">{i.type}</Pill>
                        {i.type === "Injury" && i.outcome && (
                          <Pill
                            tone={
                              isLostOutcome(i.outcome) ? "solid" : "neutral"
                            }
                          >
                            {outcomeLabel(i.outcome)}
                          </Pill>
                        )}
                        <RiskPill level={i.severity} />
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
                      {i.notifiable === null && i.status !== "Closed" && (
                        <Pill tone="owed">Assess</Pill>
                      )}
                      {i.notifiable === true && (
                        <Pill tone="solid">Notifiable</Pill>
                      )}
                      {kindInfo &&
                        i.potential &&
                        i.potential !== i.severity && (
                          <span
                            className="hidden text-xs text-ink-soft xl:inline"
                            title="The worst it could credibly have been"
                          >
                            could be {i.potential}
                          </span>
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
        <IncidentForm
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
