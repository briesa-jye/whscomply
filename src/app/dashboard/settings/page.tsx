"use client";

import Link from "next/link";
import { Select } from "@/components/app/Select";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { useStore } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, CardHead, Field, field, PageHeading } from "@/components/app/ui";
import { AppearanceCard } from "@/components/app/AppearanceCard";
import { InstallCard } from "@/components/Pwa";
import { type Settings } from "@/lib/data";
import { AlertsSection } from "./AlertsSection";
import { BillingSection } from "./BillingSection";
import { ImportSection } from "./ImportSection";
import { RequirementsSection } from "./RequirementsSection";
import { AccountSection } from "./AccountSection";
import { UsageSection } from "./UsageSection";
import { UsersSection } from "./UsersSection";
import { isAdmin, myRole } from "@/lib/roles";
import { STANDARDS, money } from "@/lib/iso/standards";
import type { IsoStd } from "@/lib/iso/types";
import { fmtDate } from "@/lib/format";
import { NO_PLANS_IN_APP, useInApp } from "@/lib/in-app";
import { ISO_VAULT_LIVE } from "@/lib/modules";

const noSubscribe = () => () => {};

const SECTIONS: { id: string; label: string; blurb: string; admin?: boolean }[] = [
  { id: "users", label: "Users", blurb: "Who has access, and at what level." },
  { id: "usage", label: "Usage", blurb: "What your plan includes and what you have used." },
  { id: "billing", label: "Billing", blurb: "Your plan, invoices and payment method." },
  { id: "company", label: "Company", blurb: "Business details and optional modules." },
  { id: "notifications", label: "Notifications", blurb: "Which reminders you receive." },
  { id: "requirements", label: "Requirements", blurb: "What you ask of subcontractors, workers and plant before they can start.", admin: true },
  { id: "import", label: "Import data", blurb: "Bring records across from other software.", admin: true },
  { id: "app", label: "App and display", blurb: "Light or dark, and WHSCOMPLY on your phone or computer." },
  { id: "account", label: "Account", blurb: "Your profile, your data and signing out." },
];

const NOTIFY: { key: keyof Settings["notify"]; label: string; sub: string }[] =
  [
    {
      key: "tickets",
      label: "Tickets and licences",
      sub: "Tickets, cards and high risk work licences nearing expiry (white cards do not expire)",
    },
    {
      key: "insurances",
      label: "Subcontractor documents",
      sub: "Insurances, WorkCover and licences nearing expiry",
    },
    {
      key: "actions",
      label: "Corrective actions",
      sub: "Actions that are overdue or due this week",
    },
    {
      key: "incidents",
      label: "Open incidents",
      sub: "Incidents that have not been closed out",
    },
  ];

