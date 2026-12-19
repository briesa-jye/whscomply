"use client";

import { actionFrom } from "@/lib/links";
import { useActionClose } from "@/components/app/ActionClose";
import Link from "next/link";
import { useMemo } from "react";
import { useScope } from "./DemoStore";
import { BarList, ChartCard, ColumnChart } from "./charts";
import {
  projectApprovals,
  projectCharts,
  projectSummary,
  RISK_LEVELS,
} from "./projectSummary";
import { useAttention } from "./useAttention";
import {
  Avatar,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  Pill,
  RiskPill,
  Stat,
} from "./ui";
import { daysUntil, INCIDENT_FLOW, type Project } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import {
  causeCounts,
  daysOpen,
  incidentColumns,
  incidentMeasures,
  isLostTime,
  nextToDo,
  potentialCounts,
  stageCounts,
  typeCounts,
  WARNING_SERIES,
} from "@/lib/incidents";

const initialsOf = (name: string) =>
  name
    .split(" ")
    .map((x) => x[0])
    .join("");

const dueText = (d: number) =>
  d < 0
    ? `Overdue ${-d} day${d === -1 ? "" : "s"}`
    : d === 0
      ? "Due today"
      : `In ${d} day${d === 1 ? "" : "s"}`;

const plural = (n: number, one: string, many = `${one}s`) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * One project at a glance: who is on site, what needs doing, and where each part of its safety
 * system stands. Everything here is this project's, whichever project the top bar has picked.
 * Opening a module from here switches the top bar to this project, so the module opens on it.
 */
