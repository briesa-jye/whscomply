import type { Attachment } from "../files";

/** Everything the Environment and Waste module stores or reads. Rules and factors are data, not code. */

export type Jurisdiction = "NSW" | "QLD" | "VIC" | "WA";

/** Where a rate, rule or factor came from. `verified` stays false until someone has checked it against the source. */
export type Source = {
  doc: string;
  section?: string;
  url: string;
  /** ISO date the source was read, or null when it has not been retrieved yet */
  retrieved: string | null;
  verified: boolean;
  note?: string;
};

export type Dated = { effectiveFrom: string; effectiveTo: string | null };

/* ---------- reference data (platform level) ---------- */

export type WasteClass = {
  jurisdiction: Jurisdiction;
  code: string;
  name: string;
  description: string;
  special: boolean;
  hazardous: boolean;
  /** the class can need EPA tracking depending on type, amount or route */
  trackable: boolean;
  levyLiable: boolean;
  requiresLicensedReceiver: boolean;
  source: Source;
};

export type MaterialGroup =
  | "Masonry and concrete"
  | "Soil"
  | "Timber"
  | "Metals"
  | "Plasterboard and glass"
  | "Plastics and paper"
  | "Green waste"
  | "Mixed"
  | "Hazardous";

export type MaterialType = {
  id: string;
  name: string;
  group: MaterialGroup;
  /** suggested class code per jurisdiction. A suggestion only: a person confirms it. */
  defaultClass: Partial<Record<Jurisdiction, string>>;
  recoverable: boolean;
  /** key into the emission factor set */
  efCategory: string;
  /** indicative loose density, tonnes per cubic metre, used only when there is no weighbridge ticket */
  density: number;
  /** the material always needs a lab or chemical assessment before a class can be confirmed */
  needsAssessment?: boolean;
  /** shown next to the material when it is picked */
  hint?: string;
};

export type LevyArea = "Metropolitan" | "Regional" | "None";

export type LevyRate = Dated & {
  id: string;
  jurisdiction: Jurisdiction;
  area: LevyArea;
  ratePerTonne: number;
  source: Source;
  /** added in this workspace rather than shipped with the module */
  workspace?: boolean;
};

export type LevyAreaLocation = {
  jurisdiction: Jurisdiction;
  /** local government area name, lower case */
  lga: string;
  area: LevyArea;
  /** suburbs or words in an address that point at this LGA, lower case */
  places: string[];
  source: Source;
};

export type Treatment = "landfill" | "recycled" | "reused" | "energy" | "transfer";

export type EmissionFactor = {
  /** matches MaterialType.efCategory */
  category: string;
  treatment: Treatment;
  kgCO2ePerTonne: number;
};

export type TransportFactor = { vehicle: string; kgCO2ePerTonneKm: number };

export type EmissionFactorSet = {
  id: string;
  name: string;
  publisher: string;
  year: number;
  /** draft sets are indicative and must be replaced from the published tables before use in reporting */
  status: "draft" | "verified";
  basis: string;
  scope: string;
  factors: EmissionFactor[];
  transport: TransportFactor[];
  source: Source;
};

export type TrackingRule = Dated & {
  id: string;
  jurisdiction: Jurisdiction;
  /** matches WasteClass.code or a MaterialType id prefixed "material:" */
  appliesTo: string;
  /** tracked when a single load is at or above this weight in kilograms */
  thresholdKg?: number;
  /** tracked when a single load is at or above this area of sheeting in square metres */
  thresholdM2?: number;
  /** tracked whatever the amount when the waste leaves the state */
  leavesState?: boolean;
  system: string;
  requirement: string;
  steps: string[];
  source: Source;
};

export type RuleVersions = {
  levy: string | null;
  tracking: string[];
  factorSet: string;
};

/* ---------- tenant data ---------- */

export type Unit = "t" | "m3" | "bin";

export type DestinationType =
  | "Landfill"
  | "Recycler"
  | "Reuse on site"
  | "Reuse off site"
  | "Transfer station";

export const DESTINATIONS: DestinationType[] = [
  "Landfill",
  "Recycler",
  "Reuse on site",
  "Reuse off site",
  "Transfer station",
];

export type MovementStatus = "draft" | "submitted" | "verified" | "flagged";

export type CheckLevel = "pass" | "warn" | "fail";

export type CheckItem = {
  id: string;
  label: string;
  level: CheckLevel;
  /** why, in plain words */
  reason: string;
  /** what to do next, when the item is not a pass */
  next?: string;
};

export type CheckResult = {
  ranAt: string;
  level: CheckLevel;
  items: CheckItem[];
  versions: RuleVersions;
};

export type Facility = {
  id: string;
  name: string;
  address: string;
  jurisdiction: Jurisdiction;
  type: DestinationType;
  licenceNo: string;
  /** class codes this facility is licensed or approved to take */
  accepts: string[];
  /** a person checked the licence and what it allows */
  verifiedAt: string | null;
  verifiedBy: string;
  sourceUrl: string;
  evidence?: Attachment[];
  deletedAt?: string;
};

