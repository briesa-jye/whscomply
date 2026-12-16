/** Builder plans. Subcontractors are free: a builder onboards them from their own dashboard. */
export const BUILDER_PLANS = [
  {
    name: "Small",
    price: 149,
    projects: "Up to 3 live projects",
    limit: 3 as number | null,
    blurb: "For a builder with a few live sites.",
  },
  {
    name: "Medium",
    price: 349,
    projects: "Up to 7 live projects",
    limit: 7 as number | null,
    blurb: "For a builder running several projects at once.",
  },
  {
    name: "Large",
    price: 549,
    projects: "Up to 15 live projects",
    limit: 15 as number | null,
    blurb: "For a multi-site builder with a safety team.",
  },
] as const;

export type BuilderPlan = (typeof BUILDER_PLANS)[number]["name"];
export const planPrice = (name: string) =>
  BUILDER_PLANS.find((p) => p.name === name)?.price ?? 0;
export const TRIAL_DAYS = 14;

/** Above the largest plan: no listed price and no self-serve sign up, we talk first. */
export const ENTERPRISE = {
  name: "Enterprise",
  projects: "More than 15 live projects",
  blurb: "For larger builders with many sites.",
  href: "/enterprise",
} as const;
