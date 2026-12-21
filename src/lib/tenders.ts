import type { Subcontractor } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import type { QuoteLine } from "@/lib/quotes";

/**
 * Trade pricing: asking subcontractors to price part of a job before quoting the client.
 * One request covers one trade on one job and goes to as many businesses as the builder picks.
 */
export type InviteStatus = "Invited" | "Viewed" | "Priced" | "Declined";

export type TenderInvite = {
  subId: string;
  status: InviteStatus;
  /** before GST */
  price?: number;
  note?: string;
  respondedOn?: string;
  /** who typed the price in: the business itself, or the builder after a call or an email */
  by?: "subcontractor" | "builder";
};

export type Tender = {
  id: string;
  leadId: string;
  trade: string;
  title: string;
  /** what the business is asked to price */
  scope: string;
  /** prices due, yyyy-mm-dd */
  due: string;
  createdOn: string;
  /** the builder's business name, as the subcontractor sees it */
  from: string;
  files: Attachment[];
  invites: TenderInvite[];
  /** the business whose price went into the quote */
  awardedSubId?: string;
};

export const tradeOf = (s: Pick<Subcontractor, "trade">) => s.trade.trim() || "Other";

/** The trades in the builder's subcontractor book, with how many businesses each has. */
export function tradesInBook(subs: Pick<Subcontractor, "trade">[]) {
  const count = new Map<string, number>();
  for (const s of subs) count.set(tradeOf(s), (count.get(tradeOf(s)) ?? 0) + 1);
  return [...count].map(([trade, n]) => ({ trade, count: n })).sort((a, b) => a.trade.localeCompare(b.trade));
}

export const subsForTrade = <S extends Pick<Subcontractor, "trade" | "name">>(subs: S[], trade: string) => subs.filter((s) => tradeOf(s) === trade).sort((a, b) => a.name.localeCompare(b.name));

export type TenderState = "Open" | "Past due" | "Awarded";
export const tenderState = (t: Tender, today: string): TenderState => (t.awardedSubId ? "Awarded" : t.due && t.due < today ? "Past due" : "Open");

export function tally(t: Tender) {
  const n = (s: InviteStatus) => t.invites.filter((i) => i.status === s).length;
  return { asked: t.invites.length, priced: n("Priced"), declined: n("Declined"), waiting: n("Invited") + n("Viewed") };
}

export function lowestPrice(t: Tender): number | undefined {
  const prices = t.invites.flatMap((i) => (i.status === "Priced" && i.price !== undefined ? [i.price] : []));
  return prices.length ? Math.min(...prices) : undefined;
}

/** Cheapest price first, then those still to answer, then those who passed. */
export function ranked(invites: TenderInvite[]) {
  const rank = (i: TenderInvite) => (i.status === "Priced" ? 0 : i.status === "Declined" ? 2 : 1);
  return [...invites].sort((a, b) => rank(a) - rank(b) || (a.price ?? 0) - (b.price ?? 0));
}

/** The requests for one job, or all of them, newest first. */
export const tendersFor = (tenders: Tender[], leadId: string) => tenders.filter((t) => t.leadId === leadId);

/** Adds businesses to a request, ignoring any already asked. */
export function invite(invites: TenderInvite[], subIds: string[]): TenderInvite[] {
  const have = new Set(invites.map((i) => i.subId));
  return [...invites, ...subIds.filter((id) => !have.has(id)).map((subId): TenderInvite => ({ subId, status: "Invited" }))];
}

/** Records an answer. A price of nothing or less is not an answer. */
export function answer(invites: TenderInvite[], subId: string, a: { price: number; note: string } | "Declined", by: "subcontractor" | "builder", today: string): TenderInvite[] {
  return invites.map((i) => {
    if (i.subId !== subId) return i;
    if (a === "Declined") return { subId, status: "Declined", respondedOn: today, by };
    if (!(a.price > 0)) return i;
    return { subId, status: "Priced", price: Math.round(a.price * 100) / 100, note: a.note.trim(), respondedOn: today, by };
  });
}

export const markViewed = (invites: TenderInvite[], subId: string): TenderInvite[] => invites.map((i) => (i.subId === subId && i.status === "Invited" ? { ...i, status: "Viewed" } : i));

/** What a subcontractor still has to answer. */
export const waitingFor = (tenders: Tender[], subId: string, today: string) =>
  tenders.filter((t) => tenderState(t, today) === "Open" && t.invites.some((i) => i.subId === subId && (i.status === "Invited" || i.status === "Viewed")));

/** The chosen price as a line of the quote. The business's name stays out of it, because the client reads this line. */
export const quoteLineFor = (t: Tender, price: number): QuoteLine => ({ id: `tn-${t.id}`, section: t.trade, code: "", description: `${t.trade} works`, qty: 1, unit: "lump sum", rate: price, type: "Subcontract" });

/** Puts a trade price into the lines: replaces the one from the same request, and drops the empty line a new quote starts with. */
export function withTradeLine(lines: QuoteLine[], line: QuoteLine): QuoteLine[] {
  if (lines.some((l) => l.id === line.id)) return lines.map((l) => (l.id === line.id ? line : l));
  return [...lines.filter((l) => l.description.trim() || l.rate > 0), line];
}

/** A ready-written email to every business asked. Addresses go in the hidden copy line so they do not see each other. */
export function tenderEmail(t: Tender, subs: Pick<Subcontractor, "id" | "email">[], sender: string, portalUrl: string, dueText: string) {
  const to = t.invites.map((i) => subs.find((s) => s.id === i.subId)?.email).filter((e): e is string => !!e);
  const subject = `Can you price this? ${t.title}`;
  const body = `Hi,\n\n${t.from} would like your price for the ${t.trade.toLowerCase()} works on ${t.title}.\n\n${t.scope ? `${t.scope}\n\n` : ""}Prices are due ${dueText}. Send your price through your WHSCOMPLY portal (${portalUrl}) or reply to this email.\n\nThanks\n${sender}`;
  return { count: to.length, href: `mailto:?bcc=${encodeURIComponent(to.join(","))}&subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}` };
}
