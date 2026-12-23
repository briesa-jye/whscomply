/**
 * A job's money: the contract broken into parts with a cost budget for each, variations to the contract, and progress
 * claims against both. Pure functions and types only, so the same rules run in the browser now and on the server later.
 * Every stored amount is before GST unless its name says otherwise.
 */
import { clientAmounts, GST_RATE, lineTotal, money, plusDays, sectionsOf, type Quote } from "@/lib/quotes";

/** One part of the contract. `value` is what the client pays for it, `budget` what it should cost the builder. */
export type BudgetItem = { id: string; name: string; value: number; budget: number; spent: number; /** expected final cost, when it differs */ forecast?: number };

export type JobBudget = {
  id: string;
  projectId: string;
  items: BudgetItem[];
  /** percent of each claim the client holds back */
  retentionPct: number;
  /** the most that is ever held, as a percent of the contract */
  retentionCapPct: number;
  /** days the client has to pay a claim */
  paymentDays: number;
  /** wording printed on every claim, for example the security of payment statement the builder's lawyer gave them */
  claimNote: string;
};

export type VariationStatus = "Draft" | "Sent" | "Approved" | "Rejected";

export type Variation = {
  id: string;
  projectId: string;
  number: string;
  title: string;
  description: string;
  /** what it costs the builder */
  cost: number;
  /** what the client pays; negative for a credit */
  price: number;
  /** extra days on the programme */
  days: number;
  status: VariationStatus;
  createdOn: string;
  sentOn?: string;
  decidedOn?: string;
  approvedBy?: string;
};

export type ClaimLine = { refId: string; name: string; value: number; /** complete to date, 0 to 100 */ pct: number };

export type ClaimStatus = "Draft" | "Sent" | "Paid";

export type Claim = {
  id: string;
  projectId: string;
  number: string;
  date: string;
  status: ClaimStatus;
  /** a copy of the contract and variations as claimed, so later changes never rewrite an old claim */
  lines: ClaimLine[];
  /** retention held in total after this claim */
  retention: number;
  /** net certified by every earlier claim */
  previous: number;
  dueOn?: string;
  sentOn?: string;
  paidOn?: string;
  /** received so far, including GST */
  paid?: number;
};

export const DEFAULT_BUDGET: Omit<JobBudget, "id" | "projectId"> = { items: [], retentionPct: 5, retentionCapPct: 5, paymentDays: 14, claimNote: "" };

const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
const num = (n: unknown) => Number(n) || 0;
const sum = <T,>(list: T[], f: (x: T) => number) => r2(list.reduce((n, x) => n + num(f(x)), 0));

export const withGst = (exGst: number) => r2(exGst + r2(exGst * GST_RATE));
export const gstOn = (exGst: number) => r2(exGst * GST_RATE);

/** The parts of an accepted quote become the contract: each section's price to the client, and its cost as the budget. */
export function itemsFromQuote(q: Pick<Quote, "lines" | "markupPct">, newId: (i: number) => string): BudgetItem[] {
  const client = clientAmounts(q);
  return sectionsOf(q).map((s, i) => ({
    id: newId(i),
    name: s.name || "Work",
    value: sum(s.lines, (l) => client[l.id]),
    budget: sum(s.lines, lineTotal),
    spent: 0,
  }));
}

export const approvedVariations = (vs: Variation[]) => vs.filter((v) => v.status === "Approved");

/** What an item is now expected to cost: the figure typed in, otherwise its budget, and never less than already spent. */
export const itemForecast = (i: BudgetItem) => Math.max(num(i.forecast ?? i.budget), num(i.spent));

export type JobFigures = {
  contract: number;
  variations: number;
  revised: number;
  /** variations still with the client */
  pending: number;
  budget: number;
  spent: number;
  forecast: number;
  margin: number;
  marginPct: number;
  /** work claimed to date, before retention */
  claimed: number;
  retention: number;
  /** contract not yet claimed */
  unclaimed: number;
  /** paid to date, including GST */
  paid: number;
  /** sent and not yet paid, including GST */
  owing: number;
  overdue: number;
  days: number;
};

