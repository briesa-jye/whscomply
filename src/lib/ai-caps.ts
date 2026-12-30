/**
 * How many things a company can ask the AI for in a calendar month, so a busy user never costs more than their plan
 * pays. One message to the Assistant, or one press of an AI button, is one request.
 */
import { SAMPLE_COMPANY } from "./sample-company";
import { isFree, summarise, type StripeSub } from "./stripe-billing";

export const AI_CAPS = { trial: 30, "Sole Trader": 100, Small: 300, Medium: 750 } as const;
/** The shared company people try the product on, which we pay for. */
export const SAMPLE_CAP = 50;

export function aiCap(orgId: string, sub: StripeSub | null, free = ""): number {
  if (orgId === SAMPLE_COMPANY) return SAMPLE_CAP;
  if (isFree(orgId, free)) return AI_CAPS.Medium;
  if (!sub || sub.status === "trialing") return AI_CAPS.trial;
  return AI_CAPS[summarise(sub).plan ?? "Sole Trader"];
}
