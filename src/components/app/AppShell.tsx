"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { me } from "@/lib/data";
import { myRole } from "@/lib/roles";
import { ISO_VAULT_LIVE } from "@/lib/modules";
import { Icon, type IconName } from "../Icons";
import { signInAs, useStore } from "./DemoStore";
import { AssistantSidebar } from "./AssistantSidebar";
import { InstallBanner } from "../Pwa";
import { MobileTabBar } from "./MobileNav";
import { PhotoCaptureHost } from "./PhotoCapture";
import { GlobalSearch } from "./GlobalSearch";
import { setSidebarHidden, useSidebarHidden } from "./useSidebarHidden";
import { NotificationsBell } from "./NotificationsBell";
import { InboxButton } from "./Inbox";
import { ProjectSwitcher } from "./ProjectSwitcher";
import { AccountMenu } from "./AccountMenu";

type NavItem = { href: string; label: string; icon: IconName; /** built but not open yet: shown locked */ soon?: boolean };

const GROUPS: { label?: string; items: NavItem[] }[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: "grid" },
      { href: "/dashboard/my-work", label: "My work", icon: "check" },
    ],
  },
  {
    label: "Project management",
    items: [
      { href: "/dashboard/projects", label: "Projects", icon: "building" },
      { href: "/dashboard/programme", label: "Programme", icon: "calendar" },
      { href: "/dashboard/diary", label: "Site diary", icon: "book" },
      { href: "/dashboard/drawings", label: "Drawings", icon: "file" },
      { href: "/dashboard/rfis", label: "RFIs", icon: "list" },
      { href: "/dashboard/submittals", label: "Submittals", icon: "clipboard" },
      { href: "/dashboard/forms", label: "Forms", icon: "check" },
      { href: "/dashboard/defects", label: "Defects", icon: "pencil" },
      { href: "/dashboard/locations", label: "Locations", icon: "pin" },
      { href: "/dashboard/photos", label: "Photos", icon: "clip" },
      { href: "/dashboard/notices", label: "Site notices", icon: "bell" },
    ],
  },
  {
    label: "Personnel",
    items: [
      { href: "/dashboard/people", label: "Personnel", icon: "id" },
      { href: "/dashboard/training", label: "Training matrix", icon: "list" },
      { href: "/dashboard/timesheets", label: "Timesheets", icon: "clock" },
      {
        href: "/dashboard/subcontractors",
        label: "Subcontractors",
        icon: "store",
      },
    ],
  },
  {
    label: "Site safety",
    items: [
      { href: "/dashboard/swms", label: "SWMS", icon: "file" },
      { href: "/dashboard/permits", label: "Permits to work", icon: "lock" },
      { href: "/dashboard/risks", label: "Risk register", icon: "alert" },
      {
        href: "/dashboard/inspections",
        label: "Inspections",
        icon: "clipboard",
      },
      { href: "/dashboard/incidents", label: "Incidents", icon: "shield" },
      {
        href: "/dashboard/hazards",
        label: "Hazards and near misses",
        icon: "alert",
      },
      { href: "/dashboard/actions", label: "Actions", icon: "check" },
      { href: "/dashboard/emergency", label: "Emergency", icon: "bell" },
    ],
  },
  {
    label: "Meetings",
    items: [
      { href: "/dashboard/prestart", label: "Pre-start", icon: "clipboard" },
      { href: "/dashboard/toolbox", label: "Toolbox talks", icon: "users" },
      {
        href: "/dashboard/consultation",
        label: "WHS Meetings",
        icon: "calendar",
      },
    ],
  },
  {
    label: "Plant and equipment",
    items: [
      { href: "/dashboard/plant", label: "Plant register", icon: "settings" },
      {
        href: "/dashboard/plant/onboarding",
        label: "Plant onboarding",
        icon: "check",
      },
    ],
  },
  {
    label: "Hazardous chemicals",
    items: [
      {
        href: "/dashboard/chemicals",
        label: "Chemical register",
        icon: "flag",
      },
      {
        href: "/dashboard/chemicals/onboarding",
        label: "Chemical onboarding",
        icon: "check",
      },
    ],
  },
  {
    label: "Compliance and records",
    items: [
      { href: "/dashboard/reports", label: "Reports", icon: "scale" },
      { href: "/dashboard/iso-vault", label: "ISO Vault", icon: "shield", soon: !ISO_VAULT_LIVE },
      { href: "/dashboard/documents", label: "Documents", icon: "book" },
      { href: "/dashboard/audit", label: "Audit log", icon: "clock" },
    ],
  },
];

