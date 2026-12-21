/**
 * High risk work (HRW) licence reference data: the classes, who issues them, and what each role needs.
 *
 * This is data and not code on purpose. Changing what a role accepts, or adding a class or role, means editing the
 * lists below and nothing else; the rules in `hrw.ts` read them. The classes, the roles and the regulators come from
 * the licence breakdown Levi supplied (the model WHS Regulations, Schedule 3, and SafeWork NSW's "Hierarchy of high
 * risk work licensing"). Levi confirms the wording. Nothing here is legal advice.
 *
 * A licence is one national photo card that lists one or more class codes, and a current licence from any state or
 * territory is accepted in every other one. So what a role needs is national. The state only decides who issued the
 * card, where to verify it, and one Victoria-only class (TV).
 */

export type LicenceClassDef = {
  code: string;
  name: string;
  category: string;
  /** what triggers the licence requirement, for display */
  scope: string;
  /** current unit of competency, for display and reference only. Units are superseded over time, so nothing validates against it. */
  unitOfCompetency: string;
  /** who can ISSUE it. Every class is ACCEPTED nationwide. */
  jurisdictions: "ALL" | string[];
  /** the lower classes this one also authorises */
  covers: string[];
};

/** The 30 classes: 29 national, and TV, which only WorkSafe Victoria issues (from 1 July 2024) and which every state accepts. */
export const LICENCE_CLASSES: LicenceClassDef[] = [
  { code: "SB", name: "Basic scaffolding", category: "Scaffolding", scope: "Modular/prefab scaffolds, cantilevered materials hoists ≤500 kg, ropes, gin wheels, safety nets and static lines, bracket scaffolds (tank/formwork); work where a person or object could fall more than 4 m", unitOfCompetency: "CPCCLSF2001", jurisdictions: "ALL", covers: [] },
  { code: "SI", name: "Intermediate scaffolding", category: "Scaffolding", scope: "SB plus cantilevered crane loading platforms, cantilevered and spurred scaffolds, barrow ramps and sloping platforms, perimeter safety screens and shutters, mast climbing work platforms, tube and coupler scaffolds (incl. tube and coupler covered ways and gantries)", unitOfCompetency: "CPCCLSF3001", jurisdictions: "ALL", covers: ["SB"] },
  { code: "SA", name: "Advanced scaffolding", category: "Scaffolding", scope: "SI plus cantilevered hoists, hung scaffolds (incl. scaffolds hung from tubes, wire ropes or chains), suspended scaffolds", unitOfCompetency: "CPCCLSF4001", jurisdictions: "ALL", covers: ["SI", "SB"] },
  { code: "DG", name: "Dogging", category: "Dogging & rigging", scope: "Slinging techniques, incl. choosing the slinging method and lifting gear; directing a crane or hoist operator when the load is out of the operator's view", unitOfCompetency: "CPCCLDG3001", jurisdictions: "ALL", covers: [] },
  { code: "RB", name: "Basic rigging", category: "Dogging & rigging", scope: "Dogging plus structural steel erection, hoists, pre-cast concrete members, safety nets and static lines, mast climbing work platforms, perimeter screens and shutters, cantilevered crane loading platforms", unitOfCompetency: "CPCCLRG3001", jurisdictions: "ALL", covers: ["DG"] },
  { code: "RI", name: "Intermediate rigging", category: "Dogging & rigging", scope: "RB plus cranes, conveyors, dredges and excavators; tilt slabs; hoists with jibs and self-climbing hoists; demolition of structures or plant; dual lifts", unitOfCompetency: "CPCCLRG3002", jurisdictions: "ALL", covers: ["RB", "DG"] },
  { code: "RA", name: "Advanced rigging", category: "Dogging & rigging", scope: "RI plus gin poles and shear legs, flying foxes and cable ways, guyed derricks and structures, suspended and fabricated hung scaffolds", unitOfCompetency: "CPCCLRG4001", jurisdictions: "ALL", covers: ["RI", "RB", "DG"] },
  { code: "CT", name: "Tower crane", category: "Cranes", scope: "Operating a tower crane", unitOfCompetency: "CPCCLTC4001", jurisdictions: "ALL", covers: [] },
  { code: "CS", name: "Self-erecting tower crane", category: "Cranes", scope: "Operating a self-erecting tower crane", unitOfCompetency: "CPCCLTC4002", jurisdictions: "ALL", covers: [] },
  { code: "CD", name: "Derrick crane", category: "Cranes", scope: "Operating a derrick crane", unitOfCompetency: "TLILIC0017", jurisdictions: "ALL", covers: [] },
  { code: "CP", name: "Portal boom crane", category: "Cranes", scope: "Operating a portal boom crane", unitOfCompetency: "TLILIC0019", jurisdictions: "ALL", covers: [] },
  { code: "CB", name: "Bridge and gantry crane", category: "Cranes", scope: "Bridge or gantry crane controlled from a permanent cabin or control station, or remotely controlled with more than 3 powered operations", unitOfCompetency: "TLILIC0016", jurisdictions: "ALL", covers: [] },
  { code: "CV", name: "Vehicle loading crane", category: "Cranes", scope: "Vehicle loading crane (e.g. truck-mounted knuckle boom) with capacity of 10 metre-tonnes or more", unitOfCompetency: "TLILIC0024", jurisdictions: "ALL", covers: [] },
  { code: "CN", name: "Non-slewing mobile crane", category: "Cranes", scope: "Non-slewing mobile crane over 3 t (e.g. Franna-type pick-and-carry; telehandlers over 3 t)", unitOfCompetency: "TLILIC0040", jurisdictions: "ALL", covers: [] },
  { code: "C2", name: "Slewing mobile crane – up to 20 t", category: "Cranes", scope: "Slewing mobile crane with capacity up to 20 t", unitOfCompetency: "TLILIC0022", jurisdictions: "ALL", covers: ["CV", "CN", "RS"] },
  { code: "C6", name: "Slewing mobile crane – up to 60 t", category: "Cranes", scope: "Slewing mobile crane with capacity up to 60 t", unitOfCompetency: "TLILIC0023", jurisdictions: "ALL", covers: ["C2", "CV", "CN", "RS"] },
  { code: "C1", name: "Slewing mobile crane – up to 100 t", category: "Cranes", scope: "Slewing mobile crane with capacity up to 100 t", unitOfCompetency: "TLILIC0021", jurisdictions: "ALL", covers: ["C6", "C2", "CV", "CN", "RS"] },
  { code: "C0", name: "Slewing mobile crane – open (over 100 t)", category: "Cranes", scope: "Slewing mobile crane with capacity over 100 t", unitOfCompetency: "TLILIC0020", jurisdictions: "ALL", covers: ["C1", "C6", "C2", "CV", "CN", "RS"] },
  { code: "RS", name: "Reach stacker", category: "Cranes", scope: "Reach stacker over 3 t with an attachment for lifting, moving and travelling with shipping containers (excludes portainer cranes)", unitOfCompetency: "TLILIC0011", jurisdictions: "ALL", covers: [] },
  { code: "HM", name: "Materials hoist", category: "Hoists", scope: "Operating a materials hoist (cantilever platform)", unitOfCompetency: "CPCCLHS3002", jurisdictions: "ALL", covers: [] },
  { code: "HP", name: "Personnel and materials hoist", category: "Hoists", scope: "Operating a personnel and materials hoist", unitOfCompetency: "CPCCLHS3001", jurisdictions: "ALL", covers: ["HM"] },
  { code: "WP", name: "Boom-type elevating work platform", category: "Hoists", scope: "Boom-type EWP with a boom length of 11 m or more", unitOfCompetency: "TLILIC0005", jurisdictions: "ALL", covers: [] },
  { code: "PB", name: "Concrete placing boom", category: "Hoists", scope: "Operating a concrete placing boom (truck-mounted or static concrete boom pump)", unitOfCompetency: "CPCCLBM3001", jurisdictions: "ALL", covers: [] },
  { code: "LF", name: "Forklift truck", category: "Forklifts", scope: "Powered industrial truck with a mast and elevating load carriage with forks or another attachment (excludes order-pickers)", unitOfCompetency: "TLILIC0003", jurisdictions: "ALL", covers: [] },
  { code: "LO", name: "Order-picking forklift truck", category: "Forklifts", scope: "Forklift where the operator's controls are on the load-handling platform and the operator rises with the platform", unitOfCompetency: "TLILIC0004", jurisdictions: "ALL", covers: [] },
  { code: "BS", name: "Standard boiler operation", category: "Pressure equipment", scope: "Operating a boiler with a single fuel source and no economiser, superheater or reheater", unitOfCompetency: "MSMBLIC001", jurisdictions: "ALL", covers: [] },
  { code: "BA", name: "Advanced boiler operation", category: "Pressure equipment", scope: "Operating a boiler, incl. standard boilers and boilers with economisers, superheaters, reheaters or multiple fuel sources", unitOfCompetency: "MSMBLIC002", jurisdictions: "ALL", covers: ["BS"] },
  { code: "TO", name: "Steam turbine operation", category: "Pressure equipment", scope: "Operating a steam turbine with output of 500 kW or more", unitOfCompetency: "UEPOPL004", jurisdictions: "ALL", covers: [] },
  { code: "ES", name: "Reciprocating steam engine operation", category: "Pressure equipment", scope: "Operating a reciprocating steam engine with a piston diameter over 250 mm", unitOfCompetency: "UEPOPL003", jurisdictions: "ALL", covers: [] },
  { code: "TV", name: "Non-slewing telehandler (over 3 t)", category: "Cranes", scope: "Non-slewing telehandler with rated capacity over 3 t. Issued by WorkSafe Victoria only (from 1 July 2024); recognised in other states", unitOfCompetency: "NAT11249001", jurisdictions: ["VIC"], covers: [] },
];

