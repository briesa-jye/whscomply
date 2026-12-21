"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { LeadSheet, quoteTone, stageTone, useSales } from "@/components/app/QuotesUi";
import { Avatar, btnDark, btnLight, Card, EmptyState, field, PageHeading, Pill, Segmented } from "@/components/app/ui";
import { daysUntil, initialsOf } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { followState, LEAD_STAGES, leadValue, liveQuote, moneyShort, pipelineByStage, startGaps, type Lead, type LeadStage } from "@/lib/quotes";

const BOARD: LeadStage[] = ["Lead", "Quoted", "Accepted", "Job in progress"];
const HINT: Record<LeadStage, string> = {
  Lead: "Enquiries and jobs you are pricing",
  Quoted: "A quote is with the client",
  Accepted: "Won, waiting to start",
  "Job in progress": "Now a project on site",
  Lost: "Did not go ahead",
};
const TAGS = ["bg-violet-400", "bg-emerald-500", "bg-sky-400", "bg-amber-400", "bg-rose-400", "bg-teal-400"];
const tagFor = (source: string) => TAGS[[...source].reduce((n, c) => n + c.charCodeAt(0), 0) % TAGS.length];

/** The round marker on a card: red when the follow-up is late, green when one is planned, grey when there is none. */
function FollowUp({ lead, today }: { lead: Lead; today: string }) {
  const { s } = useSales();
  const [open, setOpen] = useState(false);
  const state = followState(lead, today);
  if (lead.stage !== "Lead" && lead.stage !== "Quoted") return null;
  const tone = state === "overdue" ? "bg-red-600 text-white" : state === "planned" ? "bg-emerald-600 text-white" : "bg-ink/15 text-ink-soft";
  const label = state === "none" ? "No follow-up set. Press to set one." : `Follow up ${fmtDate(lead.due)}${state === "overdue" ? ", overdue" : ""}`;
  const save = (due: string) => {
    s.patch("leads", lead.id, { due }, { area: "Quotes", projectId: "", act: due ? `set a follow-up for ${lead.name}` : `finished the follow-up for ${lead.name}`, to: due || "Done" });
    setOpen(false);
  };
  return (
    <div className="absolute right-3 top-4">
      <button type="button" aria-label={label} title={label} onClick={() => setOpen((v) => !v)} className={`flex h-5 w-5 items-center justify-center rounded-full ${tone}`}>
        <Icon name="arrow" className="h-3 w-3" />
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-7 z-50 w-60 rounded-xl border border-line bg-surface p-3 text-left shadow-xl">
            <p className="text-sm font-semibold">Follow up</p>
            <input type="date" defaultValue={lead.due} id={`fu-${lead.id}`} className={`${field} mt-2`} aria-label="Follow-up date" />
            <div className="mt-3 flex gap-2">
              <button type="button" onClick={() => save((document.getElementById(`fu-${lead.id}`) as HTMLInputElement).value)} className={`${btnDark} !px-3 !py-1.5 text-xs`}>
                Save
              </button>
              {lead.due && (
                <button type="button" onClick={() => save("")} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
                  Done
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function PipelinePage() {
  const { s, setStage } = useSales();
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [over, setOver] = useState<LeadStage | null>(null);
  const [view, setView] = useState<"board" | "list">("board");
  const [find, setFind] = useState("");
  const [lost, setLost] = useState(false);
  const today = todayISO();

  const shown = s.leads.filter((l) => `${l.name} ${l.client} ${l.address} ${l.contact}`.toLowerCase().includes(find.toLowerCase()));
  const totals = pipelineByStage(shown, s.quotes);
  const columns = lost ? [...BOARD, "Lost" as LeadStage] : BOARD;
  const lostCount = s.leads.filter((l) => l.stage === "Lost").length;

  const drop = (stage: LeadStage, id: string) => {
    setOver(null);
    const lead = s.leads.find((l) => l.id === id);
    if (!lead || lead.stage === stage) return;
    setStage(lead, stage);
    // a lost job needs its reason, an accepted job its start details, a job in progress its project
    if (stage === "Lost" || stage === "Accepted" || (stage === "Job in progress" && !lead.projectId)) setOpen(id);
  };

  return (
    <>
      <PageHeading
        title="Pipeline"
        sub="Every job, from first enquiry to work on site. Drag a card to the next column, or open it to quote it."
        actions={
          <button type="button" onClick={() => setOpen(null)} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> New lead
          </button>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Segmented
          label="View"
          value={view}
          onChange={setView}
          options={[
            { value: "board", label: "Board" },
            { value: "list", label: "All jobs", count: s.leads.length },
          ]}
        />
        <input value={find} onChange={(e) => setFind(e.target.value)} placeholder="Search jobs, clients, addresses" aria-label="Search jobs" className={`${field} max-w-72`} />
        {view === "board" && lostCount > 0 && (
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-soft">
            <input type="checkbox" checked={lost} onChange={(e) => setLost(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" /> Show lost ({lostCount})
          </label>
        )}
      </div>

      {view === "board" ? (
        <div className="-mx-4 overflow-x-auto px-4 pb-3 sm:-mx-8 sm:px-8">
          <div className={`grid min-w-[56rem] gap-3 ${lost ? "grid-cols-5" : "grid-cols-4"}`}>
            {columns.map((stage) => {
              const cards = shown.filter((l) => l.stage === stage).sort((a, b) => (a.due || "9").localeCompare(b.due || "9"));
              const t = totals.find((x) => x.stage === stage)!;
              return (
                <section
                  key={stage}
                  aria-label={stage}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setOver(stage);
                  }}
                  onDragLeave={() => setOver((o) => (o === stage ? null : o))}
                  onDrop={(e) => drop(stage, e.dataTransfer.getData("text/plain"))}
                  className={`flex min-h-[28rem] flex-col rounded-2xl border bg-tint/60 ${over === stage ? "border-ink" : "border-transparent"}`}
                >
                  <header className="flex items-start justify-between gap-2 px-4 pb-3 pt-4">
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-extrabold leading-tight tracking-tight">{stage}</h2>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {t.count} job{t.count === 1 ? "" : "s"} · <span className="font-semibold tabular-nums">{moneyShort(t.value)}</span>
                      </p>
                      <p className="mt-0.5 text-[11px] text-ink-soft/80">{HINT[stage]}</p>
                    </div>
                    {stage === "Lead" && (
                      <button type="button" aria-label="Add a lead" onClick={() => setOpen(null)} className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-surface text-ink-soft shadow-sm hover:text-ink">
                        <Icon name="plus" className="h-4 w-4" />
                      </button>
                    )}
                  </header>
                  <ul className="flex-1 space-y-2 px-2.5 pb-3">
                    {cards.length === 0 && <li className="px-2 py-8 text-center text-xs text-ink-soft">Nothing here</li>}
                    {cards.map((l) => {
                      const st = followState(l, today);
                      const q = liveQuote(s.quotes, l.id);
                      const won = l.stage === "Accepted" || l.stage === "Job in progress";
                      return (
                        <li
                          key={l.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}
                          className={`relative cursor-grab rounded-xl border shadow-sm active:cursor-grabbing ${st === "overdue" ? "border-red-400/50 bg-red-500/10" : won ? "border-emerald-500/30 bg-emerald-500/10" : "border-line bg-surface"}`}
                        >
                          <button type="button" onClick={() => setOpen(l.id)} className="block w-full rounded-xl p-3 pr-10 text-left">
                            <span className={`mb-2 block h-1 w-9 rounded-full ${tagFor(l.source)}`} title={l.source} />
                            <span className="block text-sm font-semibold leading-snug">{l.name}</span>
                            <span className="mt-0.5 block truncate text-xs text-ink-soft">{l.client}</span>
                            <span className="mt-2.5 flex items-center gap-2">
                              <Avatar initials={initialsOf(l.owner)} tone={1} />
                              <span className="text-sm font-bold tabular-nums">{moneyShort(leadValue(l, s.quotes))}</span>
                              {q && <span className="ml-auto text-[11px] font-semibold text-ink-soft">{q.number}</span>}
                              {l.projectId && <span className="ml-auto text-[11px] font-bold text-emerald-700 dark:text-emerald-400">Project</span>}
                            </span>
                            {l.stage === "Accepted" && (
                              <span className="mt-1.5 block text-[11px] font-semibold text-ink-soft">
                                {l.plannedStart ? `Starts ${fmtDate(l.plannedStart)}${startGaps(l).length ? ` · needs ${startGaps(l).filter((g) => g !== "Start date").join(", ").toLowerCase()}`.replace(/ · needs $/, "") : ""}` : "Set a start date"}
                              </span>
                            )}
                            {st !== "none" && <span className={`mt-1.5 block text-[11px] font-semibold ${st === "overdue" ? "text-red-700 dark:text-red-400" : "text-ink-soft"}`}>{st === "overdue" ? `${-daysUntil(l.due)} day${daysUntil(l.due) === -1 ? "" : "s"} late` : `Follow up ${fmtDate(l.due)}`}</span>}
                          </button>
                          <FollowUp lead={l} today={today} />
                        </li>
                      );
                    })}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <Card>
          {shown.length === 0 ? (
            <EmptyState title="No jobs match." body="Try a different search." />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-left text-sm">
                <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                  <tr>
                    <th scope="col" className="py-3 pl-5 pr-3 font-medium">Job</th>
                    <th scope="col" className="px-3 py-3 font-medium">Client</th>
                    <th scope="col" className="px-3 py-3 font-medium">Stage</th>
                    <th scope="col" className="px-3 py-3 font-medium">Quote</th>
                    <th scope="col" className="px-3 py-3 font-medium max-lg:hidden">Follow up</th>
                    <th scope="col" className="py-3 pl-3 pr-5 text-right font-medium">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {[...shown]
                    .sort((a, b) => LEAD_STAGES.indexOf(a.stage) - LEAD_STAGES.indexOf(b.stage) || a.name.localeCompare(b.name))
                    .map((l) => {
                      const q = liveQuote(s.quotes, l.id);
                      return (
                        <tr key={l.id} onClick={() => setOpen(l.id)} className="row-hover cursor-pointer border-b border-line last:border-0">
                          <td className="py-3 pl-5 pr-3 font-semibold">{l.name}</td>
                          <td className="px-3 py-3 text-ink-soft">{l.client}</td>
                          <td className="px-3 py-3"><Pill tone={stageTone(l.stage)}>{l.stage}</Pill></td>
                          <td className="px-3 py-3">{q ? <Pill tone={quoteTone(q.status)}>{q.number} {q.status}</Pill> : <span className="text-ink-soft">None</span>}</td>
                          <td className={`px-3 py-3 max-lg:hidden ${followState(l, today) === "overdue" ? "font-semibold text-red-700 dark:text-red-400" : "text-ink-soft"}`}>{followState(l, today) === "none" ? "" : fmtDate(l.due)}</td>
                          <td className="py-3 pl-3 pr-5 text-right font-semibold tabular-nums">{moneyShort(leadValue(l, s.quotes))}</td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
      {open !== undefined && <LeadSheet id={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}
