// Set NEXT_PUBLIC_SITE_URL in the host's env vars to the live domain.
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.whscomply.com.au"
).replace(/\/$/, "");
export const SITE_NAME = "WHSCOMPLY";
export const CONTACT_EMAIL = "hello@whscomply.com";
export const LAST_UPDATED = "2026-12-28";
export const DEFAULT_DESCRIPTION =
  "Construction management and WHS compliance software for Australian builders: programme, site diary, drawings, RFIs, submittals, defects, forms, timesheets, subcontractors, SWMS, inductions and an audit pack.";
export const TAGLINE = "Run the whole build. Prove the safety.";
export const KEYWORDS = [
  "construction management software",
  "construction management software Australia",
  "WHS compliance software",
  "construction WHS software",
  "builder project management software",
  "SWMS software",
  "site induction app",
  "white card tracking",
  "construction programme software",
  "Gantt chart construction",
  "site diary app",
  "drawing register software",
  "RFI software",
  "submittal software",
  "defect management software",
  "digital forms and inspections",
  "construction timesheets",
  "subcontractor portal",
  "subcontractor prequalification",
  "incident reporting construction",
  "permit to work software",
  "plant register software",
  "chemical register SDS",
  "WHS audit pack",
];
export const PLANS = [
  { name: "Sole Trader", price: 99, blurb: "Up to 3 active workers and 10 active subcontractors" },
  { name: "Small", price: 249, blurb: "Up to 10 active workers and 15 active subcontractors" },
  { name: "Medium", price: 549, blurb: "11 to 30 active workers and up to 50 active subcontractors" },
] as const;