export type JurisdictionDef = {
  code: string;
  regulator: string;
  legislation: string;
  /** how many classes it issues */
  classesIssued: number;
  /** how a licence is checked with the regulator */
  verification: string;
  /** the exact page of the regulator's register. Null where there is none or Levi has not supplied it: never guessed. */
  verifyUrl: string | null;
  /** how to reach the check where the address is not the check itself (a path through the site, or a phone line). As supplied by Levi. */
  verifyNote?: string;
};

export const JURISDICTIONS: JurisdictionDef[] = [
  { code: "NSW", regulator: "SafeWork NSW", legislation: "WHS Regulation 2017 (NSW)", classesIssued: 29, verification: "Verify NSW public register (via the SafeWork NSW \"Check a licence\" page). A digital licence is available in the Service NSW app.", verifyUrl: "https://www.service.nsw.gov.au/transaction/check-a-high-risk-work-licence" },
  { code: "VIC", regulator: "WorkSafe Victoria", legislation: "OHS Regulations 2017 (Vic)", classesIssued: 30, verification: "WorkSafe \"Validate a licence\" service.", verifyUrl: "https://www.worksafe.vic.gov.au/digital-licences" },
  { code: "QLD", regulator: "Workplace Health and Safety Queensland (WHSQ)", legislation: "WHS Regulation 2011 (Qld)", classesIssued: 29, verification: "WHSQ HRW licence register. A digital licence is in the Service Queensland app since December 2026; employers can accept a digital or a physical licence.", verifyUrl: "https://fswqap.worksafe.qld.gov.au/hrwor/search" },
  { code: "WA", regulator: "WorkSafe WA", legislation: "WHS (General) Regulations 2022 (WA)", classesIssued: 29, verification: "WorkSafe WA licence check.", verifyUrl: "https://www.commerce.wa.gov.au/worksafe/worksafe-licence-and-registration-search" },
  { code: "SA", regulator: "SafeWork SA", legislation: "WHS Regulations 2012 (SA)", classesIssued: 29, verification: "SafeWork SA licence check.", verifyUrl: "https://www.safework.sa.gov.au", verifyNote: "From the home page go to Licence & Registration, then High Risk Work Licence Check." },
  { code: "TAS", regulator: "WorkSafe Tasmania", legislation: "WHS Regulations 2022 (Tas)", classesIssued: 29, verification: "WorkSafe Tasmania licence check.", verifyUrl: null, verifyNote: "No online check has been found. Call WorkSafe Tasmania on 1300 366 322." },
  { code: "NT", regulator: "NT WorkSafe", legislation: "WHS (National Uniform Legislation) Regulations (NT)", classesIssued: 29, verification: "NT WorkSafe licence check.", verifyUrl: "https://service.nt.gov.au/services/work-employment/high-risk-work/check-high-risk-work-licence" },
  { code: "ACT", regulator: "WorkSafe ACT", legislation: "WHS Regulation 2011 (ACT)", classesIssued: 29, verification: "WorkSafe ACT licence check.", verifyUrl: "https://www.accesscanberra.act.gov.au/business-and-work/high-risk-work-licences" },
];

