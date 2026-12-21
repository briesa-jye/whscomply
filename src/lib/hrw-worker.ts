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
import { daysBetween, expiryAlert, hrwNeed, roleDef, roleStatus, type HrwLicence, type RoleState } from "./hrw";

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

export type LicenceIssue = { text: string; /** held and in date, but nobody has checked it yet */ unchecked?: boolean };

/** Whether a card or VOC counts: held, in date, and either on file before checks were recorded or checked since. */
function cardIssue(tickets: Ticket[], kind: string, today: string): LicenceIssue | undefined {
  const label = CARD_LABEL[kind] ?? kind.toLowerCase();
  const held = tickets.filter((t) => t.kind === kind);
  if (!held.length) return { text: `No ${label} on file` };
  const valid = held.filter((t) => !t.expires || t.expires >= today);
  if (!valid.length) return { text: `${cap(label)} expired` };
  if (valid.some((t) => t.status === undefined || (t.status === "current" && !!t.verification))) return undefined;
  if (valid.some((t) => t.status === "rejected") && !valid.some((t) => t.status === "pending_verification")) return { text: `${cap(label)} was rejected` };
  return { text: `${cap(label)} not checked yet`, unchecked: true };
}

/**
 * What stops a worker doing the work their role is, for the roles in `hrw-data.ts`, each marked when the only trouble is that
 * nobody has checked a card yet. Returns null for a role that list does not know (an electrician, or a role typed in), which
 * the older rules in `data.ts` handle. Empty means covered.
 */
export function roleLicenceIssues(w: WorkerLike, today: string = todayISO()): LicenceIssue[] | null {
  const need = roleNeeds(w.role, w.roleOptions);
  if (!need) return null;
  const out: LicenceIssue[] = [];
  if (need.hrw) {
    const st = roleStatus(need.def, hrwLicencesOf(w.tickets), today, w.roleOptions);
    if (!st.satisfied) out.push({ text: alertFor(st.state, need.hrw.accepted, need.def.name), unchecked: st.state === "pending_verification" });
  }
  for (const kind of need.cards) {
    const issue = cardIssue(w.tickets, kind, today);
    if (issue) out.push(issue);
  }
  return out;
}

/**
 * The same, as plain sentences. By default a card nobody has checked yet is included, which is what stops a sign-on. Approving a
 * worker for a site leaves those out and shows them as a warning instead (see `roleLicenceWarnings`).
 */
export function roleLicenceBlockers(w: WorkerLike, today: string = todayISO(), includeUnchecked = true): string[] | null {
  const issues = roleLicenceIssues(w, today);
  return issues && issues.filter((i) => includeUnchecked || !i.unchecked).map((i) => i.text);
}

/** Licences and cards held and in date that nobody has checked yet. They warn when a worker is approved and block a sign-on. */
export function roleLicenceWarnings(w: WorkerLike, today: string = todayISO()): string[] {
  return (roleLicenceIssues(w, today) ?? []).filter((i) => i.unchecked).map((i) => i.text);
}

/* ---------- the list of cards waiting to be checked ---------- */

export type CheckItem = {
  workerId: string;
  workerName: string;
  ticket: Ticket;
  /** "new" was added since checks began; "before" was on file already and has never been checked */
  group: "new" | "before";
};

/**
 * Every licence and card that nobody has checked: the new ones first, then those on file from before. Rejected, interim and
 * checked ones are not in the list. Oldest expiry first inside each group, so what lapses soonest is looked at first.
 */
export function checkQueue(workers: { id: string; name: string; tickets: Ticket[] }[]): CheckItem[] {
  const out: CheckItem[] = [];
  for (const w of workers)
    for (const t of w.tickets) {
      if (!isHrwKind(t.kind) && !isCardKind(t.kind)) continue;
      if (t.status === undefined) out.push({ workerId: w.id, workerName: w.name, ticket: t, group: "before" });
      else if (t.status === "pending_verification") out.push({ workerId: w.id, workerName: w.name, ticket: t, group: "new" });
    }
  const when = (i: CheckItem) => i.ticket.expires ?? "9999-12-31";
  return out.sort((a, b) => (a.group === b.group ? when(a).localeCompare(when(b)) : a.group === "new" ? -1 : 1));
}

/* ---------- expiry reminders ---------- */

export type Reminder = {
  /** whole days left; negative once expired */
  days: number;
  /** which reminder this is: 90, 30 or 7 days out. Null once expired or while further out than 90 days. */
  band: 7 | 30 | 90 | null;
  expired: boolean;
};

/**
 * Where a high risk work licence or card is against its expiry. These are reminded at 90, 30 and 7 days, whatever the
 * workspace's general warning period is, because a licence takes weeks to renew. Null for any other ticket, and for one
 * with no expiry date.
 */
export function hrwReminder(t: Pick<Ticket, "kind" | "expires">, today: string = todayISO()): Reminder | null {
  if ((!isHrwKind(t.kind) && !isCardKind(t.kind)) || !t.expires) return null;
  const days = daysBetween(today, t.expires);
  return { days, band: expiryAlert(days), expired: days < 0 };
}
