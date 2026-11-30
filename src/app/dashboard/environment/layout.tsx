"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { useStore } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, EmptyState } from "@/components/app/ui";
import { useEnv } from "@/components/env/useEnv";

const TABS = [
  { href: "/dashboard/environment", label: "Overview" },
  { href: "/dashboard/environment/capture", label: "Capture a load" },
  { href: "/dashboard/environment/loads", label: "Loads" },
  { href: "/dashboard/environment/facilities", label: "Facilities and carriers" },
  { href: "/dashboard/environment/reports", label: "Reports" },
  { href: "/dashboard/environment/rules", label: "Rules and rates" },
];

export default function EnvironmentLayout({ children }: { children: ReactNode }) {
  const path = usePathname();
  const s = useStore();
  const v = useEnv();

  if (!s.ready) return <p className="py-10 text-center text-sm text-ink-soft">Loading</p>;

  if (!v.enabled)
    return (
      <>
        <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Environment and waste</h1>
        <Card className="mt-4">
          <EmptyState
            title="Environment and waste is switched off for this workspace"
            body="A project ledger of construction and demolition waste: every load, whether it went to a lawful facility with a lawful carrier, the levy estimate, diversion from landfill and an emissions estimate, with evidence for ISO 14001 and client reporting."
            action={
              <div className="flex flex-wrap justify-center gap-2">
                {v.allowed("admin") ? (
                  <>
                    <button type="button" onClick={() => s.setEnvironmentModule(true)} className={btnDark}>
                      Switch it on
                    </button>
                    <button type="button" onClick={() => s.loadEnvDemo()} className={btnLight}>
                      Switch on with two demo projects
                    </button>
                  </>
                ) : (
                  <p className="text-sm text-ink-soft">Ask an Owner or Admin to switch it on in Settings.</p>
                )}
              </div>
            }
          />
        </Card>
      </>
    );

  const active = (href: string) => (href === "/dashboard/environment" ? path === href : path.startsWith(href));
  return (
    <>
      <h1 className="font-display text-2xl font-extrabold tracking-tight sm:text-3xl">Environment and waste</h1>
      <nav aria-label="Environment and waste" className="mb-6 mt-3 flex gap-1 overflow-x-auto border-b border-line">
        {TABS.map((t) => (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active(t.href) ? "page" : undefined}
            className={`-mb-px whitespace-nowrap border-b-2 px-4 py-3 text-sm font-semibold ${
              active(t.href) ? "border-accent text-ink" : "border-transparent text-ink-soft hover:text-ink"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