export function ProjectDashboard({
  project: p,
  onTab,
}: {
  project: Project;
  onTab: (tab: "Site access" | "Details") => void;
}) {
  const s = useScope(p.id);
  const close = useActionClose();
  const attention = useAttention(p.id);
  const sum = useMemo(() => projectSummary(s, p), [s, p]);
  const charts = useMemo(() => projectCharts(s), [s]);
  const approvals = useMemo(() => projectApprovals(s, p), [s, p]);
  const go = () => s.setProject(p.id);
  const inc = s.incidentsIn;
  const im = useMemo(() => incidentMeasures(inc), [inc]);
  const incCols = useMemo(() => incidentColumns(inc, 6), [inc]);
  const kinds = typeCounts(inc).filter((k) => k.n > 0);
  const maxKind = Math.max(1, ...kinds.map((k) => k.n));
  const stages = stageCounts(inc);
  const causes = causeCounts(inc).slice(0, 5);
  const maxCause = Math.max(1, ...causes.map((c) => c.n));
  const worst = potentialCounts(inc);
  const maxWorst = Math.max(1, ...worst.map((w) => w.n));
  const lastLti = inc
    .filter(isLostTime)
    .sort((x, y) => y.date.localeCompare(x.date))[0];
  const openInc = inc
    .filter((i) => i.status !== "Closed")
    .sort((x, y) => `${y.date} ${y.time}`.localeCompare(`${x.date} ${x.time}`));
  const incActions = (i: (typeof inc)[number]) =>
    s.actionsIn.filter((a) => actionFrom(a, "Incident", i));
  const openActions = s.actionsIn
    .filter((a) => a.status === "Open")
    .sort((a, b) => a.due.localeCompare(b.due));

  const crew = s.workers.filter((w) => p.onSite.includes(w.id));
  const company = (id: string) =>
    id === "own"
      ? s.settings.company.name
      : (s.subs.find((x) => x.id === id)?.name ?? "Contractor");
  const talks = s.talksIn
    .filter((t) => daysUntil(t.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 3);
  const audit = s.auditIn.slice(0, 5);

  return (
    <div className="space-y-6">
      {close.dialog}
      <div>
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="font-mono text-[11px] uppercase tracking-widest text-ink-soft">
            Incidents on this project
          </p>
          <Link
            href="/dashboard/incidents"
            onClick={go}
            className="text-xs font-semibold underline"
          >
            Open the register
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat
            label="Open incidents"
            value={String(im.open)}
            note={
              im.awaiting
                ? `${im.awaiting} to assess for notifiability`
                : im.notifiable
                  ? `${im.notifiable} notifiable on record`
                  : "none waiting on you"
            }
            tone={im.awaiting ? "owed" : undefined}
          />
          <Stat
            label="Days since a lost time injury"
            value={im.sinceLti === null ? "None" : String(im.sinceLti)}
            note={
              lastLti
                ? `last on ${fmtDate(lastLti.date)}`
                : "no lost time injuries recorded"
            }
          />
          <Stat
            label="Near misses and hazards"
            value={String(im.warnings)}
            note={
              im.injuries
                ? `${(im.warnings / im.injuries).toFixed(1)} for every injury or illness`
                : "reported, with no injuries"
            }
          />
          <Stat
            label="Average days to close"
            value={im.avgClose === null ? "n/a" : String(im.avgClose)}
            note={
              im.oldest !== null
                ? `oldest open is ${im.oldest} day${im.oldest === 1 ? "" : "s"}`
                : "nothing open"
            }
            tone={im.oldest !== null && im.oldest > 30 ? "owed" : undefined}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <ChartCard
          title="Incidents by month"
          sub="Warnings reported, against harm and damage. More warnings and less harm is the direction you want."
        >
          <ColumnChart cols={incCols} series={WARNING_SERIES} unit="report" />
        </ChartCard>
        <Card>
          <CardHead
            title="Open incidents"
            sub="Each with the next thing to do"
            right={
              <Pill tone={openInc.length ? "owed" : "ok"}>
                {openInc.length} open
              </Pill>
            }
          />
          {openInc.length === 0 ? (
            <EmptyState
              title="No open incidents."
              body="Everything reported on this project has been closed out."
            />
          ) : (
            <ul>
              {openInc.slice(0, 5).map((i) => {
                const todo = nextToDo(i, incActions(i));
                return (
                  <li key={i.id} className="border-b border-line last:border-0">
                    <Link
                      href={`/dashboard/incidents/${i.id}`}
                      onClick={go}
                      className="row-hover block px-5 py-3"
                    >
                      <span className="flex items-center gap-2">
                        <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                          {i.title}
                        </span>
                        <RiskPill level={i.severity} />
                      </span>
                      <span className="mt-0.5 block truncate text-xs text-ink-soft">
                        {i.type} · {i.status} · {daysOpen(i)}d open
                        {todo && ` · Next: ${todo}`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
          {openInc.length > 5 && (
            <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
              Showing the 5 most recent of {openInc.length}.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <ChartCard title="By type" sub="Every report on this project">
          {kinds.length === 0 ? (
            <EmptyState title="Nothing reported yet." />
          ) : (
            <BarList
              rows={kinds.map((k) => ({
                key: k.type,
                label: k.type,
                pct: (k.n / maxKind) * 100,
                note: String(k.n),
                hot: k.type === "Dangerous incident" || k.type === "Injury",
              }))}
            />
          )}
        </ChartCard>
        <ChartCard title="Where they are" sub="By the step each has reached">
          <BarList
            rows={INCIDENT_FLOW.map((st) => ({
              key: st,
              label: st,
              pct: (stages[st] / Math.max(1, ...Object.values(stages))) * 100,
              note: String(stages[st]),
            }))}
          />
        </ChartCard>
        <ChartCard title="Why they happen" sub="The most common cause factors">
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
                pct: (c.n / maxCause) * 100,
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
              pct: (w.n / maxWorst) * 100,
              note: String(w.n),
              hot: (w.level === "Extreme" || w.level === "High") && w.n > 0,
            }))}
          />
        </ChartCard>
      </div>

      <div>
        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
          On site and owed
        </p>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <Stat
            label="On site now"
            value={String(sum.crewOnSite + sum.visitorsOn)}
            note={`${plural(sum.crewOnSite, "worker")} and ${plural(sum.visitorsOn, "visitor")}${sum.awaitingInduction ? ` · ${sum.awaitingInduction} awaiting induction` : ""}`}
          />
          <Stat
            label="SWMS signatures owed"
            value={String(sum.unsigned)}
            note={
              sum.unsigned
                ? "Work cannot start until signed"
                : sum.swmsActive
                  ? "Every crew is signed"
                  : "No active SWMS"
            }
            tone={sum.unsigned ? "owed" : undefined}
          />
          <Stat
            label="Tickets and insurances expiring"
            value={String(sum.expiring.length)}
            note={
              sum.expiring[0]
                ? `${sum.expiring[0].who}, ${sum.expiring[0].d < 0 ? "expired" : `in ${sum.expiring[0].d} days`}`
                : "None in 60 days"
            }
            tone={sum.expiring.length ? "owed" : undefined}
          />
          <Stat
            label="Open actions"
            value={String(sum.openActions)}
            note={`${sum.overdueActions} overdue · ${plural(sum.incidentsOpen, "open incident")}`}
            tone={sum.overdueActions ? "owed" : undefined}
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHead
            title="Open corrective actions"
            sub="Raised from incidents, inspections, risks and audits, soonest due first"
            right={
              <div className="flex items-center gap-3">
                <Pill tone={sum.overdueActions ? "owed" : "neutral"}>
                  {openActions.length} open
                  {sum.overdueActions ? ` · ${sum.overdueActions} overdue` : ""}
                </Pill>
                <Link
                  href="/dashboard/actions"
                  onClick={go}
                  className="text-xs font-semibold underline"
                >
                  All
                </Link>
              </div>
            }
          />
          {openActions.length === 0 ? (
            <EmptyState
              title="No open corrective actions."
              body="Everything raised on this project has been closed out."
            />
          ) : (
            <ul>
              {openActions.slice(0, 6).map((a) => {
                const d = daysUntil(a.due);
                return (
                  <li
                    key={a.id}
                    className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {a.title}
                      </span>
                      <span className="block truncate text-xs text-ink-soft">
                        {a.source}: {a.sourceLabel} · {a.owner}
                      </span>
                    </span>
                    <Pill tone={d < 0 ? "solid" : d <= 7 ? "owed" : "neutral"}>
                      {dueText(d)}
                    </Pill>
                    {!p.closedAt && (
                      <button
                        type="button"
                        onClick={() => close.request(a)}
                        aria-label={`Mark done: ${a.title}`}
                        className={`${btnLight} !px-3 !py-1.5 text-xs`}
                      >
                        Done
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {openActions.length > 6 && (
            <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
              Showing the 6 soonest due of {openActions.length}.
            </p>
          )}
        </Card>

        <Card>
          <CardHead
            title="Pending approvals"
            sub="Waiting for you to approve or decline"
            right={
              <Pill tone={approvals.length ? "owed" : "ok"}>
                {approvals.length} waiting
              </Pill>
            }
          />
          {approvals.length === 0 ? (
            <EmptyState
              title="Nothing is waiting for approval."
              body="Permits, plant, chemicals, subcontractor onboarding and site access are all decided."
            />
          ) : (
            <ul>
              {approvals.slice(0, 8).map((a) => {
                const inner = (
                  <>
                    <span className="w-28 shrink-0 text-xs font-semibold text-ink-soft">
                      {a.kind}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">
                        {a.title}
                      </span>
                      <span className="block truncate text-xs text-ink-soft">
                        {a.detail}
                      </span>
                    </span>
                    <span className="text-xs font-semibold underline">
                      Review
                    </span>
                  </>
                );
                const cls =
                  "row-hover flex items-center gap-3 border-b border-line px-5 py-3 last:border-0 w-full text-left";
                return (
                  <li key={a.id}>
                    {a.href ? (
                      <Link href={a.href} onClick={go} className={cls}>
                        {inner}
                      </Link>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onTab("Site access")}
                        className={cls}
                      >
                        {inner}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {approvals.length > 8 && (
            <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
              Showing 8 of {approvals.length}.
            </p>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <CardHead
            title="Needs attention"
            sub="Overdue and due soon on this project, ranked by urgency"
            right={
              <Pill tone={attention.length ? "owed" : "ok"}>
                {attention.length} items
              </Pill>
            }
          />
          {attention.length === 0 ? (
            <EmptyState
              title="Nothing needs you on this project."
              body="Every SWMS is signed, nothing is expiring and no actions are overdue."
            />
          ) : (
            <ul>
              {attention.slice(0, 8).map((a) => (
                <li key={a.id} className="border-b border-line last:border-0">
                  <Link
                    href={a.href}
                    onClick={go}
                    className="row-hover flex items-start gap-3 px-4 py-3.5 sm:items-center sm:px-5"
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-dashed border-ink-soft/60 sm:mt-0" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-semibold sm:truncate">
                        {a.title}
                      </span>
                      <span className="block text-xs text-ink-soft sm:truncate">
                        {a.where}
                      </span>
                      <span className="mt-1.5 inline-block sm:hidden">
                        <Pill tone={a.tone}>{a.due}</Pill>
                      </span>
                    </span>
                    <span className="hidden sm:block">
                      <Pill tone={a.tone}>{a.due}</Pill>
                    </span>
                    <span className="hidden sm:block">
                      <Avatar initials={a.who} tone={1} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {attention.length > 8 && (
            <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
              Showing the 8 most urgent of {attention.length}.
            </p>
          )}
        </Card>

        <Card>
          <CardHead
            title="Who is on site"
            sub="Signed on at the gate right now"
            right={
              <button
                type="button"
                onClick={() => onTab("Site access")}
                className="text-xs font-semibold underline"
              >
                Site access
              </button>
            }
          />
          {crew.length === 0 && sum.visitorsOn === 0 ? (
            <EmptyState title="No one is signed on." />
          ) : (
            <ul>
              {crew.map((w, i) => (
                <li
                  key={w.id}
                  className="flex items-center gap-3 border-b border-line px-5 py-2.5 last:border-0"
                >
                  <Avatar
                    initials={initialsOf(w.name)}
                    tone={(i % 3) as 0 | 1 | 2}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {w.name}
                    </span>
                    <span className="block truncate text-xs text-ink-soft">
                      {w.role} · {company(w.company)}
                    </span>
                  </span>
                </li>
              ))}
              {sum.visitorsOn > 0 && (
                <li className="px-5 py-2.5 text-xs text-ink-soft">
                  and {plural(sum.visitorsOn, "visitor")} signed in
                </li>
              )}
            </ul>
          )}
        </Card>
      </div>

      <div>
        <p className="mb-2 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
          Trends and progress
        </p>
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          <ChartCard
            title="Inspections by month"
            sub="Last six months, all kinds"
          >
            <ColumnChart
              cols={charts.inspections}
              unit="inspection"
              series={[
                { key: "done", name: "Inspections", color: "var(--ink)" },
              ]}
            />
          </ChartCard>
          <ChartCard
            title="Tickets and insurances expiring"
            sub="Already expired (Past), then the next six months"
          >
            <ColumnChart
              cols={charts.expiries}
              unit="expiry"
              series={[{ key: "n", name: "Expiring", color: "var(--ink)" }]}
            />
          </ChartCard>
          <ChartCard title="Open actions by due date" sub="Overdue in orange">
            <BarList
              rows={charts.actions.map((r) => ({
                key: r.label,
                label: r.label,
                pct: openActions.length
                  ? (r.value / openActions.length) * 100
                  : 0,
                note: String(r.value),
                hot: r.hot && r.value > 0,
              }))}
            />
          </ChartCard>
          <ChartCard
            title="SWMS signatures"
            sub="Active SWMS, least signed first. Unfinished in orange"
          >
            {charts.swms.length === 0 ? (
              <EmptyState title="No active SWMS." />
            ) : (
              <BarList
                rows={charts.swms.map((r) => ({
                  key: r.id,
                  label: r.label,
                  pct: r.pct,
                  note: r.note,
                  hot: r.hot,
                }))}
              />
            )}
          </ChartCard>
          <ChartCard
            title="Programme progress"
            sub="Tasks not yet complete, by end date. Past their end in orange"
          >
            {charts.programme.length === 0 ? (
              <EmptyState
                title={
                  sum.taskCount ? "Every task is complete." : "No tasks yet."
                }
              />
            ) : (
              <BarList
                rows={charts.programme.map((r) => ({
                  key: r.id,
                  label: r.label,
                  pct: r.pct,
                  note: r.note,
                  hot: r.hot,
                }))}
              />
            )}
          </ChartCard>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHead
            title="Risk profile"
            sub="Open risks by residual rating"
            right={
              <Link
                href="/dashboard/risks"
                onClick={go}
                className="text-xs font-semibold underline"
              >
                Register
              </Link>
            }
          />
          <div className="px-5 py-4">
            <div className="flex h-2.5 overflow-hidden rounded-full bg-tint">
              {RISK_LEVELS.map((l) => (
                <span
                  key={l}
                  className={
                    l === "Extreme"
                      ? "bg-ink"
                      : l === "High"
                        ? "bg-accent"
                        : l === "Medium"
                          ? "bg-accent/40"
                          : "bg-line"
                  }
                  style={{
                    width: sum.riskOpen
                      ? `${(sum.risk[l] / sum.riskOpen) * 100}%`
                      : "0%",
                  }}
                />
              ))}
            </div>
            <ul className="mt-4 space-y-2">
              {RISK_LEVELS.map((l) => (
                <li
                  key={l}
                  className="flex items-center justify-between text-sm"
                >
                  <RiskPill level={l} />
                  <span className="font-semibold tabular-nums">
                    {sum.risk[l]}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card>
          <CardHead
            title="Expiring soon"
            sub="Tickets and insurances, next 60 days"
          />
          {sum.expiring.length === 0 ? (
            <EmptyState title="Nothing is expiring." />
          ) : (
            <ul>
              {sum.expiring.slice(0, 5).map((r) => (
                <li
                  key={r.id}
                  className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {r.who}
                    </span>
                    <span className="block truncate text-xs text-ink-soft">
                      {r.what} · {fmtDate(r.date)}
                    </span>
                  </span>
                  <Pill tone={r.d < 0 ? "solid" : "owed"}>
                    {r.d < 0 ? "Expired" : `${r.d} days`}
                  </Pill>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHead
            title="Recent activity"
            sub="From the audit log"
            right={
              <Link
                href="/dashboard/audit"
                onClick={go}
                className="text-xs font-semibold underline"
              >
                All
              </Link>
            }
          />
          {audit.length === 0 ? (
            <EmptyState title="No activity yet." />
          ) : (
            <ol>
              {audit.map((e) => (
                <li
                  key={e.id}
                  className="flex gap-3 border-b border-line px-5 py-3 last:border-0"
                >
                  <Avatar initials={e.who} tone={1} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm leading-snug">
                      <span className="font-semibold">{e.name}</span>{" "}
                      <span className="text-ink-soft">{e.act}</span>
                    </p>
                    <p className="mt-0.5 font-mono text-[11px] text-ink-soft">
                      {e.day} · {e.t}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHead
            title="In an emergency"
            sub="What every worker is shown at induction"
            right={
              <button
                type="button"
                onClick={() => onTab("Details")}
                className="text-xs font-semibold underline"
              >
                Edit
              </button>
            }
          />
          <dl className="grid gap-4 p-5 sm:grid-cols-2">
            {[
              ["Assembly point", p.assembly],
              ["Nearest hospital", p.hospital],
              ["Emergency contact", p.emergencyContact],
              ["Wardens", p.wardens],
            ].map(([k, v]) => (
              <div key={k}>
                <dt className="text-xs text-ink-soft">{k}</dt>
                <dd className="text-sm font-semibold">{v || "Not set"}</dd>
              </div>
            ))}
          </dl>
          {[p.assembly, p.hospital, p.emergencyContact, p.wardens].some(
            (x) => !x?.trim(),
          ) && (
            <p className="border-t border-line bg-accent/15 px-5 py-3 text-xs font-medium">
              Some emergency details are not set. Add them before anyone is
              inducted.
            </p>
          )}
        </Card>

        <Card>
          <CardHead
            title="Upcoming toolbox talks"
            right={
              <Link
                href="/dashboard/toolbox"
                onClick={go}
                className="text-xs font-semibold underline"
              >
                All talks
              </Link>
            }
          />
          {talks.length === 0 ? (
            <EmptyState title="No talks are scheduled." />
          ) : (
            <ul>
              {talks.map((t) => (
                <li
                  key={t.id}
                  className="flex items-center gap-3 border-b border-line px-5 py-3 last:border-0"
                >
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {t.topic}
                  </span>
                  <span className="text-xs text-ink-soft">
                    {fmtDate(t.date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line px-5 py-3">
            <Link
              href="/dashboard"
              onClick={go}
              className={`${btnLight} !px-3 !py-1.5 text-xs`}
            >
              Open the main dashboard on this project
            </Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
