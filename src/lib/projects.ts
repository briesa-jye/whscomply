import type { Project, ProjectStatus } from "./data";
import { INDUCTION_TOPICS } from "./data";
import { hasPerimeter, type LatLng } from "./geo";

/** The fuller project record: everything a builder needs on file before and during the job. All of it is optional, so older projects still work. */

export type ProjectContact = {
  id: string;
  role: string;
  name: string;
  company: string;
  phone: string;
  email: string;
};

export type Cover = { insurer: string; policy: string; expires: string };

export type ProjectDetails = {
  /* identity and site */
  number?: string;
  type?: string;
  contractType?: string;
  scope?: string;
  storeys?: string;
  floorArea?: string;
  contractValue?: string;
  suburb?: string;
  state?: string;
  postcode?: string;
  council?: string;
  lot?: string;
  /* client and team */
  clientContact?: string;
  clientPhone?: string;
  clientEmail?: string;
  supervisor?: string;
  safetyOfficer?: string;
  contacts?: ProjectContact[];
  /* programme */
  plannedEnd?: string;
  practicalCompletion?: string;
  workingHours?: string;
  /* approvals and insurance */
  daNumber?: string;
  ccNumber?: string;
  builderLicence?: string;
  certifier?: string;
  safeWorkRef?: string;
  whsPlan?: boolean;
  whsPlanDate?: string;
  contractWorks?: Cover;
  publicLiability?: Cover;
  workersComp?: Cover;
  homeWarranty?: string;
  /* site and emergency */
  /** the corners of the site, drawn on a map. People can check in from their phone inside it. */
  perimeter?: LatLng[];
  siteAccess?: string;
  hospitalPhone?: string;
  firstAiders?: string;
  sitePhone?: string;
  dbydRef?: string;
  dbydDate?: string;
  hazards?: string;
  noKnownHazards?: boolean;
  neighbours?: string;
  /* safety and environment */
  highRisk?: string[];
  noHighRisk?: boolean;
  ppe?: string[];
  siteRules?: string;
  wasteMgmt?: boolean;
  sedimentControls?: boolean;
  noiseLimits?: string;
  envNotes?: string;
  notes?: string;
};

export const STATES = ["NSW", "VIC", "QLD", "WA", "SA", "TAS", "ACT", "NT"];

export const PROJECT_TYPES = [
  "New house",
  "Dual occupancy or townhouses",
  "Multi-unit residential",
  "Alterations and additions",
  "Renovation",
  "Commercial new build",
  "Commercial fit-out",
  "Industrial",
  "Civil or infrastructure",
  "Demolition",
  "Other",
];

export const CONTRACT_TYPES = [
  "Lump sum",
  "Cost plus",
  "Design and construct",
  "Construct only",
  "Managing contractor",
  "Other",
];

export const CONTACT_ROLES = [
  "Architect",
  "Structural engineer",
  "Certifier (PCA)",
  "Surveyor",
  "Geotechnical engineer",
  "Project manager",
  "Client representative",
  "Neighbour liaison",
  "Other",
];

/** Construction work the WHS Regulations treat as high risk. Picking it here is a prompt to have a SWMS for it. */
export const HIGH_RISK_WORK = [
  "Work at heights (over 2 m)",
  "Excavation (deeper than 1.5 m)",
  "Demolition",
  "Structural alterations or additions",
  "Asbestos removal or disturbance",
  "Confined spaces",
  "Work near live electrical or power lines",
  "Work near roads, rail or traffic",
  "Tilt-up or precast concrete",
  "Lifting with cranes or hoists",
  "Scaffolding",
  "Hot work and fire risk",
  "Hazardous chemicals",
  "Silica dust from cutting stone or concrete",
];

export const PPE_ITEMS = [
  "Hard hat",
  "Hi-vis clothing",
  "Safety boots",
  "Safety glasses",
  "Hearing protection",
  "Gloves",
  "Dust mask or respirator",
  "Sun protection",
];