export function jobFigures(b: Pick<JobBudget, "items">, vs: Variation[], claims: Claim[], today: string): JobFigures {
  const approved = approvedVariations(vs);
  const contract = sum(b.items, (i) => i.value);
  const variations = sum(approved, (v) => v.price);
  const revised = r2(contract + variations);
  const budget = r2(sum(b.items, (i) => i.budget) + sum(approved, (v) => v.cost));
  const forecast = r2(sum(b.items, itemForecast) + sum(approved, (v) => v.cost));
  const margin = r2(revised - forecast);
  const out = issued(claims);
  const last = out[out.length - 1];
  const claimed = last ? claimTotals(last).gross : 0;
  return {
    contract,
    variations,
    revised,
    pending: sum(vs.filter((v) => v.status === "Sent"), (v) => v.price),
    budget,
    spent: sum(b.items, (i) => i.spent),
    forecast,
    margin,
    marginPct: revised ? Math.round((margin / revised) * 1000) / 10 : 0,
    claimed,
    retention: last ? last.retention : 0,
    unclaimed: r2(revised - claimed),
    paid: sum(out, (c) => c.paid ?? 0),
    owing: sum(out, owingOn),
    overdue: sum(out.filter((c) => isOverdue(c, today)), owingOn),
    days: sum(approved, (v) => v.days),
  };
}

/* ---------- claims ---------- */

/** Claims the client has been given, oldest first. */
export const issued = (claims: Claim[]) => claims.filter((c) => c.status !== "Draft").sort((a, b) => a.number.localeCompare(b.number, undefined, { numeric: true }));

export type ClaimTotals = { gross: number; retention: number; previous: number; exGst: number; gst: number; total: number };

export function claimTotals(c: Pick<Claim, "lines" | "retention" | "previous">): ClaimTotals {
  const gross = sum(c.lines, (l) => r2((num(l.value) * num(l.pct)) / 100));
  const exGst = r2(gross - num(c.retention) - num(c.previous));
  return { gross, retention: r2(num(c.retention)), previous: r2(num(c.previous)), exGst, gst: gstOn(exGst), total: withGst(exGst) };
}

export const owingOn = (c: Claim) => (c.status === "Draft" ? 0 : Math.max(0, r2(claimTotals(c).total - num(c.paid))));
export const isOverdue = (c: Claim, today: string) => c.status === "Sent" && !!c.dueOn && c.dueOn < today && owingOn(c) > 0;

/** Retention held after claiming `gross` of a contract worth `revised`. */
export const retentionFor = (b: Pick<JobBudget, "retentionPct" | "retentionCapPct">, gross: number, revised: number) =>
  r2(Math.max(0, Math.min((gross * num(b.retentionPct)) / 100, (revised * num(b.retentionCapPct)) / 100)));

const nextNumber = (prefix: string, list: { number: string }[]) =>
  `${prefix}-${String(list.reduce((m, x) => Math.max(m, Number(/(\d+)$/.exec(x.number)?.[1] ?? 0)), 0) + 1).padStart(3, "0")}`;

export const nextVariationNumber = (vs: Pick<Variation, "number">[]) => nextNumber("V", vs);

/** The lines a claim can be made against now, each starting where the last issued claim left it. */
export function claimLines(b: Pick<JobBudget, "items">, vs: Variation[], claims: Claim[]): ClaimLine[] {
  const last = issued(claims).at(-1);
  const was = (id: string) => last?.lines.find((l) => l.refId === id)?.pct ?? 0;
  return [
    ...b.items.map((i) => ({ refId: i.id, name: i.name, value: num(i.value), pct: was(i.id) })),
    ...approvedVariations(vs).map((v) => ({ refId: v.id, name: `${v.number} ${v.title}`, value: num(v.price), pct: was(v.id) })),
  ];
}

export function newClaim(projectId: string, b: Pick<JobBudget, "items">, vs: Variation[], claims: Claim[], today: string): Omit<Claim, "id"> {
  const last = issued(claims).at(-1);
  const before = last ? claimTotals(last) : undefined;
  return {
    projectId,
    number: nextNumber("PC", claims),
    date: today,
    status: "Draft",
    lines: claimLines(b, vs, claims),
    retention: last?.retention ?? 0,
    previous: before ? r2(before.gross - before.retention) : 0,
  };
}

/** A draft follows the contract as it stands now: newly approved variations appear and earlier claims are taken off. */
export function refreshDraft(c: Claim, b: Pick<JobBudget, "items">, vs: Variation[], claims: Claim[]): Claim {
  const fresh = newClaim(c.projectId, b, vs, claims.filter((x) => x.id !== c.id), c.date);
  return { ...c, previous: fresh.previous, lines: fresh.lines.map((l) => ({ ...l, pct: c.lines.find((x) => x.refId === l.refId)?.pct ?? l.pct })) };
}