/** The ticket kind for a national HRW licence card: one card, with every class on it. Older cards were one ticket per kind of work. */
export const HRW_LICENCE_KIND = "High risk work licence";

/** The ticket kinds that hold a card which is not a national HRW licence. They also sit in the pick list of ticket kinds. */
export const CARD_KINDS = {
  yellowCard: "Yellow card (EWP under 11 m)",
  goldCard: "Gold card (telehandler)",
  vocEarthmoving: "Verification of competency, earthmoving plant",
  vocPiling: "Verification of competency, piling rig",
} as const;

/** What the person has to say about the machine for the licence to be worked out. */
export type RoleOptions = {
  /** the crane's capacity, or the telehandler's rated capacity, in tonnes */
  tonnes?: number;
  /** a boiler with an economiser, superheater, reheater or more than one fuel source */
  advancedBoiler?: boolean;
};

export type HrwRule = {
  /** the lowest class, shown as the prompt */
  minimum: string;
  /** any one of these satisfies the role, once the classes each one covers are counted */
  accepted: string[];
  /** the class needed depends on the crane's capacity. The first step the capacity fits is used; a null upper limit is "over the last". */
  byCapacity?: { upToTonnes: number | null; accepted: string[] }[];
  /** a boiler with an economiser, superheater, reheater or several fuel sources needs this instead */
  advancedAccepted?: string[];
  /** the licence is only needed when the machine is rated over this many tonnes. Needed when the capacity is not known. */
  onlyOverTonnes?: number;
};

