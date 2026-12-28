/**
 * Quoting and the sales pipeline. Pure functions and types only, so the same rules run in the browser now and on the
 * server when the database arrives.
 */

/** The board's four columns, then Lost, which is kept out of the way. */
export const LEAD_STAGES = ["Lead", "Quoted", "Accepted", "Job in progress", "Lost"] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];
/** Still to be won. */
export const OPEN_STAGES: LeadStage[] = ["Lead", "Quoted"];
/** Won, either waiting to start or under way. */
export const WON_STAGES: LeadStage[] = ["Accepted", "Job in progress"];
/** How likely a job at each stage is to be won, for the weighted forecast. These are a starting guess to be tuned. */
export const STAGE_ODDS: Record<LeadStage, number> = { Lead: 0.15, Quoted: 0.5, Accepted: 1, "Job in progress": 1, Lost: 0 };

/** Brings a stage saved under an older name onto the current board. */
export function normalizeStage(s: string): LeadStage {
  if ((LEAD_STAGES as readonly string[]).includes(s)) return s as LeadStage;
  if (s === "Quote sent" || s === "Negotiating") return "Quoted";
  if (s === "Won") return "Accepted";
  return "Lead";
}
export const LEAD_SOURCES = ["Referral", "Repeat client", "Website", "Architect or designer", "Tender", "Other"];
export const COST_TYPES = ["Labour", "Material", "Subcontract", "Plant", "Other"] as const;
export type CostType = (typeof COST_TYPES)[number];
export const UNITS = ["item", "hr", "day", "wk", "m", "m²", "m³", "t", "kg", "no.", "lump sum"];
export const GST_RATE = 0.1;

export type Lead = {
  id: string;
  /** the job, for example "Rear extension, 14 Bay Street" */
  name: string;
  client: string;
  contact: string;
  phone: string;
  email: string;
  address: string;
  source: string;
  /** the expected value in dollars before GST, until a quote gives a better figure */
  value: number;
  stage: LeadStage;
  owner: string;
  /** the next follow-up, yyyy-mm-dd */
  due: string;
  notes: string;
  createdOn: string;
  lostReason?: string;
  /** set when the job was won and turned into a project */
  projectId?: string;
  /** who the client is: a person or a company */
  clientType?: "Individual" | "Company";
  abn?: string;
  /** where the invoices go, when it is not the site */
  billingAddress?: string;
  /** the kind of job, for example Extension or Fit-out */
  projectType?: string;
  /* planning the start, once the job is accepted */
  plannedStart?: string;
  durationWeeks?: number;
  /** who will run the job */
  manager?: string;
  contractSigned?: boolean;
  depositReceived?: boolean;
  startNotes?: string;
};

export const PROJECT_TYPES = ["New home", "Extension", "Renovation", "Multi-unit", "Commercial fit-out", "Industrial", "Other"];

export type QuoteLine = {
  id: string;
  section: string;
  code: string;
  description: string;
  qty: number;
  unit: string;
  rate: number;
  type: CostType;
};

export type QuoteStatus = "Draft" | "Sent" | "Accepted" | "Declined" | "Superseded";

export type Quote = {
  /** set by the server when the client accepts from their link, before the builder's app has moved the job on */
  clientAccepted?: { by: string; at: string };
  id: string;
  leadId: string;
  number: string;
  revision: number;
  title: string;
  status: QuoteStatus;
  issuedOn: string;
  /** how many days the price holds from the issue date */
  validDays: number;
  lines: QuoteLine[];
  /** margin added on top of cost, in percent */
  markupPct: number;
  terms: string;
  exclusions: string;
  /** a few words to the client, shown at the top of the quote they receive */
  message?: string;
  sentOn?: string;
  decidedOn?: string;
  /** who accepted it for the client */
  acceptedBy?: string;
};

export type RateItem = {
  id: string;
  code: string;
  description: string;
  unit: string;
  rate: number;
  type: CostType;
};

export const DEFAULT_TERMS =
  "Prices are in Australian dollars and include GST where shown. Payment is by progress claims under the contract. Variations are priced and agreed in writing before the work starts.";
