"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icons";
import { InstallCard } from "@/components/Pwa";
import { AppearanceCard } from "@/components/app/AppearanceCard";
import { NAV_GROUPS } from "@/components/app/AppShell";
import { signInAs, useStore } from "@/components/app/DemoStore";
import { GlobalSearch } from "@/components/app/GlobalSearch";
import { Avatar, btnLight, Card } from "@/components/app/ui";
import { me } from "@/lib/data";

/** The whole menu for a phone: every part of WHSCOMPLY as large tiles, plus search, settings and account. */
export default function MorePage() {
  const s = useStore();
  const router = useRouter();
  // Home, Projects and Photos are tabs already, so they are left out of the tiles
  const skip = new Set(["/dashboard", "/dashboard/projects", "/dashboard/photos"]);
  const groups = NAV_GROUPS.map((g) => ({ ...g, items: g.items.filter((i) => !skip.has(i.href) && i.href !== "/dashboard/assistant") })).filter((g) => g.items.length);

  return (
    <>
      <div className="flex items-center gap-3">
        <Avatar initials={me.initials} tone={0} />
        <div className="min-w-0">
          <p className="truncate font-display text-xl font-extrabold tracking-tight">{me.name}</p>
          <p className="truncate text-sm text-ink-soft">
            {me.role} · {s.settings.company.name}
          </p>
        </div>
      </div>

      <div className="mt-4">
        <GlobalSearch tone="tint" placeholder="Search everything" />
      </div>

      <Link
        href="/dashboard/assistant"
        className="mt-4 flex items-center gap-4 rounded-2xl border border-accent bg-accent/15 p-4 active:bg-accent/25"
      >
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent text-ink">
          <Icon name="sparkle" className="h-6 w-6" />
        </span>
        <span className="min-w-0">
          <span className="block font-display text-base font-extrabold">Assistance</span>
          <span className="block text-sm text-ink-soft">Tell it what to get done and it does it.</span>
        </span>
        <Icon name="arrow" className="ml-auto h-5 w-5 shrink-0" />
      </Link>

      {groups.map((g) => (
        <section key={g.label ?? "main"} className="mt-6" aria-label={g.label}>
          <h2 className="mb-2 px-1 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{g.label ?? "Tools"}</h2>
          <ul className="grid grid-cols-2 gap-2.5">
            {g.items.map((i) => (
              <li key={i.href}>
                <Link
                  href={i.href}
                  className="flex min-h-[4.25rem] items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold active:bg-tint"
                >
                  <Icon name={i.icon} className="h-5 w-5 shrink-0 text-ink-soft" />
                  <span className="min-w-0 leading-snug">{i.label}</span>
                  {i.soon && (
                    <span className="ml-auto flex shrink-0 items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-[10px] font-bold uppercase text-ink-soft">
                      <Icon name="lock" className="h-3 w-3" /> Soon
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      <section className="mt-6" aria-label="Account">
        <h2 className="mb-2 px-1 font-mono text-[11px] uppercase tracking-widest text-ink-soft">Account</h2>
        <ul className="grid grid-cols-2 gap-2.5">
          {[
            { href: "/dashboard/settings", label: "Settings", icon: "settings" as const },
            { href: "/dashboard/help", label: "Help", icon: "help" as const },
          ].map((i) => (
            <li key={i.href}>
              <Link href={i.href} className="flex min-h-[4.25rem] items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold active:bg-tint">
                <Icon name={i.icon} className="h-5 w-5 shrink-0 text-ink-soft" />
                {i.label}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <AppearanceCard className="mt-6" />
      <InstallCard className="mt-4" />

      <Card className="mt-4">
        <div className="space-y-3 p-5">
          <div>
            <p className="text-sm font-semibold">Demo workspace</p>
            <p className="text-sm text-ink-soft">Sample data, saved in this browser only.</p>
          </div>
          <div className="grid gap-2">
            <button
              type="button"
              onClick={() => {
                signInAs("subcontractor");
                router.push("/portal");
              }}
              className={`${btnLight} justify-center`}
            >
              View the subcontractor portal
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm("Reset the demo workspace to its starting data?")) s.resetDemo();
              }}
              className={`${btnLight} justify-center`}
            >
              Reset demo
            </button>
            <Link href="/login" className={`${btnLight} justify-center`}>
              Sign out
            </Link>
          </div>
        </div>
      </Card>

      <p className="mt-4 flex justify-center gap-6 text-sm text-ink-soft">
        <Link href="/support" className="font-semibold underline">
          Support
        </Link>
        <Link href="/privacy" className="font-semibold underline">
          Privacy policy
        </Link>
      </p>
    </>
  );
}
