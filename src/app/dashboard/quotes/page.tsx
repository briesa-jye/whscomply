"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { LeadSheet, quoteTone } from "@/components/app/QuotesUi";
import { btnDark, btnLight, Card, CardHead, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { daysUntil } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { followUps, moneyShort, openValue, OPEN_STAGES, pipelineByStage, quoteTotals, weightedValue, winRate } from "@/lib/quotes";

export default function QuotesOverview() {
  const s = useStore();
  const [adding, setAdding] = useState<string | null | undefined>(undefined);
  const today = todayISO();

  const rows = pipelineByStage(s.leads, s.quotes);
  const open = rows.filter((r) => r.stage !== "Lost");
  const max = Math.max(1, ...open.map((r) => r.value));
  const due = followUps(s.leads, today);
  const out = s.quotes.filter((q) => q.status === "Sent");
  const rate = winRate(s.leads);
  const recent = [...s.quotes].filter((q) => q.status !== "Superseded").sort((a, b) => b.number.localeCompare(a.number)).slice(0, 5);
  const leadOf = (id: string) => s.leads.find((l) => l.id === id);

  const stats: [string, string, string][] = [
    ["Open pipeline", moneyShort(openValue(s.leads, s.quotes)), `${rows.filter((r) => OPEN_STAGES.includes(r.stage)).reduce((n, r) => n + r.count, 0)} jobs, before GST`],
    ["Weighted forecast", moneyShort(weightedValue(s.leads, s.quotes)), "Each job by how likely it is"],
    ["Quotes out", String(out.length), moneyShort(out.reduce((n, q) => n + quoteTotals(q).exGst, 0)) + " waiting on a client"],
    ["Win rate", rate === null ? "None yet" : `${rate}%`, "Accepted of jobs decided"],
  ];

  return (
    <>
      <PageHeading
        title="Quotes"
        sub="Track the jobs you are chasing, price them, and turn the ones you win into projects."
        actions={
          <>
            <Link href="/dashboard/quotes/pipeline" className={btnLight}>
              Open the pipeline
            </Link>
            <button type="button" onClick={() => setAdding(null)} className={btnDark}>
              <Icon name="plus" className="h-4 w-4" /> New lead
            </button>
          </>
        }
      />

      <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map(([k, v, n]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface px-4 py-3.5">
            <p className="text-xs font-medium text-ink-soft">{k}</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">{v}</p>
            <p className="mt-0.5 text-xs text-ink-soft">{n}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <CardHead title="Pipeline by stage" sub="Value before GST. Quoted jobs use their quote." />
          <ul className="space-y-3 px-5 py-4">
            {open.map((r) => (
              <li key={r.stage}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold">{r.stage}</span>
                  <span className="tabular-nums text-ink-soft">
                    {r.count} · {moneyShort(r.value)}
                  </span>
                </div>
                <div className="mt-1.5 h-2.5 rounded-full bg-tint">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${Math.max(r.value ? 3 : 0, (r.value / max) * 100)}%` }} />
                </div>
              </li>
            ))}
          </ul>
          <p className="border-t border-line px-5 py-3 text-sm text-ink-soft">
            Accepted {rows.find((r) => r.stage === "Accepted")?.count ?? 0} · In progress {rows.find((r) => r.stage === "Job in progress")?.count ?? 0} · Lost {rows.find((r) => r.stage === "Lost")?.count ?? 0}
          </p>
        </Card>

        <Card className="lg:col-span-2">
          <CardHead title="Follow up" sub="Open jobs due today or overdue" />
          {due.length === 0 ? (
            <EmptyState title="Nothing to chase today." body="Set a follow-up date on a job and it shows here when it is due." />
          ) : (
            <ul className="divide-y divide-line">
              {due.map((l) => (
                <li key={l.id}>
                  <button type="button" onClick={() => setAdding(l.id)} className="flex w-full items-center gap-3 px-5 py-3 text-left hover:bg-tint">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{l.name}</span>
                      <span className="block truncate text-xs text-ink-soft">{l.client}</span>
                    </span>
                    <span className={`text-xs font-semibold ${daysUntil(l.due) < 0 ? "text-accent" : "text-ink-soft"}`}>{daysUntil(l.due) < 0 ? `${-daysUntil(l.due)} day${daysUntil(l.due) === -1 ? "" : "s"} late` : "Today"}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card className="mt-5">
        <CardHead
          title="Recent quotes"
          right={
            <Link href="/dashboard/quotes/list" className="text-sm font-semibold underline">
              All quotes
            </Link>
          }
        />
        {recent.length === 0 ? (
          <EmptyState title="No quotes yet." body="Open a job in the pipeline and press New quote." />
        ) : (
          <ul className="divide-y divide-line">
            {recent.map((q) => {
              const l = leadOf(q.leadId);
              return (
                <li key={q.id}>
                  <Link href={`/dashboard/quotes/${q.id}`} className="flex items-center gap-3 px-5 py-3 hover:bg-tint">
                    <span className="w-16 shrink-0 text-sm font-semibold">{q.number}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{q.title}</span>
                      <span className="block truncate text-xs text-ink-soft">{l?.client} · issued {fmtDate(q.issuedOn)}</span>
                    </span>
                    <Pill tone={quoteTone(q.status)}>{q.status}</Pill>
                    <span className="w-24 text-right text-sm tabular-nums max-sm:hidden">{moneyShort(quoteTotals(q).total)}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      {adding !== undefined && <LeadSheet id={adding} onClose={() => setAdding(undefined)} />}
    </>
  );
}