export const STATUSES: ProjectStatus[] = ["Starting", "Live", "Handover", "Complete"];

/* ---------- the form model: one flat object used by the new-project page and the edit dialogs ---------- */

export type ProjectDraft = {
  name: string;
  address: string;
  client: string;
  stage: string;
  manager: string;
  status: ProjectStatus;
  start: string;
  assembly: string;
  hospital: string;
  emergencyContact: string;
  wardens: string;
  locations: string[];
  inductionTopics: string[];
} & Required<
  Pick<
    ProjectDetails,
    | "number" | "type" | "contractType" | "scope" | "storeys" | "floorArea" | "contractValue" | "suburb" | "state" | "postcode" | "council" | "lot"
    | "clientContact" | "clientPhone" | "clientEmail" | "supervisor" | "safetyOfficer" | "contacts"
    | "plannedEnd" | "practicalCompletion" | "workingHours" | "perimeter"
    | "daNumber" | "ccNumber" | "builderLicence" | "certifier" | "safeWorkRef" | "whsPlan" | "whsPlanDate" | "contractWorks" | "publicLiability" | "workersComp" | "homeWarranty"
    | "siteAccess" | "hospitalPhone" | "firstAiders" | "sitePhone" | "dbydRef" | "dbydDate" | "hazards" | "noKnownHazards" | "neighbours"
    | "highRisk" | "noHighRisk" | "ppe" | "siteRules" | "wasteMgmt" | "sedimentControls" | "noiseLimits" | "envNotes" | "notes"
  >
>;

const cover = (c?: Cover): Cover => ({ insurer: c?.insurer ?? "", policy: c?.policy ?? "", expires: c?.expires ?? "" });

export function draftFrom(p?: Project, today = ""): ProjectDraft {
  const d = p?.details ?? {};
  return {
    name: p?.name ?? "",
    address: p?.address ?? "",
    client: p?.client ?? "",
    stage: p?.stage ?? "",
    manager: p?.manager ?? "Sam Kowalski",
    status: p?.status ?? "Starting",
    start: p?.start ?? today,
    assembly: p?.assembly ?? "",
    hospital: p?.hospital ?? "",
    emergencyContact: p?.emergencyContact ?? "",
    wardens: p?.wardens ?? "",
    locations: p?.locations ?? [],
    inductionTopics: p?.inductionTopics ?? INDUCTION_TOPICS,
    number: d.number ?? "",
    type: d.type ?? "",
    contractType: d.contractType ?? "",
    scope: d.scope ?? "",
    storeys: d.storeys ?? "",
    floorArea: d.floorArea ?? "",
    contractValue: d.contractValue ?? "",
    suburb: d.suburb ?? "",
    state: d.state ?? "NSW",
    postcode: d.postcode ?? "",
    council: d.council ?? "",
    lot: d.lot ?? "",
    clientContact: d.clientContact ?? "",
    clientPhone: d.clientPhone ?? "",
    clientEmail: d.clientEmail ?? "",
    supervisor: d.supervisor ?? "",
    safetyOfficer: d.safetyOfficer ?? "",
    contacts: d.contacts ?? [],
    plannedEnd: d.plannedEnd ?? "",
    practicalCompletion: d.practicalCompletion ?? "",
    workingHours: d.workingHours ?? "",
    daNumber: d.daNumber ?? "",
    ccNumber: d.ccNumber ?? "",
    builderLicence: d.builderLicence ?? "",
    certifier: d.certifier ?? "",
    safeWorkRef: d.safeWorkRef ?? "",
    whsPlan: d.whsPlan ?? false,
    whsPlanDate: d.whsPlanDate ?? "",
    contractWorks: cover(d.contractWorks),
    publicLiability: cover(d.publicLiability),
    workersComp: cover(d.workersComp),
    homeWarranty: d.homeWarranty ?? "",
    perimeter: d.perimeter ?? [],
    siteAccess: d.siteAccess ?? "",
    hospitalPhone: d.hospitalPhone ?? "",
    firstAiders: d.firstAiders ?? "",
    sitePhone: d.sitePhone ?? "",
    dbydRef: d.dbydRef ?? "",
    dbydDate: d.dbydDate ?? "",
    hazards: d.hazards ?? "",
    noKnownHazards: d.noKnownHazards ?? false,
    neighbours: d.neighbours ?? "",
    highRisk: d.highRisk ?? [],
    noHighRisk: d.noHighRisk ?? false,
    ppe: d.ppe ?? [],
    siteRules: d.siteRules ?? "",
    wasteMgmt: d.wasteMgmt ?? false,
    sedimentControls: d.sedimentControls ?? false,
    noiseLimits: d.noiseLimits ?? "",
    envNotes: d.envNotes ?? "",
    notes: d.notes ?? "",
  };
}

