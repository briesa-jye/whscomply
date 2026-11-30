import type {
  EmissionFactorSet,
  LevyAreaLocation,
  LevyRate,
  MaterialType,
  Source,
  TrackingRule,
  WasteClass,
} from "./types";

/**
 * NSW reference data. Every row carries a source. `verified: false` means nobody has checked it against the source yet,
 * and the interface says so wherever the value is shown. Nothing here is used by name in application code.
 */

const EPA_CLASSIFY: Source = {
  doc: "NSW EPA, Waste Classification Guidelines Part 1: Classifying waste",
  section: "Six-step process",
  url: "https://www.epa.nsw.gov.au/your-environment/waste/classifying-waste",
  retrieved: null,
  verified: false,
};

const POEO_SCH1: Source = {
  doc: "Protection of the Environment Operations Act 1997 (NSW)",
  section: "Schedule 1, clause 49 (waste classes)",
  url: "https://legislation.nsw.gov.au/view/html/inforce/current/act-1997-156",
  retrieved: null,
  verified: false,
};

export const NSW_CLASSES: WasteClass[] = [
  {
    jurisdiction: "NSW",
    code: "special",
    name: "Special waste",
    description:
      "Includes asbestos waste, waste tyres and clinical and related waste. Has its own handling, transport and disposal rules.",
    special: true,
    hazardous: false,
    trackable: true,
    levyLiable: true,
    requiresLicensedReceiver: true,
    source: POEO_SCH1,
  },
  {
    jurisdiction: "NSW",
    code: "liquid",
    name: "Liquid waste",
    description: "Waste that is a liquid or has free liquids, such as wash water, oils and sludges.",
    special: false,
    hazardous: false,
    trackable: true,
    levyLiable: false,
    requiresLicensedReceiver: true,
    source: POEO_SCH1,
  },
  {
    jurisdiction: "NSW",
    code: "hazardous",
    name: "Hazardous waste",
    description:
      "Waste with hazardous characteristics, such as many paints, solvents, lead paint residues and contaminated soils above the limits.",
    special: false,
    hazardous: true,
    trackable: true,
    levyLiable: true,
    requiresLicensedReceiver: true,
    source: POEO_SCH1,
  },
  {
    jurisdiction: "NSW",
    code: "restricted",
    name: "Restricted solid waste",
    description: "Solid waste that is not hazardous but is more contaminated than general solid waste.",
    special: false,
    hazardous: false,
    trackable: false,
    levyLiable: true,
    requiresLicensedReceiver: true,
    source: POEO_SCH1,
  },
  {
    jurisdiction: "NSW",
    code: "gsw-putrescible",
    name: "General solid waste (putrescible)",
    description: "General solid waste that rots, such as food and vegetation mixed with other waste.",
    special: false,
    hazardous: false,
    trackable: false,
    levyLiable: true,
    requiresLicensedReceiver: false,
    source: POEO_SCH1,
  },
  {
    jurisdiction: "NSW",
    code: "gsw-non-putrescible",
    name: "General solid waste (non-putrescible)",
    description:
      "Most clean construction and demolition waste: concrete, brick, timber, plasterboard, metals and mixed building waste.",
    special: false,
    hazardous: false,
    trackable: false,
    levyLiable: true,
    requiresLicensedReceiver: false,
    source: POEO_SCH1,
  },
];

