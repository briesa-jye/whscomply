/**
 * Builder plans, priced by size: how many of the builder's own workers and how many subcontractors are active.
 * Projects are unlimited on every plan, and a subcontractor's own account is free.
 */
export const BUILDER_PLANS = [
  {
    name: "Sole Trader",
    price: 99,
    covers: "Up to 3 active workers and 10 active subcontractors",
    workers: 3,
    subs: 10,
    blurb: "For a builder working mostly on their own.",
  },
  {
    name: "Small",
    price: 249,
    covers: "Up to 10 active workers and 15 active subcontractors",
    workers: 10,
    subs: 15,
    blurb: "For a builder with a small crew.",
  },
  {
    name: "Medium",
    price: 549,
    covers: "11 to 30 active workers and up to 50 active subcontractors",
    workers: 30,
    subs: 50,
    blurb: "For a growing builder with a bigger team.",
  },
] as const;

export type BuilderPlan = (typeof BUILDER_PLANS)[number]["name"];
export const planPrice = (name: string) =>
  BUILDER_PLANS.find((p) => p.name === name)?.price ?? 0;
export const TRIAL_DAYS = 14;

/** Said wherever the limits are, so "active" is never left to guess. */
export const ACTIVE_MEANS = "Active means on a live project. Finish a job and that room is free again.";

/** Above the largest plan: no listed price and no self-serve sign up, we talk first. */
export const ENTERPRISE = {
  name: "Enterprise",
  covers: "31 or more active workers and unlimited subcontractors",
  blurb: "For larger builders with big teams.",
  href: "/enterprise",
} as const;
