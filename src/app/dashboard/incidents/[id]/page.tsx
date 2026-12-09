"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { ActionForm } from "@/components/app/forms";
import { InvestigatePanel } from "@/components/app/ai-tools";
import {
  ActionsCard,
  Box,
  DetailsCard,
  EnvironmentCard,
  InvestigateCard,
  NotifyCard,
  ReviewCard,
  TimelineCard,
} from "@/components/app/IncidentCards";
import { btnDark, Card, EmptyState, Pill, RiskPill } from "@/components/app/ui";
import { INCIDENT_FLOW } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import {
  daysOpen,
  daysToClose,
  DEPTH_NOTE,
  depthOf,
  incidentSteps,
  isLeading,
  isLostOutcome,
  outcomeLabel,
  STAGE_NOTE,
} from "@/lib/incidents";

export default function IncidentDetail() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  const [adding, setAdding] = useState(false);
  const x = s.incidents.find((i) => i.id === id);

  if (!s.ready)
    return (
      <p className="py-10 text-center text-sm text-ink-soft">
        Loading incident
      </p>
    );
  if (!x)
    return (
      <Card>
        <EmptyState
          title="This incident was not found."
          action={
            <Link href="/dashboard/incidents" className={btnDark}>
              Back to incidents
            </Link>
          }
        />
      </Card>
    );

  const project = s.projects.find((p) => p.id === x.projectId);
  const step = INCIDENT_FLOW.indexOf(x.status);
  const next = INCIDENT_FLOW[step + 1];
  const related = s.actions.filter(
    (a) =>
      a.source === "Incident" &&
      a.sourceLabel === x.title &&
      a.projectId === x.projectId,
  );
  const closed = x.status === "Closed";
  const depth = depthOf(x);
  const todo = incidentSteps(x, related)[x.status];
  const done = todo.filter((t) => t.done).length;
  const blocked = todo.some((t) => !t.done);
  const took = daysToClose(x);

  return (
    <>
      <p className="mb-3 text-sm">
        <Link
          href={isLeading(x) ? "/dashboard/hazards" : "/dashboard/incidents"}
          className="font-semibold text-ink-soft hover:text-ink"
        >
          {isLeading(x) ? "Hazards and near misses" : "Incidents"}
        </Link>{" "}
        <span className="text-ink-soft">/</span> {x.title}
      </p>
      <div className="mb-6">
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">
          {x.title}
        </h1>
        <p className="mt-1 text-sm text-ink-soft">
          {project?.name} · {fmtDate(x.date)} {x.time} · {x.location} · reported
          by {x.reporter}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Pill tone="neutral">{x.type}</Pill>
          {x.type === "Injury" && x.outcome && (
            <Pill tone={isLostOutcome(x.outcome) ? "solid" : "neutral"}>
              {outcomeLabel(x.outcome)}
            </Pill>
          )}
          <RiskPill level={x.severity} />
          {x.potential && x.potential !== x.severity && (
            <span className="text-xs text-ink-soft">
              could have been <RiskPill level={x.potential} />
            </span>
          )}
          {x.notifiable === true && (
            <Pill tone="solid">Notifiable to the regulator</Pill>
          )}
          <Pill tone={depth === "Full" ? "solid" : "neutral"}>
            {depth} investigation
          </Pill>
          <span className="text-xs text-ink-soft">
            {closed
              ? took !== null
                ? `Closed in ${took} day${took === 1 ? "" : "s"}`
                : "Closed"
              : `Open ${daysOpen(x)} day${daysOpen(x) === 1 ? "" : "s"}`}
          </span>
        </div>
      </div>

      <ol
        aria-label="Progress"
        className="mb-6 grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {INCIDENT_FLOW.map((st, i) => (
          <li
            key={st}
            aria-current={i === step ? "step" : undefined}
            className={`rounded-xl border px-3 py-2.5 text-sm font-semibold ${
              i < step
                ? "border-ink bg-ink text-bg"
                : i === step
                  ? "border-accent bg-accent/20"
                  : "border-line text-ink-soft"
            }`}
          >
            <span className="block font-mono text-[10px] uppercase tracking-widest opacity-70">
              Step {i + 1}
              {x.stepAt?.[st] && ` · ${fmtDate(x.stepAt[st]!)}`}
            </span>
            {st}
            <span className="block text-[11px] font-normal opacity-75">
              {STAGE_NOTE[st]}
            </span>
          </li>
        ))}
      </ol>

      <div className="mb-6">
        {closed ? (
          <p className="flex items-center gap-2 rounded-xl border border-line bg-tint/60 px-4 py-3 text-sm">
            <Icon name="lock" className="h-4 w-4" /> Closed out
            {x.stepAt?.Closed && ` on ${fmtDate(x.stepAt.Closed)}`}. The record
            is kept for audit.
          </p>
        ) : (
          <Box
            title={`To finish this step: ${x.status}`}
            sub={`${depth} investigation: ${DEPTH_NOTE[depth].replace(/^A /, "a ").replace(/^The /, "the ")}`}
            right={
              <Pill tone={blocked ? "owed" : "ok"}>
                {done} of {todo.length} done
              </Pill>
            }
          >
            <ul>
              {todo.map((t) => (
                <li
                  key={t.id}
                  className="flex items-start gap-3 border-b border-line px-5 py-3 last:border-0"
                >
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                      t.done
                        ? "bg-ink text-bg"
                        : "border-[1.5px] border-dashed border-ink-soft/60"
                    }`}
                  >
                    {t.done && <Icon name="check" className="h-3 w-3" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span
                      className={`block text-sm ${t.done ? "text-ink-soft" : "font-semibold"}`}
                    >
                      {t.label}
                    </span>
                    {!t.done && t.hint && (
                      <span className="block text-xs text-ink-soft">
                        {t.hint}
                      </span>
                    )}
                  </span>
                  {!t.done && (
                    <a
                      href={`#${t.anchor}`}
                      className="shrink-0 text-xs font-semibold underline"
                    >
                      Go to it
                    </a>
                  )}
                </li>
              ))}
            </ul>
            {next && (
              <div className="flex flex-wrap items-center gap-3 border-t border-line px-5 py-4">
                <button
                  type="button"
                  disabled={blocked}
                  onClick={() => s.advanceIncident(x.id, next)}
                  className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}
                >
                  Move to {next} <Icon name="arrow" className="h-4 w-4" />
                </button>
                {blocked && (
                  <span className="text-xs text-ink-soft">
                    Finish the items above to move on.
                  </span>
                )}
              </div>
            )}
          </Box>
        )}
      </div>

      {!closed && (
        <div className="mb-6">
          <InvestigatePanel incident={x} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <DetailsCard x={x} closed={closed} />
          <NotifyCard x={x} closed={closed} />
          {x.type === "Environmental incident" && (
            <EnvironmentCard x={x} closed={closed} />
          )}
          <InvestigateCard x={x} closed={closed} />
        </div>
        <div className="space-y-6">
          <ActionsCard
            related={related}
            closed={closed}
            onAdd={() => setAdding(true)}
          />
          <ReviewCard x={x} closed={closed} ready={step >= 2} />
          <TimelineCard x={x} />
        </div>
      </div>

      {adding && (
        <ActionForm
          onClose={() => setAdding(false)}
          fixed={{
            projectId: x.projectId,
            source: "Incident",
            sourceLabel: x.title,
          }}
          onSave={s.addAction}
        />
      )}
    </>
  );
}
