"use client";

import Link from "next/link";
import { Icon } from "@/components/Icons";
import { useSales } from "@/components/app/QuotesUi";
import { useStore } from "@/components/app/DemoStore";
import { btnLight, Card, CardHead, Pill, type Tone } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { liveQuote, money } from "@/lib/quotes";
import { lowestPrice, quoteLineFor, tally, tendersFor, tenderState, withTradeLine, type InviteStatus, type Tender, type TenderState } from "@/lib/tenders";

export const stateTone = (s: TenderState): Tone => (s === "Awarded" ? "green" : s === "Past due" ? "red" : "amber");
export const inviteTone = (s: InviteStatus): Tone => (s === "Priced" ? "green" : s === "Declined" ? "red" : s === "Viewed" ? "amber" : "neutral");

/** How far along the answers are, in words. */
export const progressText = (t: Tender) => {
  const n = tally(t);
  return `${n.priced} of ${n.asked} priced${n.declined ? `, ${n.declined} passed` : ""}`;
};

/**
 * Sends a trade price into the job's quote. A draft quote gets the line; a job with no quote gets a new one.
 * A quote the client already holds is never changed underneath them, so it has to be revised first.
 */
export function useTradeToQuote(t: Tender) {
  const s = useStore();
  const { newQuote } = useSales();
  const lead = s.leads.find((l) => l.id === t.leadId);
  const live = liveQuote(s.quotes, t.leadId);
  const draft = s.quotes.filter((q) => q.leadId === t.leadId && q.status === "Draft").sort((a, b) => b.number.localeCompare(a.number) || b.revision - a.revision)[0];
  const blocked = !draft && live && (live.status === "Sent" || live.status === "Accepted") ? `Quote ${live.number} is already with the client. Revise it first, then add this price.` : "";

  const add = (subId: string, price: number) => {
    if (!lead || blocked) return;
    const line = quoteLineFor(t, price);
    const sub = s.subs.find((x) => x.id === subId)?.name ?? "a subcontractor";
    s.patch("tenders", t.id, { awardedSubId: subId }, { area: "Quotes", projectId: "", act: `chose ${sub} for ${t.trade} on ${t.title}`, to: money(price) });
    if (draft) s.patch("quotes", draft.id, { lines: withTradeLine(draft.lines, line) });
    else newQuote(lead, [line]);
  };

  return { add, blocked, draft, lead };
}

/** The trade prices for one job, shown inside the job and inside its quote. */
export function TradePrices({ leadId, className = "" }: { leadId: string; className?: string }) {
  const s = useStore();
  const list = tendersFor(s.tenders, leadId);
  const today = todayISO();
  return (
    <Card className={className}>
      <CardHead
        title="Trade prices"
        sub="Ask your subcontractors to price part of this job"
        right={
          <Link href={`/dashboard/quotes/tenders/new/${leadId}`} className={`${btnLight} !px-3 !py-1.5 text-xs`}>
            <Icon name="plus" className="h-3.5 w-3.5" /> Ask trades
          </Link>
        }
      />
      {list.length === 0 ? (
        <p className="px-5 py-5 text-sm text-ink-soft">No prices asked for yet. Choose a trade, tick the businesses and send.</p>
      ) : (
        <ul className="divide-y divide-line">
          {list.map((t) => {
            const low = lowestPrice(t);
            const state = tenderState(t, today);
            return (
              <li key={t.id}>
                <Link href={`/dashboard/quotes/tenders/${t.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-5 py-3 text-sm hover:bg-tint">
                  <span className="font-semibold">{t.trade}</span>
                  <span className="text-ink-soft">{progressText(t)}</span>
                  <span className="ml-auto font-semibold tabular-nums">{low !== undefined ? `from ${money(low)}` : ""}</span>
                  <Pill tone={stateTone(state)}>{state === "Open" ? `Due ${fmtDate(t.due)}` : state}</Pill>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