export type RoleDef = {
  id: string;
  /** what the person picking a role sees */
  name: string;
  group: "High risk work" | "Cards and competencies";
  /** other names for the same role, so records typed before this list existed still match */
  aliases: string[];
  /** the HRW licence the role needs, when it needs one */
  hrw?: HrwRule;
  /** ticket kinds the role needs that are not an HRW licence, such as a yellow card */
  cards: string[];
  /** what to ask about the machine, with the question as the person sees it */
  askTonnes?: string;
  askAdvancedBoiler?: boolean;
  /** plain words shown with the role */
  note?: string;
};

const NSLEW = ["CN", "C2", "C6", "C1", "C0"];
const SLEW = ["C2", "C6", "C1", "C0"];

export const ROLES: RoleDef[] = [
  { id: "scaffolder", name: "Scaffolder", group: "High risk work", aliases: ["Scaffold"], cards: [], hrw: { minimum: "SB", accepted: ["SB", "SI", "SA"] }, note: "Scaffolding classes are Basic, Intermediate and Advanced; a higher class counts for a lower one." },
  { id: "dogger", name: "Dogger", group: "High risk work", aliases: ["Dogman"], cards: [], hrw: { minimum: "DG", accepted: ["DG", "RB", "RI", "RA"] }, note: "Any rigging class includes dogging." },
  { id: "rigger", name: "Rigger", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "RB", accepted: ["RB", "RI", "RA"] } },
  { id: "tower-crane", name: "Tower crane operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "CT", accepted: ["CT"] } },
  { id: "self-erecting-tower-crane", name: "Self-erecting tower crane operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "CS", accepted: ["CS"] } },
  { id: "derrick-crane", name: "Derrick crane operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "CD", accepted: ["CD"] } },
  { id: "portal-boom-crane", name: "Portal boom crane operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "CP", accepted: ["CP"] } },
  { id: "bridge-gantry-crane", name: "Bridge / gantry crane operator", group: "High risk work", aliases: ["Bridge and gantry crane operator"], cards: [], hrw: { minimum: "CB", accepted: ["CB"] }, note: "Only when it is controlled from a cabin or control station, or by remote with more than 3 powered operations. Pendant-controlled with 3 or fewer needs no HRW licence." },
  { id: "vehicle-loading-crane", name: "Vehicle loading crane operator (truck crane / knuckle boom, 10 metre-tonnes or more)", group: "High risk work", aliases: ["Vehicle loading crane operator"], cards: [], hrw: { minimum: "CV", accepted: ["CV", ...SLEW] }, note: "Under 10 metre-tonnes needs no HRW licence." },
  { id: "non-slewing-mobile-crane", name: "Non-slewing mobile crane operator (pick-and-carry)", group: "High risk work", aliases: ["Non-slewing mobile crane operator", "Franna operator"], cards: [], hrw: { minimum: "CN", accepted: NSLEW }, note: "Rated over 3 tonnes. At 3 tonnes or less no HRW licence is needed." },
  { id: "slewing-mobile-crane", name: "Slewing mobile crane operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "C2", accepted: SLEW, byCapacity: [{ upToTonnes: 20, accepted: SLEW }, { upToTonnes: 60, accepted: ["C6", "C1", "C0"] }, { upToTonnes: 100, accepted: ["C1", "C0"] }, { upToTonnes: null, accepted: ["C0"] }] }, askTonnes: "Largest crane they will run, in tonnes", note: "Up to 20 t needs C2 or higher, up to 60 t C6 or higher, up to 100 t C1 or higher, over 100 t C0." },
  { id: "reach-stacker", name: "Reach stacker operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "RS", accepted: ["RS", ...SLEW] } },
  { id: "telehandler", name: "Telehandler operator", group: "High risk work", aliases: ["Telehandler operator (>3 t, non-slewing)"], cards: [CARD_KINDS.goldCard], hrw: { minimum: "CN", accepted: [...NSLEW, "TV"], onlyOverTonnes: 3 }, askTonnes: "Rated capacity of the telehandler, in tonnes", note: "Everyone who runs a telehandler needs the gold card. Over 3 tonnes they also need an HRW class: non-slewing mobile crane, a slewing crane class, or TV, which is valid in every state. A slewing telehandler needs a slewing mobile crane class. One fitted with an EWP basket of 11 m or more also needs WP." },
  { id: "materials-hoist", name: "Materials hoist operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "HM", accepted: ["HM", "HP"] } },
  { id: "personnel-materials-hoist", name: "Personnel & materials hoist operator", group: "High risk work", aliases: ["Personnel and materials hoist operator"], cards: [], hrw: { minimum: "HP", accepted: ["HP"] } },
  { id: "boom-ewp-11", name: "EWP operator (boom 11 m or more)", group: "High risk work", aliases: ["EWP operator (boom type)"], cards: [], hrw: { minimum: "WP", accepted: ["WP"] }, note: "A boom under 11 m, and any scissor lift, needs the yellow card and no HRW licence." },
  { id: "concrete-placing-boom", name: "Concrete placing boom operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "PB", accepted: ["PB"] } },
  { id: "forklift", name: "Forklift operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "LF", accepted: ["LF"] }, note: "LF does not cover order-picking forklifts, and LO does not cover LF." },
  { id: "order-picker", name: "Order picker operator", group: "High risk work", aliases: ["Order-picking forklift operator"], cards: [], hrw: { minimum: "LO", accepted: ["LO"] } },
  { id: "boiler", name: "Boiler operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "BS", accepted: ["BS", "BA"], advancedAccepted: ["BA"] }, askAdvancedBoiler: true, note: "A boiler with an economiser, superheater, reheater or more than one fuel source needs BA." },
  { id: "steam-turbine", name: "Steam turbine operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "TO", accepted: ["TO"] } },
  { id: "steam-engine", name: "Reciprocating steam engine operator", group: "High risk work", aliases: [], cards: [], hrw: { minimum: "ES", accepted: ["ES"] } },
  { id: "scissor-lift", name: "Scissor lift operator", group: "Cards and competencies", aliases: ["Scissor lift"], cards: [CARD_KINDS.yellowCard], note: "No HRW licence. The yellow card covers scissor lifts and booms under 11 m." },
  { id: "boom-ewp-under-11", name: "EWP operator (boom under 11 m)", group: "Cards and competencies", aliases: [], cards: [CARD_KINDS.yellowCard], note: "No HRW licence. A boom of 11 m or more needs the WP class." },
  { id: "excavator", name: "Excavator operator", group: "Cards and competencies", aliases: [], cards: [CARD_KINDS.vocEarthmoving], note: "A verification of competency, not an HRW licence. Check with your WHS adviser if it is used as a crane." },
  { id: "loader", name: "Loader operator", group: "Cards and competencies", aliases: ["Backhoe operator"], cards: [CARD_KINDS.vocEarthmoving], note: "A verification of competency, not an HRW licence." },
  { id: "skid-steer", name: "Skid-steer operator", group: "Cards and competencies", aliases: [], cards: [CARD_KINDS.vocEarthmoving], note: "A verification of competency, not an HRW licence." },
  { id: "dozer", name: "Dozer operator", group: "Cards and competencies", aliases: [], cards: [CARD_KINDS.vocEarthmoving], note: "A verification of competency, not an HRW licence." },
  { id: "roller", name: "Roller operator", group: "Cards and competencies", aliases: [], cards: [CARD_KINDS.vocEarthmoving], note: "A verification of competency, not an HRW licence." },
  { id: "piling-rig", name: "Piling rig operator", group: "Cards and competencies", aliases: [], cards: [CARD_KINDS.vocPiling], note: "A verification of competency, not an HRW licence." },
];
