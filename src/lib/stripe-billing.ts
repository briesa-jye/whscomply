import { SAMPLE_COMPANY } from "./sample-company";
import { BUILDER_PLANS, TRIAL_DAYS, type BuilderPlan } from "./plans";

/** The rules of paying through Stripe, kept apart from the calls so they can be tested. */

const DAY = 86_400_000;

export const isPlan = (x: unknown): x is BuilderPlan => BUILDER_PLANS.some((p) => p.name === x);

/** Stripe finds a price by this key. The amount is part of it, so a new price makes a new one and old payers keep theirs. */
export function priceKey(plan: BuilderPlan) {
  const { price } = BUILDER_PLANS.find((p) => p.name === plan)!;
  return `whscomply_${plan.toLowerCase().replace(/\s+/g, "_")}_${price}_aud`;
}

export function planFromKey(key: string | null | undefined): BuilderPlan | null {
  const found = BUILDER_PLANS.find((p) => key?.startsWith(`whscomply_${p.name.toLowerCase().replace(/\s+/g, "_")}_`));
  return found?.name ?? null;
}

export const trialEndsAt = (companyCreated: string) => new Date(companyCreated).getTime() + TRIAL_DAYS * DAY;

/**
 * When Stripe should take the first payment, in seconds, or null to take it now.
 * Stripe wants at least 48 hours' notice, so a trial with less left is stretched to that rather than cut short.
 */
export function firstChargeAt(companyCreated: string, now: number) {
  const ends = trialEndsAt(companyCreated);
  if (ends <= now) return null;
  return Math.ceil(Math.max(ends, now + 2 * DAY + 3_600_000) / 1000);
}

/** Companies made from this moment add a card before their trial starts. Earlier ones joined without one and keep their trial. */
export const CARD_FROM = "2026-12-28T11:45:00Z";

/**
 * Whether a company is shut out of the dashboard: nothing is being paid or on trial with Stripe, and either it has to add
 * a card to start or its cardless trial is over. A late payment is not shut out while Stripe is still retrying the card.
 * `free` names companies that never pay.
 */
export function lockedOut(company: { id: string; created: string }, status: string | null, now: number, free = "") {
  if (isFree(company.id, free) || ["trialing", "active", "past_due"].includes(status ?? "")) return false;
  return new Date(company.created).getTime() >= new Date(CARD_FROM).getTime() || trialEndsAt(company.created) <= now;
}

export const isFree = (orgId: string, free = "") => orgId === SAMPLE_COMPANY || free.split(",").map((x) => x.trim()).includes(orgId);

/** Stripe takes form fields with bracketed names: {a: {b: 1}} is a[b]=1. */
export function formFields(value: unknown, name = "", out = new URLSearchParams()) {
  if (value === undefined || value === null) return out;
  if (typeof value === "object")
    for (const [k, v] of Object.entries(value)) formFields(v, name ? `${name}[${k}]` : k, out);
  else out.append(name, String(value));
  return out;
}

export interface StripeSub {
  id: string;
  status: string;
  trial_end?: number | null;
  cancel_at?: number | null;
  cancel_at_period_end?: boolean;
  current_period_end?: number;
  items: { data: { id: string; current_period_end?: number; price: { lookup_key?: string | null } }[] };
}

/** A subscription that is still running, whatever state its payments are in. */
export const isLive = (s: StripeSub) => !["canceled", "incomplete", "incomplete_expired"].includes(s.status);

export interface Subscription {
  plan: BuilderPlan | null;
  state: "trial" | "active" | "overdue";
  /** the next charge, or the last day of access when it is ending */
  until: string | null;
  ending: boolean;
}

const day = (seconds: number) => new Date(seconds * 1000).toISOString();

export function summarise(s: StripeSub): Subscription {
  const item = s.items.data[0];
  const periodEnd = item?.current_period_end ?? s.current_period_end;
  const ending = !!s.cancel_at || !!s.cancel_at_period_end;
  const until = s.cancel_at ?? (s.status === "trialing" ? s.trial_end : null) ?? periodEnd;
  return {
    plan: planFromKey(item?.price.lookup_key),
    state: s.status === "trialing" ? "trial" : s.status === "active" ? "active" : "overdue",
    until: until ? day(until) : null,
    ending,
  };
}
