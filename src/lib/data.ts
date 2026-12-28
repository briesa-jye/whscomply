import { classesMeet, licencesForRole, minimumText } from "./worker-roles";
import { CARD_KINDS, HRW_LICENCE_KIND, type RoleOptions } from "./hrw-data";
import type { LicenceStatus, VerificationMethod } from "./hrw";
import { roleLicenceBlockers, roleLicenceWarnings } from "./hrw-worker";
import type { ProjectDetails } from "./projects";
import type { Invoice } from "./billing";
import { newPlantChecks } from "./plant-types";
import type { BuilderPlan } from "./plans";
import type { Attachment } from "./files";
import { workerRequirementBlockers, type Requirement } from "./requirements";
import { todayISO } from "./format";
import type { Answers as EngineAnswers, FormSection as EngineSection, FormSnapshot as EngineSnapshot } from "./form-engine";

/* ---------- helpers ---------- */

export const addDays = (n: number, from = todayISO()) => {
  const [y, m, d] = from.split("-").map(Number);
  const t = new Date(y, m - 1, d + n);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

export const addYears = (n: number, from = todayISO()) => {
  const [y, m, d] = from.split("-").map(Number);
  const t = new Date(y + n, m - 1, d);
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, "0")}-${String(t.getDate()).padStart(2, "0")}`;
};

/** Whole days from today to a date. Negative means it has passed. */
export const daysUntil = (iso: string) => {
  const [y, m, d] = iso.split("-").map(Number);
  const [ty, tm, td] = todayISO().split("-").map(Number);
  return Math.round(
    (new Date(y, m - 1, d).getTime() - new Date(ty, tm - 1, td).getTime()) /
      86400000,
  );
};

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

/* ---------- types ---------- */

export type ProjectStatus = "Live" | "Starting" | "Handover" | "Complete";

export type Project = {
  id: string;
  name: string;
  address: string;
  client: string;
  stage: string;
  manager: string;
  status: ProjectStatus;
  start: string;
  /** worker ids currently signed on at the gate */
  onSite: string[];
  /** hours worked on the project, used for injury frequency rates */
  hours: number;
  assembly: string;
  hospital: string;
  emergencyContact: string;
  wardens: string;
  /** levels and areas used to say where things are */
  locations: string[];
  /** what every worker is shown and acknowledges at the site induction */
  inductionTopics: string[];
  /** set when the project is closed and stored. Closed projects are read-only history. */
  closedAt?: string;
  closeNote?: string;
  /** the fuller project file: site and legal details, team, approvals, insurance, emergency set-up and safety. Optional, so older projects still work. */
  details?: ProjectDetails;
};

/** A photo taken on site from the camera button, kept in this browser's storage with the details it was tagged with. */
export type SitePhoto = {
  id: string;
  projectId: string;
  file: Attachment;
  /** what the photo is of */
  tag: string;
  /** a level or area of the site */
  location: string;
  caption: string;
  /** when it was taken, yyyy-mm-ddThh:mm */
  at: string;
  by: string;
};

export const SITE_PHOTO_TAGS = ["Progress", "Hazard", "Defect", "Incident", "Delivery", "Waste docket", "Other"];

export type Ticket = {
  id: string;
  kind: string;
  number: string;
  expires: string | null;
  /** the card or certificate itself */
  files?: Attachment[];
  /** the licence classes on the card, for example ["RB", "RI"]. Absent on cards recorded before classes were asked for. */
  classes?: string[];
  /** high risk work licences: the state or territory that issued it. It says where to check the card, not where it is accepted. */
  state?: string;
  /**
   * Where the card is in being checked. Absent on tickets recorded before checks were: those stay accepted, and show as not
   * checked yet until someone checks them.
   */
  status?: LicenceStatus;
  /** for the interim statuses: the date of the assessment (Statement of Attainment or Notice of Assessment) */
  assessmentDate?: string;
  /** for a licence held in training: who supervises, and their licence number */
  supervisor?: { name: string; licenceNumber: string };
  /** who checked the card, when, and how. The person conducting the business has to see it before the work. */
  verification?: { by: string; at: string; method: VerificationMethod; notes?: string };
};

/** A worker who was added through onboarding. The record stays "not finished" until their details are in. */
export type WorkerOnboarding = {
  addedBy: string;
  addedAt: string;
  completedAt?: string;
  /** who finished it: the worker, or the person who entered it for them */
  completedBy?: string;
};

export type Worker = {
  id: string;
  name: string;
  role: string;
  /** subcontractor id, or "own" for direct employees */
  company: string;
  phone: string;
  /** where their reminders and invites go by email. Optional: a worker may only have a mobile. */
  email?: string;
  /** how this worker chose to be told. Anything not chosen follows the builder's defaults. */
  alertPrefs?: AlertPrefs;
  projects: string[];
  tickets: Ticket[];
  inducted: string[];
  /** absent for workers who were on file before onboarding existed */
  onboarding?: WorkerOnboarding;
  /** what the role needs to know about the machine to work out the licence: the crane's or telehandler's tonnes, an advanced boiler */
  roleOptions?: RoleOptions;
};

export type SubDoc = {
  id: string;
  kind: string;
  expires: string | null;
  files?: Attachment[];
};

export type Subcontractor = {
  id: string;
  name: string;
  trade: string;
  contact: string;
  phone: string;
  projects: string[];
  approved: boolean;
  /** the email the subcontractor signs up with, to join the builder that added them */
  email?: string;
  /** how the representative chose to be told. Anything not chosen follows the builder's defaults. */
  alertPrefs?: AlertPrefs;
  /** true once the subcontractor has an account */
  claimed?: boolean;
  docs: SubDoc[];
  /** prequalification checks to pass before approval */
  prequal?: { id: string; text: string; done: boolean }[];
};

/** A builder asking a subcontractor to work on a project. Accepting it adds the project to the subcontractor. */
export type Invite = {
  id: string;
  subId: string;
  projectId: string;
  /** the builder's business name */
  from: string;
  by: string;
  date: string;
  status:
    | "Pending"
    | "Accepted"
    | "Declined"
    | "Cancelled"
    | "Removed"
    | "Finished";
  /** the subcontractor says its work on the project is done, waiting for the builder */
  finishRequested?: string;
  finishedAt?: string;
};

export type RiskLevel = "Low" | "Medium" | "High" | "Extreme";

export type SwmsStep = {
  id: string;
  task: string;
  hazard: string;
  controls: string;
  /** the risk before the controls */
  risk: RiskLevel;
  /** the risk that is left once the controls are in place */
  residual?: RiskLevel;
  /** who makes sure the controls are in place */
  responsible?: string;
  /** how the controls are checked while the work goes on, and how often */
  monitoring?: string;
  /** the risk in the register that this step's controls deal with */
  riskId?: string;
};

/**
 * The kinds of high risk construction work in the model WHS Regulations (regulation 291).
 * Victoria has its own OHS Regulations, so a Victorian builder should check the list against theirs.
 */
export const HRCW_CATEGORIES = [
  "Risk of a person falling more than 2 metres",
  "Work on a telecommunication tower",
  "Demolition of an element that is load bearing or related to the physical integrity of the structure",
  "Work involving the disturbance of asbestos",
  "Structural alterations that need temporary support to prevent collapse",
  "Work in or near a confined space",
  "Work in or near a shaft or trench deeper than 1.5 metres, or a tunnel",
  "Work involving the use of explosives",
  "Work on or near pressurised gas distribution mains or piping",
  "Work on or near chemical, fuel or refrigerant lines",
  "Work on or near energised electrical installations or services",
  "Work in an area that may have a contaminated or flammable atmosphere",
  "Tilt-up or precast concrete work",
  "Work on, in or adjacent to a road, railway, shipping lane or other traffic corridor in use",
  "Work in an area with movement of powered mobile plant",
  "Work in an area with artificial extremes of temperature",
  "Work in or near water or other liquid that involves a risk of drowning",
  "Diving work",
];

/** One worker's signature on one version of a SWMS. */
export type SwmsSignature = {
  workerId: string;
  name: string;
  /** "yyyy-mm-dd hh:mm" */
  at: string;
  version: number;
  method: "drawn" | "typed";
  /** the drawn signature, as SVG path data */
  path?: string;
  /** who pressed the button, when it was not the worker */
  by?: string;
};

export const SWMS_REVIEW_REASONS = [
  "Scheduled review",
  "After an incident or near miss",
  "Controls are not effective",
  "Change to the work, plant, materials or site",
  "Request from a worker or health and safety representative",
  "Request from the principal contractor or a regulator",
];

export type SwmsReview = {
  id: string;
  at: string;
  by: string;
  reason: string;
  outcome: "No change needed" | "Revised";
  note: string;
};

/** What the work needs on site, so it is planned before the crew arrives. */
export type SwmsRequirements = {
  plant: string;
  tickets: string;
  permits: string;
  materials: string;
  ppe: string;
  emergency: string;
};

export const EMPTY_REQUIREMENTS: SwmsRequirements = { plant: "", tickets: "", permits: "", materials: "", ppe: "", emergency: "" };

export type Swms = {
  id: string;
  title: string;
  projectId: string;
  version: number;
  status: "Draft" | "Active" | "Superseded";
  highRisk: boolean;
  steps: SwmsStep[];
  required: string[];
  /** worker ids who have signed this version. `signatures` has the detail. */
  signed: string[];
  owner: string;
  updated: string;
  /** a signature for each worker in `signed`. Older records only have `signed`. */
  signatures?: SwmsSignature[];
  /** the kinds of high risk work this covers (regulation 291) */
  categories?: string[];
  /** the person who supervises the work */
  supervisor?: string;
  /** where on site the work is done */
  location?: string;
  requirements?: SwmsRequirements;
  reviews?: SwmsReview[];
  /** the next day it is reviewed, yyyy-mm-dd */
  reviewDue?: string;
};

export type Risk = {
  id: string;
  projectId: string;
  hazard: string;
  category: string;
  likelihood: number;
  consequence: number;
  controls: string;
  resL: number;
  resC: number;
  owner: string;
  review: string;
  status: "Open" | "Controlled" | "Closed";
  /** photos and files kept as evidence */
  files?: Attachment[];
};

export type MeetingKind =
  | "Toolbox talk"
  | "Pre-start meeting"
  | "WHS committee"
  | "Coordination meeting";

export type Talk = {
  id: string;
  projectId: string;
  /** absent on records saved before meetings existed, which are toolbox talks */
  kind?: MeetingKind;
  topic: string;
  date: string;
  presenter: string;
  notes: string;
  expected: string[];
  /** people who signed, plus older records where a presenter ticked names */
  attended: string[];
  /** missing on older records: Scheduled when still ahead, otherwise Completed */
  status?: MeetingStatus;
  /** scheduled start, "hh:mm" */
  time?: string;
  /** started on the spot rather than scheduled */
  spontaneous?: boolean;
  templateId?: string;
  templateName?: string;
  /** the template as it was when the meeting started, so editing a template never rewrites history */
  snapshot?: TemplateSection[];
  /** template item id to the answer: "yes", "no", "na", "done" or text */
  answers?: Record<string, string>;
  /** the form as it was when the meeting started, with every kind of answer. Older meetings have only snapshot and answers above. */
  formSnapshot?: EngineSnapshot;
  /** answers to formSnapshot. The older answers are kept in step for the questions they can hold. */
  formAnswers?: EngineAnswers;
  signatures?: MeetingSignature[];
  /** people asked to sign from their own profile */
  sentTo?: string[];
  /** "yyyy-mm-dd hh:mm" */
  startedAt?: string;
  completedAt?: string;
  /** photos and files kept as evidence */
  files?: Attachment[];
};

export type MeetingStatus = "Scheduled" | "In progress" | "Completed";

export type TemplateItemType = "tick" | "yesno" | "text" | "number";

export type TemplateItem = {
  id: string;
  label: string;
  type: TemplateItemType;
  required: boolean;
};

export type TemplateSection = {
  id: string;
  title: string;
  items: TemplateItem[];
};

/** The content a client wants for a type of meeting. Each client edits its own. */
export type MeetingTemplate = {
  id: string;
  kind: MeetingKind;
  name: string;
  /** the template offered first when starting this kind of meeting */
  isDefault: boolean;
  sections: TemplateSection[];
};

export type MeetingSignature = {
  workerId: string;
  /** "yyyy-mm-dd hh:mm" */
  at: string;
  /** the drawn signature as SVG path data in a 400 by 140 box */
  path: string;
  /** signed on the presenter's device, or from the attendee's own profile */
  mode: "device" | "profile";
};

export type InspResult = "pass" | "fail" | "na" | null;

export type Inspection = {
  id: string;
  projectId: string;
  title: string;
  kind: string;
  date: string;
  inspector: string;
  items: {
    id: string;
    text: string;
    result: InspResult;
    note: string;
    files?: Attachment[];
  }[];
  /** the checklist as it was when the inspection started, with every kind of question. Older inspections have only items. */
  formSnapshot?: EngineSnapshot;
  /** answers to formSnapshot. items above keep the pass, fail or N/A results in step. */
  formAnswers?: EngineAnswers;
  status: "In progress" | "Complete";
};

export type IncidentType =
  | "Injury"
  | "Illness"
  | "Property damage"
  | "External damage"
  | "Environmental incident"
  | "Plant or equipment incident"
  | "Dangerous incident"
  | "Near miss"
  | "Hazard";

/**
 * How an injury is classified. The last two are notifiable to the regulator the moment they are
 * chosen: a death, or immediate treatment as an in-patient in a hospital.
 */
export type InjuryOutcome =
  | "First aid"
  | "Medical treatment"
  | "Lost time"
  | "Inpatient"
  | "Fatality";

/** The hierarchy of control, strongest first. */
export type ControlLevel =
  | "Eliminate"
  | "Substitute"
  | "Isolate"
  | "Engineering"
  | "Administrative"
  | "PPE";

/** What kind of environmental incident it was, when the type is "Environmental incident". */
export type EnvIncidentKind =
  | "Spill or leak"
  | "Unlawful dumping"
  | "Contamination found"
  | "Sediment or stormwater discharge"
  | "Asbestos unexpectedly found"
  | "Other";

export const ENV_INCIDENT_KINDS: EnvIncidentKind[] = [
  "Spill or leak",
  "Unlawful dumping",
  "Contamination found",
  "Sediment or stormwater discharge",
  "Asbestos unexpectedly found",
  "Other",
];

export type IncidentStatus =
  "Reported" | "Investigating" | "Corrective actions" | "Closed";

export const INCIDENT_FLOW: IncidentStatus[] = [
  "Reported",
  "Investigating",
  "Corrective actions",
  "Closed",
];

export type Incident = {
  id: string;
  projectId: string;
  type: IncidentType;
  title: string;
  date: string;
  time: string;
  location: string;
  reporter: string;
  people: string;
  description: string;
  severity: RiskLevel;
  /** null until someone has assessed it */
  notifiable: boolean | null;
  status: IncidentStatus;
  cause: string;
  /** an injury that kept someone off work, for the injury frequency rate */
  lostTime?: boolean;
  files?: Attachment[];

  /* What follows was added with the incident process. Older records do not have it, so every field is optional. */

  /** what was done straight away: first aid, made safe, area barricaded */
  immediate?: string;
  /** the worst credible outcome, judged apart from what actually happened */
  potential?: RiskLevel;
  /** the person who was hurt or made ill */
  injured?: InjuredPerson;
  outcome?: InjuryOutcome;
  /** working days lost, for a lost time injury */
  daysLost?: number;
  /** what was damaged, or what was released and where it went, or what happened to the plant */
  affected?: string;
  /** the plant register item a plant or equipment incident involved */
  plantId?: string;
  /** the name of the plant or equipment when it is not on the register */
  plantName?: string;
  /** ids of the notifiable-incident tests that apply (see NOTIFIABLE_TESTS) */
  basis?: string[];
  /** the notification given to the regulator */
  notice?: NoticeRecord;
  /** the site is being left undisturbed until the regulator says otherwise */
  preserved?: boolean;
  /** the workers compensation insurer has been told */
  insurer?: { date: string; claim: string; by: string };
  investigator?: string;
  witnesses?: Witness[];
  /** nobody saw it happen */
  noWitnesses?: boolean;
  /** cause factors, from CAUSE_FACTORS */
  causes?: string[];
  review?: IncidentReview;
  /** the date each stage was reached */
  stepAt?: Partial<Record<IncidentStatus, string>>;
  /** for environmental incidents */
  envKind?: EnvIncidentKind;
  /** a person's record of whether the pollution-incident notification duty was considered. Not advice. */
  envNotification?: {
    status: "Not assessed" | "Considered, not required" | "Notified";
    by: string;
    at: string;
    note: string;
  };
};

export type InjuredPerson = {
  name: string;
  employer: string;
  role: string;
  workerId?: string;
  bodyPart: string;
  nature: string;
};

export type NoticeRecord = {
  date: string;
  time: string;
  /** Phone, Online form or Email */
  method: string;
  reference: string;
  by: string;
  /** the written notice some regulators ask for afterwards has been sent */
  written: boolean;
};

export type Witness = { id: string; name: string; statement: string };

export type IncidentReview = {
  note: string;
  /** workers were told what happened and what changed */
  shared: boolean;
  /** the risk register and SWMS were checked against it */
  riskReviewed: boolean;
  /** which risks in the register were checked, and which SWMS */
  riskIds?: string[];
  swmsIds?: string[];
  by: string;
};

export type Action = {
  id: string;
  projectId: string;
  title: string;
  source: "Incident" | "Inspection" | "Risk" | "Audit" | "Manual" | "Environment";
  sourceLabel: string;
  /** the id of the record it came from, so the link survives a rename */
  sourceId?: string;
  owner: string;
  due: string;
  status: "Open" | "Done";
  /** the action cannot be marked done until a photo or file is attached */
  requirePhoto?: boolean;
  /** where on site, as a path from the project's levels and areas */
  location?: string;
  /** for actions that come from an incident: how strong the fix is */
  control?: ControlLevel;
  /** photos and files kept as evidence */
  files?: Attachment[];
  /** what was done, who closed it and when */
  closeNote?: string;
  closedBy?: string;
  closedAt?: string;
};

export type AuditArea =
  | "SWMS"
  | "Risks"
  | "Toolbox"
  | "Inspections"
  | "Incidents"
  | "People"
  | "Projects"
  | "Permits"
  | "Plant"
  | "Chemicals"
  | "Emergency"
  | "Visitors"
  | "Meetings"
  | "Documents"
  | "Diary"
  | "Inductions"
  | "Defects"
  | "RFIs"
  | "Programme"
  | "Notices"
  | "Drawings"
  | "Forms"
  | "Submittals"
  | "Quotes"
  | "Timesheets"
  | "Environment"
  | "Photos"
  | "Settings";

export type AuditEvent = {
  id: string;
  day: string;
  t: string;
  who: string;
  name: string;
  act: string;
  from: string;
  to: string;
  area: AuditArea;
  projectId: string;
};

export type Role = "Owner" | "Admin" | "Site manager" | "Worker" | "Inspector";
export const ROLES: Role[] = [
  "Owner",
  "Admin",
  "Site manager",
  "Worker",
  "Inspector",
];

export type Member = {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: "Active" | "Invited";
  lastActive: string;
  /** ids of the projects this person is assigned to */
  projects?: string[];
};

/** The reminders that can go by email or text, as well as showing in the bell. SWMS and permits are sign-offs; inductions and plant are the site's checks. */
export type AlertKey = "tickets" | "insurances" | "actions" | "incidents" | "swms" | "permits" | "inductions" | "plant" | "plantDocs" | "ownDocs" | "sds";

/** One person's own choice of email and text for some reminders. What they have not chosen follows the builder's defaults. */
export type AlertPrefs = Partial<Record<AlertKey, { email: boolean; text: boolean }>>;

/**
 * How the reminders reach people outside the app. Nothing goes out by default. There is no server in the demo, so these are kept
 * and previewed (see lib/alerts.ts) and sent once there is one.
 */
export type AlertSettings = {
  /** per reminder: send it by email, by text, or both. These are the defaults for everyone; a worker or subcontractor can choose their own. */
  channels: Record<AlertKey, { email: boolean; text: boolean }>;
  /** days before a document expires at which a notice goes out. There is also one on the day, and a weekly one while it stays expired. */
  stages: number[];
  /** where the signed-in user's own reminders go. Email falls back to the account email. */
  email: string;
  mobile: string;
  /** tell each worker about their own tickets and licences, at their own email or mobile */
  toWorkers: boolean;
  /** tell each subcontractor about its documents and its crew's tickets, at the representative's email or mobile */
  toSubs: boolean;
};

export type Settings = {
  /** set when a named demo login owns this workspace */
  user?: { name: string; initials: string; email: string };
  company: { name: string; abn: string; email: string; phone: string };
  notify: {
    tickets: boolean;
    insurances: boolean;
    actions: boolean;
    incidents: boolean;
  };
  /** how reminders reach people outside the app. Missing means nothing is sent. */
  alerts?: Partial<AlertSettings>;
  /** days of warning before a ticket or document expires */
  warnDays: number;
  /** set at sign up */
  account?: "builder" | "subcontractor" | "worker";
  /** which subcontractor record the subcontractor portal shows */
  subId?: string;
  /** which worker record the worker profile shows */
  workerId?: string;
  plan?: BuilderPlan;
  /** ISO date the free trial ends, set at sign up. Missing means a paying customer. */
  trialEnds?: string;
  card?: { brand: string; last4: string; exp: string; name: string };
  /** A downgrade booked for the next billing date. */
  pendingPlan?: { plan: BuilderPlan; on: string };
  /** Tax invoices, newest first. Missing means the demo's sample invoices. */
  invoices?: Invoice[];
  /** optional modules switched on for this workspace. Missing means off. */
  modules?: { environment?: boolean };
  /**
   * Saved signatures, as SVG path data, so a person signs once and adopts it afterwards.
   * The key is a worker id, or "user" for whoever owns the account in the dashboard.
   */
  signatures?: Record<string, string>;
  /** what this builder asks for on top of the standard onboarding rules. Missing means nothing extra. */
  requirements?: Requirement[];
};

/* ---------- permits, plant, chemicals, emergency, visitors, documents ---------- */

export type PermitKind =
  | "Hot work"
  | "Confined space"
  | "Excavation"
  | "Working at height"
  | "Electrical isolation"
  | "Crane lift"
  | "Demolition";

export const PERMIT_CHECKS: Record<PermitKind, string[]> = {
  "Hot work": [
    "Combustibles removed or protected within 10 m",
    "Fire extinguisher at the work area",
    "Fire watch assigned for the work and 30 minutes after",
    "Gas test done where flammable vapour is possible",
  ],
  "Confined space": [
    "Atmosphere tested and recorded",
    "Isolation of energy and services confirmed",
    "Standby person in place",
    "Rescue plan and equipment ready",
    "Entry and exit log started",
  ],
  Excavation: [
    "Underground services located and marked",
    "Shoring or battering in place",
    "Edge protection and barriers erected",
    "Access and egress provided",
  ],
  "Working at height": [
    "Edge protection or fall arrest in place",
    "Harnesses inspected within the last 6 months",
    "Exclusion zone set below",
    "Rescue plan for a suspended worker",
  ],
  "Electrical isolation": [
    "Circuit isolated and locked out",
    "Danger tag fitted",
    "Isolation proved dead with a tested instrument",
    "Competent person assigned",
  ],
  "Crane lift": [
    "Lift plan approved",
    "Crane and rigging inspected",
    "Exclusion zone set and spotter in place",
    "Dogger and operator licences sighted",
  ],
  Demolition: [
    "Asbestos register checked",
    "Structure assessed by a competent person",
    "Services isolated",
    "Exclusion zone and signage in place",
  ],
};

export type Permit = {
  id: string;
  projectId: string;
  kind: PermitKind;
  title: string;
  location: string;
  requestedBy: string;
  issuedTo: string;
  from: string;
  until: string;
  status: "Requested" | "Approved" | "Closed" | "Cancelled";
  checks: { id: string; text: string; done: boolean }[];
  approver: string;
  /** when it was approved, "yyyy-mm-dd hh:mm" */
  approvedAt?: string;
  /** the programme task and the SWMS this permit is for */
  taskId?: string;
  swmsId?: string;
  /** the handback: who closed it, when, and what they confirmed */
  closeOut?: PermitCloseOut;
  /** photos and files kept as evidence */
  files?: Attachment[];
};

export type PermitCloseOut = {
  at: string;
  by: string;
  /** the work is finished or has been stopped */
  complete: boolean;
  /** the area is safe: tools and materials removed, guards back, nothing left hot or open */
  safe: boolean;
  /** isolations, barriers and signs removed or handed back */
  isolations: boolean;
  note: string;
};

export type Plant = {
  id: string;
  projectId: string;
  name: string;
  kind: string;
  serial: string;
  owner: string;
  lastService: string;
  nextService: string;
  /** next test and tag date, or null where it does not apply */
  tagDue: string | null;
  lastPrestart: string | null;
  status: "In service" | "Out of service" | "Off site";
  defect: string;
  /** "own" for the builder's plant, or the subcontractor id that brought it to site. Missing means the builder's. */
  ownerId?: string;
  /** how it was approved to work on site. Missing on older records, which count as approved. */
  onboarding?: PlantOnboarding;
  /** the plant type, which decides what it has to supply. Older records only have `kind`. */
  typeKey?: string;
  /** rated capacity in tonnes, for mobile cranes */
  capacityT?: number | null;
  flags?: { roadRegistered: boolean; electrical: boolean; peopleLifting: boolean };
  /** the registration plate, for road registered plant. The expiry is on the road registration document. */
  regoPlate?: string;
  operatorMode?: "own" | "labour-hire" | "mixed";
  /** the meter that service and maintenance run on */
  meter?: { kind: "hours" | "km"; reading: number; readAt: string };
  /** service readings, when the plant has a meter */
  serviceReading?: { last: number; next: number };
  /** routine care between services */
  maintenance?: {
    last: string;
    next: string;
    lastReading?: number;
    nextReading?: number;
  };
  /** the profile photo of the whole machine */
  photo?: Attachment[];
  /** photos taken when a service or maintenance was recorded, newest first */
  careFiles?: { at: string; kind: "service" | "maintenance"; files: Attachment[] }[];
  /** workers who may operate it, chosen from those inducted to its site */
  operators?: string[];
  /** the daily pre-starts, newest first */
  prestarts?: PlantPrestart[];
  /** the latest request to move it to another site, open or decided */
  move?: PlantMove;
  /** the sites it has been moved between, oldest first */
  moves?: PlantMoveLog[];
};

/**
 * A request to move approved plant to another site. Its documents, photo, service history and
 * pre-starts go with it, so nothing is uploaded again. What is done fresh at the new site is the
 * arrival inspection and the operators; commissioning paperwork is redone for crane installs.
 * The PCBU site staff at the destination decide it.
 */
export type PlantMove = {
  id: string;
  fromProjectId: string;
  toProjectId: string;
  status: "Requested" | "Approved" | "Declined" | "Cancelled";
  /** "yyyy-mm-dd hh:mm" */
  requestedAt: string;
  requestedBy: string;
  /** planned arrival at the new site, "yyyy-mm-dd" */
  onSiteFrom: string;
  /** the arrival inspection at the new site */
  inspection: PlantCheck[];
  inspectedBy?: string;
  inspectedAt?: string;
  conditions?: string;
  decidedAt?: string;
  decidedBy?: string;
  /** why it was declined */
  note?: string;
};

export type PlantMoveLog = {
  at: string;
  fromProjectId: string;
  toProjectId: string;
  approvedBy: string;
};

/** One daily pre-start: who operated the plant and what the meter read. */
export type PlantPrestart = {
  /** "yyyy-mm-dd hh:mm" */
  at: string;
  operatorId: string;
  reading: number | null;
  result: "pass" | "fail";
  note: string;
  /** photos and files kept as evidence */
  files?: Attachment[];
};

/** A document supplied for plant going onto a site, checked by the builder. */
export type PlantDoc = {
  id: string;
  kind: string;
  expires: string | null;
  files?: Attachment[];
  verified: boolean;
  /** which requirement it answers, from the plant type table */
  key?: string;
  /** uploaded after onboarding rather than with the submission */
  later?: boolean;
};

export type PlantCheck = {
  id: string;
  text: string;
  result: "pass" | "fail" | "na" | null;
  note: string;
};

/**
 * The hold point for plant: it cannot be used on site until the PCBU has checked the
 * documents, inspected it on arrival and approved it.
 */
export type PlantOnboarding = {
  status: "Submitted" | "Approved" | "Declined" | "Withdrawn";
  /** "own" or the subcontractor id */
  ownerId: string;
  /** "yyyy-mm-dd hh:mm" */
  submittedAt: string;
  submittedBy: string;
  /** operator name and licence number */
  operator: string;
  /** planned arrival on site, "yyyy-mm-dd" */
  onSiteFrom: string;
  docs: PlantDoc[];
  /** the arrival inspection */
  inspection: PlantCheck[];
  inspectedBy?: string;
  inspectedAt?: string;
  /** conditions attached to an approval */
  conditions?: string;
  decidedAt?: string;
  decidedBy?: string;
  /** why it was declined */
  note?: string;
};

export const plantApproval = (p: Pick<Plant, "onboarding">) =>
  p.onboarding?.status ?? "Approved";

/**
 * A chemical the builder adds is put forward, its safety data sheet checked, and approved before
 * it is placed on the register, the same path plant takes. A chemical with no `onboarding` was
 * added before this existed, or came through a subcontractor's site onboarding, and is on the
 * register already.
 */
export type ChemicalOnboarding = {
  status: "Submitted" | "Approved" | "Declined";
  submittedAt: string;
  submittedBy: string;
  /** the SDS has been opened and checked against the product */
  verified: boolean;
  decidedAt?: string;
  decidedBy?: string;
  /** why it was declined */
  note?: string;
};

export const chemicalApproval = (c: Pick<Chemical, "onboarding">) =>
  c.onboarding?.status ?? "Approved";

/** True once the chemical is on the register. */
export const onRegister = (c: Pick<Chemical, "onboarding">) =>
  chemicalApproval(c) === "Approved";

export type Chemical = {
  id: string;
  projectId: string;
  name: string;
  supplier: string;
  hazard: string;
  quantity: string;
  location: string;
  hasSds: boolean;
  /** safety data sheets are reviewed at least every five years */
  sdsDate: string | null;
  /** an earlier expiry or review date printed on the sheet itself, if it states one */
  sdsExpiry?: string | null;
  controls: string;
  /** GHS and ADG classification from the SDS. Missing on records made before it was captured. */
  dg?: DgInfo;
  /** set while the builder's own chemical is waiting for approval, or if it was declined */
  onboarding?: ChemicalOnboarding;
  status: "In use" | "Removed";
  /** the safety data sheet itself */
  files?: Attachment[];
  /** the subcontractor that brought it to site. Missing means the builder's. */
  ownerId?: string;
};

/** A subcontractor's SWMS for its work on one project. */
export type OnboardingSwms = {
  id: string;
  /** the work it covers */
  title: string;
  files: Attachment[];
  verified: boolean;
};

/** A hazardous chemical a subcontractor will bring to one project, with its safety data sheet. */
export type OnboardingSds = {
  id: string;
  name: string;
  supplier: string;
  hazard: string;
  quantity: string;
  location: string;
  /** SDS issue date, "yyyy-mm-dd" */
  sdsDate: string | null;
  /** GHS and ADG classification from the SDS */
  dg?: DgInfo;
  files: Attachment[];
  verified: boolean;
};

/**
 * What a subcontractor supplies before it starts work on a project: its SWMS and a safety data
 * sheet for every hazardous chemical it will bring. Created when it is allocated to the project.
 * Until the builder approves it, the subcontractor's workers cannot be approved or signed on.
 * Plant can be skipped here and put forward separately once it is ready to come to site.
 */
export type SiteOnboarding = {
  id: string;
  subId: string;
  projectId: string;
  status: "Draft" | "Submitted" | "Approved" | "Declined";
  swms: OnboardingSwms[];
  chemicals: OnboardingSds[];
  /** the subcontractor says it will bring no hazardous chemicals */
  noChemicals: boolean;
  /** plant is skipped for now and submitted later */
  plantLater: boolean;
  /** "yyyy-mm-dd hh:mm" */
  startedAt: string;
  submittedAt?: string;
  submittedBy?: string;
  decidedAt?: string;
  decidedBy?: string;
  /** why it was declined */
  note?: string;
};

export const newSiteOnboarding = (
  id: string,
  subId: string,
  projectId: string,
  startedAt: string,
): SiteOnboarding => ({
  id,
  subId,
  projectId,
  status: "Draft",
  swms: [],
  chemicals: [],
  noChemicals: false,
  plantLater: true,
  startedAt,
});

/** True when the subcontractor may work on the project: approved, or allocated before onboarding existed. */
export const siteOnboardingOk = (
  list: SiteOnboarding[],
  subId: string,
  projectId: string,
) => {
  const r = list.find((x) => x.subId === subId && x.projectId === projectId);
  return !r || r.status === "Approved";
};

/** How long a safety data sheet counts as current, and when to start warning that it is running out. */
export const SDS_VALID_YEARS = 5;
export const SDS_SOON_DAYS = 30;

/**
 * When a safety data sheet runs out: five years from its issue date, or the earlier expiry or
 * review date printed on the sheet when it states one.
 */
export function sdsExpires(
  issued: string | null,
  stated?: string | null,
): string | null {
  if (!issued) return null;
  const limit = addYears(SDS_VALID_YEARS, issued);
  return stated && stated < limit ? stated : limit;
}

/** Green while it has time, amber within 30 days of expiry, red once it has expired. */
export function sdsExpiryTone(
  issued: string | null,
  stated?: string | null,
): "green" | "amber" | "red" | null {
  const e = sdsExpires(issued, stated);
  if (!e) return null;
  const n = daysUntil(e);
  return n < 0 ? "red" : n <= SDS_SOON_DAYS ? "amber" : "green";
}

/** True once the sheet has passed its expiry. */
export const sdsOld = (date: string | null, stated?: string | null) => {
  const e = sdsExpires(date, stated);
  return e !== null && daysUntil(e) < 0;
};

export type SdsState = "ok" | "soon" | "missing" | "nofile" | "old";

/**
 * The safety data sheet is a hold point: a chemical only counts as covered when its sheet is
 * attached and no more than five years old. "nofile" is a record made before the file was
 * required, so the date is known but the sheet itself is not on file.
 */
export function chemicalSds(
  c: Pick<Chemical, "hasSds" | "sdsDate" | "sdsExpiry" | "files">,
): SdsState {
  if (!c.hasSds) return "missing";
  if (!c.files?.length) return "nofile";
  if (sdsOld(c.sdsDate, c.sdsExpiry)) return "old";
  const e = sdsExpires(c.sdsDate, c.sdsExpiry);
  if (e && daysUntil(e) <= SDS_SOON_DAYS) return "soon";
  return "ok";
}

/** What still stops a safety data sheet being accepted, for the add and renew forms. */
export function sdsProblems(
  files: { length: number },
  date: string | null,
  stated?: string | null,
): string[] {
  const out: string[] = [];
  if (files.length === 0) out.push("Attach the safety data sheet");
  if (!date) out.push("Enter the date the SDS was issued");
  else if (daysUntil(date) > 0) out.push("The SDS issue date is in the future");
  else if (stated && stated < date)
    out.push("The expiry on the sheet is before its issue date");
  else if (sdsOld(date, stated))
    out.push("The SDS has expired. Ask the supplier for a current one");
  return out;
}

/* ---------- dangerous goods (ADG) and GHS ---------- */

/**
 * How a chemical is classified, read from its safety data sheet. Section 2 gives the GHS
 * classification (signal word, hazard statements) and section 14 gives the transport
 * classification under the Australian Dangerous Goods Code (ADG): UN number, class, packing group.
 * A hazardous chemical is anything GHS classifies as hazardous. It is also a dangerous good only
 * when the ADG classifies it, and that changes how it is stored, labelled, placarded and moved.
 */
export type DgInfo = {
  /** true: a dangerous good under the ADG. false: the sheet says it is not. null: not yet said. */
  dg: boolean | null;
  /** ADG class or division, e.g. "3" or "2.1" */
  dgClass: string;
  /** four digits, e.g. "1993" */
  unNumber: string;
  packingGroup: "" | "I" | "II" | "III";
  /** proper shipping name as printed in section 14 */
  shippingName: string;
  /** GHS signal word */
  signal: "" | "Danger" | "Warning" | "None";
  /** GHS hazard statements, e.g. "H225, H319" */
  hStatements: string;
  /** crystalline silica, from SDS section 3. Absent on records made before it was asked. */
  silica?: SilicaInfo;
};

/**
 * Whether a product contains crystalline silica, or makes it when worked. Concrete, mortar, brick,
 * tiles, stone and engineered stone all do. Cutting, grinding or drilling them makes respirable
 * crystalline silica dust, which is a serious long-term lung hazard and has its own duties.
 */
export type SilicaInfo = {
  /** true: contains it. false: the sheet says it does not. null: not yet said. */
  contains: boolean | null;
  /** the content as printed in SDS section 3, e.g. "10 to 30%", or "Not stated" */
  percent: string;
  /** engineered stone (benchtop slabs and the like): banned for new use since 1 July 2024 */
  engineeredStone: boolean;
  /** the work that makes the dust, e.g. "Cutting and grinding" */
  work: string;
};

export const emptySilica = (): SilicaInfo => ({
  contains: null,
  percent: "",
  engineeredStone: false,
  work: "",
});

/** The sheet says no crystalline silica. */
export const noSilica = (): SilicaInfo => ({
  contains: false,
  percent: "",
  engineeredStone: false,
  work: "",
});

export const emptyDg = (): DgInfo => ({
  dg: null,
  dgClass: "",
  unNumber: "",
  packingGroup: "",
  shippingName: "",
  signal: "",
  hStatements: "",
  silica: emptySilica(),
});

/** What to expect where a product contains crystalline silica. */
export const SILICA_GUIDE = {
  controls:
    "Cutting, grinding, drilling, chasing, crushing or sanding it makes respirable crystalline silica dust. Control it at the source: wet methods or on-tool extraction first, then isolation, and a fitted respirator only as the last layer. The SWMS for the work should say which.",
  monitoring:
    "Respirable crystalline silica is listed in Schedule 14 of the WHS Regulation. Workers at significant risk of exposure need health monitoring, and air monitoring is needed where you cannot be sure the exposure standard is met.",
  engineered:
    "Using, supplying or installing new engineered stone has been banned in Australia since 1 July 2024. Work on stone already installed is tightly restricted, so confirm what is allowed before it comes on site.",
};

/** What is still missing from the silica answer. */
export function silicaProblems(s: SilicaInfo | undefined): string[] {
  if (!s || s.contains === null)
    return ["Say whether it contains crystalline silica (SDS section 3)"];
  if (!s.contains) return [];
  const out: string[] = [];
  if (!s.percent.trim())
    out.push("Enter the crystalline silica content from SDS section 3, or write Not stated");
  if (!s.work.trim())
    out.push("Say what work makes the silica dust, such as cutting or grinding");
  return out;
}

/** The nine ADG classes and their divisions. */
export const ADG_CLASSES: { code: string; label: string }[] = [
  { code: "1", label: "1 Explosives" },
  { code: "2.1", label: "2.1 Flammable gas" },
  { code: "2.2", label: "2.2 Non-flammable, non-toxic gas" },
  { code: "2.3", label: "2.3 Toxic gas" },
  { code: "3", label: "3 Flammable liquid" },
  { code: "4.1", label: "4.1 Flammable solid" },
  { code: "4.2", label: "4.2 Spontaneously combustible" },
  { code: "4.3", label: "4.3 Dangerous when wet" },
  { code: "5.1", label: "5.1 Oxidising agent" },
  { code: "5.2", label: "5.2 Organic peroxide" },
  { code: "6.1", label: "6.1 Toxic substance" },
  { code: "6.2", label: "6.2 Infectious substance" },
  { code: "7", label: "7 Radioactive material" },
  { code: "8", label: "8 Corrosive substance" },
  { code: "9", label: "9 Miscellaneous dangerous goods" },
];

export const adgClassLabel = (code: string) =>
  ADG_CLASSES.find((c) => c.code === code)?.label ?? code;

/** The GHS hazard statement codes (H200 to H420) found in free text, in order, without repeats. */
export const hCodes = (text: string): string[] => [
  ...new Set((text.toUpperCase().match(/H\d{3}[A-Z]{0,2}/g) ?? []).map((x) => x.slice(0, 4))),
];

/**
 * The ADG class a GHS hazard statement usually points to. Only the statements that map cleanly
 * are listed. Used to cross-check the SDS, never to decide for it: section 14 is what counts.
 */
const GHS_TO_ADG: Record<string, string[]> = {
  H200: ["1"], H201: ["1"], H202: ["1"], H203: ["1"], H204: ["1"], H205: ["1"],
  H220: ["2.1"], H221: ["2.1"], H222: ["2.1"], H223: ["2.1"],
  H224: ["3"], H225: ["3"], H226: ["3"],
  H228: ["4.1"],
  H240: ["4.1", "5.2"], H241: ["4.1", "5.2"], H242: ["4.1", "5.2"],
  H250: ["4.2"], H251: ["4.2"], H252: ["4.2"],
  H260: ["4.3"], H261: ["4.3"],
  H270: ["2.2"], H271: ["5.1"], H272: ["5.1"],
  H280: ["2.2"], H281: ["2.2"],
  H290: ["8"],
  H300: ["6.1"], H301: ["6.1"], H310: ["6.1"], H311: ["6.1"],
  H330: ["2.3", "6.1"], H331: ["2.3", "6.1"],
  H314: ["8"],
};

/** Classes the GHS statements suggest, for example H225 suggests Class 3. */
export function adgSuggested(hStatements: string): string[] {
  const out = new Set<string>();
  for (const h of hCodes(hStatements)) for (const c of GHS_TO_ADG[h] ?? []) out.add(c);
  return [...out];
}

export type DgState = "dg" | "not" | "unassessed";

export const dgState = (c: { dg?: DgInfo }): DgState =>
  c.dg?.dg === true ? "dg" : c.dg?.dg === false ? "not" : "unassessed";

/** "Class 3 · UN 1993 · PG II" for a dangerous good. */
export function dgSummary(d: DgInfo): string {
  return [
    d.dgClass ? `Class ${d.dgClass}` : "",
    d.unNumber ? `UN ${d.unNumber}` : "",
    d.packingGroup ? `PG ${d.packingGroup}` : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

/** What is still missing from the classification, for the add and onboarding forms. */
export function dgProblems(d: DgInfo | undefined): string[] {
  const out: string[] = [];
  if (!d || d.dg === null)
    out.push("Say whether it is a dangerous good (SDS section 14)");
  else if (d.dg) {
    if (!d.dgClass) out.push("Choose the ADG class");
    if (!/^\d{4}$/.test(d.unNumber.trim())) out.push("Enter the four digit UN number");
  }
  if (!d?.signal) out.push("Choose the GHS signal word (SDS section 2)");
  if (!d || hCodes(d.hStatements).length === 0)
    out.push("Enter the GHS hazard statements, for example H225");
  out.push(...silicaProblems(d?.silica));
  return out;
}

/**
 * A point to check, when the GHS statements and the transport classification do not agree.
 * It does not block anything: the supplier's SDS is the authority.
 */
export function dgCheck(d: DgInfo | undefined): string | null {
  if (!d || d.dg === null) return null;
  const hint = adgSuggested(d.hStatements);
  if (hint.length === 0) return null;
  const names = hint.map((c) => `Class ${c}`).join(" or ");
  if (d.dg === false)
    return `The hazard statements point to ${names}, but this is marked as not a dangerous good. Check section 14 of the SDS, or ask the supplier.`;
  if (d.dgClass && !hint.includes(d.dgClass))
    return `The hazard statements point to ${names}, but the class entered is ${d.dgClass}. It may be a subsidiary risk. Check section 14 of the SDS.`;
  return null;
}

/**
 * The quantity written on the register, in litres or kilograms (counted alike, which suits
 * liquids and solids sold by the pack). "4 x 20 L" is 80 and "2 x 500 mL" is 1. Null when no
 * number with a unit can be found.
 */
export function parseQuantity(text: string): number | null {
  const re =
    /(\d+(?:\.\d+)?)\s*(?:x|×|\*)\s*(\d+(?:\.\d+)?)\s*(kg|g|t|ml|l|litres?|liters?)\b|(\d+(?:\.\d+)?)\s*(kg|g|t|ml|l|litres?|liters?)\b/g;
  const to = (u: string) =>
    u === "ml" || u === "g" ? 0.001 : u === "t" ? 1000 : 1;
  let total = 0;
  let found = false;
  for (const m of text.toLowerCase().replace(/,/g, "").matchAll(re)) {
    found = true;
    total += m[1]
      ? Number(m[1]) * Number(m[2]) * to(m[3])
      : Number(m[4]) * to(m[5]);
  }
  return found ? total : null;
}

/** What the subcontractor still has to finish before it can submit. */
export function siteOnboardingProblems(o: SiteOnboarding): string[] {
  const out: string[] = [];
  if (o.swms.length === 0) out.push("Add at least one SWMS");
  else if (o.swms.some((x) => !x.title.trim()))
    out.push("Say what work each SWMS covers");
  if (!o.noChemicals && o.chemicals.length === 0)
    out.push("List your hazardous chemicals, or say you will bring none");
  if (
    o.chemicals.some(
      (c) =>
        !c.name.trim() || !c.supplier.trim() || !c.location.trim() || !c.sdsDate,
    )
  )
    out.push("Complete each chemical, including the SDS issue date");
  if (o.chemicals.some((c) => parseQuantity(c.quantity) === null))
    out.push("Give each chemical's quantity with a unit, like 4 x 20 L");
  if (o.chemicals.some((c) => c.files.length === 0))
    out.push("Attach the safety data sheet for each chemical");
  if (o.chemicals.some((c) => dgProblems(c.dg).length > 0))
    out.push("Give each chemical's GHS and dangerous goods classification");
  if (o.chemicals.some((c) => sdsOld(c.sdsDate)))
    out.push("Replace any SDS that is more than five years old");
  return out;
}

/** What still stops the builder approving the onboarding. */
export function siteOnboardingBlockers(o: SiteOnboarding): string[] {
  const out: string[] = [];
  if (o.swms.some((x) => !x.verified)) out.push("SWMS not all verified");
  if (o.chemicals.some((c) => c.files.length === 0))
    out.push("An SDS has no file attached");
  if (o.chemicals.some((c) => !c.verified)) out.push("SDS not all verified");
  if (o.chemicals.some((c) => sdsOld(c.sdsDate)))
    out.push("An SDS is more than five years old");
  return out;
}

export type Drill = {
  id: string;
  projectId: string;
  kind: string;
  date: string;
  by: string;
  notes: string;
  nextDue: string;
  /** photos and files kept as evidence */
  files?: Attachment[];
};

export type Visitor = {
  id: string;
  projectId: string;
  name: string;
  company: string;
  purpose: string;
  host: string;
  inAt: string;
  outAt: string | null;
  inducted: boolean;
};

/** One worker signing on or off at a project gate. `at` is "yyyy-mm-dd hh:mm". */
export type GateEvent = {
  id: string;
  projectId: string;
  workerId: string;
  kind: "on" | "off";
  at: string;
  /** set when the person did it themselves from their phone, checked against the site boundary */
  by?: "location";
  /** metres outside the boundary at the time, when they checked out after leaving */
  outside?: number;
  /** a signed-in worker's reading when checking in, for the server to check against the boundary */
  fix?: { lat: number; lng: number; accuracy: number };
  /** added by hand to cover a missed sign on or off */
  manual?: boolean;
  /** signed on although a check failed. The reason a manager gave. */
  override?: string;
};

/** The person using the builder's app, who is not one of the workers on the register. */
export const SELF_ID = "me";

/** A short note or update written on site. */
export type SiteNote = {
  id: string;
  projectId: string;
  text: string;
  /** yyyy-mm-ddThh:mm */
  at: string;
  by: string;
  /** photos and files kept as evidence */
  files?: Attachment[];
};

/**
 * An invitation sent to a worker's mobile. The worker opens the link and puts in their own name, role, white card and licences,
 * and only then does a worker record exist (`workerId`). `company` is the employer, "own" or a subcontractor's id, so an invite
 * belongs to its subcontractor the way a worker does.
 */
export type WorkerInvite = {
  id: string;
  /** the mobile the invite was sent to, as normaliseMobile keeps it. Empty when it was sent by email only. */
  mobile: string;
  /** the email the invite was sent to, as normaliseEmail keeps it. Missing when it was sent to a mobile only. */
  email?: string;
  /** the employer: "own" or a subcontractor's id */
  company: string;
  /** builder: projects the worker is assigned to when they finish. portal: projects the subcontractor asks site access for. */
  projects: string[];
  via: "builder" | "portal";
  invitedBy: string;
  /** "yyyy-mm-dd hh:mm" */
  invitedAt: string;
  status: "Sent" | "Opened" | "Done" | "Cancelled";
  openedAt?: string;
  /** the worker made from this invite, once they have put in their details */
  workerId?: string;
  doneAt?: string;
};

/** A subcontractor asking for one of its workers to be allowed onto a project. */
export type SiteRequest = {
  id: string;
  projectId: string;
  workerId: string;
  subId: string;
  /** "yyyy-mm-dd hh:mm" */
  requestedAt: string;
  status: "Pending" | "Approved" | "Declined" | "Cancelled";
  decidedAt?: string;
  decidedBy?: string;
  /** why a request was declined */
  note?: string;
};

export type Doc = {
  id: string;
  /** "all" for a business-wide document */
  projectId: string;
  title: string;
  category: "Policy" | "Procedure" | "Plan" | "Form";
  version: string;
  owner: string;
  updated: string;
  reviewDue: string;
  signed: string[];
  files?: Attachment[];
};

/** The sample admin's name, as written through the sample records. */
export const SAMPLE_ADMIN = "Sam Kowalski";

export const me = {
  name: SAMPLE_ADMIN,
  initials: "SK",
  role: "Admin",
};

/** A named demo login is shown as themselves wherever the app says who is using it. */
export function setMe(user?: { name: string; initials: string }) {
  me.name = user?.name ?? SAMPLE_ADMIN;
  me.initials = user?.initials ?? "SK";
}

/* ---------- risk maths ---------- */

export const LIKELIHOOD = [
  "Rare",
  "Unlikely",
  "Possible",
  "Likely",
  "Almost certain",
];
export const CONSEQUENCE = [
  "Insignificant",
  "Minor",
  "Moderate",
  "Major",
  "Catastrophic",
];

export function rating(l: number, c: number): RiskLevel {
  const s = l * c;
  if (s >= 15) return "Extreme";
  if (s >= 10) return "High";
  if (s >= 5) return "Medium";
  return "Low";
}

/* ---------- ticket and document status ---------- */

export type Expiry = "valid" | "soon" | "expired" | "none";

export function expiryOf(iso: string | null, warn = 30): Expiry {
  if (!iso) return "none";
  const d = daysUntil(iso);
  if (d < 0) return "expired";
  if (d <= warn) return "soon";
  return "valid";
}

/** The general construction induction (white card) is required of every worker on site. */
export const hasWhiteCard = (w: Pick<Worker, "tickets">) =>
  w.tickets.some((t) => /white card|general construction induction/i.test(t.kind));

/**
 * Why a worker cannot be approved for a site, in the order a person would fix them.
 * Empty means clear. Used by the project Site access tab, the subcontractor portal
 * and the assistant, so every route applies the same rules.
 */
export function approvalBlockers(
  w: Pick<Worker, "tickets"> & Partial<Pick<Worker, "role" | "onboarding" | "roleOptions">>,
  sub?: Pick<Subcontractor, "approved">,
  /** false when the subcontractor's SWMS and SDS onboarding for this site is not approved */
  siteOk = true,
  /** what this builder asks for on top of the standard rules, already narrowed to the project and the worker */
  extra: Requirement[] = [],
): string[] {
  const out: string[] = [];
  if (sub && !sub.approved) out.push("Contractor not approved");
  if (sub && !siteOk) out.push("Site onboarding not approved");
  // a worker added through onboarding has not given their white card and licences yet
  if (w.onboarding && !w.onboarding.completedAt) {
    out.push("Onboarding not finished");
    return out;
  }
  if (!hasWhiteCard(w)) out.push("No white card on file");
  const lapsed = w.tickets.filter((t) => expiryOf(t.expires, 0) === "expired");
  if (lapsed.length) out.push(lapsed.length === 1 ? "Expired ticket" : "Expired tickets");
  // a licence nobody has checked yet is a warning when approving, and stops a sign-on (see approvalWarnings)
  out.push(...roleBlockers(w, false));
  out.push(...workerRequirementBlockers(extra, w));
  return out;
}

/** Licences and cards that are held and in date but that nobody has checked yet. They do not stop an approval; they stop a sign-on. */
export function approvalWarnings(w: Partial<Pick<Worker, "role" | "roleOptions">> & Pick<Worker, "tickets">): string[] {
  return w.role ? roleLicenceWarnings(w) : [];
}

/** Licences the person's role needs that they do not hold, or that have expired. Empty when they are covered. */
export function roleBlockers(w: Partial<Pick<Worker, "role" | "roleOptions">> & Pick<Worker, "tickets">, includeUnchecked = true): string[] {
  if (!w.role) return [];
  // a role on the high risk work list is judged by the national classes and by who checked the card
  const listed = roleLicenceBlockers(w, undefined, includeUnchecked);
  if (listed) return listed;
  // anything else (an electrician, a plumber, a role typed in) keeps the older rule: a ticket of the kind the role's words call for
  const out: string[] = [];
  for (const r of licencesForRole(w.role)) {
    const name = `${r.label[0].toUpperCase()}${r.label.slice(1)}`;
    const held = w.tickets.filter((t) => t.kind === r.kind);
    if (held.length === 0) {
      out.push(`No ${r.label} on file`);
      continue;
    }
    const valid = held.filter((t) => expiryOf(t.expires, 0) !== "expired");
    if (valid.length === 0) {
      out.push(`${name} expired`);
      continue;
    }
    // a card from before classes were recorded is accepted; otherwise the classes held have to be enough
    if (valid.some((t) => t.classes === undefined)) continue;
    const classes = valid.flatMap((t) => t.classes ?? []);
    if (!classesMeet(r, classes))
      out.push(r.minimum ? `${name} class is below ${minimumText(r)}` : `${name} has no class recorded`);
  }
  return out;
}

/** Everything that stops a worker signing on: the approval blockers plus the site induction. */
export function signOnBlockers(
  w: Pick<Worker, "tickets" | "inducted"> & Partial<Pick<Worker, "role" | "roleOptions">>,
  projectId: string,
  sub?: Pick<Subcontractor, "approved">,
  siteOk = true,
  extra: Requirement[] = [],
  /** why the worker is not inducted, when it is known: a new version to redo, or it ran out */
  induction?: "none" | "redo" | "expired" | "valid",
): string[] {
  const out = approvalBlockers(w, sub, siteOk, extra);
  // not checked yet stops a sign-on even though it only warned at approval
  out.push(...approvalWarnings(w).filter((x) => !out.includes(x)));
  if (!w.inducted.includes(projectId))
    out.push(induction === "redo" ? "Needs to redo the site induction, it has changed" : induction === "expired" ? "Site induction has expired" : "Needs a site induction first");
  return out;
}

export const TICKET_KINDS = [
  "General construction induction (white card)",
  "High risk work licence, scaffolding",
  "High risk work licence, dogging",
  "High risk work licence, rigging",
  "High risk work licence, crane",
  "High risk work licence, EWP",
  "High risk work licence, forklift",
  HRW_LICENCE_KIND,
  CARD_KINDS.yellowCard,
  CARD_KINDS.goldCard,
  "Verification of competency, earthmoving plant",
  "Verification of competency, piling rig",
  "Verification of competency, concrete placing boom",
  "Electrical licence",
  "Plumbing licence",
  "Working at heights",
  "Confined space",
  "First aid",
  "Asbestos awareness",
];

/**
 * The kinds a person can pick when typing a ticket in by hand. The national high risk work card is left out: it carries
 * classes and an issuing state, which only the onboarding form asks for.
 */
export const TICKET_KINDS_TO_PICK: string[] = TICKET_KINDS.filter((k) => k !== HRW_LICENCE_KIND);

export const DOC_KINDS = [
  "Public liability insurance",
  "Workers' compensation",
  "Contractor licence",
  "Safety policy",
  "Prequalification form",
];

export const RISK_CATEGORIES = [
  "Falls from height",
  "Plant and vehicles",
  "Manual handling",
  "Electrical",
  "Hazardous substances",
  "Excavation",
  "Noise and dust",
  "Fire",
  "Environmental aspect",
  "Other",
];

export const INSPECTION_TEMPLATES: Record<string, string[]> = {
  "Daily site walk": [
    "Site perimeter fenced and signed",
    "Walkways and access clear",
    "Housekeeping and waste controlled",
    "First aid kit stocked and located",
    "Fire extinguishers present and tagged",
    "Amenities clean and available",
    "Emergency plan and muster point displayed",
  ],
  "Scaffold inspection": [
    "Scaffold tagged and inspected within the last 7 days",
    "Base plates and sole boards in place",
    "Edge protection and toe boards complete",
    "Access ladders secure",
    "Ties and bracing intact",
    "Load limits displayed",
  ],
  "Plant and equipment": [
    "Pre-start check completed",
    "Operator licence sighted",
    "Guards and safety devices fitted",
    "Reversing alarm and lights working",
    "Test and tag current",
    "Exclusion zone marked",
  ],
  "Electrical and leads": [
    "Leads free of damage",
    "RCDs tested",
    "Switchboard closed and labelled",
    "Leads off the ground or protected",
    "Test and tag current",
  ],
  Excavation: [
    "Underground services located",
    "Shoring or battering in place",
    "Edge protection and barriers",
    "Spoil kept clear of the edge",
    "Access and egress provided",
  ],
};

INSPECTION_TEMPLATES["Environmental site inspection"] = [
  "Waste bins labelled and segregated by material",
  "Bins not overfilled and covered where needed",
  "Asbestos and hazardous waste stored separately and signed",
  "Spill kits stocked and located near fuel and chemicals",
  "Chemicals and fuels stored with bunding",
  "Sediment and erosion controls intact",
  "Stormwater pits protected from silt, concrete and washdown",
  "Dust controlled, with water or covers in place",
  "Stockpiles covered, bunded and away from drains",
  "Waste dockets and weighbridge tickets filed for recent loads",
  "Truck wheels clean when leaving site",
  "No burning or dumping on site",
];

export const TALK_TOPICS = [
  "Working at heights",
  "Manual handling",
  "Slips, trips and falls",
  "Hot work and fire",
  "Silica dust",
  "Plant and pedestrian separation",
  "Heat stress",
  "Electrical safety",
  "Housekeeping",
  "Reporting hazards and near misses",
];

/* ---------- seed data ---------- */

const T = todayISO();

export const INDUCTION_TOPICS = [
  "Site rules, working hours and the exclusion zones",
  "Emergency procedures, assembly point and first aid",
  "How to report an incident, near miss or hazard",
  "PPE required on this site and where to get it",
  "Plant and traffic management, pedestrian separation",
  "Working at heights and edge protection requirements",
  "Hazardous chemicals and where the SDS are kept",
  "Your right and duty to stop unsafe work",
];

export const PREQUAL_ITEMS = [
  "Current public liability insurance sighted",
  "Workers' compensation certificate sighted",
  "Contractor licence verified with the regulator",
  "WHS policy and safety management system received",
  "Sample SWMS for their main work reviewed",
  "Injury statistics for the last 3 years supplied",
  "Drug and alcohol policy received",
  "Referees or past project safety record checked",
];

export const seedProjects: Project[] = [
  {
    id: "p-marsh",
    name: "14 Marsh Ave",
    address: "14 Marsh Avenue, Newtown",
    client: "Harlow Developments",
    stage: "Concrete structure, Level 3",
    manager: "Sam Kowalski",
    status: "Live",
    start: addDays(-120),
    onSite: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-silva"],
    hours: 18400,
    assembly: "Corner of Marsh Ave and King St, opposite the bus stop",
    hospital: "Royal Prince Alfred Hospital, Missenden Rd, Camperdown",
    emergencyContact: "Sam Kowalski 0412 555 010",
    wardens: "Ryan Dunn, Tran Nguyen",
    locations: [
      "Basement",
      "Ground floor",
      "Level 1",
      "Level 2",
      "Level 3",
      "Level 4",
      "Roof",
      "Street frontage",
      "Laydown area",
    ],
    inductionTopics: INDUCTION_TOPICS,
    details: {
      /* sample boundary, so location check-in can be tried */
      perimeter: [
        { lat: -33.8974, lng: 151.1786 },
        { lat: -33.8974, lng: 151.1794 },
        { lat: -33.8981, lng: 151.1794 },
        { lat: -33.8981, lng: 151.1786 },
      ],
      number: "J-2041",
      type: "Multi-unit residential",
      contractType: "Lump sum",
      scope:
        "Six-storey reinforced concrete apartment building over one basement level, 42 apartments, with a ground floor retail tenancy.",
      storeys: "6",
      floorArea: "5800",
      contractValue: "18400000",
      suburb: "Newtown",
      state: "NSW",
      postcode: "2042",
      council: "Inner West Council",
      lot: "Lot 1 DP 884213",
      clientContact: "Helen Harlow",
      clientPhone: "0411 555 201",
      clientEmail: "helen@harlow.example.com",
      supervisor: "Ryan Dunn",
      safetyOfficer: "Priya Shah",
      contacts: [
        { id: "c-m1", role: "Certifier (PCA)", name: "Greg Allen", company: "Allen Building Certifiers", phone: "0422 555 310", email: "greg@allencert.example.com" },
        { id: "c-m2", role: "Structural engineer", name: "Mei Tan", company: "Tan Structural", phone: "0433 555 112", email: "mei@tanstructural.example.com" },
        { id: "c-m3", role: "Architect", name: "Joel Frank", company: "Frank Architects", phone: "0444 555 087", email: "joel@frankarch.example.com" },
      ],
      plannedEnd: addDays(240),
      workingHours: "7am to 5pm Monday to Friday, 8am to 1pm Saturday",
      daNumber: "DA/2024/0312",
      ccNumber: "CC/2025/0098",
      builderLicence: "BL 214455",
      certifier: "Allen Building Certifiers",
      safeWorkRef: "SW-2025-114772",
      whsPlan: true,
      whsPlanDate: addDays(-125),
      publicLiability: { insurer: "Allied Insurance", policy: "PL-883201", expires: addDays(210) },
      contractWorks: { insurer: "Allied Insurance", policy: "CW-441907", expires: addDays(260) },
      workersComp: { insurer: "icare", policy: "WC-90117", expires: addDays(18) },
      homeWarranty: "HBCF-77120",
      siteAccess: "Main gate on King St. Deliveries 7am to 3pm by booking only. Traffic controllers on Marsh Ave during concrete pours.",
      hospitalPhone: "02 9515 6111",
      firstAiders: "Ryan Dunn, Jae Kim",
      sitePhone: "0412 555 010",
      dbydRef: "DBYD-2025-0455123",
      dbydDate: addDays(-130),
      hazards: "Overhead 11 kV lines on the Marsh Ave frontage. Tower crane swing over the neighbouring lane. Stormwater pit on the south boundary.",
      neighbours: "Residential terraces on both boundaries and a child care centre across King St.",
      highRisk: ["Work at heights (over 2 m)", "Excavation (deeper than 1.5 m)", "Lifting with cranes or hoists", "Scaffolding", "Work near live electrical or power lines"],
      ppe: ["Hard hat", "Hi-vis clothing", "Safety boots", "Safety glasses", "Hearing protection", "Gloves"],
      siteRules: "Sign on and off at the gate. White card and site induction before starting. No work outside approved hours. Keep the walkway on King St clear.",
      wasteMgmt: true,
      sedimentControls: true,
      noiseLimits: "Council limit 75 dB(A) at the boundary. Water carts for dust.",
      envNotes: "Street trees on Marsh Ave are protected by council. Concrete washout in the basement bay only.",
    },
  },
  {
    id: "p-quarry",
    name: "8 Quarry Rd",
    address: "8 Quarry Road, Marrickville",
    client: "Stonebridge Group",
    stage: "Stage 2, services rough-in",
    manager: "Dana Whitfield",
    status: "Live",
    start: addDays(-210),
    onSite: ["w-becker", "w-reyes"],
    hours: 26200,
    assembly: "Site car park, north-east corner",
    hospital: "Canterbury Hospital, Canterbury Rd, Campsie",
    emergencyContact: "Dana Whitfield 0412 555 020",
    wardens: "Ana Reyes, Tom Becker",
    locations: [
      "Stage 1",
      "Stage 2",
      "Plant room",
      "Rear yard",
      "Site office",
      "Car park",
    ],
    inductionTopics: INDUCTION_TOPICS,
    details: {
      /* sample boundary, so location check-in can be tried */
      perimeter: [
        { lat: -33.9106, lng: 151.1546 },
        { lat: -33.9106, lng: 151.1555 },
        { lat: -33.9114, lng: 151.1555 },
        { lat: -33.9114, lng: 151.1546 },
      ],
      number: "J-1987",
      type: "Commercial new build",
      contractType: "Design and construct",
      scope: "Two-storey warehouse and office with a mezzanine and an external hardstand.",
      suburb: "Marrickville",
      state: "NSW",
      postcode: "2204",
      council: "Inner West Council",
      clientContact: "Daniel Stone",
      clientPhone: "0455 555 019",
      supervisor: "Tom Becker",
      plannedEnd: addDays(120),
      workingHours: "7am to 6pm Monday to Friday",
      daNumber: "DA/2024/0178",
      builderLicence: "BL 214455",
      publicLiability: { insurer: "Allied Insurance", policy: "PL-883201", expires: addDays(210) },
      highRisk: ["Work at heights (over 2 m)", "Lifting with cranes or hoists"],
      ppe: ["Hard hat", "Hi-vis clothing", "Safety boots", "Safety glasses"],
    },
  },
  {
    id: "p-harbour",
    name: "Harbour St fit-out",
    address: "Level 2, 31 Harbour Street, Sydney",
    client: "Meridian Legal",
    stage: "Demolition and strip-out",
    manager: "Sam Kowalski",
    status: "Starting",
    start: addDays(5),
    onSite: [],
    hours: 0,
    assembly: "Harbour Street footpath, outside the lobby",
    hospital: "Sydney Hospital, Macquarie St, Sydney",
    emergencyContact: "Sam Kowalski 0412 555 010",
    wardens: "To be assigned",
    locations: [
      "Level 2 office floor",
      "Ceiling space",
      "Lobby",
      "Loading dock",
      "Lift core",
    ],
    inductionTopics: INDUCTION_TOPICS,
  },
];

const baseSubs: Subcontractor[] = [
  {
    id: "s-apex",
    name: "Apex Scaffolding",
    trade: "Scaffolding",
    contact: "Luca Romano",
    phone: "0411 220 118",
    projects: ["p-marsh", "p-quarry"],
    approved: true,
    docs: [
      { id: "d1", kind: "Public liability insurance", expires: addDays(34) },
      { id: "d2", kind: "Workers' compensation", expires: addDays(160) },
      { id: "d3", kind: "Safety policy", expires: null },
    ],
  },
  {
    id: "s-ridge",
    name: "Ridgeline Concrete",
    trade: "Formwork and concrete",
    contact: "Tom Hartley",
    phone: "0402 551 903",
    projects: ["p-marsh"],
    approved: true,
    docs: [
      { id: "d4", kind: "Public liability insurance", expires: addDays(210) },
      { id: "d5", kind: "Workers' compensation", expires: addDays(-6) },
      { id: "d6", kind: "Contractor licence", expires: addDays(400) },
    ],
  },
  {
    id: "s-volt",
    name: "Voltline Electrical",
    trade: "Electrical",
    contact: "Priya Nair",
    phone: "0433 908 276",
    projects: ["p-quarry", "p-harbour"],
    approved: true,
    docs: [
      { id: "d7", kind: "Public liability insurance", expires: addDays(120) },
      { id: "d8", kind: "Workers' compensation", expires: addDays(90) },
      { id: "d9", kind: "Contractor licence", expires: addDays(25) },
    ],
  },
  {
    id: "s-clear",
    name: "ClearCut Demolition",
    trade: "Demolition",
    contact: "Mark Ellis",
    phone: "0418 774 330",
    projects: ["p-harbour"],
    approved: false,
    docs: [
      { id: "d10", kind: "Public liability insurance", expires: addDays(200) },
      { id: "d11", kind: "Prequalification form", expires: null },
    ],
  },
];

export const seedSubcontractors: Subcontractor[] = baseSubs.map((x) => ({
  ...x,
  claimed: true,
  email: `${x.contact.split(" ")[0].toLowerCase()}@${x.name.toLowerCase().replace(/[^a-z]/g, "")}.com.au`,
}));

export const seedWorkers: Worker[] = [
  {
    id: "w-dunn",
    name: "Ryan Dunn",
    role: "Foreman",
    company: "own",
    phone: "0412 100 201",
    projects: ["p-marsh"],
    inducted: ["p-marsh"],
    tickets: [
      { id: "t1", kind: TICKET_KINDS[0], number: "WC-483920", expires: null },
      {
        id: "t2",
        kind: "First aid",
        number: "FA-22819",
        expires: addDays(140),
      },
    ],
  },
  {
    id: "w-nguyen",
    name: "Tran Nguyen",
    role: "Dogman",
    company: "own",
    phone: "0412 100 202",
    projects: ["p-marsh"],
    inducted: ["p-marsh"],
    tickets: [
      { id: "t3", kind: TICKET_KINDS[0], number: "WC-301177", expires: null },
      {
        id: "t4",
        kind: TICKET_KINDS[2],
        number: "DG-77120",
        expires: addDays(300),
      },
    ],
  },
  {
    id: "w-okafor",
    name: "Michael Okafor",
    role: "EWP operator",
    company: "own",
    phone: "0412 100 203",
    projects: ["p-marsh", "p-quarry"],
    inducted: ["p-marsh"],
    tickets: [
      { id: "t5", kind: TICKET_KINDS[0], number: "WC-558204", expires: null },
      {
        id: "t6",
        kind: TICKET_KINDS[5],
        number: "WP-90314",
        expires: addDays(18),
      },
    ],
  },
  {
    id: "w-kim",
    name: "Jae Kim",
    role: "Carpenter",
    company: "s-ridge",
    phone: "0412 100 204",
    projects: ["p-marsh"],
    inducted: ["p-marsh"],
    tickets: [
      { id: "t7", kind: TICKET_KINDS[0], number: "WC-640018", expires: null },
      {
        id: "t8",
        kind: "Working at heights",
        number: "WAH-4410",
        expires: addDays(-12),
      },
    ],
  },
  {
    id: "w-lopez",
    name: "Dan Lopez",
    role: "Scaffolder",
    company: "s-apex",
    phone: "0412 100 209",
    projects: ["p-marsh", "p-quarry"],
    inducted: ["p-marsh"],
    tickets: [
      { id: "tl1", kind: TICKET_KINDS[0], number: "WC-771204", expires: null },
      {
        id: "tl2",
        kind: "High risk work licence, scaffolding",
        number: "SB-55120",
        expires: addDays(21),
      },
    ],
  },
  {
    id: "w-silva",
    name: "Carlos Silva",
    role: "Scaffolder",
    company: "s-apex",
    phone: "0412 100 205",
    projects: ["p-marsh", "p-quarry"],
    inducted: ["p-marsh"],
    tickets: [
      { id: "t9", kind: TICKET_KINDS[0], number: "WC-229931", expires: null },
      {
        id: "t10",
        kind: TICKET_KINDS[1],
        number: "SB-18822",
        expires: addDays(75),
      },
    ],
  },
  {
    id: "w-petrov",
    name: "Lena Petrov",
    role: "Labourer",
    company: "s-ridge",
    phone: "0412 100 206",
    projects: ["p-marsh"],
    inducted: [],
    tickets: [
      { id: "t11", kind: TICKET_KINDS[0], number: "WC-771045", expires: null },
    ],
  },
  {
    id: "w-becker",
    name: "Tom Becker",
    role: "Electrician",
    company: "s-volt",
    phone: "0412 100 207",
    projects: ["p-quarry", "p-harbour"],
    inducted: ["p-quarry"],
    tickets: [
      { id: "t12", kind: TICKET_KINDS[0], number: "WC-100239", expires: null },
      {
        id: "t13",
        kind: TICKET_KINDS[7],
        number: "EL-55012",
        expires: addDays(25),
      },
    ],
  },
  {
    id: "w-reyes",
    name: "Ana Reyes",
    role: "Site engineer",
    company: "own",
    phone: "0412 100 208",
    projects: ["p-quarry"],
    inducted: ["p-quarry"],
    tickets: [
      { id: "t14", kind: TICKET_KINDS[0], number: "WC-908112", expires: null },
      {
        id: "t15",
        kind: TICKET_KINDS[9],
        number: "WAH-9031",
        expires: addDays(210),
      },
    ],
  },
  {
    id: "w-hartley",
    name: "Jess Hartley",
    role: "Formwork carpenter",
    company: "s-ridge",
    phone: "0402 551 940",
    projects: [],
    inducted: [],
    tickets: [
      { id: "t20", kind: TICKET_KINDS[0], number: "WC-412076", expires: null },
    ],
  },
];

export const seedSwms: Swms[] = [
  {
    id: "sw-formwork",
    title: "Formwork and concrete pour",
    projectId: "p-marsh",
    version: 4,
    status: "Active",
    highRisk: true,
    owner: "Ryan Dunn",
    updated: addDays(-9),
    required: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-petrov"],
    signed: ["w-dunn", "w-nguyen", "w-okafor", "w-kim"],
    steps: [
      {
        id: "st1",
        task: "Erect formwork at height",
        hazard: "Fall from height",
        controls:
          "Edge protection and scaffold platform; harness where edge protection is not practicable; exclusion zone below.",
        risk: "High",
        riskId: "r1",
      },
      {
        id: "st2",
        task: "Pump and place concrete",
        hazard: "Hose whip, manual handling, wet concrete burns",
        controls:
          "Trained hose operator, kinked-hose checks, PPE including gloves and eye protection, rotation of tasks.",
        risk: "Medium",
      },
      {
        id: "st3",
        task: "Strip and stack formwork",
        hazard: "Struck by falling objects",
        controls:
          "Exclusion zone below, controlled stripping sequence, stack height limits.",
        risk: "Medium",
      },
    ],
  },
  {
    id: "sw-scaffold",
    title: "Scaffold alteration, Level 3",
    projectId: "p-marsh",
    version: 2,
    status: "Active",
    highRisk: true,
    owner: "Ryan Dunn",
    updated: addDays(-1),
    required: ["w-dunn", "w-silva", "w-kim", "w-petrov"],
    signed: ["w-dunn"],
    steps: [
      {
        id: "st4",
        task: "Remove and refit bay ties",
        hazard: "Scaffold collapse, fall from height",
        controls:
          "Licensed scaffolder only, tags updated, no loading during alteration, engineer approval for tie removal.",
        risk: "High",
      },
    ],
  },
  {
    id: "sw-excav",
    title: "Trenching for stormwater",
    projectId: "p-quarry",
    version: 1,
    status: "Active",
    highRisk: true,
    owner: "Dana Whitfield",
    updated: addDays(-20),
    required: ["w-becker", "w-reyes"],
    signed: ["w-becker", "w-reyes"],
    steps: [
      {
        id: "st5",
        task: "Excavate trench to 1.8 m",
        hazard: "Trench collapse, underground services",
        controls:
          "Dial before you dig, shoring in place, edge barriers, spoil set back.",
        risk: "Extreme",
      },
    ],
  },
  {
    id: "sw-demo",
    title: "Strip-out of ceilings and partitions",
    projectId: "p-harbour",
    version: 1,
    status: "Draft",
    highRisk: false,
    owner: "Sam Kowalski",
    updated: addDays(-2),
    required: [],
    signed: [],
    steps: [
      {
        id: "st6",
        task: "Remove ceiling tiles and grid",
        hazard: "Dust, asbestos-containing materials",
        controls:
          "Asbestos register checked, dust suppression, P2 respirators.",
        risk: "Medium",
      },
    ],
  },
];

export const seedRisks: Risk[] = [
  {
    id: "r1",
    projectId: "p-marsh",
    hazard: "Unprotected edges on Level 3 slab",
    category: "Falls from height",
    likelihood: 4,
    consequence: 5,
    controls:
      "Temporary edge protection, daily inspection, exclusion zone below",
    resL: 2,
    resC: 5,
    owner: "Ryan Dunn",
    review: addDays(12),
    status: "Controlled",
  },
  {
    id: "r2",
    projectId: "p-marsh",
    hazard: "Mobile crane operating near the street",
    category: "Plant and vehicles",
    likelihood: 3,
    consequence: 5,
    controls: "Traffic management plan, spotter, dogman, exclusion zone",
    resL: 2,
    resC: 4,
    owner: "Sam Kowalski",
    review: addDays(-3),
    status: "Open",
  },
  {
    id: "r3",
    projectId: "p-marsh",
    hazard: "Silica dust from concrete cutting",
    category: "Hazardous substances",
    likelihood: 4,
    consequence: 4,
    controls: "Wet cutting, on-tool extraction, P2 respirators, air monitoring",
    resL: 2,
    resC: 3,
    owner: "Ryan Dunn",
    review: addDays(30),
    status: "Controlled",
  },
  {
    id: "r4",
    projectId: "p-quarry",
    hazard: "Trench collapse during stormwater works",
    category: "Excavation",
    likelihood: 3,
    consequence: 5,
    controls: "Shoring, barriers, daily inspection, competent person on site",
    resL: 1,
    resC: 5,
    owner: "Dana Whitfield",
    review: addDays(20),
    status: "Controlled",
  },
  {
    id: "r5",
    projectId: "p-quarry",
    hazard: "Temporary power leads across walkways",
    category: "Electrical",
    likelihood: 3,
    consequence: 3,
    controls: "Leads raised, RCDs, weekly test and tag",
    resL: 2,
    resC: 3,
    owner: "Tom Becker",
    review: addDays(8),
    status: "Open",
  },
  {
    id: "r6",
    projectId: "p-harbour",
    hazard: "Asbestos-containing materials in ceiling space",
    category: "Hazardous substances",
    likelihood: 3,
    consequence: 5,
    controls:
      "Asbestos survey, licensed removalist, no disturbance until cleared",
    resL: 1,
    resC: 5,
    owner: "Sam Kowalski",
    review: addDays(3),
    status: "Open",
  },
];

export const seedTalks: Talk[] = [
  {
    id: "tb1",
    projectId: "p-marsh",
    topic: "Working at heights",
    date: addDays(-2),
    presenter: "Ryan Dunn",
    notes: "Edge protection, harness inspection, rescue plan for Level 3.",
    expected: [
      "w-dunn",
      "w-nguyen",
      "w-okafor",
      "w-kim",
      "w-silva",
      "w-petrov",
    ],
    attended: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-silva"],
  },
  {
    id: "tb2",
    projectId: "p-marsh",
    topic: "Silica dust",
    date: addDays(5),
    presenter: "Sam Kowalski",
    notes: "",
    expected: [
      "w-dunn",
      "w-nguyen",
      "w-okafor",
      "w-kim",
      "w-silva",
      "w-petrov",
    ],
    attended: [],
  },
  {
    id: "tb3",
    projectId: "p-quarry",
    topic: "Electrical safety",
    date: addDays(-6),
    presenter: "Dana Whitfield",
    notes: "Leads, RCDs and isolation before work.",
    expected: ["w-becker", "w-reyes"],
    attended: ["w-becker", "w-reyes"],
  },
];

export const seedInspections: Inspection[] = [
  {
    id: "in1",
    projectId: "p-marsh",
    title: "Daily site walk",
    kind: "Daily site walk",
    date: T,
    inspector: "Sam Kowalski",
    status: "In progress",
    items: INSPECTION_TEMPLATES["Daily site walk"].map((text, i) => ({
      id: `i${i}`,
      text,
      result: i < 4 ? "pass" : null,
      note: "",
    })),
  },
  {
    id: "in2",
    projectId: "p-marsh",
    title: "Scaffold inspection",
    kind: "Scaffold inspection",
    date: addDays(-1),
    inspector: "Ryan Dunn",
    status: "Complete",
    items: INSPECTION_TEMPLATES["Scaffold inspection"].map((text, i) => ({
      id: `i${i}`,
      text,
      result: i === 3 ? "fail" : "pass",
      note: i === 3 ? "Bay 4 ladder lashing loose, retied and re-checked." : "",
    })),
  },
  {
    id: "in3",
    projectId: "p-quarry",
    title: "Excavation",
    kind: "Excavation",
    date: addDays(-4),
    inspector: "Dana Whitfield",
    status: "Complete",
    items: INSPECTION_TEMPLATES["Excavation"].map((text, i) => ({
      id: `i${i}`,
      text,
      result: "pass",
      note: "",
    })),
  },
];

/** The dates a seeded incident reached each stage: the day it happened, then days after that. */
const stages = (offset: number, ...after: number[]): Incident["stepAt"] => {
  const names: IncidentStatus[] = [
    "Investigating",
    "Corrective actions",
    "Closed",
  ];
  const out: NonNullable<Incident["stepAt"]> = { Reported: addDays(offset) };
  after.forEach((n, i) => {
    out[names[i]] = addDays(offset + n);
  });
  return out;
};

const closedReview = (by: string, note: string): IncidentReview => ({
  note,
  shared: true,
  riskReviewed: true,
  by,
});

export const seedIncidents: Incident[] = [
  {
    id: "inc1",
    projectId: "p-marsh",
    type: "Near miss",
    title: "Formwork tie dropped from Level 3",
    date: T,
    time: "10:20",
    location: "Level 3, grid C4",
    reporter: "Ryan Dunn",
    people: "No one injured. Two workers on Level 2.",
    description:
      "A loose tie fell about 3 m and landed in the exclusion zone. No one was beneath it.",
    severity: "High",
    notifiable: false,
    status: "Investigating",
    cause: "",
    immediate:
      "Level 2 below the north edge cleared and barricaded. Ryan checked every remaining tie on the Level 3 deck.",
    potential: "High",
    investigator: "Sam Kowalski",
    witnesses: [
      {
        id: "wi1",
        name: "Ryan Dunn",
        statement:
          "I saw the tie come off as the sheet was lifted. It landed inside the exclusion zone and nobody was under it.",
      },
    ],
    stepAt: stages(0, 0),
  },
  {
    id: "inc2",
    projectId: "p-quarry",
    type: "Injury",
    outcome: "First aid",
    title: "Minor laceration, hand",
    date: addDays(-9),
    time: "14:05",
    location: "Stage 2 plant room",
    reporter: "Dana Whitfield",
    people: "Tom Becker",
    description:
      "Cut to the left hand on sheet metal edge. First aid applied on site.",
    severity: "Low",
    notifiable: false,
    status: "Closed",
    cause: "Unprotected sheet metal edge, gloves not worn.",
    immediate: "Dana cleaned and dressed the cut. Tom went back to work.",
    potential: "Low",
    injured: {
      name: "Tom Becker",
      employer: "Voltline Electrical",
      role: "Electrician",
      workerId: "w-becker",
      bodyPart: "Wrist or hand",
      nature: "Cut or laceration",
    },
    noWitnesses: true,
    causes: ["Plant or equipment", "Training or competence"],
    review: closedReview(
      "Dana Whitfield",
      "Edge deburred and cut-resistant gloves issued to the plant room crew.",
    ),
    stepAt: stages(-9, 0, 2, 4),
  },
  {
    id: "inc3",
    projectId: "p-marsh",
    type: "Hazard",
    title: "Damaged lead near Level 2 stairs",
    date: addDays(-3),
    time: "07:40",
    location: "Level 2 stair core",
    reporter: "Tran Nguyen",
    people: "",
    description:
      "Insulation cut on an extension lead across the stair landing.",
    severity: "Medium",
    notifiable: false,
    status: "Corrective actions",
    cause: "Lead run across a walkway and driven over by a trolley.",
    immediate: "Lead isolated and tagged out. Landing cleared.",
    potential: "Medium",
    causes: ["Housekeeping", "Site conditions"],
    stepAt: stages(-3, 0, 1),
  },
];

export const seedActions: Action[] = [
  {
    id: "a1",
    projectId: "p-marsh",
    title: "Install lanyards on all loose formwork ties",
    source: "Incident",
    sourceLabel: "Formwork tie dropped from Level 3",
    owner: "Ryan Dunn",
    due: addDays(2),
    status: "Open",
    control: "Engineering",
  },
  {
    id: "a2",
    projectId: "p-marsh",
    title: "Replace damaged lead and add cable ramps on stairs",
    source: "Incident",
    sourceLabel: "Damaged lead near Level 2 stairs",
    owner: "Tran Nguyen",
    due: addDays(-2),
    status: "Open",
    control: "Engineering",
  },
  {
    id: "a3",
    projectId: "p-marsh",
    title: "Re-tag scaffold bay 4 after ladder lashing repair",
    source: "Inspection",
    sourceLabel: "Scaffold inspection",
    owner: "Carlos Silva",
    due: addDays(1),
    status: "Done",
  },
  {
    id: "a4",
    projectId: "p-quarry",
    title: "Supply cut-resistant gloves to plant room crew",
    source: "Incident",
    sourceLabel: "Minor laceration, hand",
    owner: "Dana Whitfield",
    due: addDays(-6),
    status: "Done",
    control: "PPE",
  },
  {
    id: "a5",
    projectId: "p-harbour",
    title: "Obtain asbestos survey before strip-out starts",
    source: "Risk",
    sourceLabel: "Asbestos in ceiling space",
    owner: "Sam Kowalski",
    due: addDays(3),
    status: "Open",
  },
];

/** A finished corrective action from a closed incident. */
const doneAction = (
  id: string,
  projectId: string,
  title: string,
  label: string,
  owner: string,
  due: number,
  control: ControlLevel,
): Action => ({
  id,
  projectId,
  title,
  source: "Incident",
  sourceLabel: label,
  owner,
  due: addDays(due),
  status: "Done",
  control,
});

seedActions.push(
  doneAction("a6", "p-quarry", "Replace the loose sole board and check every ladder base", "Sprained ankle stepping off scaffold", "Dana Whitfield", -38, "Engineering"),
  doneAction("a7", "p-marsh", "Re-batter and shore the lift pit to the engineer's design", "Lift pit edge collapsed during excavation", "Sam Kowalski", -68, "Engineering"),
  doneAction("a8", "p-marsh", "Keep spoil at least 2 m back from every excavation edge", "Lift pit edge collapsed during excavation", "Ryan Dunn", -67, "Isolate"),
  doneAction("a9", "p-marsh", "Inspect shoring after rain before anyone enters", "Lift pit edge collapsed during excavation", "Sam Kowalski", -60, "Administrative"),
  doneAction("a10", "p-quarry", "Repair the reversing alarm and add it to the daily pre-start", "Forklift reversed towards a pedestrian", "Dana Whitfield", -24, "Engineering"),
  doneAction("a11", "p-quarry", "Fence a separate pedestrian walkway across the rear yard", "Forklift reversed towards a pedestrian", "Dana Whitfield", -20, "Isolate"),
  doneAction("a12", "p-marsh", "Fit mesh screens to the Level 2 slab edge", "Plywood sheet blown off the Level 2 slab edge", "Michael Okafor", -52, "Engineering"),
  doneAction("a13", "p-marsh", "Add a wind check to the daily pre-start", "Plywood sheet blown off the Level 2 slab edge", "Sam Kowalski", -50, "Administrative"),
  doneAction("a14", "p-marsh", "Fit a pinned, removable rail to the stair void", "Stair void edge protection missing, Level 1", "Tran Nguyen", -13, "Engineering"),
  doneAction("a15", "p-marsh", "Add edge protection to the end of shift walk", "Stair void edge protection missing, Level 1", "Ryan Dunn", -12, "Administrative"),
  doneAction("a16", "p-quarry", "Mark and flag every pit and service before digging", "Excavator bucket struck a stormwater pit", "Dana Whitfield", -30, "Administrative"),
  doneAction("a17", "p-quarry", "Use a spotter for excavator work near pits", "Excavator bucket struck a stormwater pit", "Dana Whitfield", -29, "Administrative"),
  doneAction("a18", "p-marsh", "Replace the generator fuel lines and fit a bund tray", "Diesel leak from the site generator", "Ryan Dunn", -82, "Engineering"),
  doneAction("a19", "p-marsh", "Add hoses to the weekly plant inspection", "Diesel leak from the site generator", "Sam Kowalski", -80, "Administrative"),
  doneAction("a20", "p-marsh", "Add skin protection and wash-down to the pour SWMS", "Chemical burns to forearms from wet cement", "Ryan Dunn", -58, "Administrative"),
  doneAction("a21", "p-marsh", "Supply long cuff waterproof gloves and pH neutral wash at every pour", "Chemical burns to forearms from wet cement", "Ryan Dunn", -56, "PPE"),
  doneAction("a22", "p-marsh", "Check landing gates at the pre-start", "Hoisted pallet clipped the Level 3 slab edge", "Michael Okafor", -9, "Administrative"),
  doneAction("a23", "p-marsh", "Chain the end hose at every pour", "Concrete pump end hose kicked sideways", "Ryan Dunn", -98, "Engineering"),
  doneAction("a24", "p-marsh", "Agree hand signals at the pre-pour briefing", "Concrete pump end hose kicked sideways", "Sam Kowalski", -97, "Administrative"),
  doneAction("a25", "p-quarry", "Replace the temporary board with a lockable enclosure", "Switchboard open with live terminals in the plant room", "Tom Becker", -112, "Engineering"),
  doneAction("a26", "p-quarry", "Make a cover-on check part of every test", "Switchboard open with live terminals in the plant room", "Dana Whitfield", -111, "Administrative"),
);

export const seedAudit: AuditEvent[] = [
  {
    id: "e1",
    day: "Today",
    t: "10:31",
    who: "SK",
    name: "Sam Kowalski",
    act: "moved the formwork tie near miss to Investigating",
    from: "Reported",
    to: "Investigating",
    area: "Incidents",
    projectId: "p-marsh",
  },
  {
    id: "e2",
    day: "Today",
    t: "10:20",
    who: "RD",
    name: "Ryan Dunn",
    act: "reported a near miss on Level 3",
    from: "No report",
    to: "Reported",
    area: "Incidents",
    projectId: "p-marsh",
  },
  {
    id: "e3",
    day: "Today",
    t: "07:05",
    who: "RD",
    name: "Ryan Dunn",
    act: "signed the scaffold alteration SWMS",
    from: "Unsigned",
    to: "Signed",
    area: "SWMS",
    projectId: "p-marsh",
  },
  {
    id: "e4",
    day: "Yesterday",
    t: "16:12",
    who: "DW",
    name: "Dana Whitfield",
    act: "approved Voltline Electrical for 8 Quarry Rd",
    from: "Pending",
    to: "Approved",
    area: "People",
    projectId: "p-quarry",
  },
];

export const seedMembers: Member[] = [
  {
    id: "m1",
    name: "Dana Whitfield",
    email: "dana@example.com",
    role: "Owner",
    status: "Active",
    lastActive: "Today",
  },
  {
    id: "m2",
    name: "Sam Kowalski",
    email: "sam@example.com",
    role: "Admin",
    status: "Active",
    lastActive: "Today",
  },
  {
    id: "m3",
    name: "Ryan Dunn",
    email: "ryan@example.com",
    role: "Site manager",
    status: "Active",
    lastActive: "Today",
  },
  {
    id: "m4",
    name: "Priya Shah",
    email: "priya@example.com",
    role: "Inspector",
    status: "Invited",
    lastActive: "Never",
  },
];

export const seedSettings: Settings = {
  company: {
    name: "Northgate Builders",
    abn: "12 345 678 901",
    email: "safety@example.com",
    phone: "02 5550 0142",
  },
  plan: "Medium",
  card: { brand: "Visa", last4: "4242", exp: "08/28", name: "Northgate Builders" },
  notify: { tickets: true, insurances: true, actions: true, incidents: true },
  warnDays: 30,
};

/* ---------- seeds for the newer modules ---------- */

seedIncidents.push(
  {
    id: "inc4",
    projectId: "p-quarry",
    type: "Injury",
    title: "Sprained ankle stepping off scaffold",
    date: addDays(-41),
    time: "11:15",
    location: "Stage 2, south scaffold",
    reporter: "Dana Whitfield",
    people: "Ana Reyes",
    description:
      "Ana missed the last rung stepping off the scaffold and rolled an ankle. Medical treatment was given and she took two days off work.",
    severity: "Medium",
    notifiable: false,
    status: "Closed",
    cause: "Loose sole board at the base of the access ladder.",
    lostTime: true,
    immediate: "Ice and rest on site, then Dana drove Ana to the medical centre.",
    potential: "Medium",
    injured: {
      name: "Ana Reyes",
      employer: "Northgate Builders",
      role: "Site engineer",
      workerId: "w-reyes",
      bodyPart: "Ankle or foot",
      nature: "Sprain or strain",
    },
    outcome: "Lost time",
    daysLost: 2,
    insurer: { date: addDays(-39), claim: "WC-2291", by: "Dana Whitfield" },
    investigator: "Dana Whitfield",
    witnesses: [
      {
        id: "wi2",
        name: "Tom Becker",
        statement:
          "Ana was carrying a roll of cable. The bottom board moved under her as she stepped off.",
      },
    ],
    causes: ["Plant or equipment", "Site conditions"],
    review: closedReview(
      "Dana Whitfield",
      "Sole boards on every scaffold ladder checked and the weekly scaffold inspection now covers them.",
    ),
    stepAt: stages(-41, 1, 6, 12),
  },
  {
    id: "inc5",
    projectId: "p-marsh",
    type: "Dangerous incident",
    title: "Lift pit edge collapsed during excavation",
    date: addDays(-72),
    time: "08:50",
    location: "Basement, lift pit",
    reporter: "Ryan Dunn",
    people: "Two workers in the pit",
    description:
      "A 1.5 m section of the unsupported pit edge slumped into the lift pit while two workers were setting out. Both climbed out before a second slump. No one was hurt.",
    severity: "High",
    notifiable: true,
    status: "Closed",
    cause:
      "Spoil was stockpiled on the pit edge, adding load. The shoring plan was not followed on the south side after a wet week.",
    immediate:
      "Everyone out of the pit and the area barricaded. Regulator notified. The pit was left undisturbed until it was released.",
    potential: "Extreme",
    basis: ["d-excavation"],
    notice: {
      date: addDays(-72),
      time: "09:25",
      method: "Phone",
      reference: "REF-48210",
      by: "Sam Kowalski",
      written: true,
    },
    preserved: true,
    investigator: "Sam Kowalski",
    witnesses: [
      {
        id: "wi3",
        name: "Jae Kim",
        statement:
          "We heard the edge crack, looked up and climbed the ladder. The second slump came about a minute later.",
      },
      {
        id: "wi4",
        name: "Ryan Dunn",
        statement:
          "The spoil heap was about two metres back from the edge, then a loader moved it closer on Friday.",
      },
    ],
    causes: ["Planning or design", "Supervision", "Site conditions"],
    review: closedReview(
      "Sam Kowalski",
      "The excavation was re-battered and shored to the engineer's design. Spoil is now kept at least two metres back and the shoring is checked after rain.",
    ),
    stepAt: stages(-72, 1, 5, 21),
  },
  {
    id: "inc6",
    projectId: "p-quarry",
    type: "Near miss",
    title: "Forklift reversed towards a pedestrian",
    date: addDays(-26),
    time: "13:10",
    location: "Rear yard",
    reporter: "Ana Reyes",
    people: "Tom Becker on foot, the forklift driver",
    description:
      "A forklift reversing with a load of conduit stopped about a metre from an electrician crossing the rear yard. The reversing alarm did not sound.",
    severity: "High",
    notifiable: false,
    status: "Closed",
    cause:
      "The reversing alarm had failed and the pedestrian route crossed the forklift path with no spotter.",
    immediate:
      "Forklift taken out of service until the alarm was fixed. Everyone in the yard told about the new walking route.",
    potential: "Extreme",
    investigator: "Dana Whitfield",
    witnesses: [
      {
        id: "wi5",
        name: "Tom Becker",
        statement:
          "I was crossing to the site office and only saw it when the driver braked.",
      },
    ],
    causes: ["Plant or equipment", "Planning or design"],
    review: closedReview(
      "Dana Whitfield",
      "Alarm repaired and added to the daily pre-start. A fenced walkway now crosses the rear yard.",
    ),
    stepAt: stages(-26, 1, 3, 9),
  },
  {
    id: "inc7",
    projectId: "p-marsh",
    type: "Near miss",
    title: "Plywood sheet blown off the Level 2 slab edge",
    date: addDays(-58),
    time: "15:40",
    location: "Level 2 slab edge",
    reporter: "Michael Okafor",
    people: "No one below",
    description:
      "A strong gust lifted an unsecured plywood sheet over the slab edge. It landed in the street frontage exclusion zone.",
    severity: "High",
    notifiable: false,
    status: "Closed",
    cause:
      "Sheets were stacked at the slab edge without strapping while a wind warning was in force.",
    immediate:
      "Frontage checked and every loose sheet removed from the slab before work carried on.",
    potential: "High",
    investigator: "Sam Kowalski",
    witnesses: [
      {
        id: "wi6",
        name: "Michael Okafor",
        statement: "I saw it lift and go over. Nobody was walking past at the time.",
      },
    ],
    causes: ["Task or method", "Planning or design"],
    review: closedReview(
      "Sam Kowalski",
      "Sheet materials are stored away from the edge and strapped. A wind check is now part of the daily pre-start.",
    ),
    stepAt: stages(-58, 1, 3, 8),
  },
  {
    id: "inc8",
    projectId: "p-marsh",
    type: "Hazard",
    title: "Stair void edge protection missing, Level 1",
    date: addDays(-17),
    time: "06:55",
    location: "Level 1 stair void",
    reporter: "Tran Nguyen",
    people: "",
    description:
      "The handrail had been removed for a delivery and not put back. It was noticed at the start of shift.",
    severity: "High",
    notifiable: false,
    status: "Closed",
    cause:
      "The rail was taken off for a materials delivery and no one was told to put it back.",
    immediate: "Void barricaded and the handrail refitted before work started.",
    potential: "High",
    investigator: "Sam Kowalski",
    noWitnesses: true,
    causes: ["Communication", "Supervision"],
    review: closedReview(
      "Sam Kowalski",
      "A pinned removable rail is now fitted and the end of shift walk covers edge protection.",
    ),
    stepAt: stages(-17, 0, 2, 6),
  },
  {
    id: "inc9",
    projectId: "p-quarry",
    type: "Property damage",
    title: "Excavator bucket struck a stormwater pit",
    date: addDays(-33),
    time: "10:25",
    location: "Rear yard",
    reporter: "Dana Whitfield",
    people: "Excavator operator",
    description:
      "The bucket clipped the lid of an unmarked stormwater pit while slewing. The lid cracked and no services were hit.",
    severity: "Medium",
    notifiable: false,
    status: "Closed",
    cause: "The pit was not marked and the operator had no spotter.",
    immediate: "Excavator shut down and the pit checked for damage.",
    potential: "Medium",
    affected:
      "Concrete stormwater pit lid cracked. No services damaged. About a day to repair.",
    witnesses: [
      {
        id: "wi7",
        name: "Dana Whitfield",
        statement: "I saw the bucket clip the lid as the operator slewed left.",
      },
    ],
    causes: ["Planning or design", "Communication"],
    review: closedReview(
      "Dana Whitfield",
      "Pits and services are now marked and flagged before any digging and a spotter works with the excavator.",
    ),
    stepAt: stages(-33, 1, 4, 10),
  },
  {
    id: "inc10",
    projectId: "p-marsh",
    type: "Environmental incident",
    title: "Diesel leak from the site generator",
    date: addDays(-88),
    time: "07:15",
    location: "Laydown area",
    reporter: "Ryan Dunn",
    people: "",
    description:
      "A fuel line on the site generator split and leaked about 20 L of diesel onto the laydown gravel before it was noticed.",
    severity: "Medium",
    notifiable: false,
    status: "Closed",
    cause:
      "The fuel line was worn and was not covered by the weekly plant inspection.",
    immediate:
      "Generator shut down, spill kit used and the nearest stormwater drain covered.",
    potential: "Medium",
    affected:
      "About 20 L of diesel on gravel. Contained before reaching the drain. Contaminated gravel removed by a licensed carrier.",
    witnesses: [
      {
        id: "wi8",
        name: "Ryan Dunn",
        statement: "I smelled it first, then found the pool under the generator.",
      },
    ],
    causes: ["Plant or equipment", "Task or method"],
    review: closedReview(
      "Ryan Dunn",
      "Fuel lines replaced and a bund tray fitted. Hoses are now part of the weekly plant inspection.",
    ),
    stepAt: stages(-88, 1, 3, 9),
  },
  {
    id: "inc11",
    projectId: "p-marsh",
    type: "Illness",
    title: "Chemical burns to forearms from wet cement",
    date: addDays(-64),
    time: "16:00",
    location: "Level 2 slab",
    reporter: "Ryan Dunn",
    people: "Jess Hartley",
    description:
      "Jess developed a rash and chemical burns on both forearms after working on a wet pour with sleeves rolled up.",
    severity: "Medium",
    notifiable: false,
    status: "Closed",
    cause:
      "Wet cement is alkaline. Long sleeves and waterproof gloves were not required for the pour and the SWMS did not mention skin contact.",
    immediate: "Washed with clean water, then Jess was sent to a doctor.",
    potential: "Medium",
    injured: {
      name: "Jess Hartley",
      employer: "Ridgeline Concrete",
      role: "Formwork carpenter",
      workerId: "w-hartley",
      bodyPart: "Arm or elbow",
      nature: "Skin condition",
    },
    insurer: { date: addDays(-63), claim: "WC-2144", by: "Ryan Dunn" },
    witnesses: [
      {
        id: "wi9",
        name: "Ryan Dunn",
        statement:
          "Jess had been on the pour since 11 am with the sleeves pushed up.",
      },
    ],
    causes: ["Task or method", "Training or competence"],
    review: closedReview(
      "Ryan Dunn",
      "The pour SWMS now covers skin protection and wash-down, with long cuff gloves and a pH neutral wash at every pour.",
    ),
    stepAt: stages(-64, 1, 4, 14),
  },
  {
    id: "inc13",
    projectId: "p-marsh",
    type: "Injury",
    title: "Finger crushed between formwork panel and prop",
    date: addDays(-1),
    time: "11:40",
    location: "Level 2 slab",
    reporter: "Ryan Dunn",
    people: "Two carpenters nearby",
    description:
      "Lena's left index finger was caught between a formwork panel and a prop while the panel was being repositioned.",
    severity: "Medium",
    notifiable: null,
    status: "Reported",
    cause: "",
    immediate:
      "First aid on site, then Ryan took Lena to the medical centre. The X-ray showed no fracture.",
    potential: "Medium",
    injured: {
      name: "Lena Petrov",
      employer: "Ridgeline Concrete",
      role: "Labourer",
      workerId: "w-petrov",
      bodyPart: "Finger",
      nature: "Bruise or crush",
    },
    outcome: "Medical treatment",
    stepAt: stages(-1),
  },
  {
    id: "inc14",
    projectId: "p-marsh",
    type: "Near miss",
    title: "Hoisted pallet clipped the Level 3 slab edge",
    date: addDays(-12),
    time: "14:25",
    location: "Level 3, grid B2",
    reporter: "Michael Okafor",
    people: "",
    description:
      "A pallet of blocks swung into the edge of the Level 3 slab as the hoist landed it. Nothing fell.",
    severity: "Medium",
    notifiable: false,
    status: "Closed",
    cause:
      "The landing gate was left open and the operator misjudged the swing in the wind.",
    immediate: "Landing area checked and the hoist operator spoken to.",
    potential: "Medium",
    causes: ["Task or method", "Communication"],
    review: closedReview(
      "Sam Kowalski",
      "Landing gates are checked at the pre-start and loads are tagged in wind.",
    ),
    stepAt: stages(-12, 0, 1, 4),
  },
  {
    id: "inc16",
    projectId: "p-marsh",
    type: "Near miss",
    title: "Concrete pump end hose kicked sideways",
    date: addDays(-104),
    time: "10:05",
    location: "Level 1 slab",
    reporter: "Ryan Dunn",
    people: "No one struck",
    description:
      "The end hose of the concrete pump kicked sideways when a blockage cleared and swung through the pour area. No one was struck.",
    severity: "High",
    notifiable: false,
    status: "Closed",
    cause:
      "The end hose was not restrained, and the boom operator and hose hand had not agreed on signals.",
    immediate:
      "Pumping stopped and the pour area cleared before restarting with the hose restrained.",
    potential: "Extreme",
    investigator: "Sam Kowalski",
    witnesses: [
      {
        id: "wi10",
        name: "Jae Kim",
        statement:
          "The hose went about two metres across the slab. I was standing just outside the swing.",
      },
    ],
    causes: ["Task or method", "Communication", "Training or competence"],
    review: closedReview(
      "Sam Kowalski",
      "End hoses are chained at every pour and signals are agreed at the pre-pour briefing.",
    ),
    stepAt: stages(-104, 1, 3, 11),
  },
  {
    id: "inc17",
    projectId: "p-quarry",
    type: "Hazard",
    title: "Switchboard open with live terminals in the plant room",
    date: addDays(-118),
    time: "09:15",
    location: "Plant room",
    reporter: "Tom Becker",
    people: "",
    description:
      "The cover was off a temporary distribution board with the terminals live and within reach.",
    severity: "High",
    notifiable: false,
    status: "Closed",
    cause:
      "The cover was removed for testing and not refitted before the crew left.",
    immediate: "Board isolated and tagged out. Cover refitted by the electrician.",
    potential: "Extreme",
    investigator: "Dana Whitfield",
    noWitnesses: true,
    causes: ["Task or method", "Supervision"],
    review: closedReview(
      "Dana Whitfield",
      "The board was replaced with a lockable enclosure and a cover-on check follows every test.",
    ),
    stepAt: stages(-118, 0, 2, 7),
  },
  {
    id: "inc18",
    projectId: "p-quarry",
    type: "Plant or equipment incident",
    title: "Telehandler hydraulic hose burst under load",
    date: addDays(-41),
    time: "13:20",
    location: "Rear yard",
    reporter: "Dana Whitfield",
    people: "Telehandler operator",
    description:
      "The boom hydraulic hose split while a pallet of blocks was lifted. The boom dropped about half a metre before it was held by the check valve. No one was under the load.",
    severity: "Medium",
    notifiable: false,
    status: "Closed",
    cause:
      "The hose was past its service life and was not on the plant service schedule.",
    immediate:
      "Load lowered, telehandler shut down, tagged out and the area barricaded.",
    potential: "High",
    investigator: "Dana Whitfield",
    plantId: "pl6",
    affected:
      "The boom hose failed and about 3 L of hydraulic oil spilled on hardstand. The machine was off hire for two days.",
    witnesses: [
      {
        id: "wi11",
        name: "Dana Whitfield",
        statement:
          "I heard the hose go, then saw the boom settle. The operator kept the load low and nobody was close.",
      },
    ],
    causes: ["Plant or equipment", "Planning or design"],
    review: closedReview(
      "Dana Whitfield",
      "All hydraulic hoses are on the plant service schedule with a replacement date, and the pre-start check now includes the hoses.",
    ),
    stepAt: stages(-41, 0, 2, 9),
  },
  {
    id: "inc19",
    projectId: "p-marsh",
    type: "External damage",
    title: "Crane sling dragged along the neighbour's fence",
    date: addDays(-5),
    time: "08:50",
    location: "West boundary",
    reporter: "Ryan Dunn",
    people: "Dogger and crane operator",
    description:
      "A sling on a lifted bundle of reo caught the neighbouring property's timber fence while the crane slewed. Two palings were broken.",
    severity: "Low",
    notifiable: false,
    status: "Investigating",
    cause: "",
    immediate:
      "Lift stopped, the sling freed and the neighbour told. Photos taken of the damage.",
    potential: "Medium",
    affected:
      "Two timber palings of the neighbour at 16 Marsh Avenue, west boundary fence. About one day to repair.",
    stepAt: stages(-5, 1),
  },
);

seedTalks.push(
  {
    id: "mt1",
    projectId: "p-marsh",
    kind: "WHS committee",
    topic: "Monthly WHS committee meeting",
    date: addDays(4),
    presenter: "Dana Whitfield",
    notes: "",
    expected: ["w-dunn", "w-nguyen", "w-okafor"],
    attended: [],
  },
  {
    id: "mt2",
    projectId: "p-marsh",
    kind: "Pre-start meeting",
    topic: "Level 3 pre-start",
    date: addDays(-1),
    presenter: "Ryan Dunn",
    notes: "Crane lift sequence, exclusion zones and deliveries.",
    expected: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-silva"],
    attended: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-silva"],
  },
);

const checks = (kind: PermitKind, done: (i: number) => boolean) =>
  PERMIT_CHECKS[kind].map((text, i) => ({ id: `c${i}`, text, done: done(i) }));

export const seedPermits: Permit[] = [
  {
    id: "pm1",
    projectId: "p-marsh",
    kind: "Hot work",
    title: "Cutting starter bars, Level 3 east",
    location: "Level 3, east slab edge",
    requestedBy: "Ryan Dunn",
    issuedTo: "Jae Kim",
    from: addDays(0),
    until: addDays(0),
    status: "Approved",
    approver: "Sam Kowalski",
    checks: checks("Hot work", () => true),
  },
  {
    id: "pm2",
    projectId: "p-marsh",
    kind: "Crane lift",
    title: "Lift of Level 4 formwork table",
    location: "Street frontage",
    swmsId: "sw-formwork",
    requestedBy: "Ryan Dunn",
    issuedTo: "Tran Nguyen",
    from: addDays(1),
    until: addDays(1),
    status: "Requested",
    approver: "",
    checks: checks("Crane lift", (i) => i < 2),
  },
  {
    id: "pm3",
    projectId: "p-quarry",
    kind: "Excavation",
    title: "Stormwater trench, grid B to D",
    location: "Rear yard",
    requestedBy: "Dana Whitfield",
    issuedTo: "Ana Reyes",
    from: addDays(-6),
    until: addDays(-2),
    status: "Approved",
    approver: "Dana Whitfield",
    checks: checks("Excavation", () => true),
  },
  {
    id: "pm4",
    projectId: "p-marsh",
    kind: "Electrical isolation",
    title: "Isolate temporary DB for relocation",
    location: "Level 1 plant room",
    requestedBy: "Ryan Dunn",
    issuedTo: "Tom Becker",
    from: addDays(-12),
    until: addDays(-12),
    status: "Closed",
    approver: "Sam Kowalski",
    checks: checks("Electrical isolation", () => true),
  },
];

export const seedPlant: Plant[] = [
  {
    id: "pl1",
    projectId: "p-marsh",
    name: "Tower crane TC-1",
    kind: "Crane",
    serial: "LIEB-2290",
    owner: "Hired, Skyline Cranes",
    lastService: addDays(-40),
    nextService: addDays(50),
    tagDue: null,
    lastPrestart: T,
    status: "In service",
    defect: "",
  },
  {
    id: "pl2",
    projectId: "p-marsh",
    name: "Scissor lift SL-3",
    kind: "EWP",
    serial: "JLG-88231",
    owner: "Owned",
    lastService: addDays(-100),
    nextService: addDays(-10),
    tagDue: addDays(40),
    lastPrestart: addDays(-1),
    status: "In service",
    defect: "",
  },
  {
    id: "pl3",
    projectId: "p-marsh",
    name: "Concrete pump P-2",
    kind: "Pump",
    serial: "PUT-4410",
    owner: "Ridgeline Concrete",
    lastService: addDays(-20),
    nextService: addDays(70),
    tagDue: addDays(-4),
    lastPrestart: T,
    status: "Out of service",
    defect: "Hydraulic leak at the boom cylinder. Tagged out until repaired.",
  },
  {
    id: "pl4",
    projectId: "p-quarry",
    name: "Excavator EX-1 (5 t)",
    kind: "Excavator",
    serial: "CAT-30512",
    owner: "Owned",
    lastService: addDays(-60),
    nextService: addDays(30),
    tagDue: null,
    lastPrestart: T,
    status: "In service",
    defect: "",
  },
  {
    id: "pl5",
    projectId: "p-quarry",
    name: "Power tools and leads, site box",
    kind: "Electrical",
    serial: "Batch 22",
    owner: "Owned",
    lastService: addDays(-90),
    nextService: addDays(90),
    tagDue: addDays(12),
    lastPrestart: null,
    status: "In service",
    defect: "",
  },
  {
    id: "pl6",
    projectId: "p-quarry",
    name: "Telehandler TH-1",
    kind: "Telehandler",
    serial: "MAN-61804",
    owner: "Owned",
    lastService: addDays(-35),
    nextService: addDays(55),
    tagDue: null,
    lastPrestart: T,
    status: "In service",
    defect: "",
  },
  {
    id: "pl-boom",
    projectId: "p-quarry",
    name: "Boom lift BL-9",
    kind: "Boom-type EWP",
    typeKey: "boom-ewp",
    serial: "GENIE-70412",
    owner: "Apex Scaffolding",
    ownerId: "s-apex",
    flags: { roadRegistered: false, electrical: false, peopleLifting: false },
    operatorMode: "labour-hire",
    meter: { kind: "hours", reading: 1840, readAt: T },
    serviceReading: { last: 1800, next: 2050 },
    maintenance: {
      last: addDays(-20),
      next: addDays(70),
      lastReading: 1820,
      nextReading: 1950,
    },
    photo: [],
    lastService: addDays(-30),
    nextService: addDays(60),
    tagDue: null,
    lastPrestart: null,
    status: "Off site",
    defect: "",
    onboarding: {
      status: "Submitted",
      ownerId: "s-apex",
      submittedAt: `${T} 06:40`,
      submittedBy: "Luca Romano",
      operator: "Labour hire operators",
      onSiteFrom: addDays(1),
      docs: [
        { id: "d1", key: "manual", kind: "Manufacturer's instructions", expires: null, verified: false },
        { id: "d2", key: "logbook", kind: "Logbook evidence (recent entries)", expires: null, verified: false },
        { id: "d3", key: "ra", kind: "Plant risk assessment", expires: null, verified: false },
        { id: "d4", key: "designReg", kind: "Design registration", expires: null, verified: false },
      ],
      inspection: newPlantChecks("boom-ewp"),
    },
  },
];

export const seedChemicals: Chemical[] = [
  {
    id: "ch1",
    projectId: "p-marsh",
    name: "Concrete curing compound",
    supplier: "Sika",
    hazard: "Flammable liquid, category 3",
    quantity: "4 x 20 L",
    location: "Level 1 chemical cabinet",
    hasSds: true,
    sdsDate: addDays(-600),
    controls:
      "Stored in a bunded cabinet, no ignition sources, spill kit adjacent.",
    dg: {
      dg: true,
      dgClass: "3",
      unNumber: "1993",
      packingGroup: "III",
      shippingName: "FLAMMABLE LIQUID, N.O.S.",
      signal: "Warning",
      hStatements: "H226, H336",
      silica: noSilica(),
    },
    status: "In use",
  },
  {
    id: "ch2",
    projectId: "p-marsh",
    name: "Form release oil",
    supplier: "Fosroc",
    hazard: "Skin irritant",
    quantity: "2 x 200 L",
    location: "Laydown area",
    hasSds: false,
    sdsDate: null,
    controls: "Gloves and eye protection when handling.",
    dg: {
      dg: false,
      dgClass: "",
      unNumber: "",
      packingGroup: "",
      shippingName: "",
      signal: "Warning",
      hStatements: "H315",
      silica: noSilica(),
    },
    status: "In use",
  },
  {
    id: "ch3",
    projectId: "p-quarry",
    name: "Acetylene and oxygen cylinders",
    supplier: "BOC",
    hazard: "Compressed gas, flammable",
    quantity: "4 x 50 L",
    location: "Gas cage, plant room",
    hasSds: true,
    sdsDate: addDays(-1900),
    controls: "Secured upright in the gas cage, flashback arrestors fitted.",
    dg: {
      dg: true,
      dgClass: "2.1",
      unNumber: "1001",
      packingGroup: "",
      shippingName: "ACETYLENE, DISSOLVED",
      signal: "Danger",
      hStatements: "H220, H280",
      silica: noSilica(),
    },
    status: "In use",
  },
  {
    id: "ch4",
    projectId: "p-harbour",
    name: "Asbestos sealant",
    supplier: "Licensed removalist",
    hazard: "Asbestos-containing material",
    quantity: "Nil on site",
    location: "N/A",
    hasSds: true,
    sdsDate: addDays(-120),
    controls: "Only the licensed removalist handles this product.",
    dg: {
      dg: false,
      dgClass: "",
      unNumber: "",
      packingGroup: "",
      shippingName: "",
      signal: "Danger",
      hStatements: "H350",
      silica: noSilica(),
    },
    status: "Removed",
  },
  {
    id: "ch5",
    projectId: "p-marsh",
    name: "Bagged cement and sand mix",
    supplier: "Boral",
    hazard: "Skin irritant",
    quantity: "40 x 20 kg",
    location: "Laydown area, covered pallet",
    hasSds: true,
    sdsDate: addDays(-300),
    controls:
      "Wet cutting or on-tool extraction for any cutting or grinding, P2 respirator when mixing, gloves and eye protection.",
    dg: {
      dg: false,
      dgClass: "",
      unNumber: "",
      packingGroup: "",
      shippingName: "",
      signal: "Danger",
      hStatements: "H315, H317, H318, H335",
      silica: {
        contains: true,
        percent: "10 to 30%",
        engineeredStone: false,
        work: "Mixing, and cutting or grinding cured mortar",
      },
    },
    status: "In use",
  },
];

export const seedDrills: Drill[] = [
  {
    id: "dr1",
    projectId: "p-marsh",
    kind: "Evacuation drill",
    date: addDays(-75),
    by: "Sam Kowalski",
    notes:
      "All 41 workers mustered in 4 minutes. The Level 3 stair needed a clearer sign.",
    nextDue: addDays(15),
  },
  {
    id: "dr2",
    projectId: "p-marsh",
    kind: "First aid kit check",
    date: addDays(-20),
    by: "Ryan Dunn",
    notes: "Restocked burn gel and eyewash.",
    nextDue: addDays(70),
  },
  {
    id: "dr3",
    projectId: "p-quarry",
    kind: "Evacuation drill",
    date: addDays(-130),
    by: "Dana Whitfield",
    notes: "Muster point moved after the stage 2 hoarding went up.",
    nextDue: addDays(-40),
  },
];

/** The last few weeks of gate activity, newest first, so timesheets have something to add up. */
function pastGateLog(): GateEvent[] {
  const crew: [string, string][] = [["w-dunn", "p-marsh"], ["w-nguyen", "p-marsh"], ["w-okafor", "p-marsh"], ["w-kim", "p-marsh"], ["w-silva", "p-marsh"], ["w-becker", "p-quarry"], ["w-reyes", "p-quarry"]];
  const out: GateEvent[] = [];
  for (let d = -1; d >= -21; d--) {
    const iso = addDays(d);
    const dow = new Date(`${iso}T00:00:00`).getDay();
    if (dow === 0 || dow === 6) continue;
    crew.forEach(([workerId, projectId], i) => {
      if ((i + d) % 7 === 0) return; // a day off
      const on = 390 + ((i * 7 + d * 3 + 100) % 40);
      const off = 900 + ((i * 13 + d * 5 + 200) % 70);
      const hm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      out.push({ id: `gh-${d}-${i}-off`, projectId, workerId, kind: "off", at: `${iso} ${hm(off)}` });
      out.push({ id: `gh-${d}-${i}-on`, projectId, workerId, kind: "on", at: `${iso} ${hm(on)}` });
    });
  }
  return out;
}

/** Today's gate activity for the workers already on site in the seed data. */
export const seedGateLog: GateEvent[] = [
  { id: "g1", projectId: "p-marsh", workerId: "w-dunn", kind: "on", at: `${T} 06:32` },
  { id: "g2", projectId: "p-marsh", workerId: "w-nguyen", kind: "on", at: `${T} 06:41` },
  { id: "g3", projectId: "p-marsh", workerId: "w-okafor", kind: "on", at: `${T} 06:58` },
  { id: "g4", projectId: "p-marsh", workerId: "w-kim", kind: "on", at: `${T} 07:04` },
  { id: "g5", projectId: "p-marsh", workerId: "w-silva", kind: "on", at: `${T} 07:12` },
  { id: "g6", projectId: "p-quarry", workerId: "w-becker", kind: "on", at: `${T} 06:50` },
  { id: "g7", projectId: "p-quarry", workerId: "w-reyes", kind: "on", at: `${T} 07:20` },
  ...pastGateLog(),
];

/** A subcontractor request waiting for the builder to approve. */
export const seedSiteRequests: SiteRequest[] = [
  {
    id: "sr1",
    projectId: "p-marsh",
    workerId: "w-hartley",
    subId: "s-ridge",
    requestedAt: `${T} 07:05`,
    status: "Pending",
  },
];

/** Voltline Electrical has finished its onboarding for the harbour job and is waiting for approval. */
export const seedSiteOnboardings: SiteOnboarding[] = [
  {
    id: "so-volt-harbour",
    subId: "s-volt",
    projectId: "p-harbour",
    status: "Submitted",
    swms: [
      {
        id: "w1",
        title: "Electrical installation, testing and energising",
        files: [],
        verified: false,
      },
    ],
    chemicals: [
      {
        id: "c1",
        name: "PVC solvent cement",
        supplier: "Reece",
        hazard: "Flammable liquid",
        quantity: "2 x 500 mL",
        location: "Level 1 tool store",
        sdsDate: addDays(-400),
        dg: {
          dg: true,
          dgClass: "3",
          unNumber: "1133",
          packingGroup: "II",
          shippingName: "ADHESIVES, containing flammable liquid",
          signal: "Danger",
          hStatements: "H225, H319, H336",
          silica: noSilica(),
        },
        files: [],
        verified: false,
      },
    ],
    noChemicals: false,
    plantLater: true,
    startedAt: `${T} 06:10`,
    submittedAt: `${T} 06:55`,
    submittedBy: "Priya Nair",
  },
];

export const seedVisitors: Visitor[] = [
  {
    id: "v1",
    projectId: "p-marsh",
    name: "Karen Doyle",
    company: "Harlow Developments",
    purpose: "Client inspection",
    host: "Sam Kowalski",
    inAt: `${T} 09:30`,
    outAt: null,
    inducted: true,
  },
  {
    id: "v2",
    projectId: "p-marsh",
    name: "Imran Haddad",
    company: "City building certifier",
    purpose: "Mandatory inspection",
    host: "Sam Kowalski",
    inAt: `${addDays(-1)} 13:10`,
    outAt: `${addDays(-1)} 14:20`,
    inducted: true,
  },
  {
    id: "v3",
    projectId: "p-quarry",
    name: "Paul Wen",
    company: "Pitt Hydraulics",
    purpose: "Delivery",
    host: "Dana Whitfield",
    inAt: `${T} 07:50`,
    outAt: `${T} 08:05`,
    inducted: false,
  },
];

export const seedDocs: Doc[] = [
  {
    id: "dc1",
    projectId: "all",
    title: "WHS policy",
    category: "Policy",
    version: "3.0",
    owner: "Dana Whitfield",
    updated: addDays(-200),
    reviewDue: addDays(165),
    signed: seedWorkers.map((w) => w.id),
  },
  {
    id: "dc2",
    projectId: "all",
    title: "Drug and alcohol policy",
    category: "Policy",
    version: "2.1",
    owner: "Dana Whitfield",
    updated: addDays(-30),
    reviewDue: addDays(335),
    signed: ["w-dunn", "w-nguyen", "w-okafor", "w-becker"],
  },
  {
    id: "dc3",
    projectId: "all",
    title: "Incident reporting procedure",
    category: "Procedure",
    version: "1.4",
    owner: "Sam Kowalski",
    updated: addDays(-400),
    reviewDue: addDays(-35),
    signed: ["w-dunn", "w-nguyen", "w-kim", "w-silva"],
  },
  {
    id: "dc4",
    projectId: "all",
    title: "Manual handling procedure",
    category: "Procedure",
    version: "1.0",
    owner: "Sam Kowalski",
    updated: addDays(-90),
    reviewDue: addDays(275),
    signed: seedWorkers.slice(0, 5).map((w) => w.id),
  },
  {
    id: "dc5",
    projectId: "p-marsh",
    title: "Site WHS management plan, 14 Marsh Ave",
    category: "Plan",
    version: "2.0",
    owner: "Sam Kowalski",
    updated: addDays(-60),
    reviewDue: addDays(30),
    signed: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-silva"],
  },
  {
    id: "dc6",
    projectId: "p-marsh",
    title: "Emergency response plan, 14 Marsh Ave",
    category: "Plan",
    version: "1.2",
    owner: "Sam Kowalski",
    updated: addDays(-75),
    reviewDue: addDays(105),
    signed: ["w-dunn", "w-nguyen", "w-okafor"],
  },
  {
    id: "dc7",
    projectId: "p-harbour",
    title: "Asbestos management plan, Harbour St",
    category: "Plan",
    version: "1.0",
    owner: "Sam Kowalski",
    updated: addDays(-14),
    reviewDue: addDays(350),
    signed: [],
  },
];

export const meetingStatus = (t: Talk): MeetingStatus =>
  t.status ?? (daysUntil(t.date) >= 0 ? "Scheduled" : "Completed");

/** A scheduled meeting whose day and time has arrived and that nobody has started. */
export function meetingDue(t: Talk, today: string, hhmm: string): boolean {
  if (meetingStatus(t) !== "Scheduled") return false;
  if (t.date < today) return true;
  return t.date === today && (!t.time || t.time <= hhmm);
}

export const MEETING_PATH: Record<MeetingKind, string> = {
  "Pre-start meeting": "/dashboard/prestart",
  "Toolbox talk": "/dashboard/toolbox",
  "WHS committee": "/dashboard/consultation",
  "Coordination meeting": "/dashboard/consultation",
};

export const meetingHref = (t: Pick<Talk, "id" | "kind">) =>
  `${MEETING_PATH[t.kind ?? "Toolbox talk"]}/${t.id}`;

const tplItem = (
  id: string,
  label: string,
  type: TemplateItemType = "tick",
  required = false,
): TemplateItem => ({ id, label, type, required });

/** A sensible starting template for each kind of meeting. Clients change or replace them. */
export const seedMeetingTemplates: MeetingTemplate[] = [
  {
    id: "tpl-prestart",
    kind: "Pre-start meeting",
    name: "Daily pre-start",
    isDefault: true,
    sections: [
      {
        id: "s1",
        title: "Today's work",
        items: [
          tplItem("i1", "Work planned today", "text", true),
          tplItem("i2", "Areas and levels in use", "text"),
        ],
      },
      {
        id: "s2",
        title: "Safety checks",
        items: [
          tplItem("i3", "SWMS reviewed for today's high risk work"),
          tplItem("i4", "Permits in place for today's work"),
          tplItem("i5", "Exclusion zones and edge protection checked"),
          tplItem("i6", "Assembly point and first aider confirmed"),
          tplItem("i7", "Any new hazards since the last shift?", "yesno", true),
        ],
      },
      {
        id: "s3",
        title: "People and plant",
        items: [
          tplItem("i8", "Plant pre-starts completed"),
          tplItem("i9", "Visitors or deliveries expected today?", "yesno"),
          tplItem("i10", "Issues raised by the crew", "text"),
        ],
      },
    ],
  },
  {
    id: "tpl-toolbox",
    kind: "Toolbox talk",
    name: "Standard toolbox talk",
    isDefault: true,
    sections: [
      {
        id: "s1",
        title: "The talk",
        items: [
          tplItem("i1", "Key points covered", "text", true),
          tplItem("i2", "Questions or concerns raised", "text"),
          tplItem("i3", "Does anything need an action raised?", "yesno"),
          tplItem("i4", "Everyone had the chance to ask questions"),
        ],
      },
    ],
  },
  {
    id: "tpl-whs",
    kind: "WHS committee",
    name: "WHS committee meeting",
    isDefault: true,
    sections: [
      {
        id: "s1",
        title: "Agenda",
        items: [
          tplItem("i1", "Incidents and near misses reviewed", "text", true),
          tplItem("i2", "Open corrective actions reviewed", "text"),
          tplItem("i3", "Hazards and risks raised by workers", "text"),
          tplItem("i4", "Decisions and new actions", "text", true),
        ],
      },
    ],
  },
  {
    id: "tpl-coord",
    kind: "Coordination meeting",
    name: "Subcontractor coordination",
    isDefault: true,
    sections: [
      {
        id: "s1",
        title: "Coordination",
        items: [
          tplItem("i1", "Trades on site this week", "text", true),
          tplItem("i2", "Overlapping work and shared hazards", "text", true),
          tplItem("i3", "Access, laydown and crane use agreed"),
          tplItem("i4", "Actions for each subcontractor", "text"),
        ],
      },
    ],
  },
];

export const MEETING_KINDS: MeetingKind[] = [
  "Toolbox talk",
  "Pre-start meeting",
  "WHS committee",
  "Coordination meeting",
];

export const DRILL_KINDS = [
  "Evacuation drill",
  "Fire warden check",
  "First aid kit check",
  "Emergency plan review",
];

export const PLANT_KINDS = [
  "Crane",
  "EWP",
  "Excavator",
  "Forklift",
  "Pump",
  "Scaffold",
  "Electrical",
  "Hand tools",
  "Other",
];

export const HAZARD_CLASSES = [
  "Flammable liquid",
  "Compressed gas",
  "Corrosive",
  "Toxic",
  "Skin irritant",
  "Oxidiser",
  "Asbestos-containing material",
  "Other",
];

/* ---------- diary, inductions, defects, RFIs, programme, notices, drawings, schedules ---------- */

export type Weather = "Fine" | "Overcast" | "Rain" | "Storm" | "Hot" | "Windy";
export const WEATHER: Weather[] = [
  "Fine",
  "Overcast",
  "Rain",
  "Storm",
  "Hot",
  "Windy",
];

export type DiaryEntry = {
  id: string;
  projectId: string;
  date: string;
  weather: Weather;
  temp: number | null;
  summary: string;
  workDone: string;
  delays: string;
  safety: string;
  /** who was signed on that day, captured when the entry was written */
  workers: string[];
  author: string;
  files: Attachment[];
};

export type InductionRecord = {
  id: string;
  projectId: string;
  workerId: string;
  date: string;
  by: string;
  topics: number;
  signedAs: string;
  /** the version of the site induction the worker did. Records from before versions existed have none and still count. */
  version?: number;
  /** percent, when the induction had questions */
  score?: number;
  /** did it on their own phone, or with a supervisor */
  mode?: "self" | "supervised";
  /** answers to the details the induction asked for (emergency contact and the like), by question id. The questions are in that version's content. */
  detailAnswers?: import("./form-engine").Answers;
};

export type DefectPriority = "Low" | "Medium" | "High" | "Critical";
export type DefectStatus =
  "Open" | "In progress" | "Ready to inspect" | "Closed";
export const DEFECT_FLOW: DefectStatus[] = [
  "Open",
  "In progress",
  "Ready to inspect",
  "Closed",
];

export type Defect = {
  id: string;
  projectId: string;
  title: string;
  description: string;
  location: string;
  priority: DefectPriority;
  assignee: string;
  due: string;
  raised: string;
  raisedBy: string;
  status: DefectStatus;
  files: Attachment[];
};

export type Rfi = {
  id: string;
  projectId: string;
  number: string;
  subject: string;
  question: string;
  raisedBy: string;
  to: string;
  due: string;
  status: "Open" | "Answered" | "Closed";
  answer: string;
  /** the day it was raised, yyyy-mm-dd. Older records do not have it. */
  raisedOn?: string;
  /** photos and files with the question, and with the answer */
  files?: Attachment[];
  answerFiles?: Attachment[];
};

export type ProgTask = {
  id: string;
  projectId: string;
  name: string;
  trade: string;
  start: string;
  end: string;
  progress: number;
  /** a high risk task that needs a signed SWMS before it starts */
  needsSwms: boolean;
  /** the SWMS that covers it. When missing, one is found by matching words in the names. */
  swmsId?: string;
  /** tasks this one follows. A task cannot start or finish before its links allow. */
  after?: TaskLink[];
  /** the group it sits under on the timeline. Defaults to its trade. */
  phase?: string;
  /** who is doing it: a company or a person. Defaults to its trade. */
  assignee?: string;
};

export type LinkType = "FS" | "SS" | "FF" | "SF";
/** `lag` is whole days after the link is met. Negative lets the tasks overlap. */
export type TaskLink = { id: string; type: LinkType; lag: number };

export type Notice = {
  id: string;
  /** "all" for the whole business */
  projectId: string;
  title: string;
  body: string;
  priority: "Info" | "Important" | "Safety alert";
  author: string;
  date: string;
  pinned: boolean;
  readBy: string[];
  /** photos and files kept as evidence */
  files?: Attachment[];
};

/** A mark on a sheet. Positions are fractions of the sheet, so they hold at any zoom. */
export type Markup = {
  id: string;
  kind: "pin" | "box" | "arrow" | "pen" | "text" | "measure";
  x: number;
  y: number;
  /** a box: its size */
  w?: number;
  h?: number;
  /** an arrow or a measurement: where it ends */
  x2?: number;
  y2?: number;
  /** a freehand line: x and y pairs one after another */
  pts?: number[];
  color?: string;
  text: string;
  /** an RFI, defect or action raised from this mark */
  link?: { type: "rfi" | "defect" | "action"; label: string };
  by: string;
  on: string;
  done?: boolean;
};

export type DrawingRev = {
  rev: string;
  date: string;
  note: string;
  file?: Attachment;
  markups?: Markup[];
  /** how much of the sheet's width is one metre, once someone has set the scale */
  scale?: number;
};

export type Drawing = {
  id: string;
  projectId: string;
  number: string;
  title: string;
  discipline: string;
  /** newest first */
  revisions: DrawingRev[];
};

/* ---------- forms ---------- */

export type FormFieldType = "passfail" | "yesno" | "tick" | "text" | "number" | "date" | "choice" | "photo" | "signature";

export type FormField = {
  id: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  /** the answers offered by a choice field */
  options?: string[];
  /** on a pass or fail field: a failed answer needs a photo */
  photoOnFail?: boolean;
};

export type FormSection = { id: string; title: string; fields: FormField[] };

export type FormTemplate = {
  id: string;
  name: string;
  category: string;
  description: string;
  sections: FormSection[];
};

export type FormAnswer = {
  value: string;
  note?: string;
  files?: Attachment[];
  /** a drawn signature as SVG path data */
  signature?: string;
};

export type FormRun = {
  id: string;
  projectId: string;
  templateId: string;
  title: string;
  /** the form as it was when this one was started, so editing a form never rewrites old records */
  snapshot: EngineSection[];
  /** the version of the form this was started on. Absent on records made before forms were versioned. */
  version?: number;
  location: string;
  by: string;
  date: string;
  status: "In progress" | "Complete";
  answers: EngineAnswers;
  completedAt?: string;
  /** how many failed items were raised as actions */
  raised?: number;
};

const ff = (id: string, label: string, type: FormFieldType = "passfail", extra: Partial<FormField> = {}): FormField => ({ id, label, type, required: true, ...extra });

export const seedForms: FormTemplate[] = [
  {
    id: "ft-walk",
    name: "Site safety walk",
    category: "Safety",
    description: "A weekly walk of the site, with a photo for anything that fails.",
    sections: [
      { id: "s1", title: "Access and housekeeping", fields: [ff("a", "Site entry is signed and gates secure", "passfail", { photoOnFail: true }), ff("b", "Walkways clear of materials and cables", "passfail", { photoOnFail: true }), ff("c", "Waste and skip bins are not overflowing", "passfail")] },
      { id: "s2", title: "Working at heights", fields: [ff("d", "Edge protection in place and tagged", "passfail", { photoOnFail: true }), ff("e", "Penetrations covered and marked", "passfail", { photoOnFail: true }), ff("f", "Ladders in good condition and secured", "passfail")] },
      { id: "s3", title: "Sign off", fields: [ff("g", "Anything else to report?", "text", { required: false }), ff("h", "Inspector signature", "signature")] },
    ],
  },
  {
    id: "ft-pour",
    name: "Pre-pour concrete checklist",
    category: "Quality",
    description: "Checked before concrete is ordered to the slab.",
    sections: [
      { id: "s1", title: "Before the pour", fields: [ff("a", "Reinforcement inspected and signed off by the engineer", "passfail", { photoOnFail: true }), ff("b", "Formwork braced and clean", "passfail"), ff("c", "Cover to reinforcement checked", "passfail", { photoOnFail: true }), ff("d", "Penetrations and cast-ins in place", "passfail"), ff("e", "Slab thickness check", "number", { required: false }), ff("f", "Pump and truck access confirmed", "yesno")] },
      { id: "s2", title: "Record", fields: [ff("g", "Photo of the reinforcement", "photo"), ff("h", "Mix specified", "choice", { options: ["N25", "N32", "N40", "Other"] }), ff("i", "Signed by", "signature")] },
    ],
  },
  {
    id: "ft-scaffold",
    name: "Scaffold inspection",
    category: "Safety",
    description: "A scaffold is inspected before use and after any change or bad weather.",
    sections: [
      { id: "s1", title: "Scaffold", fields: [ff("a", "Scaffold tag is current", "passfail", { photoOnFail: true }), ff("b", "Base plates and sole boards sound", "passfail"), ff("c", "Ties and bracing complete", "passfail", { photoOnFail: true }), ff("d", "Guardrails, midrails and toeboards fitted", "passfail", { photoOnFail: true }), ff("e", "Platforms fully decked, no gaps", "passfail"), ff("f", "Safe access (stair or ladder) provided", "passfail")] },
      { id: "s2", title: "Sign off", fields: [ff("g", "Date inspected", "date"), ff("h", "Scaffolder signature", "signature")] },
    ],
  },
  {
    id: "ft-excav",
    name: "Excavation inspection",
    category: "Safety",
    description: "Before anyone enters a trench deeper than 1.5 metres.",
    sections: [
      { id: "s1", title: "Excavation", fields: [ff("a", "Services located and marked (Before You Dig)", "passfail", { photoOnFail: true }), ff("b", "Batters or shoring suit the soil", "passfail", { photoOnFail: true }), ff("c", "Spoil kept back from the edge", "passfail"), ff("d", "Safe way in and out within 8 metres", "passfail"), ff("e", "Barriers and signs around the edge", "passfail", { photoOnFail: true }), ff("f", "Depth in metres", "number"), ff("g", "Signed by", "signature")] },
    ],
  },
];

export type SubmittalStatus = "Draft" | "Submitted" | "In review" | "Approved" | "Approved as noted" | "Revise and resubmit" | "Rejected";

export type SubmittalStep = { at: string; by: string; status: SubmittalStatus; note: string };

/** A product, sample or shop drawing sent to the designer for approval before it is ordered or built. */
export type Submittal = {
  id: string;
  projectId: string;
  number: string;
  title: string;
  /** the specification section it answers, such as 03 30 00 Concrete */
  spec: string;
  /** who prepared and sent it */
  from: string;
  /** who has to approve it */
  reviewer: string;
  /** when the reviewer has to respond by */
  due: string;
  status: SubmittalStatus;
  raisedOn: string;
  /** goes up each time it is sent again */
  revision: number;
  history: SubmittalStep[];
  files?: Attachment[];
  responseFiles?: Attachment[];
};

export type TimesheetApproval = {
  id: string;
  projectId: string;
  workerId: string;
  /** the Monday of the week, yyyy-mm-dd */
  week: string;
  /** hours added or taken off by the approver */
  adjust: number;
  note: string;
  approvedBy: string;
  approvedOn: string;
};

export const seedSubmittals: Submittal[] = [
  { id: "sb1", projectId: "p-marsh", number: "SUB-001", title: "Reinforcement shop drawings, Level 3 slab", spec: "03 20 00 Reinforcement", from: "Ridgeway Concreting", reviewer: "Structural engineer", due: addDays(4), status: "In review", raisedOn: addDays(-6), revision: 1, history: [{ at: addDays(-6), by: "Ridgeway Concreting", status: "Submitted", note: "Issued for review." }, { at: addDays(-5), by: "Structural engineer", status: "In review", note: "Received." }] },
  { id: "sb2", projectId: "p-marsh", number: "SUB-002", title: "Window sample and colour, east elevation", spec: "08 50 00 Windows", from: "Meridian Joinery", reviewer: "Architect", due: addDays(-2), status: "Revise and resubmit", raisedOn: addDays(-16), revision: 1, history: [{ at: addDays(-16), by: "Meridian Joinery", status: "Submitted", note: "Sample and data sheet." }, { at: addDays(-3), by: "Architect", status: "Revise and resubmit", note: "Frame colour does not match the schedule. Resubmit with the specified finish." }] },
  { id: "sb3", projectId: "p-quarry", number: "SUB-001", title: "Stormwater pipe and pit product data", spec: "02 60 00 Drainage", from: "Sandstone Earthworks", reviewer: "Civil engineer", due: addDays(-10), status: "Approved", raisedOn: addDays(-20), revision: 1, history: [{ at: addDays(-20), by: "Sandstone Earthworks", status: "Submitted", note: "Product data." }, { at: addDays(-11), by: "Civil engineer", status: "Approved", note: "Approved." }] },
];

export type InspectionSchedule = {
  id: string;
  projectId: string;
  kind: string;
  everyDays: number;
};

export const DISCIPLINES = [
  "Architectural",
  "Structural",
  "Civil",
  "Mechanical",
  "Electrical",
  "Hydraulic",
  "Fire",
  "Landscape",
];
export const TRADES = [
  "Demolition",
  "Excavation",
  "Formwork",
  "Concrete",
  "Steel",
  "Scaffold",
  "Carpentry",
  "Electrical",
  "Plumbing",
  "Mechanical",
  "Roofing",
  "Waterproofing",
  "Fit-out",
  "Painting",
  "Landscaping",
];

export const seedDiaries: DiaryEntry[] = [
  {
    id: "dy1",
    projectId: "p-marsh",
    date: addDays(-1),
    weather: "Overcast",
    temp: 21,
    summary:
      "Level 3 slab reinforcement complete and inspected. Concrete pour booked for Thursday.",
    workDone:
      "Reo fixing finished on Level 3. Formwork stripped on Level 2 north bay. Scaffold alteration started on the east elevation.",
    delays:
      "Concrete pump was out of service for two hours with a hydraulic leak.",
    safety:
      "Toolbox talk on working at heights held at 6:45am. Scaffold inspected and one ladder lashing retied.",
    workers: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-silva"],
    author: "Ryan Dunn",
    files: [],
  },
  {
    id: "dy2",
    projectId: "p-marsh",
    date: addDays(-2),
    weather: "Rain",
    temp: 17,
    summary: "Wet morning, external work paused until 10am.",
    workDone:
      "Internal reo cutting and bending. Material deliveries received and stored under cover.",
    delays: "Rain delayed external works by 3 hours.",
    safety: "Slip hazards on the laydown area managed with extra gravel.",
    workers: ["w-dunn", "w-nguyen", "w-kim", "w-silva"],
    author: "Ryan Dunn",
    files: [],
  },
  {
    id: "dy3",
    projectId: "p-quarry",
    date: addDays(-1),
    weather: "Fine",
    temp: 24,
    summary: "Stormwater trench backfilled and compacted.",
    workDone:
      "Trench B to D inspected, pipe laid and bedded, backfilled in layers.",
    delays: "",
    safety: "Excavation permit closed out. No incidents.",
    workers: ["w-becker", "w-reyes"],
    author: "Dana Whitfield",
    files: [],
  },
];

export const seedInductions: InductionRecord[] = [
  {
    id: "ind1",
    projectId: "p-marsh",
    workerId: "w-dunn",
    date: addDays(-110),
    by: "Sam Kowalski",
    topics: 8,
    signedAs: "Ryan Dunn",
  },
  {
    id: "ind2",
    projectId: "p-marsh",
    workerId: "w-nguyen",
    date: addDays(-100),
    by: "Sam Kowalski",
    topics: 8,
    signedAs: "Tran Nguyen",
  },
  {
    id: "ind3",
    projectId: "p-marsh",
    workerId: "w-okafor",
    date: addDays(-60),
    by: "Ryan Dunn",
    topics: 8,
    signedAs: "Michael Okafor",
  },
  {
    id: "ind4",
    projectId: "p-marsh",
    workerId: "w-kim",
    date: addDays(-45),
    by: "Ryan Dunn",
    topics: 8,
    signedAs: "Jae Kim",
  },
  {
    id: "ind5",
    projectId: "p-marsh",
    workerId: "w-silva",
    date: addDays(-30),
    by: "Ryan Dunn",
    topics: 8,
    signedAs: "Carlos Silva",
  },
  {
    id: "ind6",
    projectId: "p-quarry",
    workerId: "w-becker",
    date: addDays(-150),
    by: "Dana Whitfield",
    topics: 8,
    signedAs: "Tom Becker",
  },
  {
    id: "ind7",
    projectId: "p-quarry",
    workerId: "w-reyes",
    date: addDays(-200),
    by: "Dana Whitfield",
    topics: 8,
    signedAs: "Ana Reyes",
  },
];

export const seedDefects: Defect[] = [
  {
    id: "df1",
    projectId: "p-marsh",
    title: "Honeycombing on Level 2 column C4",
    description:
      "Voids visible at the base of the column after stripping. Needs engineer inspection before patching.",
    location: "Level 2, column C4",
    priority: "High",
    assignee: "Ridgeline Concrete",
    due: addDays(4),
    raised: addDays(-3),
    raisedBy: "Ryan Dunn",
    status: "In progress",
    files: [],
  },
  {
    id: "df2",
    projectId: "p-marsh",
    title: "Edge protection gap at stair void",
    description:
      "Missing mid-rail on the temporary barrier at the Level 3 stair void.",
    location: "Level 3, stair core",
    priority: "Critical",
    assignee: "Apex Scaffolding",
    due: addDays(0),
    raised: addDays(0),
    raisedBy: "Sam Kowalski",
    status: "Open",
    files: [],
  },
  {
    id: "df3",
    projectId: "p-quarry",
    title: "Pipe bedding below spec at grid D",
    description: "Bedding sand depth under the specified 100 mm.",
    location: "Rear yard, grid D",
    priority: "Medium",
    assignee: "Dana Whitfield",
    due: addDays(-2),
    raised: addDays(-9),
    raisedBy: "Ana Reyes",
    status: "Ready to inspect",
    files: [],
  },
];

export const seedRfis: Rfi[] = [
  {
    id: "rf1",
    projectId: "p-marsh",
    number: "RFI-014",
    subject: "Slab edge detail at stair void",
    question:
      "Drawing S-203 does not show the upstand height at the Level 3 stair void. Please confirm so edge protection can be designed.",
    raisedBy: "Sam Kowalski",
    to: "Structural engineer",
    due: addDays(2),
    raisedOn: addDays(-6),
    status: "Open",
    answer: "",
  },
  {
    id: "rf2",
    projectId: "p-marsh",
    number: "RFI-013",
    subject: "Crane exclusion zone over adjoining lot",
    question:
      "Can the neighbour's rooftop be treated as part of the crane exclusion zone, and who approves access?",
    raisedBy: "Ryan Dunn",
    to: "Client",
    due: addDays(-4),
    raisedOn: addDays(-12),
    status: "Answered",
    answer:
      "Access approved in writing for crane operation hours only. Letter attached to the project file.",
  },
  {
    id: "rf3",
    projectId: "p-quarry",
    number: "RFI-006",
    subject: "Stormwater pit depth at B3",
    question:
      "Survey shows a clash with the existing sewer. Confirm the revised pit invert level.",
    raisedBy: "Dana Whitfield",
    to: "Civil engineer",
    due: addDays(5),
    raisedOn: addDays(-1),
    status: "Open",
    answer: "",
  },
];

export const seedTasks: ProgTask[] = [
  {
    id: "pt1",
    projectId: "p-marsh",
    name: "Level 3 slab reinforcement",
    trade: "Concrete",
    phase: "Structure, Level 3",
    assignee: "Ridgeway Concreting",
    start: addDays(-12),
    end: addDays(-1),
    progress: 100,
    needsSwms: true,
  },
  {
    id: "pt2",
    projectId: "p-marsh",
    name: "Level 3 slab pour",
    trade: "Concrete",
    phase: "Structure, Level 3",
    assignee: "Ridgeway Concreting",
    start: addDays(0),
    end: addDays(2),
    progress: 20,
    needsSwms: true,
    after: [{ id: "pt1", type: "FS", lag: 0 }],
  },
  {
    id: "pt3",
    projectId: "p-marsh",
    name: "Scaffold alteration, east elevation",
    trade: "Scaffold",
    phase: "Facade",
    assignee: "Northline Scaffolding",
    start: addDays(-2),
    end: addDays(3),
    progress: 40,
    needsSwms: true,
  },
  {
    id: "pt4",
    projectId: "p-marsh",
    name: "Level 4 formwork",
    trade: "Formwork",
    phase: "Structure, Level 4",
    assignee: "Ridgeway Concreting",
    start: addDays(4),
    end: addDays(14),
    progress: 0,
    needsSwms: true,
    after: [{ id: "pt2", type: "FS", lag: 1 }],
  },
  {
    id: "pt5",
    projectId: "p-marsh",
    name: "Services rough-in, Level 1",
    trade: "Electrical",
    phase: "Services rough-in",
    assignee: "BrightSpark Electrical",
    start: addDays(-5),
    end: addDays(9),
    progress: 55,
    needsSwms: false,
  },
  {
    id: "pt6",
    projectId: "p-quarry",
    name: "Stormwater trenching",
    trade: "Excavation",
    phase: "Civil works",
    assignee: "Sandstone Earthworks",
    start: addDays(-20),
    end: addDays(-1),
    progress: 100,
    needsSwms: true,
  },
  {
    id: "pt7",
    projectId: "p-quarry",
    name: "Stage 2 services rough-in",
    trade: "Electrical",
    phase: "Services rough-in",
    assignee: "BrightSpark Electrical",
    start: addDays(-10),
    end: addDays(18),
    progress: 45,
    needsSwms: false,
  },
  {
    id: "pt8",
    projectId: "p-harbour",
    name: "Asbestos survey and clearance",
    trade: "Demolition",
    phase: "Strip-out",
    assignee: "Kestrel Demolition",
    start: addDays(0),
    end: addDays(4),
    progress: 0,
    needsSwms: true,
  },
  {
    id: "pt9",
    projectId: "p-harbour",
    name: "Strip-out of ceilings and partitions",
    trade: "Demolition",
    phase: "Strip-out",
    assignee: "Kestrel Demolition",
    start: addDays(5),
    end: addDays(16),
    progress: 0,
    needsSwms: true,
  },
];

export const seedNotices: Notice[] = [
  {
    id: "nt1",
    projectId: "p-marsh",
    title: "Crane lift tomorrow, Level 4 formwork tables",
    body: "Street frontage closed from 6:30am to 11am. All deliveries rescheduled. Hard hats and hi-vis at the gate as usual. Dogman and spotter briefing at 6:15am.",
    priority: "Safety alert",
    author: "Sam Kowalski",
    date: addDays(0),
    pinned: true,
    readBy: ["w-dunn", "w-nguyen"],
  },
  {
    id: "nt2",
    projectId: "all",
    title: "Heat stress during the hot spell",
    body: "Water and shade at each level. Rotate heavy tasks, take breaks in the shade and tell your foreman if you feel unwell.",
    priority: "Important",
    author: "Dana Whitfield",
    date: addDays(-2),
    pinned: false,
    readBy: ["w-dunn", "w-nguyen", "w-okafor", "w-kim", "w-silva", "w-becker"],
  },
  {
    id: "nt3",
    projectId: "p-quarry",
    title: "Muster point has moved",
    body: "The new muster point is the north-east corner of the car park. Update your emergency card.",
    priority: "Info",
    author: "Dana Whitfield",
    date: addDays(-14),
    pinned: false,
    readBy: ["w-becker", "w-reyes"],
  },
];

export const seedDrawings: Drawing[] = [
  {
    id: "dw1",
    projectId: "p-marsh",
    number: "S-203",
    title: "Level 3 slab reinforcement",
    discipline: "Structural",
    revisions: [
      { rev: "C", date: addDays(-14), note: "Stair void edge detail added" },
      { rev: "B", date: addDays(-40), note: "Revised for column grid change" },
      { rev: "A", date: addDays(-70), note: "Issued for construction" },
    ],
  },
  {
    id: "dw2",
    projectId: "p-marsh",
    number: "A-110",
    title: "Level 3 floor plan",
    discipline: "Architectural",
    revisions: [
      { rev: "B", date: addDays(-30), note: "Door schedule updated" },
      { rev: "A", date: addDays(-80), note: "Issued for construction" },
    ],
  },
  {
    id: "dw3",
    projectId: "p-quarry",
    number: "C-301",
    title: "Stormwater layout",
    discipline: "Civil",
    revisions: [
      { rev: "D", date: addDays(-9), note: "Pit B3 invert revised" },
      { rev: "C", date: addDays(-60), note: "Issued for construction" },
    ],
  },
];

export const seedSchedules: InspectionSchedule[] = [
  { id: "sc1", projectId: "p-marsh", kind: "Daily site walk", everyDays: 1 },
  {
    id: "sc2",
    projectId: "p-marsh",
    kind: "Scaffold inspection",
    everyDays: 7,
  },
  { id: "sc3", projectId: "p-quarry", kind: "Daily site walk", everyDays: 1 },
  {
    id: "sc4",
    projectId: "p-quarry",
    kind: "Electrical and leads",
    everyDays: 7,
  },
];

export const seedInvites: Invite[] = [
  {
    id: "inv-1",
    subId: "s-apex",
    projectId: "p-harbour",
    from: seedSettings.company.name,
    by: "Sam Kowalski",
    date: addDays(-1),
    status: "Pending",
  },
];