const TOP = ["name", "address", "client", "stage", "manager", "status", "start", "assembly", "hospital", "emergencyContact", "wardens", "locations", "inductionTopics"] as const;

/** Splits the flat form back into the project's own fields and its details. */
export function projectPatch(d: ProjectDraft): Pick<Project, (typeof TOP)[number]> & { details: ProjectDetails } {
  const top = {} as Record<string, unknown>;
  const details = {} as Record<string, unknown>;
  for (const [k, v] of Object.entries(d)) {
    if ((TOP as readonly string[]).includes(k)) top[k] = typeof v === "string" ? v.trim() : v;
    else details[k] = typeof v === "string" ? v.trim() : v;
  }
  return { ...(top as Pick<Project, (typeof TOP)[number]>), details: details as ProjectDetails };
}

/** One line for the site address, using the separate suburb, state and postcode when they are there. */
export const fullAddress = (p: Project) => {
  const d = p.details;
  const tail = [d?.suburb, [d?.state, d?.postcode].filter(Boolean).join(" ")].filter(Boolean).join(" ");
  return tail && !p.address.toLowerCase().includes((d?.suburb ?? "~").toLowerCase()) ? `${p.address}, ${tail}` : p.address;
};

/* ---------- the sections ---------- */

export const SECTIONS = [
  { id: "basics", label: "Project", sub: "What is being built and where" },
  { id: "team", label: "Client and team", sub: "Who is who on this job" },
  { id: "programme", label: "Programme", sub: "Dates, stage and working hours" },
  { id: "approvals", label: "Approvals and insurance", sub: "Consents, licences and cover" },
  { id: "site", label: "Site and emergency", sub: "Access, emergency set-up and known hazards" },
  { id: "safety", label: "Safety and environment", sub: "High-risk work, PPE, site rules and environmental controls" },
] as const;
export type SectionId = (typeof SECTIONS)[number]["id"];

/* ---------- is the file complete? ---------- */

export type Check = { id: string; section: SectionId; label: string; done: boolean };

const has = (s?: string) => !!s && s.trim().length > 0;
const coverOk = (c: Cover | undefined, today: string) => !!c && has(c.policy) && has(c.expires) && c.expires >= today;

