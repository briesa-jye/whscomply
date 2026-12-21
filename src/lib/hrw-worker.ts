/**
 * Where the HRW rules meet a worker's record. A worker holds tickets; this reads them as licences and cards, applies the
 * rules in `hrw.ts`, and says in plain words what is still needed. Pure, so the form, the store and the tests agree.
 *
 * Two shapes of ticket are read. The new one is a single national card (`HRW_LICENCE_KIND`) with every class on it, an
 * issuing state, a status and who checked it. The old ones are a ticket per kind of work ("High risk work licence,
 * rigging"), recorded before any of that existed. Those are still read, and still accepted as they always were, but
 * are flagged as not checked until someone checks them. Nothing recorded is rewritten.
 */
import type { Ticket } from "./data";
import { todayISO } from "./format";
import { CARD_KINDS, HRW_LICENCE_KIND, type RoleOptions } from "./hrw-data";
import { hrwNeed, roleDef, roleStatus, type HrwLicence, type RoleState } from "./hrw";

/**
 * The old per-kind tickets, and the classes to read a card as when none were recorded (accepted then, accepted now):
 * the highest in the family, so it counts for every role in it, as it did.
 */
const LEGACY: Record<string, string[]> = {
  "High risk work licence, scaffolding": ["SA"],
  "High risk work licence, dogging": ["DG"],
  "High risk work licence, rigging": ["RA"],
  "High risk work licence, crane": ["CT", "CS", "CD", "CP", "CB", "C0"],
  "High risk work licence, EWP": ["WP"],
  "High risk work licence, forklift": ["LF"],
};

export const isHrwKind = (kind: string) => kind === HRW_LICENCE_KIND || kind in LEGACY;

/** Short names for the cards, as they read in a sentence. */
export const CARD_LABEL: Record<string, string> = {
  [CARD_KINDS.yellowCard]: "yellow card",
  [CARD_KINDS.goldCard]: "gold card",
  [CARD_KINDS.vocEarthmoving]: "earthmoving verification of competency (VOC)",
  [CARD_KINDS.vocPiling]: "piling rig verification of competency (VOC)",
};
const CARD_KIND_SET = new Set<string>(Object.values(CARD_KINDS));
export const isCardKind = (kind: string) => CARD_KIND_SET.has(kind);

const cap = (s: string) => `${s[0].toUpperCase()}${s.slice(1)}`;

/** "RB, RI or RA". */
export const classListText = (codes: string[]) => (codes.length < 2 ? codes.join("") : `${codes.slice(0, -1).join(", ")} or ${codes[codes.length - 1]}`);

/** The HRW licences a worker holds, whichever way they were recorded. */
export function hrwLicencesOf(tickets: Ticket[]): HrwLicence[] {
  const out: HrwLicence[] = [];
  for (const t of tickets) {
    const fallback = LEGACY[t.kind];
    if (t.kind !== HRW_LICENCE_KIND && !fallback) continue;
    const legacy = !!fallback;
    out.push({
      number: t.number,
      state: t.state ?? "",
      classes: t.classes ?? fallback ?? [],
      expires: t.expires,
      status: t.status ?? (legacy ? "current" : "pending_verification"),
      assessmentDate: t.assessmentDate,
      supervisor: t.supervisor,
      verification: t.verification,
      // recorded before checks were: accepted as it always was
      carriedOver: legacy && t.status === undefined ? true : undefined,
    });
  }
  return out;
}

/**
 * What to say under a licence or card about whether anyone has checked it. Empty for tickets that are not subject to checks.
 * Tickets recorded before checks existed say so, rather than claiming they were checked.
 */
export function checkText(t: Ticket): string {
  if (!isHrwKind(t.kind) && !isCardKind(t.kind)) return "";
  if (t.status === undefined) return "Not verified yet";
  if (t.status === "pending_verification") return "Waiting to be checked";
  if (t.status === "rejected") return "Rejected";
  if (t.status === "interim_training") return "In training";
  if (t.status === "interim_application_lodged") return "Application lodged";
  return t.verification ? `Checked by ${t.verification.by}, ${t.verification.at}` : "";
}

export type WorkerLike = { role?: string; tickets: Ticket[]; roleOptions?: RoleOptions };

/** What a role needs for this machine: the HRW class (if any) and the cards. Undefined for a role this list does not know. */
export function roleNeeds(role: string | undefined, opts?: RoleOptions) {
  const def = roleDef(role);
  if (!def) return undefined;
  return { def, hrw: hrwNeed(def, opts), cards: def.cards };
}

const alertFor = (state: RoleState, accepted: string[], role: string) => {
  const what = classListText(accepted);
  switch (state) {
    case "missing":
      return `No high risk work licence on file (${what} needed)`;
    case "wrong_class":
      return `High risk work licence does not cover ${role} (${what} needed)`;
    case "expired":
      return "High risk work licence expired";
    case "pending_verification":
      return "High risk work licence not checked yet";
    case "interim_application_lodged":
      return "High risk work licence application lodged, card not issued yet";
    case "interim_training":
      return "In training for the high risk work licence: supervised work only";
    case "interim_lapsed":
      return "High risk work licence application is more than 60 days old";
    case "rejected":
      return "High risk work licence was rejected";
    default:
      return "";
  }
};

/** Whether a card or VOC counts: held, in date, and either on file before checks were recorded or checked since. */
function cardIssue(tickets: Ticket[], kind: string, today: string): string | undefined {
  const label = CARD_LABEL[kind] ?? kind.toLowerCase();
  const held = tickets.filter((t) => t.kind === kind);
  if (!held.length) return `No ${label} on file`;
  const valid = held.filter((t) => !t.expires || t.expires >= today);
  if (!valid.length) return `${cap(label)} expired`;
  if (valid.some((t) => t.status === undefined || (t.status === "current" && !!t.verification))) return undefined;
  return valid.some((t) => t.status === "rejected") && !valid.some((t) => t.status === "pending_verification") ? `${cap(label)} was rejected` : `${cap(label)} not checked yet`;
}

/**
 * What stops a worker doing the work their role is, for the roles in `hrw-data.ts`. Returns null for a role that list does not
 * know (an electrician, or a role typed in), which the older rules in `data.ts` handle. Empty means covered.
 */
export function roleLicenceBlockers(w: WorkerLike, today: string = todayISO()): string[] | null {
  const need = roleNeeds(w.role, w.roleOptions);
  if (!need) return null;
  const out: string[] = [];
  if (need.hrw) {
    const st = roleStatus(need.def, hrwLicencesOf(w.tickets), today, w.roleOptions);
    if (!st.satisfied) out.push(alertFor(st.state, need.hrw.accepted, need.def.name));
  }
  for (const kind of need.cards) {
    const issue = cardIssue(w.tickets, kind, today);
    if (issue) out.push(issue);
  }
  return out;
}
