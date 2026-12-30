"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon, type IconName } from "./Icons";
import { AI_CAPS } from "@/lib/ai-caps";
import { ACTIVE_MEANS, ENTERPRISE } from "@/lib/plans";

type Plan = {
  name: string;
  icon: IconName;
  /** null means priced on enquiry */
  price: number | null;
  blurb: string;
  badge?: string;
  top: string[];
  lead: string;
  features: string[];
};

const plans: Plan[] = [
  {
    name: "Sole Trader",
    icon: "user",
    price: 99,
    blurb: "For a builder working mostly on their own.",
    top: [
      "Up to 3 active workers",
      "Up to 10 active subcontractors",
      "Unlimited projects",
      `${AI_CAPS["Sole Trader"]} AI requests a month`,
    ],
    lead: "What's included:",
    features: [
      "SWMS library and gate sign-on",
      "Incident and near miss reports",
      "Licence and white card alerts before expiry",
      "Toolbox talks with attendance",
      "Audit pack export",
    ],
  },
  {
    name: "Small",
    icon: "users",
    price: 249,
    blurb: "For a builder with a small crew.",
    badge: "Popular",
    top: [
      "Up to 10 active workers",
      "Up to 15 active subcontractors",
      "Unlimited projects",
      `${AI_CAPS.Small} AI requests a month`,
    ],
    lead: "What's included:",
    features: [
      "SWMS library and gate sign-on",
      "Incident and near miss reports",
      "Licence and white card alerts before expiry",
      "Toolbox talks with attendance",
      "Audit pack export",
    ],
  },
  {
    name: "Medium",
    icon: "store",
    price: 549,
    blurb: "For a growing builder with a bigger team.",
    top: [
      "11 to 30 active workers",
      "Up to 50 active subcontractors",
      "Unlimited projects",
      `${AI_CAPS.Medium} AI requests a month`,
    ],
    lead: "Everything in Small, plus:",
    features: [
      "Site inductions with sign-on and sign-off",
      "Inspections and corrective actions",
      "Subcontractor prequalification and approved lists",
      "Read-only access for inspectors and clients",
      "Priority support",
    ],
  },
  {
    name: ENTERPRISE.name,
    icon: "building",
    price: null,
    blurb: ENTERPRISE.blurb,
    top: ["31 or more active workers", "Unlimited subcontractors", "Unlimited projects", "AI requests agreed with you"],
    lead: "Everything in Medium, plus:",
    features: [
      "Company-wide compliance reporting",
      "Single sign-on",
      "Onboarding and migration help",
      "A named contact",
    ],
  },
];

const DEFAULT = "Small";

export function PricingGrid() {
  const [active, setActive] = useState(DEFAULT);

  return (
    <>
    <div
      data-stagger
      className="mx-auto mt-14 grid max-w-7xl items-stretch gap-5 px-5 sm:px-8 md:grid-cols-2 xl:grid-cols-4"
      onMouseLeave={() => setActive(DEFAULT)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setActive(DEFAULT);
      }}
    >
      {plans.map((p) => {
        const on = active === p.name;
        return (
          <article
            key={p.name}
            onMouseEnter={() => setActive(p.name)}
            onFocus={() => setActive(p.name)}
            className={`flex flex-col rounded-[2rem] border p-7 transition-all duration-300 ease-out ${
              on
                ? "z-10 border-ink bg-ink text-bg shadow-[0_30px_70px_-30px_oklch(0.23_0.02_255/0.6)] md:-translate-y-2 md:scale-[1.04]"
                : "border-line bg-surface"
            }`}
          >
            <div className="flex items-start justify-between">
              <span className={on ? "text-accent" : "text-ink"}>
                <Icon name={p.icon} className="h-9 w-9" />
              </span>
              {p.badge && (
                <span className="rounded-full bg-accent px-3 py-1 font-mono text-[0.65rem] font-medium uppercase tracking-widest text-ink">
                  {p.badge}
                </span>
              )}
            </div>

            <h2 className="mt-6 font-display text-3xl font-extrabold tracking-tight">
              {p.name}
            </h2>
            <p
              className={`mt-2 min-h-12 text-sm ${on ? "text-bg/75" : "text-ink-soft"}`}
            >
              {p.blurb}
            </p>

            <p className="mt-6 font-display text-4xl font-extrabold tracking-tight">
              {p.price === null ? (
                "Let's talk"
              ) : (
                <>
                  ${p.price}
                  <span className={`ml-1 text-base font-semibold ${on ? "text-bg/75" : "text-ink-soft"}`}>/ month + GST</span>
                </>
              )}
            </p>
            <p
              className={`mt-1 text-sm ${on ? "text-bg/75" : "text-ink-soft"}`}
            >
              {p.price === null ? "Priced to fit your business." : "14-day free trial, card needed. Cancel anytime."}
            </p>

            <Link
              href={p.price === null ? ENTERPRISE.href : `/signup?plan=${encodeURIComponent(p.name)}`}
              className={`mt-7 rounded-xl px-5 py-3.5 text-center font-semibold transition-colors duration-200 ${
                on
                  ? "bg-bg text-ink hover:bg-surface"
                  : "bg-ink text-bg hover:bg-ink/85"
              }`}
            >
              {p.price === null ? "Contact us" : "Start free trial"}
            </Link>

            <hr className={`my-7 ${on ? "border-bg/20" : "border-line"}`} />

            <ul className="space-y-3 font-medium">
              {p.top.map((t) => (
                <li key={t} className="flex gap-3">
                  <span
                    className={`mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full ${on ? "bg-accent" : "bg-ink"}`}
                  />
                  {t}
                </li>
              ))}
            </ul>

            <p className="mt-7 font-bold">{p.lead}</p>
            <ul
              className={`mt-4 space-y-3 text-sm ${on ? "text-bg/80" : "text-ink-soft"}`}
            >
              {p.features.map((f) => (
                <li key={f} className="flex gap-3">
                  <Icon
                    name="check"
                    className={`mt-0.5 h-4 w-4 shrink-0 ${on ? "text-accent" : "text-ink"}`}
                  />
                  {f}
                </li>
              ))}
            </ul>
          </article>
        );
      })}
    </div>
    <p className="mx-auto mt-6 max-w-6xl px-5 text-center text-sm text-ink-soft sm:px-8">
      {ACTIVE_MEANS} Subcontractor accounts are free. An AI request is one message to the Assistant or one press of an AI button; the daily check is not counted. A free trial includes {AI_CAPS.trial}.
    </p>
    <div className="mx-auto mt-8 max-w-6xl px-5 sm:px-8">
    <div
      data-reveal
      className="flex flex-col items-start justify-between gap-5 rounded-[2rem] border border-line bg-tint p-8 sm:flex-row sm:items-center"
    >
      <div>
        <p className="font-display text-2xl font-extrabold tracking-tight">
          Subcontractors are always free.
        </p>
        <p className="mt-1 max-w-xl text-ink-soft">
          A builder invites you from their own dashboard. You keep your tickets,
          insurances and SWMS in one free account and use them on every builder
          you work for.
        </p>
      </div>
      <Link
        href="/signup?type=subcontractor"
        className="shrink-0 whitespace-nowrap rounded-xl bg-ink px-6 py-3.5 font-semibold text-bg transition-colors hover:bg-ink/85"
      >
        Free subcontractor sign up
      </Link>
    </div>
    </div>
    </>
  );
}
