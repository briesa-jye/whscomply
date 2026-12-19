"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { useScope } from "@/components/app/DemoStore";
import { EmptyState, Pill } from "@/components/app/ui";
import { clearAll, STATUS_TEXT, type Check, type Clearance } from "@/lib/clearance";
import { fmtDate } from "@/lib/format";
import type { ProgTask } from "@/lib/data";

const tone = { clear: "green", watch: "amber", blocked: "red" } as const;
const mark: Record<Check["state"], string> = { ok: "✓", watch: "!", blocked: "✕" };
const markStyle: Record<Check["state"], string> = {
  ok: "bg-green-100 text-green-900",
  watch: "bg-amber-100 text-amber-900",
  blocked: "bg-red-100 text-red-900",
};

const when = (n: number) => (n < 0 ? `Started ${-n} day${n === -1 ? "" : "s"} ago` : n === 0 ? "Starts today" : n === 1 ? "Starts tomorrow" : `Starts in ${n} days`);

export function ClearanceView({ tasks }: { tasks: ProgTask[] }) {
  const s = useScope();
  const [days, setDays] = useState(7);
  const [show, setShow] = useState<"all" | "blocked">("all");

  const rows = useMemo(
    () => clearAll(tasks, { swms: s.swms, workers: s.workers, subs: s.subs, permits: s.permits, plant: s.plant, warn: s.settings.warnDays || 30 }, days),
    [tasks, s.swms, s.workers, s.subs, s.permits, s.plant, s.settings.warnDays, days],
  );
  const count = (k: Clearance["status"]) => rows.filter((r) => r.status === k).length;
  const shown = show === "blocked" ? rows.filter((r) => r.status !== "clear") : rows;
  const name = (id: string) => s.projects.find((p) => p.id === id)?.name ?? "";

  return (
    <div className="space-y-4 p-4 sm:p-5">
      <p className="text-sm text-ink-soft sm:px-5">Each task starting soon, checked before the crew turns up: SWMS signed, contractor approved, tickets valid, everyone inducted, permit open, plant in service.</p>
      <div className="grid grid-cols-3 gap-3">
        {([["blocked", "Not clear", "Fix before the work starts"], ["watch", "Clear, watch", "Can start, needs attention"], ["clear", "Clear to start", "Nothing in the way"]] as const).map(([k, label, note]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface px-4 py-3.5">
            <p className="text-xs font-medium text-ink-soft">{label}</p>
            <p className="mt-1 text-2xl font-semibold tabular-nums">{count(k)}</p>
            <p className="mt-0.5 text-xs text-ink-soft">{note}</p>
          </div>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {[["Next 7 days", 7], ["Next 14 days", 14], ["Next 30 days", 30]].map(([l, n]) => (
          <button key={l} type="button" onClick={() => setDays(n as number)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${days === n ? "bg-ink text-bg" : "bg-tint text-ink hover:bg-line"}`}>{l}</button>
        ))}
        <button type="button" onClick={() => setShow(show === "all" ? "blocked" : "all")} className="ml-auto text-sm font-semibold underline">
          {show === "all" ? "Only what needs attention" : "Show everything"}
        </button>
      </div>

      {shown.length === 0 ? (
        <EmptyState title={rows.length ? "Everything is clear" : "Nothing starting in this window"} body={rows.length ? "No task needs attention." : "Tasks that start soon, or are already running, show up here."} />
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <li key={r.task.id} className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{r.task.name}</p>
                  <p className="mt-0.5 text-sm text-ink-soft">
                    {r.task.assignee ?? r.task.trade}
                    {s.all && name(r.task.projectId) ? ` · ${name(r.task.projectId)}` : ""} · {when(r.startsIn)} ({fmtDate(r.task.start)})
                  </p>
                </div>
                <Pill tone={tone[r.status]}>{STATUS_TEXT[r.status]}</Pill>
              </div>
              {r.checks.length === 0 && <p className="mt-3 text-sm text-ink-soft">No safety requirements on file for this task, so nothing to check.</p>}
              {r.checks.length > 0 && (
                <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
                  {r.checks.map((c) => (
                    <li key={c.id} className="flex items-start gap-2.5 text-sm">
                      <span aria-hidden className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${markStyle[c.state]}`}>{mark[c.state]}</span>
                      <span className="min-w-0">
                        <span className="font-semibold">{c.label}</span>
                        <span className="sr-only">{c.state === "ok" ? " ok" : c.state === "watch" ? " needs watching" : " blocked"}</span>
                        <span className="text-ink-soft"> {c.detail}</span>
                        {c.state !== "ok" && (
                          <Link href={c.href} className="ml-1.5 font-semibold underline">Fix</Link>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