export const NSW_MATERIALS: MaterialType[] = [
  { id: "concrete", name: "Concrete", group: "Masonry and concrete", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "masonry", density: 1.4 },
  { id: "brick", name: "Brick and masonry", group: "Masonry and concrete", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "masonry", density: 1.2 },
  { id: "asphalt", name: "Asphalt", group: "Masonry and concrete", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "asphalt", density: 1.3 },
  { id: "soil-venm", name: "Soil: virgin excavated natural material", group: "Soil", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "soil", density: 1.5, hint: "Only if it meets the VENM definition. Confirm before it goes anywhere." },
  { id: "soil-enm", name: "Soil: excavated natural material", group: "Soil", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "soil", density: 1.5, hint: "Needs an ENM order and exemption to be reused." },
  { id: "soil-contaminated", name: "Soil: contaminated or unknown", group: "Soil", defaultClass: { NSW: "restricted" }, recoverable: false, efCategory: "soil", density: 1.6, needsAssessment: true, hint: "Test before moving. The lab report decides the class." },
  { id: "timber-clean", name: "Timber: clean", group: "Timber", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "timber", density: 0.25 },
  { id: "timber-treated", name: "Timber: treated", group: "Timber", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: false, efCategory: "timber", density: 0.3, hint: "Treated timber usually cannot go to green-waste or biomass recyclers." },
  { id: "plasterboard", name: "Plasterboard", group: "Plasterboard and glass", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "plasterboard", density: 0.3 },
  { id: "glass", name: "Glass", group: "Plasterboard and glass", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "glass", density: 0.5 },
  { id: "metals", name: "Metals", group: "Metals", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "metals", density: 0.5 },
  { id: "plastics", name: "Plastics", group: "Plastics and paper", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "plastics", density: 0.1 },
  { id: "cardboard", name: "Cardboard and paper", group: "Plastics and paper", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: true, efCategory: "paper", density: 0.1 },
  { id: "vegetation", name: "Vegetation", group: "Green waste", defaultClass: { NSW: "gsw-putrescible" }, recoverable: true, efCategory: "green", density: 0.2 },
  { id: "mixed", name: "Mixed construction and demolition", group: "Mixed", defaultClass: { NSW: "gsw-non-putrescible" }, recoverable: false, efCategory: "mixed", density: 0.4, hint: "Mixed skips often go to landfill unless the facility sorts them. Ask the facility its recovery rate." },
  { id: "acm", name: "Asbestos-containing material", group: "Hazardous", defaultClass: { NSW: "special" }, recoverable: false, efCategory: "asbestos", density: 0.3, hint: "Special waste. Needs a licensed receiver and may need EPA tracking." },
  { id: "hazardous-items", name: "Paint, solvents, lead paint, batteries", group: "Hazardous", defaultClass: { NSW: "hazardous" }, recoverable: false, efCategory: "hazardous", density: 1, needsAssessment: true },
  { id: "ewaste", name: "E-waste", group: "Hazardous", defaultClass: { NSW: "hazardous" }, recoverable: true, efCategory: "ewaste", density: 0.3 },
];

const LEVY_SRC: Source = {
  doc: "NSW EPA, Waste levy",
  section: "Waste levy rates",
  url: "https://www.epa.nsw.gov.au/your-environment/waste/waste-levy",
  retrieved: null,
  verified: false,
  note: "2025-26 figures supplied by the project owner from the EPA page. Check against the EPA before use.",
};

/**
 * 2026-27 rates are not loaded: the EPA announced they would not rise by more than CPI, but the figures were not available.
 * Until a workspace owner adds them, levy for dates from 1 July 2026 shows "rate not loaded" rather than reusing the old rate.
 */
export const NSW_LEVY_RATES: LevyRate[] = [
  { id: "nsw-2526-met", jurisdiction: "NSW", area: "Metropolitan", ratePerTonne: 174.2, effectiveFrom: "2025-07-01", effectiveTo: "2026-06-30", source: LEVY_SRC },
  { id: "nsw-2526-reg", jurisdiction: "NSW", area: "Regional", ratePerTonne: 100.3, effectiveFrom: "2025-07-01", effectiveTo: "2026-06-30", source: LEVY_SRC },
];

const LGA_SRC: Source = {
  doc: "NSW EPA, Waste levy: where the levy applies",
  url: "https://www.epa.nsw.gov.au/your-environment/waste/waste-levy",
  retrieved: null,
  verified: false,
  note: "Only some local government areas are listed. Confirm each against the EPA list, or pick the levy area by hand.",
};

const lga = (name: string, area: LevyAreaLocation["area"], places: string[]): LevyAreaLocation => ({
  jurisdiction: "NSW",
  lga: name,
  area,
  places,
  source: LGA_SRC,
});

export const NSW_LEVY_AREAS: LevyAreaLocation[] = [
  lga("shellharbour", "Metropolitan", ["shellharbour", "albion park", "shell cove", "oak flats", "warilla", "barrack heights", "lake illawarra"]),
  lga("wollongong", "Metropolitan", ["wollongong", "figtree", "corrimal", "dapto", "thirroul", "fairy meadow", "unanderra", "port kembla", "helensburgh"]),
  lga("kiama", "Metropolitan", ["kiama", "gerringong", "jamberoo"]),
  lga("inner west", "Metropolitan", ["newtown", "marrickville", "leichhardt", "balmain", "ashfield", "petersham", "enmore", "stanmore", "dulwich hill", "summer hill"]),
  lga("city of sydney", "Metropolitan", ["sydney", "surry hills", "redfern", "pyrmont", "ultimo", "glebe", "waterloo", "alexandria"]),
  lga("parramatta", "Metropolitan", ["parramatta", "westmead", "granville", "harris park"]),
  lga("northern beaches", "Metropolitan", ["manly", "dee why", "brookvale", "mona vale", "avalon"]),
];

