"use client";

import { useState } from "react";
import { Icon } from "@/components/Icons";
import { LeadSheet, stageTone, useSales } from "@/components/app/QuotesUi";
import { btnDark, PageHeading, Pill } from "@/components/app/ui";
import { daysUntil } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { LEAD_STAGES, leadValue, moneyShort, pipelineByStage, type LeadStage } from "@/lib/quotes";

export default function PipelinePage() {
  const { s, setStage } = useSales();
  const [open, setOpen] = useState<string | null | undefined>(undefined);
  const [over, setOver] = useState<LeadStage | null>(null);
  const totals = pipelineByStage(s.leads, s.quotes);

  const drop = (stage: LeadStage, id: string) => {
    setOver(null);
    const lead = s.leads.find((l) => l.id === id);
    if (!lead || lead.stage === stage) return;
    setStage(lead, stage);
    // a lost job needs its reason, a won one is ready to become a project
    if (stage === "Lost" || stage === "Won") setOpen(id);
  };

  return (
    <>
      <PageHeading
        title="Pipeline"
        sub="Every job you are chasing, by stage. Drag a card to move it, or open it to quote it."
        actions={
          <button type="button" onClick={() => setOpen(null)} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> New lead
          </button>
        }
      />
      <div className="-mx-4 overflow-x-auto px-4 pb-3 sm:-mx-8 sm:px-8">
        <div className="flex min-w-max gap-3">
          {LEAD_STAGES.map((stage) => {
            const cards = s.leads.filter((l) => l.stage === stage);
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
                className={`flex w-72 shrink-0 flex-col rounded-2xl border bg-tint/60 ${over === stage ? "border-ink" : "border-line"}`}
              >
                <header className="flex items-baseline justify-between px-4 pb-2 pt-3.5">
                  <h2 className="text-sm font-bold">
                    {stage} <span className="font-medium text-ink-soft">{t.count}</span>
                  </h2>
                  <span className="text-xs font-semibold tabular-nums text-ink-soft">{moneyShort(t.value)}</span>
                </header>
                <ul className="min-h-24 space-y-2 px-2.5 pb-3">
                  {cards.length === 0 && <li className="px-2 py-6 text-center text-xs text-ink-soft">Nothing here</li>}
                  {cards.map((l) => {
                    const late = l.due && daysUntil(l.due) < 0 && stage !== "Won" && stage !== "Lost";
                    return (
                      <li key={l.id}>
                        <button
                          type="button"
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}
                          onClick={() => setOpen(l.id)}
                          className="block w-full cursor-grab rounded-xl border border-line bg-surface p-3 text-left shadow-sm hover:border-ink-soft active:cursor-grabbing"
                        >
                          <span className="block text-sm font-semibold leading-snug">{l.name}</span>
                          <span className="mt-0.5 block truncate text-xs text-ink-soft">{l.client}</span>
                          <span className="mt-2.5 flex items-center justify-between gap-2">
                            <span className="text-sm font-bold tabular-nums">{moneyShort(leadValue(l, s.quotes))}</span>
                            {l.projectId ? (
                              <Pill tone="green">Project</Pill>
                            ) : l.due && stage !== "Won" && stage !== "Lost" ? (
                              <span className={`text-xs font-semibold ${late ? "text-accent" : "text-ink-soft"}`}>{late ? "Overdue" : fmtDate(l.due)}</span>
                            ) : (
                              <Pill tone={stageTone(l.stage)}>{l.source}</Pill>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
      {open !== undefined && <LeadSheet id={open} onClose={() => setOpen(undefined)} />}
    </>
  );
}
