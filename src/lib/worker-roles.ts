/**
 * The roles a worker can be added as, and the licence each one needs before they do that work.
 * Pure data and small functions, so the same rules run in the browser now and on a server later.
 * High risk work classes follow the national classes (the codes on a licence card).
 */

import { ROLES } from "./hrw-data";

export type LicenceClass = { code: string; label: string };

export type RoleLicence = {
  /** the ticket kind that holds it */
  kind: string;
  /** how it reads in a sentence, for example "rigging licence" */
  label: string;
  /** the classes a card of this kind can carry. Absent when there is nothing to choose. */
  classes?: LicenceClass[];
  /** the lowest class that is accepted. A class later in the list counts as well. */
  minimum?: string;
};

const SCAFFOLDING: LicenceClass[] = [
  { code: "SB", label: "Basic scaffolding" },
  { code: "SI", label: "Intermediate scaffolding" },
  { code: "SA", label: "Advanced scaffolding" },
];
const RIGGING: LicenceClass[] = [
  { code: "RB", label: "Basic rigging" },
  { code: "RI", label: "Intermediate rigging" },
  { code: "RA", label: "Advanced rigging" },
];
const CRANES: LicenceClass[] = [
  { code: "CN", label: "Non-slewing mobile crane" },
  { code: "C2", label: "Slewing mobile crane, up to 20 tonnes" },
  { code: "C6", label: "Slewing mobile crane, up to 60 tonnes" },
  { code: "C1", label: "Slewing mobile crane, up to 100 tonnes" },
  { code: "C0", label: "Slewing mobile crane, over 100 tonnes" },
  { code: "CT", label: "Tower crane" },
  { code: "CS", label: "Self-erecting tower crane" },
  { code: "CD", label: "Derrick crane" },
  { code: "CP", label: "Portal boom crane" },
  { code: "CB", label: "Bridge and gantry crane" },
  { code: "CV", label: "Vehicle loading crane" },
];

/** A licence rule and the words in a role that trigger it. Matching on words keeps older, free-typed roles working. */
export const ROLE_LICENCES: (RoleLicence & { match: RegExp })[] = [
  { match: /scaffold/i, kind: "High risk work licence, scaffolding", label: "scaffolding licence", classes: SCAFFOLDING, minimum: "SB" },
  { match: /dogg?man|dogger/i, kind: "High risk work licence, dogging", label: "dogging licence" },
  { match: /rigger/i, kind: "High risk work licence, rigging", label: "rigging licence", classes: RIGGING, minimum: "RB" },
  { match: /crane/i, kind: "High risk work licence, crane", label: "crane licence", classes: CRANES },
  { match: /ewp|elevated work platform/i, kind: "High risk work licence, EWP", label: "EWP licence" },
  { match: /forklift/i, kind: "High risk work licence, forklift", label: "forklift licence" },
  { match: /electrician/i, kind: "Electrical licence", label: "electrical licence" },
  { match: /plumber/i, kind: "Plumbing licence", label: "plumbing licence" },
];

/** The pick list, in the order shown. A role outside it can still be typed in. */
export const WORK_ROLES: { group: string; names: string[] }[] = [
  { group: "On site", names: ["Labourer", "Leading hand", "Foreman", "Site supervisor", "Site engineer"] },
  {
    group: "Trades",
    names: [
      "Carpenter",
      "Formwork carpenter",
      "Steel fixer",
      "Concreter",
      "Bricklayer",
      "Plasterer",
      "Painter",
      "Tiler",
      "Roofer",
      "Glazier",
      "Landscaper",
      "Welder",
      "Plumber",
      "Electrician",
    ],
  },
  { group: "High risk work", names: ROLES.filter((r) => r.group === "High risk work").map((r) => r.name) },
  { group: "Cards and competencies", names: ROLES.filter((r) => r.group === "Cards and competencies").map((r) => r.name) },
  { group: "Plant", names: ["Plant operator"] },
];

export const OTHER_ROLE = "Other";
export const ALL_ROLE_NAMES = WORK_ROLES.flatMap((g) => g.names);
export const isListedRole = (role: string) => ALL_ROLE_NAMES.includes(role);

/** The licences a role needs, beyond the white card every worker holds. */
export function licencesForRole(role: string | undefined): RoleLicence[] {
  if (!role) return [];
  return ROLE_LICENCES.filter((r) => r.match.test(role)).map((r) => ({
    kind: r.kind,
    label: r.label,
    classes: r.classes,
    minimum: r.minimum,
  }));
}

/** The licence rule behind a ticket kind, when the card carries classes to choose from. */
export const classedLicence = (kind: string): RoleLicence | undefined =>
  ROLE_LICENCES.find((r) => r.kind === kind && r.classes);

export const classLabel = (r: RoleLicence, code: string) => r.classes?.find((c) => c.code === code)?.label ?? code;

/** "RB or higher" for a rule with a minimum, otherwise empty. */
export function minimumText(r: RoleLicence): string {
  if (!r.minimum || !r.classes) return "";
  const top = r.classes.findIndex((c) => c.code === r.minimum);
  return top === r.classes.length - 1 ? r.minimum : `${r.minimum} or higher`;
}

/**
 * Whether the classes on a card are enough for the role.
 * `held` undefined means the card was recorded before classes were asked for, which is accepted as it always was.
 */
export function classesMeet(r: RoleLicence, held: string[] | undefined): boolean {
  if (!r.classes) return true;
  if (held === undefined) return true;
  if (r.minimum) {
    const lowest = r.classes.findIndex((c) => c.code === r.minimum);
    return held.some((h) => r.classes!.findIndex((c) => c.code === h) >= lowest && r.classes!.some((c) => c.code === h));
  }
  return held.some((h) => r.classes!.some((c) => c.code === h));
}
