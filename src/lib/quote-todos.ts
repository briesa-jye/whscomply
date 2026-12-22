import { fmtDate } from "@/lib/format";
import { followUps, leadValue, quoteTotals, startGaps, validUntil, type Lead, type Quote } from "@/lib/quotes";
import { tally, type Tender } from "@/lib/tenders";

/** One thing to do next in quoting: chase, price, send or settle. */
export type QuoteTodo = {
  id: string;
  kind: "follow" | "prices" | "draft" | "waiting" | "start";
  title: string;
  detail: string;
  /** the short word on the right: how late, or how long */
  when: string;
  late: boolean;
  /** what opening it goes to: a job's card, a quote or a price request */
  open: { lead: string } | { quote: string } | { tender: string };
};

const days = (n: number) => `${n} day${n === 1 ? "" : "s"}`;
const daysFrom = (today: string, iso: string) => Math.round((Date.parse(iso) - Date.parse(today)) / 86400000);
const shortDay = (iso: string) => fmtDate(iso).replace(/ \d{4}$/, "");

/** What needs someone, most pressing first: overdue follow-ups, prices to use, quotes to send or chase, starts to settle. */
export function quoteTodos(leads: Lead[], quotes: Quote[], tenders: Tender[], today: string): QuoteTodo[] {
  const lead = (id: string) => leads.find((l) => l.id === id);
  const out: QuoteTodo[] = [];
  for (const l of followUps(leads, today)) {
    const late = -daysFrom(today, l.due);
    out.push({ id: `f-${l.id}`, kind: "follow", title: `Follow up with ${l.client}`, detail: l.name, when: late > 0 ? `${days(late)} late` : "Today", late: late > 0, open: { lead: l.id } });
  }
  for (const t of tenders) {
    const l = lead(t.leadId);
    const n = tally(t).priced;
    if (!l || !n || t.awardedSubId || l.stage === "Lost" || l.stage === "Job in progress") continue;
    out.push({ id: `t-${t.id}`, kind: "prices", title: `${n} ${t.trade.toLowerCase()} price${n === 1 ? "" : "s"} to check`, detail: t.title, when: `Due ${shortDay(t.due)}`, late: false, open: { tender: t.id } });
  }
  for (const q of quotes) {
    const l = lead(q.leadId);
    if (!l || l.stage === "Lost") continue;
    if (q.status === "Draft" && (l.stage === "Lead" || l.stage === "Quoted")) {
      const priced = quoteTotals(q).cost > 0;
      out.push({ id: `d-${q.id}`, kind: "draft", title: `${priced ? "Send" : "Price"} ${q.number}`, detail: `${q.title} · ${l.client}`, when: "Draft", late: false, open: { quote: q.id } });
    }
    if (q.status === "Sent") {
      const left = daysFrom(today, validUntil(q));
      out.push({ id: `w-${q.id}`, kind: "waiting", title: `Waiting on ${l.client}`, detail: `${q.number} · ${q.title}`, when: left < 0 ? "Expired" : `${days(left)} left`, late: left < 0, open: { quote: q.id } });
    }
  }
  for (const l of leads) {
    const gaps = l.stage === "Accepted" ? startGaps(l) : [];
    if (gaps.length) out.push({ id: `s-${l.id}`, kind: "start", title: `Settle ${gaps.join(", ").toLowerCase()}`, detail: `${l.name} · ${l.client}`, when: l.plannedStart ? `Starts ${shortDay(l.plannedStart)}` : "No date", late: false, open: { lead: l.id } });
  }
  // late things first; the order above settles the rest
  return out.sort((a, b) => Number(b.late) - Number(a.late));
}

/** Each job at a stage with what it is worth, the biggest first. */
export const jobsAt = (leads: Lead[], quotes: Quote[], stage: Lead["stage"]) =>
  leads.filter((l) => l.stage === stage).map((l) => ({ lead: l, value: leadValue(l, quotes) })).sort((a, b) => b.value - a.value);
