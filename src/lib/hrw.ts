/**
 * High risk work licence rules: which classes a licence really covers, whether a role is satisfied, and what state a
 * licence is in today. Pure, so the browser uses it now and a server can use it unchanged. The lists it reads
 * (classes, roles, regulators) are in `hrw-data.ts`; nothing about a particular class or role is written here.
 *
 * A role is only compliant when the licence is verified, has not expired, and covers the role. A worker who is
 * training under supervision, or who has passed the assessment and lodged the licence application within 60
 * days, is shown as interim. That is not a pass.
 */
import { JURISDICTIONS, LICENCE_CLASSES, ROLES, type HrwRule, type JurisdictionDef, type LicenceClassDef, type RoleDef, type RoleOptions } from "./hrw-data";

export const INTERIM_DAYS = 60;
/** Days before expiry at which a reminder is raised. */
export const EXPIRY_ALERTS = [90, 30, 7] as const;

export type LicenceStatus = "current" | "expired" | "interim_training" | "interim_application_lodged" | "pending_verification" | "rejected";
export type VerificationMethod = "sighted_original" | "online_register" | "digital_licence";

export type HrwLicence = {
  number: string;
  /** the state or territory that issued it. It decides where to verify the card, not what it is accepted for. */
  state: string;
  classes: string[];
  expires: string | null;
  status: LicenceStatus;
  /** for the interim statuses: the date of the assessment (Statement of Attainment or Notice of Assessment) */
  assessmentDate?: string;
  /** for interim training: who supervises, and their licence number */
  supervisor?: { name: string; licenceNumber: string };
  /** who checked the licence, when, and how. The person must see it before the work. */
  verification?: { by: string; at: string; method: VerificationMethod; notes?: string };
  /** a licence that was on file before verification was recorded. Accepted as it always was, and flagged until someone verifies it. */
  carriedOver?: boolean;
};

/** What state a licence is in on a day. "interim_lapsed" is an application that was not finished within 60 days of the assessment. */
export type LicenceState = "compliant" | "pending_verification" | "expired" | "rejected" | "interim_training" | "interim_application_lodged" | "interim_lapsed";

export type RoleState = "not_required" | LicenceState | "wrong_class" | "missing";

/* ---------- lookups ---------- */

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const classByCode = new Map(LICENCE_CLASSES.map((c) => [c.code, c]));

export const classDef = (code: string): LicenceClassDef | undefined => classByCode.get(code);
export const jurisdictionDef = (code: string): JurisdictionDef | undefined => JURISDICTIONS.find((j) => j.code === code);

/** A role by its id, its name, or another name it used to go by. */
export function roleDef(idOrName: string | undefined, roles: RoleDef[] = ROLES): RoleDef | undefined {
  if (!idOrName) return undefined;
  const k = norm(idOrName);
  return roles.find((r) => r.id === k || norm(r.name) === k || r.aliases.some((a) => norm(a) === k));
}

/** The class codes a state can issue. Every state accepts every class; only issue is limited (TV is Victoria's). */
export const classesIssuedBy = (state: string, classes: LicenceClassDef[] = LICENCE_CLASSES): string[] =>
  classes.filter((c) => c.jurisdictions === "ALL" || c.jurisdictions.includes(state)).map((c) => c.code);

/** Classes on a card that the issuing state cannot issue. A card from NSW cannot carry TV. */
export const classesNotIssuable = (state: string, codes: string[]): string[] => {
  const ok = new Set(classesIssuedBy(state));
  return codes.filter((c) => classByCode.has(c) && !ok.has(c));
};

/* ---------- classes ---------- */

/** A class and everything it also authorises, however many steps down (RA also covers RI, which covers RB, which covers DG). */
export function effectiveClasses(codes: string[], classes: LicenceClassDef[] = LICENCE_CLASSES): string[] {
  const by = new Map(classes.map((c) => [c.code, c]));
  const out = new Set<string>();
  const walk = (code: string) => {
    if (out.has(code) || !by.has(code)) return;
    out.add(code);
    by.get(code)!.covers.forEach(walk);
  };
  codes.forEach(walk);
  return [...out];
}

/** What a role needs for this machine, or null when it needs no HRW licence (or none at this size). */
export function hrwNeed(role: RoleDef, opts: RoleOptions = {}): { minimum: string; accepted: string[] } | null {
  const rule: HrwRule | undefined = role.hrw;
  if (!rule) return null;
  if (rule.onlyOverTonnes !== undefined && opts.tonnes !== undefined && opts.tonnes <= rule.onlyOverTonnes) return null;
  if (rule.advancedAccepted && opts.advancedBoiler) return { minimum: rule.advancedAccepted[0], accepted: rule.advancedAccepted };
  if (rule.byCapacity && opts.tonnes !== undefined) {
    const step = rule.byCapacity.find((s) => s.upToTonnes === null || opts.tonnes! <= s.upToTonnes);
    if (step) return { minimum: step.accepted[0], accepted: step.accepted };
  }
  return { minimum: rule.minimum, accepted: rule.accepted };
}

export type SatisfiedResult = {
  satisfied: boolean;
  /** the class on the card that does the job, for example RA for a dogger */
  matchedClass?: string;
  /** when not satisfied, any one of these would do */
  missing?: string[];
};

/**
 * Whether the classes on a card are enough for a role, ignoring the card's dates and checks. A higher class stands in for a
 * lower one. A role with no HRW licence to hold is satisfied by any card, including none.
 */
