"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { LeadSheet, quoteTone, stageTone, useSales } from "@/components/app/QuotesUi";
import { Avatar, btnDark, btnLight, Card, EmptyState, field, PageHeading, Pill, Segmented } from "@/components/app/ui";
import { daysUntil, initialsOf, type Project } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { tally, tendersFor } from "@/lib/tenders";
import { followState, LEAD_STAGES, leadValue, liveQuote, moneyShort, startGaps, type Lead, type LeadStage } from "@/lib/quotes";

const BOARD: LeadStage[] = ["Lead", "Quoted", "Accepted", "Job in progress"];
const HINT: Record<LeadStage, string> = {
  Lead: "Enquiries and jobs you are pricing",
  Quoted: "A quote is with the client",
  Accepted: "Won, waiting to start",
  "Job in progress": "Now a project on site",
  Lost: "Did not go ahead",
};
/** the small dot beside each column name */
const DOT: Record<LeadStage, string> = {
  Lead: "bg-ink/30",
  Quoted: "bg-amber-500",
  Accepted: "bg-emerald-500",
  "Job in progress": "bg-sky-500",
  Lost: "bg-red-500",
};

/** A date without its year when it is this year, so it fits on a card. */
const shortDate = (d: string) => (d.slice(0, 4) === todayISO().slice(0, 4) ? fmtDate(d).replace(/ \d{4}$/, "") : fmtDate(d));