const TRACK_SRC: Source = {
  doc: "NSW EPA, Waste tracking (Integrated Waste Tracking Solution)",
  url: "https://www.epa.nsw.gov.au/your-environment/waste/tracking-waste",
  retrieved: null,
  verified: false,
  note: "Thresholds and exemptions to be confirmed by the person who owns compliance before customers rely on them.",
};

export const NSW_TRACKING: TrackingRule[] = [
  {
    id: "nsw-asbestos-load",
    jurisdiction: "NSW",
    appliesTo: "material:acm",
    thresholdKg: 100,
    thresholdM2: 10,
    effectiveFrom: "2020-01-01",
    effectiveTo: null,
    system: "EPA Integrated Waste Tracking Solution (IWTS)",
    requirement: "Asbestos waste of 100 kg or more, or 10 m² or more of asbestos sheeting, in a load is tracked in the EPA system.",
    steps: [
      "Check the load against the threshold on the EPA tracking page.",
      "The person responsible for the waste records the consignment in the EPA system.",
      "Make sure the transporter and the receiving facility each complete their part of the record.",
      "Type the EPA consignment reference into this load.",
    ],
    source: TRACK_SRC,
  },
  {
    id: "nsw-leaves-state",
    jurisdiction: "NSW",
    appliesTo: "any-levy-area",
    leavesState: true,
    effectiveFrom: "2020-01-01",
    effectiveTo: null,
    system: "EPA Integrated Waste Tracking Solution (IWTS)",
    requirement: "Waste from the levy area going out of NSW is tracked, and the consignor carries the obligation.",
    steps: [
      "Confirm the waste started in the levy area and is going to a facility outside NSW.",
      "The consignor records the movement in the EPA system before it leaves.",
      "Type the EPA reference into this load.",
    ],
    source: TRACK_SRC,
  },
  {
    id: "nsw-special-class",
    jurisdiction: "NSW",
    appliesTo: "special",
    effectiveFrom: "2020-01-01",
    effectiveTo: null,
    system: "EPA Integrated Waste Tracking Solution (IWTS)",
    requirement: "Some special waste (for example waste tyres and clinical waste) has its own tracking rules.",
    steps: [
      "Check the EPA tracking page for this waste type.",
      "If tracking applies, record the movement in the EPA system and enter the reference here.",
    ],
    source: TRACK_SRC,
  },
];

const EF_SRC: Source = {
  doc: "Placeholder factors. To be replaced from the National Greenhouse Accounts Factors (DCCEEW) or the NABERS / embodied carbon databook tables.",
  url: "https://www.dcceew.gov.au/climate-change/publications/national-greenhouse-accounts-factors",
  retrieved: null,
  verified: false,
  note: "These numbers are indicative placeholders so the maths can run. They are not published factors.",
};

const T = (category: string, landfill: number, recycled: number, reused = 0, energy = landfill * 0.4) =>
  [
    { category, treatment: "landfill" as const, kgCO2ePerTonne: landfill },
    { category, treatment: "recycled" as const, kgCO2ePerTonne: recycled },
    { category, treatment: "reused" as const, kgCO2ePerTonne: reused },
    { category, treatment: "energy" as const, kgCO2ePerTonne: energy },
    { category, treatment: "transfer" as const, kgCO2ePerTonne: landfill },
  ];

export const DRAFT_FACTORS_2026: EmissionFactorSet = {
  id: "draft-2026",
  name: "Draft indicative factors 2026 (not published figures)",
  publisher: "Placeholder",
  year: 2026,
  status: "draft",
  basis: "kg CO2-e per tonne of waste, by treatment",
  scope: "Scope 3, GHG Protocol category 5 (waste generated in operations)",
  factors: [
    ...T("masonry", 10, 4),
    ...T("asphalt", 10, 4),
    ...T("soil", 5, 3),
    ...T("timber", 900, 20),
    ...T("plasterboard", 250, 30),
    ...T("glass", 10, 15),
    ...T("metals", 10, -50),
    ...T("plastics", 20, 40),
    ...T("paper", 700, 30),
    ...T("green", 500, 20),
    ...T("mixed", 250, 60),
    ...T("asbestos", 10, 10),
    ...T("hazardous", 50, 50),
    ...T("ewaste", 30, 20),
  ],
  transport: [
    { vehicle: "Skip truck", kgCO2ePerTonneKm: 0.15 },
    { vehicle: "Tipper / truck and dog", kgCO2ePerTonneKm: 0.1 },
    { vehicle: "Semi-trailer", kgCO2ePerTonneKm: 0.06 },
  ],
  source: EF_SRC,
};
