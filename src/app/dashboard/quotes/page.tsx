"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icons";
import { useStore } from "@/components/app/DemoStore";
import { JobMoneyOverview } from "@/components/app/JobMoney";
import { LeadSheet, quoteTone } from "@/components/app/QuotesUi";
import { btnDark, btnLight, Card, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { jobsAt, quoteTodos, type QuoteTodo } from "@/lib/quote-todos";
import { moneyShort, openValue, OPEN_STAGES, pipelineByStage, quoteTotals, weightedValue, winRate, type LeadStage } from "@/lib/quotes";

/** the same colours the pipeline board gives its columns */
const DOT: Record<LeadStage, string> = { Lead: "bg-ink/30", Quoted: "bg-amber-500", Accepted: "bg-emerald-500", "Job in progress": "bg-sky-500", Lost: "bg-red-500" };
const LOOK: Record<QuoteTodo["kind"], [IconName, string]> = { follow: ["clock", "Follow up"], prices: ["building", "Compare"], draft: ["pencil", "Open quote"], waiting: ["file", "View quote"], start: ["calendar", "Plan start"] };
const SHOWN = 5;

const panelTitle = "font-display text-base font-extrabold tracking-tight";
const more = "group flex items-center gap-1 text-xs font-semibold text-ink-soft transition-colors hover:text-ink";

function Figure({ label, value, note, children }: { label: string; value: string; note: string; children?: ReactNode }) {
  return (
    <div className="px-5 py-4 lg:px-6">
      <p className="text-xs font-medium text-ink-soft">{label}</p>
      <p className="mt-1.5 font-display text-2xl font-extrabold tracking-tight tabular-nums">{value}</p>
      {children}
      <p className="mt-1 text-xs text-ink-soft">{note}</p>
    </div>
  );
}

export default function QuotesOverview() {
  const s = useStore();
  const [adding, setAdding] = useState<string | null | undefined>(undefined);
  const [all, setAll] = useState(false);
  if (!s.ready) return null;
  const today = todayISO();

  const rows = pipelineByStage(s.leads, s.quotes);
  const stages = rows.filter((r) => r.stage !== "Lost");
  const lost = rows.find((r) => r.stage === "Lost")?.count ?? 0;
  const openJobs = stages.filter((r) => OPEN_STAGES.includes(r.stage)).reduce((n, r) => n + r.count, 0);
  const won = stages.filter((r) => !OPEN_STAGES.includes(r.stage)).reduce((n, r) => n + r.count, 0);
  const total = stages.reduce((n, r) => n + r.value, 0);
  const out = s.quotes.filter((q) => q.status === "Sent");
  const rate = winRate(s.leads);
  const todos = quoteTodos(s.leads, s.quotes, s.tenders, today);
  const late = todos.filter((t) => t.late).length;
  const recent = [...s.quotes].filter((q) => q.status !== "Superseded").sort((a, b) => b.number.localeCompare(a.number)).slice(0, 5);
  const leadOf = (id: string) => s.leads.find((l) => l.id === id);

  return (
    <>
      <PageHeading
        title="Quotes"
        sub="What you are chasing, what it is worth and what to do next."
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

      {/* the four numbers read as one band, the money still to be won first */}
      <Card className="shadow-[0_10px_30px_-24px_oklch(0.2_0.02_255/0.6)]">
        <div className="grid grid-cols-2 divide-line [&>*]:border-line max-lg:[&>*:nth-child(n+3)]:border-t max-lg:[&>*:nth-child(even)]:border-l lg:grid-cols-[1.35fr_1fr_1fr_1fr] lg:divide-x">
          <div className="border-line px-5 py-4 lg:px-6">
            <p className="text-xs font-medium text-ink-soft">Open pipeline</p>
            <p className="mt-1 font-display text-[2rem] font-extrabold leading-tight tracking-tight tabular-nums max-sm:text-2xl">{moneyShort(openValue(s.leads, s.quotes))}</p>
            <p className="mt-1 text-xs text-ink-soft">
              {openJobs} job{openJobs === 1 ? "" : "s"} still to win, before GST
            </p>
          </div>
          <Figure label="Weighted forecast" value={moneyShort(weightedValue(s.leads, s.quotes))} note="Adjusted for how likely each is" />
          <Figure label="Waiting on clients" value={moneyShort(out.reduce((n, q) => n + quoteTotals(q).exGst, 0))} note={`${out.length} quote${out.length === 1 ? "" : "s"} sent, no answer yet`} />
          <Figure label="Win rate" value={rate === null ? "–" : `${rate}%`} note={rate === null ? "Nothing decided yet" : `${won} won, ${lost} lost`}>
            {rate !== null && (
              <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink/10" aria-hidden>
                <div className="h-full rounded-full bg-emerald-500" style={{ width: `${rate}%` }} />
              </div>
            )}
          </Figure>
        </div>
      </Card>

      <section aria-label="Pipeline by stage" className="mt-7">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className={panelTitle}>Pipeline</h2>
          <p className="text-xs text-ink-soft">
            {moneyShort(total)} across all stages{lost ? ` · ${lost} lost` : ""}
          </p>
        </div>
        {/* where the money sits, as one bar */}
        <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-ink/[0.06]" aria-hidden>
          {stages.map((r) => (r.value ? <span key={r.stage} className={DOT[r.stage]} style={{ flexGrow: r.value, flexBasis: 0, minWidth: "0.5rem" }} /> : null))}
        </div>
        <ul className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stages.map((r) => {
            const jobs = jobsAt(s.leads, s.quotes, r.stage);
            return (
              <li key={r.stage}>
                <Link href="/dashboard/quotes/pipeline" className="group flex h-full flex-col rounded-2xl border border-line bg-surface p-4 transition-[border-color,transform] hover:-translate-y-0.5 hover:border-ink/30">
                  <span className="flex items-center gap-2 text-xs font-semibold">
                    <span className={`h-2 w-2 shrink-0 rounded-full ${DOT[r.stage]}`} />
                    <span className="truncate">{r.stage}</span>
                    <span className="ml-auto rounded-md bg-ink/[0.07] px-1.5 py-0.5 tabular-nums">{r.count}</span>
                  </span>
                  <span className="mt-3 font-display text-lg font-extrabold tracking-tight tabular-nums">{moneyShort(r.value)}</span>
                  <span className="mt-1 truncate text-xs text-ink-soft">{jobs.length === 0 ? "No jobs here" : `${jobs[0].lead.client}${jobs.length > 1 ? ` and ${jobs.length - 1} more` : ""}`}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <div className="mt-7 grid items-start gap-5 xl:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className={panelTitle}>Next to do</h2>
            {late > 0 ? <Pill tone="red">{late} overdue</Pill> : <span className="text-xs tabular-nums text-ink-soft">{todos.length}</span>}
          </div>
          {todos.length === 0 ? (
            <EmptyState title="You are up to date." body="Follow-ups, quotes to send and prices to check show here." />
          ) : (
            <ul className="divide-y divide-line">
              {(all ? todos : todos.slice(0, SHOWN)).map((t) => {
                const [icon, verb] = LOOK[t.kind];
                const inner = (
                  <>
                    <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${t.late ? "bg-red-500/10 text-red-700 dark:text-red-400" : "bg-ink/[0.06] text-ink-soft"}`}>
                      <Icon name={icon} className="h-4 w-4" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{t.title}</span>
                      <span className="block truncate text-xs text-ink-soft">{t.detail}</span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className={`block text-xs font-semibold tabular-nums ${t.late ? "text-red-700 dark:text-red-400" : "text-ink-soft"}`}>{t.when}</span>
                      <span className="block text-[11px] text-ink-soft opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:hidden">{verb}</span>
                    </span>
                    <Icon name="arrow" className="h-4 w-4 shrink-0 text-ink-soft/60" />
                  </>
                );
                const row = "group flex w-full items-center gap-3 px-5 py-3 text-left transition-colors hover:bg-ink/[0.03]";
                return (
                  <li key={t.id}>
                    {"lead" in t.open ? (
                      <button type="button" onClick={() => setAdding((t.open as { lead: string }).lead)} className={row}>
                        {inner}
                      </button>
                    ) : (
                      <Link href={"quote" in t.open ? `/dashboard/quotes/${t.open.quote}` : `/dashboard/quotes/tenders/${t.open.tender}`} className={row}>
                        {inner}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {todos.length > SHOWN && (
            <button type="button" onClick={() => setAll((v) => !v)} className="w-full border-t border-line px-5 py-2.5 text-xs font-semibold text-ink-soft hover:bg-ink/[0.03] hover:text-ink">
              {all ? "Show fewer" : `Show all ${todos.length}`}
            </button>
          )}
        </Card>

        <Card>
          <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-4">
            <h2 className={panelTitle}>Recent quotes</h2>
            <Link href="/dashboard/quotes/list" className={more}>
              All quotes <Icon name="arrow" className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recent.length === 0 ? (
            <EmptyState title="No quotes yet." body="Open a job in the pipeline and press New quote." />
          ) : (
            <ul className="divide-y divide-line">
              {recent.map((q) => {
                const l = leadOf(q.leadId);
                const sum = quoteTotals(q).total;
                return (
                  <li key={q.id}>
                    <Link href={`/dashboard/quotes/${q.id}`} className="flex items-center gap-3 px-5 py-3 transition-colors hover:bg-ink/[0.03]">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{q.title}</span>
                        <span className="block truncate text-xs text-ink-soft">
                          <span className="tabular-nums">{q.number}</span> · {l?.client} · {fmtDate(q.issuedOn)}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className={`mb-1 block text-sm tabular-nums ${sum ? "font-bold" : "text-ink-soft"}`}>{sum ? moneyShort(sum) : "Not priced"}</span>
                        <Pill tone={quoteTone(q.status)}>{q.status}</Pill>
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>

      <JobMoneyOverview />

      {adding !== undefined && <LeadSheet id={adding} onClose={() => setAdding(undefined)} />}
    </>
  );
}