/** The line at the foot of a lead card: a follow-up date the builder can change, in red when it is late. */
function FollowChip({ lead, today }: { lead: Lead; today: string }) {
  const { s } = useSales();
  const [open, setOpen] = useState(false);
  const state = followState(lead, today);
  const late = state === "overdue" ? -daysUntil(lead.due) : 0;
  const label = state === "none" ? "Set follow-up" : state === "overdue" ? `${late} day${late === 1 ? "" : "s"} late` : `Follow up ${shortDate(lead.due)}`;
  const dot = state === "overdue" ? "bg-red-500" : state === "planned" ? "bg-emerald-500" : "bg-ink/25";
  const save = (due: string) => {
    s.patch("leads", lead.id, { due }, { area: "Quotes", projectId: "", act: due ? `set a follow-up for ${lead.name}` : `finished the follow-up for ${lead.name}`, to: due || "Done" });
    setOpen(false);
  };
  return (
    <div className="relative min-w-0 flex-1">
      <button type="button" onClick={() => setOpen((v) => !v)} className={`-ml-1.5 flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium transition-colors hover:bg-ink/[0.06] ${state === "overdue" ? "text-red-700 dark:text-red-400" : "text-ink-soft"}`}>
        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
        <span className="truncate">{label}</span>
      </button>
      {open && (
        <>
          <button type="button" aria-label="Close" className="fixed inset-0 z-40 cursor-default" onClick={() => setOpen(false)} />
          <div className="absolute bottom-full left-0 z-50 mb-1 w-60 rounded-xl border border-line bg-surface p-3 text-left shadow-xl">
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

/** One card on the board. Every project on the normal dashboard is here, and so is every lead still being won. */
type Card = { key: string; stage: LeadStage; lead?: Lead; project?: Project };

export default function PipelinePage() {
  const { s, setStage } = useSales();
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [over, setOver] = useState<LeadStage | null>(null);
  const [view, setView] = useState<"board" | "list">("board");
  const [find, setFind] = useState("");
  const [lost, setLost] = useState(false);
  const today = todayISO();
  const router = useRouter();

  const match = (text: string) => text.toLowerCase().includes(find.toLowerCase());
  const projectOf = (l: Lead) => (l.projectId ? s.projects.find((p) => p.id === l.projectId) : undefined);
  const linked = new Set(s.leads.map((l) => l.projectId).filter(Boolean));

  // a project decides its own column: starting is Accepted, anything running is Job in progress
  const cards: Card[] = [
    ...s.leads.map((l): Card => {
      const p = projectOf(l);
      return { key: `l:${l.id}`, lead: l, project: p, stage: p ? (p.status === "Starting" ? "Accepted" : "Job in progress") : l.stage };
    }),
    ...s.projects.filter((p) => !linked.has(p.id)).map((p): Card => ({ key: `p:${p.id}`, project: p, stage: p.status === "Starting" ? "Accepted" : "Job in progress" })),
  ].filter((c) => !(c.project && (c.project.closedAt || c.project.status === "Complete")));
  const shown = cards.filter((c) => match(c.lead ? `${c.lead.name} ${c.lead.client} ${c.lead.address} ${c.lead.contact}` : `${c.project!.name} ${c.project!.client} ${c.project!.address}`));
  const valueOf = (c: Card) => (c.lead ? leadValue(c.lead, s.quotes) : 0);
  const columns = lost ? [...BOARD, "Lost" as LeadStage] : BOARD;
  const lostCount = cards.filter((c) => c.stage === "Lost").length;

  const drop = (stage: LeadStage, key: string) => {
    setOver(null);
    const card = cards.find((c) => c.key === key);
    if (!card || card.stage === stage) return;
    if (card.lead) {
      if (!setStage(card.lead, stage)) return;
      // a lost job needs its reason, an accepted job its start details
      if (stage === "Lost" || stage === "Accepted") setOpen(card.lead.id);
    } else if (card.project && (stage === "Accepted" || stage === "Job in progress")) {
      s.updateProject(card.project.id, { status: stage === "Accepted" ? "Starting" : "Live" }, "its status from the pipeline");
    }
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
        <div className="-mx-4 overflow-x-auto px-4 pb-4 sm:-mx-8 sm:px-8">
          <div className={`grid min-w-[60rem] items-start gap-4 ${lost ? "grid-cols-5" : "grid-cols-4"}`}>
            {columns.map((stage) => {
              const col = shown.filter((c) => c.stage === stage).sort((a, b) => (a.lead?.due || "9").localeCompare(b.lead?.due || "9"));
              const total = col.reduce((n, c) => n + valueOf(c), 0);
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
                  className={`flex min-h-[26rem] flex-col rounded-2xl p-2 transition-colors ${over === stage ? "bg-ink/[0.07] ring-1 ring-inset ring-ink/25" : "bg-ink/[0.03]"}`}
                >
                  <header className="flex items-center gap-2 px-2.5 pb-3 pt-2" title={HINT[stage]}>
                    <span className={`h-2 w-2 rounded-full ${DOT[stage]}`} />
                    <h2 className="text-sm font-semibold tracking-tight">{stage}</h2>
                    <span className="text-xs tabular-nums text-ink-soft">{col.length}</span>
                    <span className="ml-auto text-xs font-medium tabular-nums text-ink-soft">{total > 0 ? moneyShort(total) : ""}</span>
                    {stage === "Lead" && (
                      <button type="button" aria-label="Add a lead" onClick={() => setOpen(null)} className="-mr-1 flex h-6 w-6 items-center justify-center rounded-md text-ink-soft transition-colors hover:bg-ink/[0.08] hover:text-ink">
                        <Icon name="plus" className="h-4 w-4" />
                      </button>
                    )}
                  </header>
                  <ul className="flex-1 space-y-2">
                    {col.length === 0 && (
                      <li className="mx-1 rounded-xl border border-dashed border-line px-3 py-8 text-center text-xs text-ink-soft">{stage === "Lead" ? "Add a lead to get started" : "Drag a job here"}</li>
                    )}
                    {col.map((c) => {
                      const l = c.lead;
                      const p = c.project;
                      const title = l?.name ?? p!.name;
                      const client = l?.client ?? p!.client;
                      const who = l?.owner ?? p!.manager;
                      const q = l ? liveQuote(s.quotes, l.id) : undefined;
                      const trades = l && (stage === "Lead" || stage === "Quoted") ? tendersFor(s.tenders, l.id).map(tally) : [];
                      const asked = trades.reduce((n, x) => n + x.asked, 0);
                      const priced = trades.reduce((n, x) => n + x.priced, 0);
                      const gaps = l ? startGaps(l).filter((g) => g !== "Start date") : [];
                      const body = (
                        <>
                          <span className="block text-[15px] font-semibold leading-snug tracking-tight">{title}</span>
                          <span className="mt-0.5 flex items-baseline justify-between gap-2 text-xs text-ink-soft"><span className="truncate">{client}</span>{q && <span className="shrink-0 font-medium tabular-nums">{q.number}</span>}</span>
                          <span className="mt-3 flex items-end justify-between gap-2">
                            <span className="font-display text-lg font-bold leading-none tabular-nums tracking-tight">{l ? moneyShort(leadValue(l, s.quotes)) : <span className="text-xs font-medium text-ink-soft">{p!.manager}</span>}</span>
                            <Avatar initials={initialsOf(who)} tone={1} />
                          </span>
                          {asked > 0 && <span className="mt-2 block text-[11px] font-medium text-ink-soft">{priced} of {asked} trade price{asked === 1 ? "" : "s"} in</span>}
                        </>
                      );
                      const wrap = "block w-full rounded-t-xl px-3.5 pt-3.5 text-left";
                      const foot =
                        stage === "Lead" || stage === "Quoted" ? (
                          l ? <FollowChip lead={l} today={today} /> : null
                        ) : (
                          <span className="flex min-w-0 flex-1 items-center gap-1.5 text-xs font-medium text-ink-soft">
                            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${stage === "Accepted" ? "bg-emerald-500" : p?.status === "Handover" ? "bg-amber-500" : "bg-sky-500"}`} />
                            <span className="truncate">
                              {stage === "Accepted"
                                ? l?.plannedStart || p
                                  ? `Starts ${shortDate(l?.plannedStart || p!.start)}${gaps.length ? ` · ${gaps.length} to settle` : ""}`
                                  : "Set a start date"
                                : p?.status === "Handover"
                                  ? "Handover"
                                  : "Live"}
                            </span>
                          </span>
                        );
                      return (
                        <li key={c.key} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", c.key)} className="group cursor-grab rounded-xl border border-line bg-surface shadow-[0_1px_2px_oklch(0.2_0.02_255/0.06)] transition-[border-color,box-shadow,transform] duration-150 hover:-translate-y-px hover:border-ink/25 hover:shadow-[0_6px_18px_-10px_oklch(0.2_0.02_255/0.35)] active:cursor-grabbing">
                          {l ? (
                            <button type="button" onClick={() => setOpen(l.id)} className={wrap}>
                              {body}
                            </button>
                          ) : (
                            <Link href={`/dashboard/projects/${p!.id}`} draggable={false} className={wrap}>
                              {body}
                            </Link>
                          )}
                          <div className="mx-3.5 mt-3 flex items-center justify-between gap-2 border-t border-line py-1.5">
                            {foot}
                          </div>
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
                    .sort((a, b) => LEAD_STAGES.indexOf(a.stage) - LEAD_STAGES.indexOf(b.stage) || (a.lead?.name ?? a.project!.name).localeCompare(b.lead?.name ?? b.project!.name))
                    .map((c) => {
                      const l = c.lead;
                      const q = l ? liveQuote(s.quotes, l.id) : undefined;
                      const fs = l ? followState(l, today) : "none";
                      const go = () => (l ? setOpen(l.id) : router.push(`/dashboard/projects/${c.project!.id}`));
                      return (
                        <tr key={c.key} onClick={go} className="row-hover cursor-pointer border-b border-line last:border-0">
                          <td className="py-3 pl-5 pr-3 font-semibold">{l?.name ?? c.project!.name}</td>
                          <td className="px-3 py-3 text-ink-soft">{l?.client ?? c.project!.client}</td>
                          <td className="px-3 py-3"><Pill tone={stageTone(c.stage)}>{c.stage}</Pill></td>
                          <td className="px-3 py-3">{q ? <Pill tone={quoteTone(q.status)}>{q.number} {q.status}</Pill> : <span className="text-ink-soft">{l ? "None" : "Project"}</span>}</td>
                          <td className={`px-3 py-3 max-lg:hidden ${fs === "overdue" ? "font-semibold text-red-700 dark:text-red-400" : "text-ink-soft"}`}>{l && fs !== "none" ? fmtDate(l.due) : ""}</td>
                          <td className="py-3 pl-3 pr-5 text-right font-semibold tabular-nums">{l ? moneyShort(leadValue(l, s.quotes)) : ""}</td>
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
