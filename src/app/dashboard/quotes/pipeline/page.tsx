"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { LeadSheet, quoteTone, stageTone, useSales } from "@/components/app/QuotesUi";
import { Avatar, btnDark, btnLight, Card, EmptyState, field, PageHeading, Pill, Segmented } from "@/components/app/ui";
import { daysUntil, initialsOf, type Project } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { followState, LEAD_STAGES, leadValue, liveQuote, moneyShort, startGaps, type Lead, type LeadStage } from "@/lib/quotes";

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
function FollowUp({ lead, today, stage }: { lead: Lead; today: string; stage: LeadStage }) {
  const { s } = useSales();
  const [open, setOpen] = useState(false);
  const state = followState(lead, today);
  if (stage !== "Lead" && stage !== "Quoted") return null;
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
        <div className="-mx-4 overflow-x-auto px-4 pb-3 sm:-mx-8 sm:px-8">
          <div className={`grid min-w-[56rem] gap-3 ${lost ? "grid-cols-5" : "grid-cols-4"}`}>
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
                  className={`flex min-h-[28rem] flex-col rounded-2xl border bg-tint/60 ${over === stage ? "border-ink" : "border-transparent"}`}
                >
                  <header className="flex items-start justify-between gap-2 px-4 pb-3 pt-4">
                    <div className="min-w-0">
                      <h2 className="font-display text-lg font-extrabold leading-tight tracking-tight">{stage}</h2>
                      <p className="mt-0.5 text-xs text-ink-soft">
                        {col.length} job{col.length === 1 ? "" : "s"} · <span className="font-semibold tabular-nums">{moneyShort(total)}</span>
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
                    {col.length === 0 && <li className="px-2 py-8 text-center text-xs text-ink-soft">Nothing here</li>}
                    {col.map((c) => {
                      const l = c.lead;
                      const p = c.project;
                      const st = l ? followState(l, today) : "none";
                      const q = l ? liveQuote(s.quotes, l.id) : undefined;
                      const won = stage === "Accepted" || stage === "Job in progress";
                      const title = l?.name ?? p!.name;
                      const client = l?.client ?? p!.client;
                      const who = l?.owner ?? p!.manager;
                      const body = (
                        <>
                          <span className={`mb-2 block h-1 w-9 rounded-full ${l ? tagFor(l.source) : "bg-ink/25"}`} title={l?.source ?? "Project"} />
                          <span className="block text-sm font-semibold leading-snug">{title}</span>
                          <span className="mt-0.5 block truncate text-xs text-ink-soft">{client}</span>
                          <span className="mt-2.5 flex items-center gap-2">
                            <Avatar initials={initialsOf(who)} tone={1} />
                            {l && <span className="text-sm font-bold tabular-nums">{moneyShort(leadValue(l, s.quotes))}</span>}
                            {q && <span className="ml-auto text-[11px] font-semibold text-ink-soft">{q.number}</span>}
                            {p && <span className="ml-auto text-[11px] font-bold text-emerald-700 dark:text-emerald-400">{p.status === "Starting" ? "Project" : p.status === "Handover" ? "Handover" : "Live project"}</span>}
                          </span>
                          {stage === "Accepted" && (
                            <span className="mt-1.5 block text-[11px] font-semibold text-ink-soft">
                              {l?.plannedStart || p ? (
                                <>
                                  Starts {fmtDate(l?.plannedStart || p!.start)}
                                  {l && startGaps(l).filter((g) => g !== "Start date").length > 0 && ` · needs ${startGaps(l).filter((g) => g !== "Start date").join(", ").toLowerCase()}`}
                                </>
                              ) : (
                                "Set a start date"
                              )}
                            </span>
                          )}
                          {l && st !== "none" && <span className={`mt-1.5 block text-[11px] font-semibold ${st === "overdue" ? "text-red-700 dark:text-red-400" : "text-ink-soft"}`}>{st === "overdue" ? `${-daysUntil(l.due)} day${daysUntil(l.due) === -1 ? "" : "s"} late` : `Follow up ${fmtDate(l.due)}`}</span>}
                        </>
                      );
                      const cls = "block w-full rounded-xl p-3 pr-10 text-left";
                      return (
                        <li
                          key={c.key}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", c.key)}
                          className={`relative cursor-grab rounded-xl border shadow-sm active:cursor-grabbing ${st === "overdue" ? "border-red-400/50 bg-red-500/10" : won ? "border-emerald-500/30 bg-emerald-500/10" : "border-line bg-surface"}`}
                        >
                          {l ? (
                            <button type="button" onClick={() => setOpen(l.id)} className={cls}>
                              {body}
                            </button>
                          ) : (
                            <Link href={`/dashboard/projects/${p!.id}`} draggable={false} className={cls}>
                              {body}
                            </Link>
                          )}
                          {l && <FollowUp lead={l} today={today} stage={stage} />}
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