/** What a builder would want on file, and which of it is there. Used to show how complete a project is. */
export function checks(p: Project, today: string): Check[] {
  const d = p.details ?? {};
  const c = (id: string, section: SectionId, label: string, done: boolean): Check => ({ id, section, label, done });
  return [
    c("address", "basics", "Full site address with suburb, state and postcode", has(p.address) && has(d.suburb) && has(d.postcode)),
    c("type", "basics", "Project type and contract type", has(d.type) && has(d.contractType)),
    c("scope", "basics", "Scope of work described", has(d.scope)),
    c("client", "team", "Client contact with a phone number", has(p.client) && has(d.clientContact) && has(d.clientPhone)),
    c("people", "team", "Site manager, supervisor and safety officer named", has(p.manager) && has(d.supervisor) && has(d.safetyOfficer)),
    c("certifier", "team", "Certifier and design contacts listed", (d.contacts?.length ?? 0) > 0 || has(d.certifier)),
    c("dates", "programme", "Planned completion date", has(d.plannedEnd)),
    c("hours", "programme", "Approved working hours", has(d.workingHours)),
    c("approvals", "approvals", "Development consent and construction certificate numbers", has(d.daNumber) && has(d.ccNumber)),
    c("licence", "approvals", "Builder licence number", has(d.builderLicence)),
    c("pl", "approvals", "Public liability insurance, in date", coverOk(d.publicLiability, today)),
    c("cw", "approvals", "Contract works insurance, in date", coverOk(d.contractWorks, today)),
    c("wc", "approvals", "Workers compensation insurance, in date", coverOk(d.workersComp, today)),
    c("whsplan", "approvals", "WHS management plan prepared", !!d.whsPlan),
    c("perimeter", "site", "Site boundary drawn for phone check-in", hasPerimeter(d.perimeter)),
    c("emergency", "site", "Assembly point, nearest hospital and emergency contact", has(p.assembly) && has(p.hospital) && has(p.emergencyContact)),
    c("firstaid", "site", "Wardens and first aiders named", has(p.wardens) && has(d.firstAiders)),
    c("dbyd", "site", "Dial Before You Dig reference", has(d.dbydRef)),
    c("hazards", "site", "Known site hazards recorded (or none known)", has(d.hazards) || !!d.noKnownHazards),
    c("locations", "site", "Levels and areas listed", p.locations.length > 0),
    c("highrisk", "safety", "High-risk work identified (or none)", (d.highRisk?.length ?? 0) > 0 || !!d.noHighRisk),
    c("ppe", "safety", "PPE requirements set", (d.ppe?.length ?? 0) > 0),
    c("induction", "safety", "Site induction topics set", p.inductionTopics.length > 0),
    c("env", "safety", "Environmental controls considered", !!d.wasteMgmt || !!d.sedimentControls || has(d.noiseLimits)),
  ];
}

export const completeness = (list: Check[]) => ({
  done: list.filter((x) => x.done).length,
  total: list.length,
  pct: list.length ? Math.round((list.filter((x) => x.done).length / list.length) * 100) : 0,
});

/* ---------- the new-project steps and what each one must have ---------- */

export const STEPS = [...SECTIONS.map((s) => ({ id: s.id as string, label: s.label, sub: s.sub })), { id: "review", label: "Review", sub: "Check it and create the project" }];

/** Required fields per step. Anything else is recommended and shows up on the review. Returns the problems found. */
export function stepProblems(step: string, d: ProjectDraft): string[] {
  const out: string[] = [];
  const need = (ok: boolean, msg: string) => !ok && out.push(msg);
  if (step === "basics") {
    need(has(d.name), "Enter the project name.");
    need(has(d.address), "Enter the street address.");
    need(has(d.suburb), "Enter the suburb.");
    need(/^\d{4}$/.test(d.postcode.trim()), "Enter a four-digit postcode.");
    need(has(d.type), "Choose the project type.");
  }
  if (step === "team") {
    need(has(d.client), "Enter the client.");
    need(has(d.manager), "Enter the site manager.");
    if (has(d.clientEmail)) need(/^\S+@\S+\.\S+$/.test(d.clientEmail.trim()), "The client email does not look right.");
  }
  if (step === "programme") {
    need(has(d.start), "Choose the start date.");
    if (has(d.start) && has(d.plannedEnd)) need(d.plannedEnd >= d.start, "The planned completion is before the start date.");
  }
  if (step === "approvals") {
    for (const [k, c] of [["Public liability", d.publicLiability], ["Contract works", d.contractWorks], ["Workers compensation", d.workersComp]] as const)
      if (has(c.expires) && !has(c.policy)) out.push(`${k}: enter the policy number as well as the expiry.`);
  }
  return out;
}
