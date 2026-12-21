"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { LeadSheet, quoteTone, useSales } from "@/components/app/QuotesUi";
import { Shell, Actions, fd } from "@/components/app/forms";
import { btnDark, Card, Chips, EmptyState, Field, field, PageHeading, Pill } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { isExpired, moneyShort, quoteTotals, validUntil } from "@/lib/quotes";

const FILTERS = ["Open", "Accepted", "Declined", "All"] as const;

export default function QuoteListPage() {
  const { s, newQuote } = useSales();
  const [f, setF] = useState<(typeof FILTERS)[number]>("Open");
  const [picking, setPicking] = useState(false);
  const [newLead, setNewLead] = useState(false);
  const today = todayISO();

  const list = s.quotes
    .filter((q) => q.status !== "Superseded")
    .filter((q) => f === "All" || (f === "Open" ? q.status === "Draft" || q.status === "Sent" : q.status === f))
    .sort((a, b) => b.number.localeCompare(a.number));
  const lead = (id: string) => s.leads.find((l) => l.id === id);

  return (
    <>
      <PageHeading
        title="Quotes"
        sub="Every quote you have written, from first draft to accepted."
        actions={
          <button type="button" onClick={() => setPicking(true)} className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> New quote
          </button>
        }
      />
      <Card>
        <div className="flex items-center justify-between gap-3 border-b border-line px-5 py-3">
          <Chips value={f} options={[...FILTERS]} onChange={setF} label="Show" />
          <span className="text-xs text-ink-soft">{list.length} quote{list.length === 1 ? "" : "s"}</span>
        </div>
        {list.length === 0 ? (
          <EmptyState title="No quotes here." body="Start a quote from a job, or press New quote." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th scope="col" className="py-3 pl-5 pr-3 font-medium">No.</th>
                  <th scope="col" className="px-3 py-3 font-medium">Job</th>
                  <th scope="col" className="px-3 py-3 font-medium max-md:hidden">Client</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="px-3 py-3 font-medium max-lg:hidden">Valid until</th>
                  <th scope="col" className="py-3 pl-3 pr-5 text-right font-medium">Total inc GST</th>
                </tr>
              </thead>
              <tbody>
                {list.map((q) => (
                  <tr key={q.id} className="row-hover border-b border-line last:border-0">
                    <td className="py-3 pl-5 pr-3 font-semibold">
                      <Link href={`/dashboard/quotes/${q.id}`} className="underline-offset-2 hover:underline">
                        {q.number}
                      </Link>
                      {q.revision > 1 && <span className="ml-1.5 text-xs font-normal text-ink-soft">rev {q.revision}</span>}
                    </td>
                    <td className="px-3 py-3">{q.title}</td>
                    <td className="px-3 py-3 text-ink-soft max-md:hidden">{lead(q.leadId)?.client}</td>
                    <td className="px-3 py-3">
                      <Pill tone={quoteTone(q.status)}>{isExpired(q, today) ? "Expired" : q.status}</Pill>
                    </td>
                    <td className="px-3 py-3 text-ink-soft max-lg:hidden">{fmtDate(validUntil(q))}</td>
                    <td className="py-3 pl-3 pr-5 text-right font-semibold tabular-nums">{moneyShort(quoteTotals(q).total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {picking && (
        <Shell title="New quote" sub="Which job is it for?" onClose={() => setPicking(false)}>
          <form
            onSubmit={(e) => {
              const g = fd(e);
              const l = lead(g("lead"));
              if (l) newQuote(l);
            }}
            className="grid gap-4"
          >
            <Field label="Job">
              <Select name="lead" required defaultValue="" className={field}>
                <option value="" disabled>
                  Choose a job
                </option>
                {s.leads
                  .filter((l) => l.stage !== "Lost")
                  .map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name} ({l.client})
                    </option>
                  ))}
              </Select>
            </Field>
            <p className="text-sm text-ink-soft">
              Not in the list?{" "}
              <button
                type="button"
                onClick={() => {
                  setPicking(false);
                  setNewLead(true);
                }}
                className="font-semibold underline"
              >
                Add it as a new lead first
              </button>
              .
            </p>
            <Actions onClose={() => setPicking(false)} submit="Start quote" />
          </form>
        </Shell>
      )}
      {newLead && <LeadSheet id={null} onClose={() => setNewLead(false)} />}
    </>
  );
}
