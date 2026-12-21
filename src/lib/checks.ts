/**
 * Passports, step 1 (C12): what a person holds is kept apart from what one builder decided about it.
 *
 * A worker's tickets (the number, class, expiry and photos on a card) belong to the worker. Whether a high risk work licence
 * or card has been looked at is one builder's decision, so it is stored as a `Check` that names the builder, and another
 * builder never sees it. In the demo there is one builder, so every check is made by `OWN_BUILDER`.
 *
 * Saved data holds clean tickets plus a list of checks. `withChecks` puts this builder's decisions back onto the tickets as
 * `status` and `verification`, so the rules in `hrw.ts`, `hrw-worker.ts` and `data.ts` read them as they always have. Those
 * two fields are never saved on a ticket (`withoutChecks`). Pure functions.
 */
import type { Ticket } from "./data";
import { todayISO } from "./format";
import type { VerificationMethod } from "./hrw";
import { isCardKind, isHrwKind } from "./hrw-worker";

/** The one builder in the demo. With accounts, each builder organisation has its own id and sees only its own checks. */
export const OWN_BUILDER = "self";

export type Check = {
  id: string;
  /** the ticket this is about */
  holdingId: string;
  /** the builder that made the decision. Nobody else reads it. */
  builderId: string;
  /**
   * checked: the builder saw the card and it is valid. rejected: it is not valid. carried_over: on file before checks existed,
   * accepted as it always was and shown as not verified yet.
   */
  result: "checked" | "rejected" | "carried_over";
  by: string;
  /** yyyy-mm-dd */
  at: string;
  method: VerificationMethod;
  notes?: string;
};

/** The tickets a builder checks: high risk work licences and the yellow card, gold card and verifications of competency. */
export const isCheckable = (t: Pick<Ticket, "kind">) => isHrwKind(t.kind) || isCardKind(t.kind);

/** A ticket without the two fields that hold one builder's decision. */
const bareOf = (t: Ticket): Ticket => {
  const o: Ticket = { ...t };
  delete o.status;
  delete o.verification;
  return o;
};

/** Statuses that are decisions, not facts about the licence itself. The interim statuses stay on the ticket. */
const DECISION = new Set(["current", "pending_verification", "rejected"]);

/**
 * Put one builder's checks back onto the tickets. A licence or card with no check is waiting to be checked; one with a
 * carried-over check is on file from before, which reads as no status. Other tickets and interim licences are left as they are.
 */
export function withChecks<T extends { tickets: Ticket[] }>(workers: T[], checks: Check[] | undefined, builderId: string = OWN_BUILDER): T[] {
  const mine = (checks ?? []).filter((c) => c.builderId === builderId);
  return workers.map((w) => ({
    ...w,
    tickets: w.tickets.map((t) => {
      if (!isCheckable(t) || (t.status && !DECISION.has(t.status))) return t;
      // the latest decision wins; earlier ones stay in the list as a history
      const c = [...mine].reverse().find((x) => x.holdingId === t.id);
      const bare = bareOf(t);
      if (!c) return { ...bare, status: "pending_verification" as const };
      if (c.result === "carried_over") return bare;
      return {
        ...bare,
        status: c.result === "checked" ? ("current" as const) : ("rejected" as const),
        verification: { by: c.by, at: c.at, method: c.method, ...(c.notes ? { notes: c.notes } : {}) },
      };
    }),
  }));
}

/** The tickets as they are saved: without the fields that are one builder's decision. */
export function withoutChecks<T extends { tickets: Ticket[] }>(workers: T[]): T[] {
  return workers.map((w) => ({
    ...w,
    tickets: w.tickets.map((t) => {
      if (!isCheckable(t) || (t.status && !DECISION.has(t.status))) return t;
      return t.verification || t.status ? bareOf(t) : t;
    }),
  }));
}

/**
 * Settling a worker list before it is saved, and when older data is loaded. Any decision found on a ticket (a licence checked in
 * the form, a check or rejection from the checks page) is recorded as a check unless the latest check already says the same,
 * and a licence or card with no status and no check is on file from before, so it gets a carried-over check and keeps being
 * accepted. Then the decisions are taken off the tickets. A ticket waiting to be checked gets no check.
 *
 * Run on data saved before checks were separate (where `status` and `verification` sit on the ticket), this is the up migration.
 */
export function settleChecks<T extends { tickets: Ticket[] }>(workers: T[], checks: Check[] | undefined, builderId: string = OWN_BUILDER, today: string = todayISO()): { workers: T[]; checks: Check[] } {
  const out: Check[] = [...(checks ?? [])];
  for (const w of workers)
    for (const t of w.tickets) {
      if (!isCheckable(t) || (t.status && !DECISION.has(t.status))) continue;
      const mine = out.filter((c) => c.builderId === builderId && c.holdingId === t.id);
      const last = mine[mine.length - 1];
      const v = t.verification;
      const add = (c: Omit<Check, "id" | "holdingId" | "builderId">) => out.push({ id: `chk-${t.id}-${mine.length + 1}`, holdingId: t.id, builderId, ...c });
      const said = (result: Check["result"]) => !!last && last.result === result && !!v && last.by === v.by && last.at === v.at;
      if (t.status === "current" && v) {
        if (!said("checked")) add({ result: "checked", by: v.by, at: v.at, method: v.method, ...(v.notes ? { notes: v.notes } : {}) });
      } else if (t.status === "rejected") {
        if (!said("rejected")) add({ result: "rejected", by: v?.by ?? "Unknown", at: v?.at ?? today, method: v?.method ?? "sighted_original", ...(v?.notes ? { notes: v.notes } : {}) });
      } else if (t.status === undefined && !v && !last) add({ result: "carried_over", by: "On file", at: today, method: "sighted_original" });
    }
  return { workers: withoutChecks(workers), checks: out };
}

/** The up migration for a saved workspace that has no list of checks yet. */
export const splitChecks = <T extends { tickets: Ticket[] }>(workers: T[], builderId: string = OWN_BUILDER, today: string = todayISO()) => settleChecks(workers, [], builderId, today);

/** Moving saved data back down: put the decisions onto the tickets again. The same as reading them. */
export const joinChecks = withChecks;

/** Drop checks whose ticket is gone (it was replaced or removed), so the list does not grow without end. */
export const liveChecks = (checks: Check[] | undefined, workers: { tickets: Ticket[] }[]): Check[] => {
  const ids = new Set(workers.flatMap((w) => w.tickets.map((t) => t.id)));
  return (checks ?? []).filter((c) => ids.has(c.holdingId));
};