export const DEFAULT_EXCLUSIONS = "Council and authority fees. Latent conditions. Work not described in this quote.";

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
export const money = (n: number) => `$${n.toLocaleString("en-AU", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const moneyShort = (n: number) => `$${Math.round(n).toLocaleString("en-AU")}`;

/** yyyy-mm-dd plus whole days, without time zone surprises */
export function plusDays(iso: string, n: number) {
  const [y, m, d] = iso.split("-").map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
}

/* ---------- a quote's numbers ---------- */

export const lineTotal = (l: Pick<QuoteLine, "qty" | "rate">) => r2((Number(l.qty) || 0) * (Number(l.rate) || 0));

export type Section = { name: string; lines: QuoteLine[]; total: number };

/** Lines grouped under their section, in the order the sections first appear. */
export function sectionsOf(q: Pick<Quote, "lines">): Section[] {
  const out: Section[] = [];
  for (const l of q.lines) {
    let s = out.find((x) => x.name === l.section);
    if (!s) out.push((s = { name: l.section, lines: [], total: 0 }));
    s.lines.push(l);
    s.total = r2(s.total + lineTotal(l));
  }
  return out;
}

export type Totals = { cost: number; markup: number; exGst: number; gst: number; total: number };

export function quoteTotals(q: Pick<Quote, "lines" | "markupPct">): Totals {
  const cost = r2(q.lines.reduce((n, l) => n + lineTotal(l), 0));
  const markup = r2((cost * (Number(q.markupPct) || 0)) / 100);
  const exGst = r2(cost + markup);
  const gst = r2(exGst * GST_RATE);
  return { cost, markup, exGst, gst, total: r2(exGst + gst) };
}

/**
 * What the client is shown for each line: its cost with the margin built in, so the margin is not itemised. Cents are
 * settled on the last priced line so the lines always add up to the price before GST.
 */
export function clientAmounts(q: Pick<Quote, "lines" | "markupPct">): Record<string, number> {
  const out: Record<string, number> = {};
  const f = 1 + (Number(q.markupPct) || 0) / 100;
  let sum = 0;
  let last: string | undefined;
  for (const l of q.lines) {
    out[l.id] = r2(lineTotal(l) * f);
    sum = r2(sum + out[l.id]);
    if (out[l.id] > 0) last = l.id;
  }
  const diff = r2(quoteTotals(q).exGst - sum);
  if (last && diff) out[last] = r2(out[last] + diff);
  return out;
}

/** Margin as a share of the price before GST. */
export const marginPct = (t: Totals) => (t.exGst ? r2((t.markup / t.exGst) * 100) : 0);

export const validUntil = (q: Pick<Quote, "issuedOn" | "validDays">) => plusDays(q.issuedOn, q.validDays);
export const isExpired = (q: Quote, today: string) => q.status === "Sent" && validUntil(q) < today;

export function nextQuoteNumber(quotes: Pick<Quote, "number">[]) {
  const n = quotes.reduce((m, q) => Math.max(m, Number(/(\d+)$/.exec(q.number)?.[1] ?? 0)), 0);
  return `Q-${String(n + 1).padStart(4, "0")}`;
}

export const newLine = (section: string, id: string): QuoteLine => ({ id, section, code: "", description: "", qty: 1, unit: "item", rate: 0, type: "Subcontract" });

export const lineFromRate = (r: RateItem, section: string, id: string): QuoteLine => ({ id, section, code: r.code, description: r.description, qty: 1, unit: r.unit, rate: r.rate, type: r.type });

/** Things to fix before the quote goes out. */
export function quoteIssues(q: Quote): string[] {
  const out: string[] = [];
  if (!q.lines.length || quoteTotals(q).cost <= 0) out.push("Add at least one priced line.");
  const blank = q.lines.filter((l) => !l.description.trim()).length;
  if (blank) out.push(`${blank} line${blank === 1 ? " has" : "s have"} no description.`);
  const free = q.lines.filter((l) => l.description.trim() && lineTotal(l) <= 0).length;
  if (free) out.push(`${free} line${free === 1 ? " has" : "s have"} no price.`);
  if (!(Number(q.markupPct) > 0)) out.push("No margin is added. Check that is what you want.");
  if (!q.terms.trim()) out.push("Add your terms.");
  return out;
}

/** A quote can go out once it has priced lines and a description on each. */
export const canSend = (q: Quote) => q.status === "Draft" && quoteTotals(q).cost > 0 && q.lines.every((l) => l.description.trim());

/** The next revision: a copy to edit, with the old one marked as superseded by the caller. */
export function revise(q: Quote, today: string, newId: (i: number) => string): Omit<Quote, "id"> {
  const { id: _id, ...rest } = q;
  void _id;
  return {
    ...rest,
    revision: q.revision + 1,
    status: "Draft",
    issuedOn: today,
    sentOn: undefined,
    decidedOn: undefined,
    acceptedBy: undefined,
    lines: q.lines.map((l, i) => ({ ...l, id: newId(i) })),
  };
}

/** The quote that counts for a lead: the newest that is not superseded. */
export function liveQuote(quotes: Quote[], leadId: string): Quote | undefined {
  return quotes
    .filter((q) => q.leadId === leadId && q.status !== "Superseded")
    .sort((a, b) => b.revision - a.revision || b.number.localeCompare(a.number))[0];
}

/** What a lead is worth: its live quote before GST, otherwise the figure typed in. */
export function leadValue(lead: Lead, quotes: Quote[]) {
  const q = liveQuote(quotes, lead.id);
  const v = q ? quoteTotals(q).exGst : 0;
  return v > 0 ? v : Number(lead.value) || 0;
}

/* ---------- the pipeline ---------- */

export type StageRow = { stage: LeadStage; count: number; value: number };

export function pipelineByStage(leads: Lead[], quotes: Quote[]): StageRow[] {
  return LEAD_STAGES.map((stage) => {
    const here = leads.filter((l) => l.stage === stage);
    return { stage, count: here.length, value: r2(here.reduce((n, l) => n + leadValue(l, quotes), 0)) };
  });
}

export const openValue = (leads: Lead[], quotes: Quote[]) =>
  r2(leads.filter((l) => OPEN_STAGES.includes(l.stage)).reduce((n, l) => n + leadValue(l, quotes), 0));

export const weightedValue = (leads: Lead[], quotes: Quote[]) =>
  r2(leads.filter((l) => OPEN_STAGES.includes(l.stage)).reduce((n, l) => n + leadValue(l, quotes) * STAGE_ODDS[l.stage], 0));

/** Won as a share of jobs decided, or null when nothing has been decided yet. */
export function winRate(leads: Lead[]): number | null {
  const won = leads.filter((l) => WON_STAGES.includes(l.stage)).length;
  const lost = leads.filter((l) => l.stage === "Lost").length;
  return won + lost ? Math.round((won / (won + lost)) * 100) : null;
}

/** Open jobs whose follow-up is today or earlier, the most overdue first. */
export const followUps = (leads: Lead[], today: string) =>
  leads.filter((l) => OPEN_STAGES.includes(l.stage) && l.due && l.due <= today).sort((a, b) => a.due.localeCompare(b.due));

/** Where a job's follow-up stands: none set, planned, or past its date. Won and lost jobs have none. */
export function followState(l: Lead, today: string): "none" | "planned" | "overdue" {
  if (!OPEN_STAGES.includes(l.stage) || !l.due) return "none";
  return l.due < today ? "overdue" : "planned";
}

/** The project a won job becomes. */
export function projectFromLead(lead: Lead, manager: string) {
  return {
    name: lead.name,
    address: lead.address,
    client: lead.client,
    stage: "Preconstruction",
    manager: lead.manager?.trim() || manager,
    status: "Starting" as const,
    ...(lead.plannedStart ? { start: lead.plannedStart } : {}),
  };
}

/** The date a job is due to finish, from its planned start and length. */
export const plannedFinish = (l: Pick<Lead, "plannedStart" | "durationWeeks">) =>
  l.plannedStart && Number(l.durationWeeks) > 0 ? plusDays(l.plannedStart, Math.round(Number(l.durationWeeks) * 7)) : "";

/** What is still to settle before an accepted job can start. */
export function startGaps(l: Lead): string[] {
  const out: string[] = [];
  if (!l.plannedStart) out.push("Start date");
  if (!l.contractSigned) out.push("Contract");
  if (!l.depositReceived) out.push("Deposit");
  return out;
}

/** The stage a quote moves its lead to when the quote changes. */
export function stageAfter(status: QuoteStatus, current: LeadStage): LeadStage {
  if (current === "Job in progress" || current === "Lost") return current;
  if (status === "Sent") return current === "Accepted" ? current : "Quoted";
  if (status === "Accepted") return "Accepted";
  return current;
}