export default function SettingsPage() {
  const s = useStore();
  const inApp = useInApp();
  const [picked, setTab] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // a link can open a section directly: /dashboard/settings?tab=billing
  const asked = useSyncExternalStore(
    noSubscribe,
    () => new URLSearchParams(window.location.search).get("tab") ?? "",
    () => "",
  );
  const admin = isAdmin(myRole(s.members));
  const sections = SECTIONS.filter((x) => !x.admin || admin);
  const tab = picked ?? (sections.some((x) => x.id === asked) ? asked : "users");
  const current = sections.find((x) => x.id === tab) ?? sections[0];

  const saveCompany = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    s.updateCompany({
      name: String(d.get("name")),
      abn: String(d.get("abn")),
      email: String(d.get("email")),
      phone: String(d.get("phone")),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <>
      <PageHeading
        title="Settings"
        sub="Manage your team, plan and how WHSCOMPLY works for your business."
      />

      <div
        role="tablist"
        aria-label="Settings sections"
        className="mb-6 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none]"
      >
        {sections.map((x) => (
          <button
            key={x.id}
            role="tab"
            type="button"
            id={`tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls={`panel-${x.id}`}
            onClick={() => setTab(x.id)}
            className={`-mb-px shrink-0 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold transition-colors ${
              tab === x.id ? "border-accent text-ink" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {x.label}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${current.id}`} aria-labelledby={`tab-${current.id}`} className="min-w-0">
        <p className="mb-4 text-sm text-ink-soft">{current.blurb}</p>
        {tab === "users" &&
          (s.cloud ? (
            <Card className="max-w-2xl">
              <CardHead title="Your team" sub="Invite people and see who has access" />
              <p className="p-5 text-sm text-ink-soft">
                Team invitations are managed on your{" "}
                <Link href="/account?team=1" className="font-semibold underline">
                  account page
                </Link>
                .
              </p>
            </Card>
          ) : (
            <UsersSection />
          ))}
        {tab === "usage" && <UsageSection />}
        {tab === "import" && <ImportSection />}
        {tab === "requirements" && <RequirementsSection />}
        {tab === "app" && (
          <div className="space-y-6">
            <AppearanceCard />
            <InstallCard />
          </div>
        )}
        {tab === "account" && <AccountSection />}

      {tab === "company" && (
        <Card className="max-w-2xl">
          <CardHead title="Business details" sub="Shown on audit packs" />
          <form
            onSubmit={saveCompany}
            className="grid gap-4 p-5 sm:grid-cols-2"
          >
            <Field label="Business name" className="sm:col-span-2">
              <input
                name="name"
                required
                defaultValue={s.settings.company.name}
                className={field}
              />
            </Field>
            <Field label="ABN">
              <input
                name="abn"
                defaultValue={s.settings.company.abn}
                className={field}
              />
            </Field>
            <Field label="Phone">
              <input
                name="phone"
                defaultValue={s.settings.company.phone}
                className={field}
              />
            </Field>
            <Field label="Safety contact email" className="sm:col-span-2">
              <input
                name="email"
                type="email"
                defaultValue={s.settings.company.email}
                className={field}
              />
            </Field>
            <div className="flex items-center gap-3 sm:col-span-2">
              <button type="submit" className={btnDark}>
                Save changes
              </button>
              {saved && (
                <span role="status" className="text-sm text-ink-soft">
                  Saved
                </span>
              )}
            </div>
          </form>
          {!s.cloud && (
          <div className="border-t border-line bg-bg px-5 py-4">
            <p className="text-sm font-semibold">Demo workspace</p>
            <p className="mt-0.5 text-xs text-ink-soft">
              Changes are saved in this browser only. Reset to return to the
              starting data.
            </p>
            <button
              type="button"
              onClick={() =>
                window.confirm(
                  "Reset the demo workspace to its starting data?",
                ) && s.resetDemo()
              }
              className={`${btnLight} mt-3`}
            >
              Reset demo
            </button>
          </div>
          )}
        </Card>
      )}

      {tab === "company" && (
        <p className="mt-4 flex gap-6 text-sm text-ink-soft">
          <Link href="/support" className="font-semibold underline">
            Support
          </Link>
          <Link href="/privacy" className="font-semibold underline">
            Privacy policy
          </Link>
        </p>
      )}

      {tab === "company" && (
        <Card className="mt-4 max-w-2xl">
          <CardHead title="Modules" sub="Optional parts of WHSCOMPLY. They stay hidden until you switch them on." />
          <div className="flex items-start justify-between gap-4 p-5">
            <div>
              <p className="text-sm font-semibold">Environment and waste</p>
              <p className="text-sm text-ink-soft">
                A project ledger of construction and demolition waste: lawful-disposal checks, levy estimates, diversion and emissions, with ISO 14001 evidence.
              </p>
            </div>
            <label className="flex shrink-0 items-center gap-2 text-sm font-semibold">
              <input
                type="checkbox"
                checked={!!s.settings.modules?.environment}
                onChange={(e) => s.setEnvironmentModule(e.target.checked)}
                className="h-4 w-4 accent-[var(--accent)]"
              />
              {s.settings.modules?.environment ? "On" : "Off"}
            </label>
          </div>
        </Card>
      )}

      {tab === "billing" &&
        (s.settings.account === "subcontractor" ? (
          <Card className="max-w-2xl">
            <CardHead title="Plan and billing" sub="Free for subcontractors" />
            <p className="p-5 text-sm text-ink-soft">
              Subcontractor accounts are free. Your builder pays for the
              projects you are invited to.
            </p>
          </Card>
        ) : inApp ? (
          <Card className="max-w-2xl">
            <CardHead title="Plan and billing" />
            <p className="p-5 text-sm text-ink-soft">{NO_PLANS_IN_APP}</p>
          </Card>
        ) : (
          <BillingSection />
        ))}
      {tab === "billing" && ISO_VAULT_LIVE && !inApp && (
        <Card className="mt-6">
          <CardHead title="ISO Vault purchases" sub="One-off, per standard" />
          {Object.keys(s.iso.purchases).length ? (
            <ul className="divide-y divide-line text-sm">
              {(Object.keys(s.iso.purchases) as IsoStd[]).map((k) => {
                const p = s.iso.purchases[k]!;
                return (
                  <li key={k} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5">
                    <span>
                      <span className="block font-semibold">{STANDARDS[k].name} document set</span>
                      <span className="block text-xs text-ink-soft">
                        {fmtDate(p.paidAt)} · receipt {p.receipt} · {p.brand} ending {p.last4}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">{money(p.amount)}</span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="p-5 text-sm text-ink-soft">
              Nothing bought yet. ISO Vault unlocks each standard for {money(1500)}, one-off.
            </p>
          )}
        </Card>
      )}

      {tab === "notifications" && (
        <Card className="max-w-2xl">
          <CardHead
            title="What you are reminded about"
            sub="Shown in the bell and on the dashboard"
          />
          <ul>
            {NOTIFY.map((n) => (
              <li
                key={n.key}
                className="flex items-center gap-4 border-b border-line px-5 py-4"
              >
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{n.label}</span>
                  <span className="block text-xs text-ink-soft">{n.sub}</span>
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={s.settings.notify[n.key]}
                  aria-label={n.label}
                  onClick={() =>
                    s.setNotify({ [n.key]: !s.settings.notify[n.key] })
                  }
                  className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${s.settings.notify[n.key] ? "bg-ink" : "bg-line"}`}
                >
                  <span
                    className={`absolute top-0.5 h-5 w-5 rounded-full bg-surface shadow transition-all ${s.settings.notify[n.key] ? "left-[1.375rem]" : "left-0.5"}`}
                  />
                </button>
              </li>
            ))}
          </ul>
          <div className="px-5 py-4">
            <Field label="Warn me before something expires">
              <Select
                value={s.settings.warnDays}
                onChange={(e) => s.setWarnDays(Number(e.target.value))}
                className={field}
              >
                {[14, 30, 45, 60, 90].map((d) => (
                  <option key={d} value={d}>
                    {d} days
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>
      )}
      {tab === "notifications" && <AlertsSection />}
      </div>
    </>
  );
}
