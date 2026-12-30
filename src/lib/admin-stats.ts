/** The sums behind the admin page. No calls to anywhere, so they are tested on their own. */

export interface AdminSub {
  status: string;
  created: number;
  customer: { id: string; email?: string | null; metadata?: Record<string, string> } | string;
  items: { data: { quantity?: number; price: { unit_amount?: number | null; lookup_key?: string | null; recurring?: { interval?: string; interval_count?: number } | null } }[] };
}
export interface AdminCharge {
  id: string;
  amount: number;
  amount_refunded: number;
  currency: string;
  status: string;
  paid: boolean;
  created: number;
  billing_details?: { email?: string | null; name?: string | null };
}
export interface CostRow {
  starting_at: string;
  group?: { model?: string | null } | null;
  /** amount is in US cents, as a decimal string */
  cost: { amount: string };
}
export type Point = { label: string; value: number };

const monthKey = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney", year: "numeric", month: "2-digit" }).format(d).slice(0, 7);
const monthName = (key: string) => new Date(`${key}-15T00:00:00Z`).toLocaleDateString("en-AU", { month: "short", year: "2-digit", timeZone: "UTC" });

/** the last n calendar months in Sydney, oldest first */
export function lastMonths(n: number, now: Date) {
  const [y, m] = monthKey(now).split("-").map(Number);
  return Array.from({ length: n }, (_, i) => new Date(Date.UTC(y, m - 1 - (n - 1 - i), 15)).toISOString().slice(0, 7));
}

export function byMonth(items: { at: Date; value: number }[], n: number, now: Date): Point[] {
  const keys = lastMonths(n, now);
  const sums = new Map(keys.map((k) => [k, 0]));
  for (const x of items) {
    const k = monthKey(x.at);
    if (sums.has(k)) sums.set(k, sums.get(k)! + x.value);
  }
  return keys.map((k) => ({ label: monthName(k), value: sums.get(k)! }));
}

/** what a charge kept, in dollars */
export const kept = (c: AdminCharge) => (c.paid && c.status === "succeeded" ? (c.amount - c.amount_refunded) / 100 : 0);

/** dollars a month from subscriptions that are being charged; a trial is not money yet */
export function monthlyRecurring(subs: AdminSub[]) {
  let cents = 0;
  for (const s of subs) {
    if (s.status !== "active" && s.status !== "past_due") continue;
    for (const { price, quantity = 1 } of s.items.data) {
      const every = price.recurring?.interval_count ?? 1;
      const months = price.recurring?.interval === "year" ? 12 * every : every;
      cents += ((price.unit_amount ?? 0) * quantity) / months;
    }
  }
  return Math.round(cents) / 100;
}

export function statusCounts(subs: AdminSub[]) {
  const count = (...s: string[]) => subs.filter((x) => s.includes(x.status)).length;
  return { paying: count("active"), trial: count("trialing"), overdue: count("past_due", "unpaid"), cancelled: count("canceled") };
}

/** US dollars per day, every day in the range present, and totals by model */
export function costs(rows: CostRow[], from: Date, to: Date) {
  const days = new Map<string, number>();
  for (let t = from.getTime(); t < to.getTime(); t += 86_400_000) days.set(new Date(t).toISOString().slice(0, 10), 0);
  const models = new Map<string, number>();
  let month = 0;
  const thisMonth = new Date(to.getTime() - 1).toISOString().slice(0, 7);
  for (const r of rows) {
    const usd = Number(r.cost.amount) / 100;
    if (!Number.isFinite(usd)) continue;
    const day = r.starting_at.slice(0, 10);
    if (days.has(day)) days.set(day, days.get(day)! + usd);
    if (day.startsWith(thisMonth)) month += usd;
    const model = r.group?.model ?? "Other";
    models.set(model, (models.get(model) ?? 0) + usd);
  }
  return {
    month,
    daily: [...days].map(([day, value]) => ({ label: new Date(`${day}T00:00:00Z`).toLocaleDateString("en-AU", { day: "numeric", month: "short", timeZone: "UTC" }), value })),
    byModel: [...models].map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value),
  };
}