/** What stops a claim being sent. */
export function claimProblems(c: Claim, claims: Claim[]): string[] {
  const out: string[] = [];
  const last = issued(claims.filter((x) => x.id !== c.id)).at(-1);
  if (c.lines.some((l) => l.pct < 0 || l.pct > 100)) out.push("Each part must be between 0 and 100% complete.");
  const back = c.lines.filter((l) => l.pct < (last?.lines.find((x) => x.refId === l.refId)?.pct ?? 0));
  if (back.length) out.push(`${back[0].name} is lower than on the last claim.`);
  if (c.retention < 0 || c.retention > claimTotals(c).gross) out.push("Retention held cannot be more than the work claimed.");
  if (claimTotals(c).exGst <= 0) out.push("There is nothing to claim yet. Raise a percentage or release retention.");
  return out;
}

export const sendClaim = (c: Claim, b: Pick<JobBudget, "paymentDays">, today: string): Partial<Claim> => ({ status: "Sent", date: c.date || today, sentOn: today, dueOn: plusDays(today, Math.max(0, Math.round(num(b.paymentDays)))) });

/** Money received against a claim; it is Paid once nothing is left owing. */
export function recordPayment(c: Claim, amount: number, on: string): Partial<Claim> {
  const paid = r2(num(c.paid) + num(amount));
  return { paid, paidOn: on, status: paid >= claimTotals(c).total ? "Paid" : "Sent" };
}

/** A variation that has been claimed against can no longer be changed. */
export const isClaimed = (v: Variation, claims: Claim[]) => issued(claims).some((c) => c.lines.some((l) => l.refId === v.id && l.pct > 0));

/* ---------- the printable documents ---------- */

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export type DocParties = { company: string; abn: string; client: string; project: string; address: string };

function page(title: string, p: DocParties, body: string) {
  return `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#111;max-width:760px;margin:32px auto;padding:0 24px}h1{font-size:22px;margin:0 0 4px}table{width:100%;border-collapse:collapse;margin:20px 0}th,td{text-align:left;padding:7px 8px;border-bottom:1px solid #ddd}td.n,th.n{text-align:right;white-space:nowrap}.m{color:#555}.t{font-weight:700;font-size:16px}p{white-space:pre-wrap}</style></head><body><h1>${esc(title)}</h1><p class="m">From ${esc(p.company)}${p.abn ? `, ABN ${esc(p.abn)}` : ""}\nTo ${esc(p.client || "the client")}\n${esc(p.project)}${p.address ? `, ${esc(p.address)}` : ""}</p>${body}</body></html>`;
}

const signed = (n: number) => (n < 0 ? `-${money(-n)}` : money(n));

const row = (label: string, value: string, strong = false) => `<tr${strong ? ' class="t"' : ""}><td>${esc(label)}</td><td class="n">${esc(value)}</td></tr>`;

export function claimDocument(c: Claim, b: Pick<JobBudget, "claimNote">, p: DocParties) {
  const t = claimTotals(c);
  const lines = c.lines.map((l) => `<tr><td>${esc(l.name)}</td><td class="n">${esc(money(l.value))}</td><td class="n">${l.pct}%</td><td class="n">${esc(money(r2((l.value * l.pct) / 100)))}</td></tr>`).join("");
  return page(
    `Progress claim ${c.number}`,
    p,
    `<p class="m">Claim date ${esc(c.date)}${c.dueOn ? `. Payment due ${esc(c.dueOn)}` : ""}</p><table><thead><tr><th>Item</th><th class="n">Value</th><th class="n">Complete</th><th class="n">To date</th></tr></thead><tbody>${lines}</tbody></table><table><tbody>${row("Work to date", money(t.gross))}${row("Less retention held", signed(-t.retention))}${row("Less previously claimed", signed(-t.previous))}${row("This claim before GST", money(t.exGst))}${row("GST", money(t.gst))}${row("Amount payable", money(t.total), true)}</tbody></table>${b.claimNote ? `<p>${esc(b.claimNote)}</p>` : ""}`,
  );
}

export function variationDocument(v: Variation, p: DocParties) {
  return page(
    `Variation ${v.number}: ${v.title}`,
    p,
    `<p>${esc(v.description)}</p><table><tbody>${row("Price before GST", signed(v.price))}${row("GST", signed(gstOn(v.price)))}${row("Total", signed(withGst(v.price)), true)}${row("Extra time", `${v.days} day${v.days === 1 ? "" : "s"}`)}</tbody></table><p class="m">Approved by (name):\n\nSignature:\n\nDate:</p>`,
  );
}