/** The sidebar while quoting: the sales side of the business, with a way back to the dashboard. */
const QUOTE_GROUPS: { label?: string; items: NavItem[] }[] = [
  { items: [{ href: "/dashboard/quotes", label: "Overview", icon: "grid" }] },
  {
    label: "Pipeline",
    items: [
      { href: "/dashboard/quotes/pipeline", label: "Leads and jobs", icon: "users" },
      { href: "/dashboard/quotes/list", label: "Quotes", icon: "file" },
      { href: "/dashboard/quotes/tenders", label: "Trade pricing", icon: "building" },
    ],
  },
  { label: "Library", items: [{ href: "/dashboard/quotes/rates", label: "Rate library", icon: "list" }] },
];

const ENV_ITEM: NavItem = { href: "/dashboard/environment", label: "Environment and waste", icon: "leaf" };

/** Every navigation group, in sidebar order. Also used by the More page on phones. */
export const NAV_GROUPS: { label?: string; items: NavItem[] }[] = GROUPS.flatMap((g) =>
  g.label === "Hazardous chemicals" ? [g, { label: "Environment", items: [ENV_ITEM] }] : [g],
);

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const embedded = useSyncExternalStore(
    () => () => {},
    () => window.self !== window.top,
    () => false,
  );
  // when shown inside the Assistant's chat, tell it which page this has moved to
  useEffect(() => {
    if (embedded) window.parent.postMessage({ type: "assistant-screen", id: window.name, path: pathname }, window.location.origin);
  }, [embedded, pathname]);
  // and how tall the page is, so the chat can show all of it without a scrollbar inside
  const embedBox = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = embedBox.current;
    if (!embedded || !el) return;
    const send = () =>
      window.parent.postMessage({ type: "assistant-height", id: window.name, height: Math.ceil(el.getBoundingClientRect().height) }, window.location.origin);
    const ro = new ResizeObserver(send);
    ro.observe(el);
    send();
    return () => ro.disconnect();
  }, [embedded]);
  // the page scrolls inside its panel on a large screen, so a new page starts at the top by hand
  useEffect(() => {
    document.getElementById("page-scroll")?.scrollTo(0, 0);
  }, [pathname]);
  const [open, setOpen] = useState(false);
  // Desktop only: the sidebar can be hidden with the line on its edge, leaving a small orange tab to bring it back.
  const collapsed = useSidebarHidden();
  const setHidden = setSidebarHidden;
  const router = useRouter();
  const { resetDemo, settings, ready, members, cloud } = useStore();

  // Subcontractors have their own portal.
  useEffect(() => {
    if (ready && settings.account === "subcontractor")
      router.replace("/portal");
    if (ready && settings.account === "worker") router.replace("/me");
  }, [ready, settings.account, router]);

  const inAssistant = pathname.startsWith("/dashboard/assistant");
  const inQuotes = pathname.startsWith("/dashboard/quotes");
  // in the installed app a pinch would leave the screen dragging around. A browser keeps its zoom.
  useEffect(() => {
    if (!navigator.userAgent.includes("WHSCOMPLYiOS")) return;
    const meta = document.querySelector('meta[name="viewport"]');
    meta?.setAttribute("content", "width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover");
  }, [pathname]);
  // on a phone each new screen slides up into place. Animating the element keeps the page's state.
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (window.matchMedia("(max-width: 1023px) and (prefers-reduced-motion: no-preference)").matches)
      page.current?.animate([{ opacity: 0, transform: "translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 220, easing: "ease-out" });
  }, [pathname]);
  // on a phone there is no browser back button in the installed app, so pages below a tab get one
  const segments = pathname.split("/").filter(Boolean);
  const deep = segments.length >= 3 && !inAssistant;
  const goBack = () => {
    if (window.history.length > 1) router.back();
    else router.push(`/${segments.slice(0, -1).join("/")}`);
  };

  // a quote open for editing belongs under Quotes in the quoting menu
  const quoteHref =
    pathname === "/dashboard/quotes" ? "/dashboard/quotes" : pathname.startsWith("/dashboard/quotes/pipeline") ? "/dashboard/quotes/pipeline" : pathname.startsWith("/dashboard/quotes/rates") ? "/dashboard/quotes/rates" : pathname.startsWith("/dashboard/quotes/tenders") ? "/dashboard/quotes/tenders" : "/dashboard/quotes/list";
  const isActive = (href: string) =>
    inQuotes ? href === quoteHref : href === "/dashboard" ? pathname === href : pathname.startsWith(href);
  // The Environment and waste link is always shown. Until the module is switched on, its page explains it and offers the switch.
  const groups = inQuotes
    ? QUOTE_GROUPS
    : GROUPS.flatMap((g) => (g.label === "Hazardous chemicals" ? [g, { label: "Environment", items: [ENV_ITEM] }] : [g]));
  // the most specific match, so Plant onboarding is not also read as Plant register
  const current = groups
    .flatMap((g) => g.items)
    .filter((n) => isActive(n.href))
    .sort((a, b) => b.href.length - a.href.length)[0];

  const navSidebar = (
    <div className="sidebar-swap flex h-full min-h-0 flex-col">
      <Link
        href="/dashboard"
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

      {inQuotes ? (
        <div className="mx-3 shrink-0 rounded-xl border border-line bg-surface p-1.5">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-ink">
              <Icon name="clipboard" className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0">
              <span className="block text-sm font-bold">Quotes</span>
              <span className="block truncate text-xs text-ink-soft">Pipeline and pricing</span>
            </span>
          </div>
          <Link href="/dashboard" onClick={() => setOpen(false)} className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm font-semibold text-ink-soft hover:bg-tint hover:text-ink">
            <Icon name="arrow" className="h-4 w-4 rotate-180" /> Back to dashboard
          </Link>
        </div>
      ) : (
        <div className="mx-3 shrink-0 rounded-xl border border-line bg-surface px-3 py-2.5">
          <p className="truncate text-sm font-bold">{settings.company.name}</p>
          <p className="text-xs text-ink-soft">{cloud ? myRole(members) : "Demo workspace"}</p>
        </div>
      )}

      <div className="mx-3 mt-3 shrink-0 md:hidden">
        <GlobalSearch
          tone="tint"
          placeholder="Search"
          onNavigate={() => setOpen(false)}
        />
      </div>

      <nav
        aria-label="App"
        data-lenis-prevent
        className="mt-4 min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-3 pb-3"
      >
        {groups.map((g, gi) => (
          <div key={gi}>
            {g.label && (
              <p className="px-3 pb-1.5 font-mono text-[11px] uppercase tracking-widest text-ink-soft">
                {g.label}
              </p>
            )}
            <div className="space-y-0.5">
              {g.items.map((n) => {
                const active = n === current;
                return (
                  <Link
                    key={n.href}
                    href={n.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-semibold transition-colors ${
                      active
                        ? "bg-tint text-ink shadow-[inset_2px_0_0_var(--accent)]"
                        : "text-ink-soft hover:bg-tint hover:text-ink"
                    }`}
                  >
                    <Icon name={n.icon} className="h-[18px] w-[18px]" />
                    {n.label}
                    {n.soon && (
                      <span className="ml-auto flex items-center gap-1 rounded-full bg-tint px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-ink-soft">
                        <Icon name="lock" className="h-3 w-3" /> Soon
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="m-3 flex shrink-0 items-center justify-between gap-2 max-lg:hidden">
        <Link
          href="/dashboard/assistant"
          className="flex h-10 items-center gap-2 rounded-full bg-tint px-4 text-sm font-semibold text-ink-soft transition-colors hover:bg-accent/25 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
        >
          <Icon name="sparkle" className="h-[18px] w-[18px]" /> Assistance
        </Link>
        <div className="group/collapse relative">
          <button
            type="button"
            onClick={() => setHidden(true)}
            aria-label="Collapse navigation"
            aria-expanded={true}
            className="flex h-10 w-10 items-center justify-center rounded-full bg-tint text-ink-soft transition-colors hover:bg-accent/25 hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
          >
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="3" y="5" width="18" height="14" rx="2.5" />
              <path d="M9.5 5v14" />
            </svg>
          </button>
          <span
            role="tooltip"
            className="pointer-events-none absolute bottom-12 right-0 whitespace-nowrap rounded-lg bg-ink px-3 py-2 text-sm font-semibold text-bg opacity-0 shadow-lg transition-opacity group-hover/collapse:opacity-100"
          >
            Collapse navigation
          </span>
        </div>
      </div>
    </div>
  );

  // In assistant mode the navigation gives way to the history of chats, with a button to leave.
  const sidebar = inAssistant ? <AssistantSidebar onNavigate={() => setOpen(false)} /> : navSidebar;

  if (embedded)
    // shown inside the Assistant's chat: just the page, none of the menus
    return (
      <div ref={embedBox} className="bg-bg p-4 text-ink">
        <div id="page-body" ref={page}>
          {children}
        </div>
        <div id="flow-host" />
        <PhotoCaptureHost />
      </div>
    );

  return (
    <div
      // the Assistant is a fixed screen: only its messages scroll, so the typing bar never moves
      className={`app-shell framed ${inAssistant ? "h-dvh overflow-hidden" : "min-h-screen lg:h-dvh lg:overflow-hidden print:h-auto print:overflow-visible"} bg-bg text-ink lg:grid lg:grid-rows-[minmax(0,1fr)] ${
        collapsed
          ? inAssistant ? "lg:grid-cols-[minmax(0,1fr)_auto]" : "lg:grid-cols-[minmax(0,1fr)]"
          : inAssistant ? "lg:grid-cols-[16rem_minmax(0,1fr)_auto]" : "lg:grid-cols-[16rem_minmax(0,1fr)]"
      }`}
    >
      <aside
        className={`sticky top-0 z-40 hidden h-dvh bg-bg ${collapsed ? "" : "lg:block"}`}
      >
        {sidebar}
      </aside>

      {collapsed && (
        <button
          type="button"
          onClick={() => setHidden(false)}
          aria-label="Show the menu"
          title="Show the menu"
          aria-expanded={false}
          className="fixed left-0 top-24 z-40 hidden h-14 w-5 items-center justify-center rounded-r-lg bg-accent text-ink shadow-md transition-all hover:w-7 focus-visible:w-7 lg:flex"
        >
          <Icon name="arrow" className="h-3.5 w-3.5" />
        </button>
      )}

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

      <div className={`min-w-0 ${inAssistant ? "flex h-dvh flex-col overflow-hidden" : "lg:flex lg:h-dvh lg:flex-col print:block print:h-auto"}`}>
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 bg-bg px-3 sm:h-16 sm:gap-3 sm:px-8">
          {deep && (
            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full hover:bg-tint lg:hidden"
              aria-label="Back"
              onClick={goBack}
            >
              <Icon name="arrow" className="h-6 w-6 rotate-180" />
            </button>
          )}
          {/* the menu lives in the More tab; here it is only for the Assistant's chat history */}
          {inAssistant && (
            <button
              type="button"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg lg:hidden"
              aria-label="Open chat history"
              onClick={() => setOpen(true)}
            >
              <Icon name="menu" className="h-6 w-6" />
            </button>
          )}
          <ProjectSwitcher />
          <GlobalSearch className="hidden max-w-md flex-1 md:block" />
          <span className="ml-auto flex shrink-0 items-center gap-1 sm:gap-3">
            {!cloud && (
              <span className="hidden rounded-full bg-tint px-3 py-1 text-[11px] font-semibold text-ink-soft xl:inline">
                Sample data
              </span>
            )}
            {/* on a phone this replaces the banner, which took a line of every screen */}
            {!cloud && <span className="rounded-full bg-accent/20 px-2.5 py-1 text-[11px] font-bold max-[30rem]:hidden lg:hidden">Demo</span>}
            <Link
              href="/dashboard/quotes"
              aria-label="Quotes"
              aria-current={inQuotes ? "page" : undefined}
              className={`flex h-9 items-center gap-2 rounded-full bg-accent px-3.5 text-sm font-bold text-ink transition-colors hover:bg-accent/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${inQuotes ? "ring-2 ring-ink/20" : ""}`}
            >
              <Icon name="clipboard" className="h-4 w-4" />
              <span className="max-sm:hidden">Quotes</span>
            </Link>
            <InboxButton side="builder" />
            <NotificationsBell />
            <AccountMenu
              name={me.name}
              initials={me.initials}
              email={settings.user?.email ?? settings.company.email}
              role={myRole(members)}
              account={settings.company.name}
              links={[
                { href: "/dashboard/settings", label: "Settings", icon: "settings" },
                { href: "/dashboard/help", label: "Help", icon: "help" },
              ]}
              actions={cloud ? [] : [
                {
                  label: "View the subcontractor portal",
                  icon: "store",
                  onClick: () => {
                    signInAs("subcontractor");
                    router.push("/portal");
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
              note={cloud ? "Records and files are saved to your company." : "Demo workspace with sample data. Changes are saved in this browser only."}
            />
          </span>
        </header>

        <div
          id={inAssistant ? undefined : "page-scroll"}
          className={`lg:mb-3 lg:mr-3 lg:rounded-2xl lg:border lg:border-line lg:bg-surface ${
            inAssistant ? "flex min-h-0 flex-1 flex-col overflow-hidden" : "lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain print:overflow-visible"
          }`}
        >
        <div className={`app-content mx-auto ${inAssistant ? "flex min-h-0 w-full flex-1 flex-col px-4 pt-4 sm:px-8 sm:pt-6" : "max-w-6xl p-4 sm:p-8 max-lg:pb-[calc(8.5rem+env(safe-area-inset-bottom))]"}`}>
          <InstallBanner />
          {/* forms open into #flow-host and hide the page body, see Modal.tsx */}
          <div id="page-body" ref={page} className={inAssistant ? "flex min-h-0 flex-1 flex-col" : undefined}>
            {children}
          </div>
          <div id="flow-host" />
        </div>
        </div>
      </div>
      {/* a frame of its own on the right, which the Assistant fills with today's check */}
      {inAssistant && <div id="shell-aside" className="min-h-0" />}
      <MobileTabBar />
      <PhotoCaptureHost />
    </div>
  );
}