/** Waste-carrier details kept against a subcontractor, so the contractor record is not duplicated. */
export type CarrierProfile = {
  subId: string;
  abn: string;
  abnCheckedAt: string | null;
  abnActive: boolean | null;
  eplNo: string;
  eplExpires: string | null;
  vehicles: string[];
  verifiedBy: string;
  evidence?: Attachment[];
};

export type ClassificationRecord = {
  id: string;
  /** the movement it was made for */
  movementId: string;
  materialId: string;
  suggestedClass: string;
  /** the rule steps followed, one line each */
  steps: string[];
  needsAssessment: boolean;
  /** the AI's plain-English explanation, when asked for. Never decides anything. */
  explanation?: string;
  confirmedClass: string | null;
  confirmedBy: string;
  confirmedAt: string | null;
  labReports?: Attachment[];
};

export type TrackingStatus = "Not required" | "Required" | "Recorded";

export type TrackingRecord = {
  id: string;
  movementId: string;
  /** what the rules say */
  required: boolean;
  ruleId: string | null;
  reasons: string[];
  checklist: string[];
  /** a person confirmed the decision */
  confirmedBy: string;
  confirmedAt: string | null;
  /** consignment or transport report number from the EPA system, typed in by the user */
  externalRef: string;
  status: TrackingStatus;
  files?: Attachment[];
};

export type TargetSource = "Client" | "Tender" | "Green Star" | "Internal";

export type ProjectWasteTarget = {
  projectId: string;
  /** share of waste by weight kept out of landfill, 0 to 100 */
  diversionPct: number;
  source: TargetSource;
  note: string;
};

export type Revision = {
  rev: number;
  at: string;
  by: string;
  /** what changed, in words */
  summary: string;
  /** the full record as it was before the change */
  before: string;
};

export type WasteMovement = {
  id: string;
  projectId: string;
  date: string;
  time: string;
  materialId: string;
  /** class chosen or suggested. Becomes binding only when confirmed on a classification record. */
  classCode: string;
  quantity: number;
  unit: Unit;
  /** cubic metres in one bin, used when the unit is "bin" */
  binM3?: number;
  /** tonnes as best known */
  tonnes: number;
  tonnesBasis: "weighbridge" | "estimated";
  ticketNo: string;
  /** subcontractor id of the carrier, or "" when the builder carted it */
  carrierId: string;
  carrierName: string;
  vehicle: string;
  vehicleRego: string;
  facilityId: string;
  destination: DestinationType;
  levyLiable: boolean;
  /** dollars, null while no rate is loaded for the date */
  levyEstimate: number | null;
  levyInvoiced: number | null;
  cost: number | null;
  distanceKm: number | null;
  /** square metres of asbestos sheeting in the load, where it applies */
  sheetingM2: number | null;
  notes: string;
  files: Attachment[];
  status: MovementStatus;
  checks: CheckResult | null;
  verifiedBy: string;
  verifiedAt: string | null;
  classificationId: string | null;
  trackingId: string | null;
  /** came from a docket the AI read. The person still confirmed every field. */
  fromDocket: boolean;
  rev: number;
  revisions: Revision[];
  createdBy: string;
  createdAt: string;
  deletedAt?: string;
};

export type EmissionResult = {
  id: string;
  movementId: string;
  factorSetId: string;
  factorKey: string;
  tonnes: number;
  treatment: Treatment;
  wasteKg: number;
  transportKg: number;
  totalKg: number;
  method: string;
  scope: string;
  at: string;
  /** set when a later calculation replaced this one. The old figure is kept. */
  supersededBy?: string;
};

export type EnvConfig = {
  jurisdiction: Jurisdiction;
  retentionYears: number;
  factorSetId: string;
  /** workspace density overrides, tonnes per cubic metre, by material id */
  densities: Record<string, number>;
  /** levy area chosen by hand for a project when the address cannot be matched */
  levyAreas: Record<string, LevyArea>;
  /** projects whose first-run set-up has been finished */
  setUp: string[];
};

export type EnvState = {
  config: EnvConfig;
  facilities: Facility[];
  carriers: CarrierProfile[];
  movements: WasteMovement[];
  classifications: ClassificationRecord[];
  tracking: TrackingRecord[];
  targets: ProjectWasteTarget[];
  emissions: EmissionResult[];
  /** levy rates added in this workspace for dates the shipped rates do not cover */
  rates: LevyRate[];
};

export const emptyEnv = (): EnvState => ({
  config: {
    jurisdiction: "NSW",
    retentionYears: 4,
    factorSetId: "draft-2026",
    densities: {},
    levyAreas: {},
    setUp: [],
  },
  facilities: [],
  carriers: [],
  movements: [],
  classifications: [],
  tracking: [],
  targets: [],
  emissions: [],
  rates: [],
});
