import { expiryOf, TICKET_KINDS, type Ticket, type Worker } from "./data";
import { HRW_LICENCE_KIND, type RoleDef, type RoleOptions } from "./hrw-data";
import { todayISO } from "./format";
import { isRoleSatisfied, roleStatus } from "./hrw";
import { CARD_LABEL, classListText, hrwLicencesOf, roleNeeds } from "./hrw-worker";
import { classesMeet, licencesForRole, minimumText, type RoleLicence } from "./worker-roles";

/**
 * What a worker is asked for when they are onboarded: the white card, every time, then whatever licences
 * their role needs, with the class where the card carries one. Every ticket needs its number and its photo.
 * Pure, so the form, the store and the tests all apply the same rules.
 */

export const WHITE_CARD = TICKET_KINDS[0];

export type TicketNeed = {
  kind: string;
  /** how it reads as a heading */
  title: string;
  whiteCard?: boolean;
  /** present for a licence the role needs, in the older shape: a kind of work with its own classes */
  licence?: RoleLicence;
  /** present for the national high risk work card: the role, the classes that satisfy it, and the machine details */
  hrw?: { role: RoleDef; minimum: string; accepted: string[]; opts: RoleOptions };
  /** a yellow card, gold card or verification of competency */
  card?: true;
};

const cap = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}`;

/** What the form asks for, in order: the white card, then the role's licences. */
export function ticketNeeds(role: string | undefined, opts: RoleOptions = {}): TicketNeed[] {
  const known = roleNeeds(role, opts);
  if (known)
    return [
      { kind: WHITE_CARD, title: "White card", whiteCard: true },
      ...(known.hrw ? [{ kind: HRW_LICENCE_KIND, title: "High risk work licence", hrw: { role: known.def, ...known.hrw, opts } } as TicketNeed] : []),
      ...known.cards.map((k) => ({ kind: k, title: cap(CARD_LABEL[k] ?? k), card: true as const })),
    ];
  return [
    { kind: WHITE_CARD, title: "White card", whiteCard: true },
    ...licencesForRole(role).map((l) => ({
      kind: l.kind,
      title: `${l.label[0].toUpperCase()}${l.label.slice(1)}`,
      licence: l,
    })),
  ];
}

/** What is missing from one ticket, in the order a person fills it in. */
export function ticketGaps(
  t: Pick<Ticket, "number" | "expires" | "files" | "classes" | "state"> & Partial<Pick<Ticket, "status" | "assessmentDate" | "supervisor">>,
  need?: TicketNeed,
): string[] {
  const out: string[] = [];
  // a licence not yet issued: the person is in training under supervision, or has passed the assessment and applied
  const interim = need?.hrw && (t.status === "interim_training" || t.status === "interim_application_lodged");
  if (need?.hrw) {
    if (!t.state) out.push("state");
    if (!(t.classes ?? []).length) out.push("class");
    else if (!isRoleSatisfied(need.hrw.role, t.classes ?? [], need.hrw.opts).satisfied) out.push(`class (${classListText(need.hrw.accepted)} needed)`);
  } else if (need?.licence?.classes && !(t.classes ?? []).length) out.push("class");
  else if (need?.licence && !classesMeet(need.licence, t.classes)) out.push(`class (${minimumText(need.licence)} is needed)`);
  if (interim) {
    if (t.status === "interim_training") {
      if (!t.supervisor?.name.trim() || !t.supervisor.licenceNumber.trim()) out.push("supervisor");
    } else {
      if (!t.assessmentDate) out.push("assessment date");
      if (!t.files?.length) out.push("photo");
    }
    return out;
  }
  if (!t.number.trim()) out.push("number");
  if (!need?.whiteCard && !t.expires) out.push("expiry date");
  if (!t.files?.length) out.push("photo");
  return out;
}

/**
 * Everything still missing before a worker's onboarding can be finished. Empty means it is complete.
 * Other tickets they add (first aid, working at heights) need their number and photo too.
 */
export function onboardingBlockers(w: Pick<Worker, "role" | "tickets"> & { roleOptions?: RoleOptions }): string[] {
  const out: string[] = [];
  if (!w.role.trim()) out.push("Their role");
  const needs = ticketNeeds(w.role, w.roleOptions);
  for (const need of needs) {
    const held = w.tickets.filter((t) => t.kind === need.kind);
    if (held.length === 0) {
      // a worker who already holds a licence recorded the older way, that covers the role, does not have to put it in again
      if (need.hrw && roleStatus(need.hrw.role, hrwLicencesOf(w.tickets), todayISO(), need.hrw.opts).satisfied) continue;
      out.push(`${need.title}: add it`);
      continue;
    }
    const valid = held.filter((t) => expiryOf(t.expires, 0) !== "expired");
    if (valid.length === 0) {
      out.push(`${need.title} has expired`);
      continue;
    }
    if (valid.some((t) => ticketGaps(t, need).length === 0)) continue;
    const gaps = ticketGaps(valid[0], need);
    out.push(`${need.title}: ${gaps.join(", ")}`);
  }
  const named = new Set(needs.map((n) => n.kind));
  for (const t of w.tickets) {
    if (named.has(t.kind)) continue;
    const gaps = ticketGaps(t);
    if (gaps.length) out.push(`${t.kind}: ${gaps.join(", ")}`);
  }
  return out;
}

export type OnboardingState = "none" | "waiting" | "done";

/** "none" for workers who were on file before onboarding existed. */
export const onboardingState = (w: Pick<Worker, "onboarding">): OnboardingState =>
  !w.onboarding ? "none" : w.onboarding.completedAt ? "done" : "waiting";

/**
 * Put the submitted tickets on a worker's record. A submitted ticket replaces the ones of the same kind
 * they already had; tickets of other kinds are left alone.
 */
export function mergeTickets(have: Ticket[], submitted: Omit<Ticket, "id">[], newId: () => string): Ticket[] {
  const kinds = new Set(submitted.map((t) => t.kind));
  return [...have.filter((t) => !kinds.has(t.kind)), ...submitted.map((t) => ({ ...t, id: newId() }))];
}
