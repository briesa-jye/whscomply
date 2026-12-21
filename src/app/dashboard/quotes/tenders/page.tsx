"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Select } from "@/components/app/Select";
import { useStore } from "@/components/app/DemoStore";
import { progressText, stateTone } from "@/components/app/TenderUi";
import { Card, EmptyState, field, PageHeading, Pill } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { money } from "@/lib/quotes";
import { lowestPrice, tenderState } from "@/lib/tenders";

export default function TendersPage() {
  const s = useStore();
  const router = useRouter();
  const today = todayISO();
  if (!s.ready) return null;
  const jobs = s.leads.filter((l) => l.stage !== "Lost" && l.stage !== "Job in progress");

  return (
    <>
      <PageHeading
        title="Trade pricing"
        sub="Ask your subcontractors to price a job, then drop the price you choose into the quote."
        actions={
          jobs.length > 0 && (
            <Select aria-label="Ask trades to price a job" value="" onChange={(e) => e.target.value && router.push(`/dashboard/quotes/tenders/new/${e.target.value}`)} className={`${field} min-w-64`}>
              <option value="">Ask trades to price a job…</option>
              {jobs.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </Select>
          )
        }
      />
      <Card>
        {s.tenders.length === 0 ? (
          <EmptyState title="No price requests yet." body="Pick a job above, choose the trades and tick the businesses to ask." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th scope="col" className="py-3 pl-5 pr-3 font-medium">Job</th>
                  <th scope="col" className="px-3 py-3 font-medium">Trade</th>
                  <th scope="col" className="px-3 py-3 font-medium">Answers</th>
                  <th scope="col" className="px-3 py-3 font-medium">Due</th>
                  <th scope="col" className="px-3 py-3 font-medium">Status</th>
                  <th scope="col" className="py-3 pl-3 pr-5 text-right font-medium">Lowest, ex GST</th>
                </tr>
              </thead>
              <tbody>
                {s.tenders.map((t) => {
                  const state = tenderState(t, today);
                  const low = lowestPrice(t);
                  return (
                    <tr key={t.id} onClick={() => router.push(`/dashboard/quotes/tenders/${t.id}`)} className="row-hover cursor-pointer border-b border-line last:border-0">
                      <td className="py-3 pl-5 pr-3 font-semibold">
                        <Link href={`/dashboard/quotes/tenders/${t.id}`}>{t.title}</Link>
                      </td>
                      <td className="px-3 py-3 text-ink-soft">{t.trade}</td>
                      <td className="px-3 py-3 text-ink-soft">{progressText(t)}</td>
                      <td className="px-3 py-3 text-ink-soft">{fmtDate(t.due)}</td>
                      <td className="px-3 py-3"><Pill tone={stateTone(state)}>{state}</Pill></td>
                      <td className="py-3 pl-3 pr-5 text-right font-semibold tabular-nums">{low !== undefined ? money(low) : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
