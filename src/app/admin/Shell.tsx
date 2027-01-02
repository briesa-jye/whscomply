"use client";

import type { ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icons";
import type { View } from "./Views";

const GROUPS: { label?: string; items: { view: View; label: string; icon: IconName }[] }[] = [
  { items: [{ view: "dashboard", label: "Dashboard", icon: "grid" }] },
  {
    label: "Business",
    items: [
      { view: "money", label: "Money", icon: "scale" },
      { view: "customers", label: "Customers", icon: "building" },
      { view: "enquiries", label: "Enquiries", icon: "clipboard" },
    ],
  },
  { label: "Running costs", items: [{ view: "ai", label: "AI costs", icon: "sparkle" }] },
  { label: "Health", items: [{ view: "errors", label: "Errors", icon: "alert" }] },
  { label: "Access", items: [{ view: "admins", label: "Admins", icon: "users" }] },
];

const TITLES: Record<View, [string, string]> = {
  dashboard: ["Dashboard", "How the business is going"],
  money: ["Money", "Subscriptions and payments from Stripe"],
  customers: ["Customers", "Every company that has signed up"],
  ai: ["AI costs", "What Anthropic charges, and who is using it"],
  admins: ["Admins", "Who can open this page"],
  enquiries: ["Enquiries", "Businesses that asked to talk"],
  errors: ["Errors", "What has gone wrong on the live site, newest first"],
};

/** The same frame as the builders' dashboard: menu down the side, the page in a rounded panel. */
export function Shell({ view, onView, dark, onTheme, me, onRefresh, onSignOut, children }: { view: View; onView: (v: View) => void; dark: boolean; onTheme: () => void; me: string; onRefresh?: () => void; onSignOut?: () => void; children: ReactNode }) {
  const item = (i: (typeof GROUPS)[number]["items"][number]) => {
    const active = i.view === view;
    return (
      <button
        key={i.view}
        type="button"
        onClick={() => onView(i.view)}
        aria-current={active ? "page" : undefined}
        className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2 text-left text-sm font-semibold transition-colors lg:w-full ${active ? "bg-tint text-ink shadow-[inset_2px_0_0_var(--accent)]" : "text-ink-soft hover:bg-tint hover:text-ink"}`}
      >
        <Icon name={i.icon} className="h-[18px] w-[18px]" />
        {i.label}
      </button>
    );
  };
  const round = "flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint";
  return (
    <div className="framed min-h-screen bg-bg text-ink lg:grid lg:h-dvh lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)] lg:overflow-hidden">
      <aside className="max-lg:hidden lg:flex lg:min-h-0 lg:flex-col">
        <div className="flex h-16 shrink-0 items-center px-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="WHSCOMPLY" width={427} height={63} className="h-6 w-auto" />
        </div>
        <div className="mx-3 rounded-xl border border-line bg-surface px-3 py-2.5">
          <p className="text-sm font-bold">WHSCOMPLY admin</p>
          <p className="truncate text-xs text-ink-soft">{me || "Owners only"}</p>
        </div>
        <nav aria-label="Admin" className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto px-3 pb-3">
          {GROUPS.map((g, n) => (
            <div key={n}>
              {g.label && <p className="px-3 pb-1.5 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{g.label}</p>}
              <div className="space-y-0.5">{g.items.map(item)}</div>
            </div>
          ))}
        </nav>
      </aside>

      <div className="min-w-0 lg:flex lg:min-h-0 lg:flex-col">
        <header className="flex h-16 shrink-0 items-center gap-2 px-4 sm:px-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.svg" alt="WHSCOMPLY" width={427} height={63} className="h-5 w-auto lg:hidden" />
          <span className="ml-auto flex items-center gap-1">
            {onRefresh && <button type="button" onClick={onRefresh} className="rounded-full px-3.5 py-2 text-sm font-semibold hover:bg-tint">Refresh</button>}
            <button type="button" onClick={onTheme} aria-label={dark ? "Switch to light mode" : "Switch to dark mode"} title={dark ? "Light mode" : "Dark mode"} className={round}>
              <Icon name={dark ? "sun" : "moon"} className="h-5 w-5" />
            </button>
            {onSignOut && <button type="button" onClick={onSignOut} className="rounded-full bg-accent px-3.5 py-2 text-sm font-bold text-[#161a22] hover:bg-accent/85">Sign out</button>}
          </span>
        </header>
        <nav aria-label="Admin pages" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:hidden">{GROUPS.flatMap((g) => g.items).map(item)}</nav>
        <div data-lenis-prevent className="lg:mb-3 lg:mr-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:rounded-2xl lg:border lg:border-line lg:bg-surface">
          <div className="mx-auto max-w-6xl p-4 sm:p-8">
            <h1 className="font-display text-2xl font-extrabold tracking-tight">{TITLES[view][0]}</h1>
            <p className="mb-5 mt-1 text-sm text-ink-soft">{TITLES[view][1]}</p>
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}
