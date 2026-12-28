"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Icon, type IconName } from "../Icons";
import { signInAs, useStore } from "../app/DemoStore";
import { InstallBanner } from "../Pwa";
import { AccountMenu } from "../app/AccountMenu";
import { usePortal } from "./usePortal";
import { signOutToAccount } from "@/lib/supabase/client";
import { InboxButton } from "../app/Inbox";

type NavItem = {
  href: string;
  label: string;
  icon: IconName;
  badge?: number;
};

/** what a signed-in subcontractor's account saves so far; the rest is in the demo only */
const SIGNED_IN = ["/portal", "/portal/projects", "/portal/swms", "/portal/compliance", "/portal/crew", "/portal/settings"];

function initials(name: string) {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join("") || "S"
  );
}

/** The subcontractor's own dashboard: only their projects, crew, documents and the safety records they sign. */
export function PortalShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  // the page scrolls inside its panel on a large screen, so a new page starts at the top by hand
  useEffect(() => {
    document.getElementById("page-scroll")?.scrollTo(0, 0);
  }, [pathname]);
  const router = useRouter();
  const p = usePortal();
  const { resetDemo, cloud } = useStore();
  const [open, setOpen] = useState(false);

  // Builders have their own dashboard.
  useEffect(() => {
    if (p.ready && p.settings.account !== "subcontractor")
      router.replace("/dashboard");
  }, [p.ready, p.settings.account, router]);

  const unsaved = cloud && pathname !== "/portal" && !SIGNED_IN.slice(1).some((h) => pathname.startsWith(h));
  useEffect(() => {
    if (unsaved) router.replace("/portal");
  }, [unsaved, router]);

  const all: NavItem[] = [
    { href: "/portal", label: "Overview", icon: "grid" },
    {
      href: "/portal/projects",
      label: "My projects",
      icon: "building",
      badge:
        p.pending.length +
        p.siteOnboardings.filter(
          (o) =>
            o.subId === p.subId &&
            (o.status === "Draft" || o.status === "Declined"),
        ).length,
    },
    { href: "/portal/pricing", label: "Price requests", icon: "file", badge: p.toPrice.length },
    {
      href: "/portal/swms",
      label: "SWMS to sign",
      icon: "file",
      badge: p.unsigned.length,
    },
    {
      href: "/portal/compliance",
      label: "My compliance",
      icon: "shield",
      badge: p.docsDue.length,
    },
    { href: "/portal/passport", label: "My passport", icon: "id" },
    {
      href: "/portal/crew",
      label: "My crew",
      icon: "users",
      badge: p.ticketsDue.length + p.uninducted.length,
    },
    {
      href: "/portal/plant",
      label: "My plant",
      icon: "settings",
      badge: p.plant.filter(
        (x) => x.ownerId === p.subId && x.onboarding?.status === "Declined",
      ).length,
    },
    {
      href: "/portal/actions",
      label: "Actions",
      icon: "check",
      badge: p.openActions.length,
    },
    { href: "/portal/report", label: "Report an incident", icon: "alert" },
    { href: "/portal/hazard", label: "Report a hazard or near miss", icon: "alert" },
  ];
  const items = cloud ? all.filter((n) => SIGNED_IN.includes(n.href)) : all;
  const isActive = (href: string) =>
    href === "/portal" ? pathname === href : pathname.startsWith(href);
  const name = p.sub?.name ?? "Your business";

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      <Link
        href="/portal"
        className="flex h-16 shrink-0 items-center px-5"
        onClick={() => setOpen(false)}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/logo.svg"
          alt="WHSCOMPLY"
          width={427}
          height={63}
          className="h-6 w-auto"
        />
      </Link>

      <div className="mx-3 shrink-0 rounded-xl border border-line bg-surface px-3 py-2.5">
        <p className="truncate text-sm font-bold">{name}</p>
        <p className="text-xs text-ink-soft">Subcontractor{cloud ? "" : " · Free account"}</p>
      </div>

      <nav
        aria-label="Portal"
        data-lenis-prevent
        className="mt-4 min-h-0 flex-1 space-y-0.5 overflow-y-auto overscroll-contain px-3 pb-3"
      >
        {items.map((n) => {
          const active = isActive(n.href);
          return (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                active
                  ? "bg-accent/20 text-ink"
                  : "text-ink-soft hover:bg-tint hover:text-ink"
              }`}
            >
              <Icon name={n.icon} className="h-[18px] w-[18px]" />
              {n.label}
              {!!n.badge && (
                <span className="ml-auto rounded-full bg-accent px-2 py-0.5 text-[11px] font-bold text-ink">
                  {n.badge}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

    </div>
  );

  return (
    <div className="framed min-h-screen bg-bg text-ink lg:h-dvh lg:overflow-hidden print:h-auto print:overflow-visible lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      <aside className="sticky top-0 z-40 hidden h-dvh bg-bg lg:block">
        {sidebar}
      </aside>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 bg-overlay"
            onClick={() => setOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85%] bg-bg shadow-2xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="min-w-0 lg:flex lg:h-dvh lg:flex-col print:block print:h-auto">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 bg-bg px-3 sm:h-16 sm:gap-3 sm:px-8">
          <button
            type="button"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg lg:hidden"
            aria-label="Open menu"
            onClick={() => setOpen(true)}
          >
            <Icon name="menu" className="h-6 w-6" />
          </button>
          <p className="hidden truncate text-sm text-ink-soft sm:block">
            Working on{" "}
            <span className="font-semibold text-ink">
              {p.myProjects.length} project{p.myProjects.length === 1 ? "" : "s"}
            </span>{" "}
            for{" "}
            {p.myProjects.length
              ? "your builders"
              : "no builder yet. Accept an invitation to start"}
          </p>
          <span className="ml-auto flex items-center gap-2 sm:gap-3">
            {!cloud && (
              <>
                <span className="hidden rounded-full bg-tint px-3 py-1 text-[11px] font-semibold text-ink-soft xl:inline">
                  Sample data
                </span>
                <InboxButton side="sub" />
              </>
            )}
            <AccountMenu
              name={p.sub?.contact || name}
              initials={initials(p.sub?.contact ?? name)}
              email={cloud ? p.settings.user?.email : p.sub?.email}
              role={p.sub?.trade || "Subcontractor"}
              account={p.sub?.name ?? name}
              links={[{ href: "/portal/settings", label: "Settings", icon: "settings" }]}
              actions={cloud ? [{ label: "Sign out", icon: "clock", onClick: () => void signOutToAccount() }] : [
                {
                  label: "View the builder dashboard",
                  icon: "building",
                  onClick: () => {
                    signInAs("builder");
                    router.push("/dashboard");
                  },
                },
                {
                  label: "Reset demo",
                  icon: "clock",
                  onClick: () => {
                    if (window.confirm("Reset the demo workspace to its starting data?")) resetDemo();
                  },
                },
              ]}
              note={cloud ? "Changes are saved to your builder's records." : "Demo portal with sample data. Changes are saved in this browser only."}
            />
          </span>
        </header>

        <div id="page-scroll" className="lg:mb-3 lg:mr-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain print:overflow-visible lg:rounded-2xl lg:border lg:border-line lg:bg-surface">
        <div className="app-content mx-auto max-w-6xl p-4 sm:p-8">
          <InstallBanner />
          {/* forms open into #flow-host and hide the page body, see Modal.tsx */}
          <div id="page-body">{unsaved ? null : children}</div>
          <div id="flow-host" />
        </div>
        </div>
      </div>
    </div>
  );
}
