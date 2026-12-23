"use client";

import { signOutToAccount } from "@/lib/supabase/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Icon } from "@/components/Icons";
import { InstallCard } from "@/components/Pwa";
import { AppearanceCard } from "@/components/app/AppearanceCard";
import { NAV_GROUPS } from "@/components/app/AppShell";
import { signInAs, useStore } from "@/components/app/DemoStore";
import { GlobalSearch } from "@/components/app/GlobalSearch";
import { Avatar, btnLight, Card, ListGroup, ListRow } from "@/components/app/ui";
import { me } from "@/lib/data";
import { myRole } from "@/lib/roles";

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
            {myRole(s.members)} · {s.settings.company.name}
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
        <ListGroup key={g.label ?? "main"} title={g.label ?? "Tools"} className="mt-6">
          {g.items.map((i) => (
            <ListRow key={i.href} href={i.href} icon={i.icon} label={i.label} note={i.soon ? "Coming soon" : undefined} />
          ))}
        </ListGroup>
      ))}

      <ListGroup title="Account" className="mt-6">
        <ListRow href="/dashboard/settings" icon="settings" label="Settings" />
        <ListRow href="/dashboard/help" icon="help" label="Help" />
      </ListGroup>

      <AppearanceCard className="mt-6" />
      <InstallCard className="mt-4" />

      <Card className="mt-4">
        <div className="space-y-3 p-5">
          <div>
            <p className="text-sm font-semibold">{s.cloud ? s.settings.company.name : "Demo workspace"}</p>
            <p className="text-sm text-ink-soft">{s.cloud ? "Records are saved to your company." : "Sample data, saved in this browser only."}</p>
          </div>
          <div className="grid gap-2">
            {!s.cloud && (
              <>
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
              </>
            )}
            <Link
              href="/login"
              onClick={(e) => {
                if (!s.cloud) return;
                e.preventDefault();
                void signOutToAccount();
              }}
              className={`${btnLight} justify-center`}
            >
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