export function isRoleSatisfied(role: RoleDef | string, held: string[], opts: RoleOptions = {}): SatisfiedResult {
  const def = typeof role === "string" ? roleDef(role) : role;
  if (!def) return { satisfied: false, missing: [] };
  const need = hrwNeed(def, opts);
  if (!need) return { satisfied: true };
  const accepted = new Set(need.accepted);
  const matched = held.find((code) => effectiveClasses([code]).some((c) => accepted.has(c)));
  return matched ? { satisfied: true, matchedClass: matched } : { satisfied: false, missing: need.accepted };
}

/* ---------- dates ---------- */

const DAY = 86_400_000;
const day = (iso: string) => Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10));
/** Whole days from one date to another, both yyyy-mm-dd. Negative when the second is earlier. */
export const daysBetween = (from: string, to: string) => Math.round((day(to) - day(from)) / DAY);

/** Which reminder band a licence is in: 7, 30 or 90 days out, or null when there is longer to go or it has gone. */
export function expiryAlert(daysLeft: number): 7 | 30 | 90 | null {
  if (daysLeft < 0) return null;
  for (const band of [7, 30, 90] as const) if (daysLeft <= band) return band;
  return null;
}

/* ---------- a licence on a day ---------- */

/** The state of one licence today. Whatever was recorded, an expiry date in the past means expired. */
export function licenceState(l: Pick<HrwLicence, "status" | "expires" | "assessmentDate" | "verification" | "carriedOver">, today: string): LicenceState {
  if (l.status === "rejected") return "rejected";
  if (l.status === "interim_training") return "interim_training";
  if (l.status === "interim_application_lodged") {
    return l.assessmentDate && daysBetween(l.assessmentDate, today) <= INTERIM_DAYS ? "interim_application_lodged" : "interim_lapsed";
  }
  if (l.status === "expired" || (l.expires && l.expires < today)) return "expired";
  if (l.status === "pending_verification") return "pending_verification";
  // a licence marked current counts only once someone has checked it, or when it was on file before checks were recorded
  if ((!l.expires || !l.verification) && !l.carriedOver) return "pending_verification";
  return "compliant";
}

/** What is missing from a licence before it can be saved, in the words a person fills it in. */
export function licenceProblems(l: Partial<HrwLicence>): string[] {
  const out: string[] = [];
  if (!l.number?.trim()) out.push("Licence number");
  if (!l.state) out.push("Issuing state or territory");
  if (!l.classes?.length) out.push("The classes on the card");
  else if (l.state) {
    const bad = classesNotIssuable(l.state, l.classes);
    if (bad.length) out.push(`${bad.join(", ")} cannot be issued by ${l.state}`);
  }
  if (l.classes?.some((c) => !classByCode.has(c))) out.push("A class that is not on the list");
  const interim = l.status === "interim_training" || l.status === "interim_application_lodged";
  if (!interim && !l.expires) out.push("Expiry date");
  if (interim && !l.assessmentDate) out.push("Date of the assessment");
  if (l.status === "interim_training" && (!l.supervisor?.name.trim() || !l.supervisor.licenceNumber.trim())) out.push("The supervisor's name and licence number");
  return out;
}

/* ---------- a role against the licences a person holds ---------- */

export type RoleStatus = {
  state: RoleState;
  /** only a verified, current licence that covers the role is a pass */
  satisfied: boolean;
  /** the class on the licence that does the job */
  matchedClass?: string;
  /** when a class is needed, any one of these would do */
  missing?: string[];
  /** the licence the state comes from */
  licence?: HrwLicence;
  /** days left on a compliant licence, and the reminder band it is in */
  daysLeft?: number;
  alert?: 7 | 30 | 90 | null;
  /** the licence is a stand-in until the card arrives or the person is supervised, so it is not a pass */
  interim?: boolean;
};

/** Best to worst: the state shown for a role is the best one any of the person's licences gives. */
const ORDER: RoleState[] = ["compliant", "pending_verification", "interim_application_lodged", "interim_training", "expired", "interim_lapsed", "rejected", "wrong_class", "missing"];

export function roleStatus(role: RoleDef | string, licences: HrwLicence[], today: string, opts: RoleOptions = {}): RoleStatus {
  const def = typeof role === "string" ? roleDef(role) : role;
  if (!def) return { state: "missing", satisfied: false };
  const need = hrwNeed(def, opts);
  if (!need) return { state: "not_required", satisfied: true };
  let best: RoleStatus = { state: "missing", satisfied: false, missing: need.accepted };
  for (const l of licences) {
    const covers = isRoleSatisfied(def, l.classes, opts);
    const state: RoleState = covers.satisfied ? licenceState(l, today) : "wrong_class";
    if (ORDER.indexOf(state) >= ORDER.indexOf(best.state)) continue;
    const daysLeft = state === "compliant" && l.expires ? daysBetween(today, l.expires) : undefined;
    best = {
      state,
      satisfied: state === "compliant",
      matchedClass: covers.matchedClass,
      missing: covers.satisfied ? undefined : need.accepted,
      licence: l,
      ...(daysLeft !== undefined ? { daysLeft, alert: expiryAlert(daysLeft) } : {}),
      ...(state.startsWith("interim") && state !== "interim_lapsed" ? { interim: true } : {}),
    };
  }
  return best;
}
