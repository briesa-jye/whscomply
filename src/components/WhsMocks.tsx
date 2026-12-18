import type { ReactNode } from "react";
import { Icon, type IconName } from "./Icons";

/* ---------- stage + browser window (the screenshot treatment) ---------- */

/** The dashboard's own menu, shortened. Labels match the real app. */
const MENU: { label?: string; items: [string, IconName][] }[] = [
  {
    items: [
      ["Dashboard", "grid"],
      ["My work", "check"],
    ],
  },
  {
    label: "Project management",
    items: [
      ["Projects", "building"],
      ["Programme", "calendar"],
      ["Site diary", "book"],
      ["Drawings", "file"],
      ["RFIs", "list"],
      ["Submittals", "clipboard"],
      ["Forms", "check"],
      ["Defects", "pencil"],
    ],
  },
  {
    label: "Personnel",
    items: [
      ["Workers and tickets", "id"],
      ["Timesheets", "clock"],
      ["Subcontractors", "store"],
    ],
  },
  {
    label: "Site safety",
    items: [
      ["SWMS", "file"],
      ["Incidents", "shield"],
    ],
  },
];

/** The older mocks name their screen by a short id. */
const ACTIVE: Record<string, string> = {
  sites: "Dashboard",
  swms: "SWMS",
  people: "Workers and tickets",
  incidents: "Incidents",
  audit: "Dashboard",
};

function AppWindow({
  url,
  tab,
  active,
  children,
}: {
  url: string;
  tab: string;
  active: string;
  children: ReactNode;
}) {
  const current = ACTIVE[active] ?? active;
  return (
    <div className="lift relative h-full overflow-hidden rounded-3xl bg-[linear-gradient(140deg,oklch(0.19_0.02_255),oklch(0.32_0.04_255))] p-2 shadow-[0_40px_90px_-40px_oklch(0.23_0.02_255/0.7)] sm:p-2.5">
      {/* light spilling in from the left edge */}
      <div
        aria-hidden="true"
        className="glow pointer-events-none absolute h-56 w-56 rounded-full bg-accent/80 blur-3xl"
      />
      <div className="relative flex h-full flex-col overflow-hidden rounded-xl bg-bg text-left text-ink ring-1 ring-white/20">
        {/* browser chrome */}
        <div className="bg-[oklch(0.94_0.01_85)] px-3 pt-2.5">
          <div className="flex items-end gap-3">
            <span className="mb-2 flex gap-1.5" aria-hidden="true">
              <span className="h-2.5 w-2.5 rounded-full bg-[oklch(0.7_0.18_25)]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[oklch(0.82_0.15_85)]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[oklch(0.75_0.16_150)]" />
            </span>
            <span className="flex min-w-0 items-center gap-2 rounded-t-lg bg-bg px-3 py-1.5 text-[11px] font-medium">
              <span className="flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] bg-accent text-[8px] font-bold text-ink">
                W
              </span>
              <span className="truncate">{tab}</span>
              <Icon name="close" className="h-3 w-3 shrink-0 text-ink-soft" />
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5 border-b border-line bg-bg px-3 py-2 text-ink-soft">
          <Icon name="arrow" className="h-3.5 w-3.5 rotate-180" />
          <Icon name="arrow" className="h-3.5 w-3.5" />
          <span className="flex min-w-0 flex-1 items-center gap-1.5 rounded-full bg-tint/60 px-3 py-1 text-[11px]">
            <Icon name="lock" className="h-3 w-3 shrink-0" />
            <span className="truncate">{url}</span>
          </span>
        </div>

        {/* the app's top bar: logo, project switcher, search, bell, avatar */}
        <div className="flex items-center gap-2.5 px-3 py-2.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/logo.svg"
            alt=""
            width={427}
            height={63}
            className="h-3 w-auto shrink-0 sm:h-3.5"
          />
          <span className="ml-2 hidden items-center gap-1.5 rounded-full border border-line px-2.5 py-1 text-[11px] font-medium sm:flex">
            <Icon name="building" className="h-3 w-3" /> All projects
          </span>
          <span className="ml-auto hidden items-center gap-1.5 text-[11px] text-ink-soft md:flex">
            <Icon name="search" className="h-3 w-3" /> Search SWMS, risks, people
          </span>
          <span className="ml-auto flex items-center gap-2 md:ml-4">
            <span className="relative">
              <Icon name="bell" className="h-3.5 w-3.5 text-ink-soft" />
              <span className="absolute -right-1.5 -top-1.5 rounded-full bg-accent px-1 text-[8px] font-bold leading-3 text-ink">
                4
              </span>
            </span>
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/25 text-[9px] font-bold">
              SK
            </span>
          </span>
        </div>

        <div className="flex min-h-0 flex-1 gap-2.5 px-2.5 pb-2.5">
          <aside
            aria-hidden="true"
            className="hidden w-40 shrink-0 flex-col overflow-hidden sm:flex"
          >
            <div className="rounded-xl border border-line px-2.5 py-1.5">
              <p className="text-[11px] font-bold leading-tight">Northgate Builders</p>
              <p className="text-[10px] text-ink-soft">Demo workspace</p>
            </div>
            {MENU.map((g, i) => (
              <div key={i} className="mt-1.5">
                {g.label && (
                  <p className="px-2 pb-0.5 pt-1 font-mono text-[8px] uppercase tracking-widest text-ink-soft">
                    {g.label}
                  </p>
                )}
                {g.items.map(([label, icon]) => (
                  <p
                    key={label}
                    className={`flex items-center gap-2 rounded-lg px-2 py-[5px] text-[11px] ${label === current ? "bg-accent/20 font-semibold" : "text-ink"}`}
                  >
                    <Icon name={icon} className="h-3 w-3 shrink-0" />
                    <span className="truncate">{label}</span>
                  </p>
                ))}
              </div>
            ))}
          </aside>
          <div className="min-w-0 flex-1 overflow-hidden rounded-xl border border-line bg-surface">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

function PageTitle({
  title,
  sub,
  right,
}: {
  title: string;
  sub?: string;
  right?: ReactNode;
}) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-4">
      <div className="min-w-0">
        <h3 className="font-display text-xl leading-tight" style={{ fontWeight: 600 }}>
          {title}
        </h3>
        {sub && <p className="mt-1 text-[12px] text-ink-soft">{sub}</p>}
      </div>
      {right}
    </div>
  );
}

/** The row of buttons under a page title, as in the app. */
function Actions({ dark }: { dark: string }) {
  return (
    <div className="flex flex-wrap gap-2 px-5 pt-3 text-[11px] font-semibold">
      {["CSV", "PDF"].map((b) => (
        <span key={b} className="rounded-full border border-line px-3 py-1.5">
          {b}
        </span>
      ))}
      <span className="rounded-full bg-ink px-3.5 py-1.5 text-bg">+ {dark}</span>
    </div>
  );
}

/* ---------- small parts ---------- */

type Tone = "ok" | "owed" | "neutral" | "solid";

function Pill({ tone, children }: { tone: Tone; children: ReactNode }) {
  const styles: Record<Tone, string> = {
    ok: "bg-ink/[0.06] text-ink",
    owed: "bg-accent/20 text-ink",
    neutral: "bg-tint text-ink-soft",
    solid: "bg-ink text-bg",
  };
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-semibold ${styles[tone]}`}
    >
      {tone === "ok" && <Icon name="check" className="h-3 w-3" />}
      {tone === "owed" && (
        <span className="h-1.5 w-1.5 rounded-full bg-accent" />
      )}
      {children}
    </span>
  );
}

function Avatar({
  initials,
  tone = 0,
}: {
  initials: string;
  tone?: 0 | 1 | 2;
}) {
  const t = [
    "bg-accent/20 text-ink",
    "bg-ink/10 text-ink",
    "bg-tint text-ink-soft",
  ][tone];
  return (
    <span
      className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold ${t}`}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}

function Progress({ pct }: { pct: number }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-tint">
      <div
        className="h-full rounded-full bg-accent"
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

/* ---------- hero: the site board ---------- */

export function SiteBoardMock() {
  const rows: {
    name: string;
    note: string;
    status: string;
    tone: Tone;
    who: string;
  }[] = [
    {
      name: "SWMS, formwork and concrete pour",
      note: "Signed by 9 of 9 · 6:52am",
      status: "Signed",
      tone: "ok",
      who: "RD",
    },
    {
      name: "Site induction, 14 Marsh Ave",
      note: "Completed by T. Nguyen · today",
      status: "Complete",
      tone: "ok",
      who: "TN",
    },
    {
      name: "Crane inspection, Level 3",
      note: "Checked by Sam · 7:05am",
      status: "Complete",
      tone: "ok",
      who: "SK",
    },
    {
      name: "SWMS, scaffold alteration",
      note: "3 workers unsigned · due before start",
      status: "Unsigned",
      tone: "owed",
      who: "RD",
    },
    {
      name: "EWP licence, M. Okafor",
      note: "High risk work licence · expires 19 Nov",
      status: "Expires in 18 days",
      tone: "neutral",
      who: "MO",
    },
  ];
  const sites: [string, string][] = [
    ["14 Marsh Ave, Level 3", "Live"],
    ["8 Quarry Rd, Stage 2", "Live"],
    ["Harbour St fit-out", "Starts Mon"],
    ["22 Pine Ct, Townhouses", "Handover"],
  ];
  return (
    <AppWindow
      url="app.whscomply.com/sites/14-marsh-ave"
      tab="14 Marsh Ave · WHSCOMPLY"
      active="sites"
    >
      <div className="flex">
        {/* site list */}
        <aside className="hidden w-44 shrink-0 border-r border-line bg-bg p-3 xl:block">
          <p className="px-1 pb-2 text-[11px] font-bold uppercase tracking-wider text-ink-soft">
            Every site
          </p>
          <ul className="space-y-1">
            {sites.map(([a, s], i) => (
              <li
                key={a}
                className={`rounded-lg px-2 py-2 ${i === 0 ? "bg-surface shadow-sm ring-1 ring-line" : ""}`}
              >
                <p className="truncate text-xs font-semibold">{a}</p>
                <p className="text-[11px] text-ink-soft">{s}</p>
              </li>
            ))}
          </ul>
        </aside>

        <div className="min-w-0 flex-1">
          <PageTitle
            title="14 Marsh Avenue, Level 3"
            sub="Concrete structure · 41 workers on site"
            right={<Pill tone="neutral">3 of 5 clear</Pill>}
          />
          <div className="px-5 pt-4">
            <Progress pct={60} />
            <div className="mt-4 flex gap-5 overflow-hidden whitespace-nowrap border-b border-line text-[13px] font-medium text-ink-soft">
              {[
                "Overview",
                "SWMS",
                "Inductions",
                "Tickets",
                "Incidents",
                "Activity",
              ].map((t) => (
                <span
                  key={t}
                  className={`-mb-px border-b-2 pb-2.5 ${t === "Overview" ? "border-accent text-ink" : "border-transparent"}`}
                >
                  {t}
                </span>
              ))}
            </div>
          </div>
          <ul>
            {rows.map((r, i) => (
              <li
                key={r.name}
                style={{ animationDelay: `${0.5 + i * 0.28}s` }}
                className={`board-row flex items-center gap-3 border-b border-line px-5 py-3 last:border-0 ${
                  r.tone === "owed"
                    ? "bg-accent/[0.1] shadow-[inset_3px_0_0_var(--accent)]"
                    : ""
                }`}
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${
                    r.tone === "ok"
                      ? "bg-ink text-bg"
                      : "border-[1.5px] border-dashed border-ink-soft/60"
                  }`}
                  aria-hidden="true"
                >
                  {r.tone === "ok" && <Icon name="check" className="h-3 w-3" />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">{r.name}</p>
                  <p className="truncate text-xs text-ink-soft">{r.note}</p>
                </div>
                <span className="hidden sm:block">
                  <Pill tone={r.tone}>{r.status}</Pill>
                </span>
                <Avatar initials={r.who} tone={(i % 3) as 0 | 1 | 2} />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </AppWindow>
  );
}

/* ---------- SWMS sign-on ---------- */

export function SwmsMock() {
  const steps: [string, string][] = [
    ["Erect formwork at height", "Fall from height"],
    ["Pump and place concrete", "Hose whip, manual handling"],
    ["Strip and stack formwork", "Struck by falling objects"],
  ];
  const signers: { n: string; i: string; t: string; done: boolean }[] = [
    { n: "R. Dunn, foreman", i: "RD", t: "6:48am", done: true },
    { n: "T. Nguyen", i: "TN", t: "6:50am", done: true },
    { n: "M. Okafor", i: "MO", t: "6:52am", done: true },
    { n: "L. Petrov", i: "LP", t: "Waiting", done: false },
  ];
  return (
    <AppWindow
      url="app.whscomply.com/swms/formwork-concrete-pour"
      tab="SWMS · WHSCOMPLY"
      active="swms"
    >
      <PageTitle
        title="Formwork and concrete pour"
        sub="SWMS v4 · 14 Marsh Ave"
        right={<Pill tone="owed">3 of 4 signed</Pill>}
      />
      <div className="px-5 pb-4 pt-3">
        <Progress pct={75} />
      </div>
      <section className="border-t border-line">
        <div className="flex items-center justify-between bg-bg px-5 py-2 text-xs font-bold uppercase tracking-wider text-ink-soft">
          High risk steps
          <span className="font-medium normal-case tracking-normal">
            {steps.length}
          </span>
        </div>
        <ul>
          {steps.map(([task, hazard]) => (
            <li
              key={task}
              className="flex items-center justify-between gap-3 border-t border-line px-5 py-3 text-sm first:border-t-0"
            >
              <span className="min-w-0 flex-1 truncate font-semibold">
                {task}
              </span>
              <span className="hidden items-center gap-1 rounded-md bg-tint px-2 py-1 text-[11px] font-medium text-ink-soft md:inline-flex">
                <Icon name="shield" className="h-3 w-3" />
                {hazard}
              </span>
            </li>
          ))}
        </ul>
      </section>
      <section className="border-t border-line">
        <div className="flex items-center justify-between bg-bg px-5 py-2 text-xs font-bold uppercase tracking-wider text-ink-soft">
          Signed at the gate
          <span className="font-medium normal-case tracking-normal">3/4</span>
        </div>
        <ul>
          {signers.map((s, i) => (
            <li
              key={s.n}
              className={`flex items-center gap-3 border-t border-line px-5 py-3 first:border-t-0 ${
                s.done
                  ? ""
                  : "bg-accent/[0.1] shadow-[inset_3px_0_0_var(--accent)]"
              }`}
            >
              <span
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] ${
                  s.done ? "border-ink bg-ink text-bg" : "border-ink-soft/50"
                }`}
                aria-hidden="true"
              >
                {s.done && <Icon name="check" className="h-3 w-3" />}
              </span>
              <span
                className={`min-w-0 flex-1 truncate text-sm ${s.done ? "text-ink-soft" : "font-semibold"}`}
              >
                {s.n}
              </span>
              <span className="font-mono text-xs text-ink-soft">{s.t}</span>
              <Avatar initials={s.i} tone={s.done ? 2 : ((i % 2) as 0 | 1)} />
            </li>
          ))}
        </ul>
      </section>
      <div className="flex items-center gap-2 bg-bg px-5 py-3 text-xs text-ink-soft">
        <Icon name="lock" className="h-3.5 w-3.5" /> Work cannot start until all
        four have signed
      </div>
    </AppWindow>
  );
}

/* ---------- people: tickets and licences ---------- */

export function TicketsMock() {
  const people = [
    {
      n: "R. Dunn",
      i: "RD",
      role: "General construction induction · foreman",
      exp: "No expiry",
      pct: 100,
      status: "Valid",
      tone: "ok" as Tone,
    },
    {
      n: "M. Okafor",
      i: "MO",
      role: "High risk work licence · EWP",
      exp: "19 Nov",
      pct: 12,
      status: "Expires in 18 days",
      tone: "owed" as Tone,
    },
    {
      n: "T. Nguyen",
      i: "TN",
      role: "High risk work licence · dogging",
      exp: "Mar 2027",
      pct: 75,
      status: "Valid",
      tone: "ok" as Tone,
    },
    {
      n: "Apex Scaffolding",
      i: "AS",
      role: "Public liability insurance",
      exp: "Jan 2027",
      pct: 30,
      status: "Renewal due",
      tone: "neutral" as Tone,
    },
  ];
  return (
    <AppWindow
      url="app.whscomply.com/people/tickets"
      tab="Tickets · WHSCOMPLY"
      active="people"
    >
      <PageTitle
        title="Tickets and licences"
        sub="Marsh Ave crew and subcontractors"
      />
      <div className="mx-4 mb-3 mt-4 flex items-start gap-3 rounded-2xl border border-accent/30 bg-accent/[0.1] p-3.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-ink">
          <Icon name="bell" className="h-4 w-4" />
        </span>
        <p className="text-[13px] leading-snug">
          <span className="font-bold">
            M. Okafor&apos;s EWP licence expires in 18 days.
          </span>{" "}
          <span className="text-ink-soft">
            Alerts go to the worker and the site manager before it lapses.
          </span>
        </p>
      </div>
      <ul>
        {people.map((p, i) => (
          <li
            key={p.n}
            className="flex items-center gap-3 border-t border-line px-5 py-3.5"
          >
            <Avatar initials={p.i} tone={(i % 3) as 0 | 1 | 2} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{p.n}</p>
              <p className="truncate text-xs text-ink-soft">
                {p.role} · exp. {p.exp}
              </p>
              <div className="mt-2 w-full max-w-[11rem]">
                <Progress pct={p.pct} />
              </div>
            </div>
            <span className="hidden sm:block">
              <Pill tone={p.tone}>{p.status}</Pill>
            </span>
          </li>
        ))}
      </ul>
    </AppWindow>
  );
}

/* ---------- incidents ---------- */

export function IncidentMock() {
  const groups: {
    title: string;
    done: number;
    items: {
      t: string;
      file?: string;
      who: string;
      done: boolean;
      due?: string;
    }[];
  }[] = [
    {
      title: "Respond",
      done: 4,
      items: [
        {
          t: "Reported from site with photos",
          file: "Photos (3)",
          who: "RD",
          done: true,
        },
        { t: "Area made safe and recorded", who: "SK", done: true },
        {
          t: "Injured worker and witnesses noted",
          file: "Statements.pdf",
          who: "SK",
          done: true,
        },
        { t: "Regulator notification assessed", who: "DW", done: true },
      ],
    },
    {
      title: "Close out",
      done: 0,
      items: [
        {
          t: "Investigation and root cause",
          who: "SK",
          done: false,
          due: "Due Fri",
        },
        {
          t: "Corrective actions assigned and done",
          who: "DW",
          done: false,
          due: "Due 14 Nov",
        },
      ],
    },
  ];
  return (
    <AppWindow
      url="app.whscomply.com/incidents/near-miss-level-3"
      tab="Incident · WHSCOMPLY"
      active="incidents"
    >
      <PageTitle
        title="Near miss, Level 3"
        sub="Reported today 10:20am · 14 Marsh Ave"
        right={
          <span className="text-[13px] font-semibold tabular-nums">
            4 of 6 done
          </span>
        }
      />
      <div className="px-5 pb-4 pt-3">
        <Progress pct={66} />
      </div>
      {groups.map((g) => (
        <section key={g.title} className="border-t border-line">
          <div className="flex items-center justify-between bg-bg px-5 py-2 text-xs font-bold uppercase tracking-wider text-ink-soft">
            {g.title}
            <span className="font-medium normal-case tracking-normal">
              {g.done}/{g.items.length}
            </span>
          </div>
          <ul>
            {g.items.map((it) => (
              <li
                key={it.t}
                className="flex items-center gap-3 border-t border-line px-5 py-3 first:border-t-0"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-[1.5px] ${
                    it.done ? "border-ink bg-ink text-bg" : "border-ink-soft/50"
                  }`}
                  aria-hidden="true"
                >
                  {it.done && <Icon name="check" className="h-3 w-3" />}
                </span>
                <span
                  className={`min-w-0 flex-1 truncate text-sm ${it.done ? "text-ink-soft" : "font-semibold"}`}
                >
                  {it.t}
                </span>
                {it.file && (
                  <span className="hidden items-center gap-1 rounded-md bg-tint px-2 py-1 text-[11px] font-medium text-ink-soft md:inline-flex">
                    <Icon name="clip" className="h-3 w-3" />
                    {it.file}
                  </span>
                )}
                {it.due && <Pill tone="owed">{it.due}</Pill>}
                <Avatar initials={it.who} tone={it.done ? 2 : 0} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </AppWindow>
  );
}

/* ---------- audit log ---------- */

export function SiteTrailMock() {
  const events = [
    {
      t: "10:31",
      who: "SK",
      name: "Sam Kowalski",
      act: "assigned a corrective action on the near miss",
      from: "Open",
      to: "Assigned",
    },
    {
      t: "10:20",
      who: "RD",
      name: "R. Dunn",
      act: "reported a near miss on Level 3, photos attached",
      from: "No report",
      to: "Reported",
    },
    {
      t: "07:05",
      who: "RD",
      name: "R. Dunn",
      act: "signed the scaffold alteration SWMS",
      from: "Unsigned",
      to: "Signed",
    },
    {
      t: "06:48",
      who: "LP",
      name: "L. Petrov",
      act: "signed on at the gate",
      from: "Off site",
      to: "On site",
    },
  ];
  return (
    <AppWindow
      url="app.whscomply.com/audit-log"
      tab="Audit log · WHSCOMPLY"
      active="audit"
    >
      <PageTitle
        title="Audit log"
        sub="Every write, who made it and what it was before"
        right={
          <span className="inline-flex items-center gap-1.5 rounded-full bg-ink px-3 py-1.5 text-xs font-semibold text-bg">
            <Icon name="download" className="h-3.5 w-3.5" /> Export pack
          </span>
        }
      />
      <div className="mt-4 flex gap-1.5 border-b border-line px-5 pb-3 text-xs font-semibold">
        {["All", "SWMS", "Incidents"].map((f, i) => (
          <span
            key={f}
            className={`rounded-full px-3 py-1 ${i === 0 ? "bg-ink text-bg" : "text-ink-soft"}`}
          >
            {f}
          </span>
        ))}
      </div>
      <ol>
        {events.map((e) => (
          <li
            key={e.t + e.act}
            className="flex gap-3 border-b border-line px-5 py-3.5 last:border-0"
          >
            <Avatar initials={e.who} tone={1} />
            <div className="min-w-0 flex-1">
              <p className="text-sm leading-snug">
                <span className="font-semibold">{e.name}</span>{" "}
                <span className="text-ink-soft">{e.act}</span>
              </p>
              <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                <span className="rounded-md bg-tint px-1.5 py-0.5 text-ink-soft line-through">
                  {e.from}
                </span>
                <Icon name="arrow" className="h-3 w-3 opacity-50" />
                <span className="rounded-md bg-accent/20 px-1.5 py-0.5">
                  {e.to}
                </span>
              </p>
            </div>
            <span className="shrink-0 pt-0.5 font-mono text-xs text-ink-soft">
              {e.t}
            </span>
          </li>
        ))}
      </ol>
      <div className="flex items-center gap-2 bg-bg px-5 py-3 text-xs text-ink-soft">
        <Icon name="lock" className="h-3.5 w-3.5" /> Entries cannot be edited or
        deleted
      </div>
    </AppWindow>
  );
}

/* ---------- project management screens ---------- */

export function ProgrammeMock() {
  type Row = { name: string; who?: string; ini?: string; site?: string; from: number; len: number; done?: number; tone?: string; phase?: boolean };
  const rows: Row[] = [
    { name: "Civil works", site: "8 Quarry Rd", from: 0, len: 36, phase: true },
    { name: "Stormwater trenching", who: "Sandstone Earthworks", ini: "SE", from: 0, len: 36, done: 100, tone: "bg-[oklch(0.72_0.07_85)]" },
    { name: "Structure, Level 3", site: "14 Marsh Ave", from: 22, len: 52, phase: true },
    { name: "Slab reinforcement", who: "Ridgeway Concreting", ini: "RC", from: 22, len: 28, done: 100, tone: "bg-[oklch(0.72_0.1_165)]" },
    { name: "Level 3 slab pour", who: "Ridgeway Concreting", ini: "RC", from: 50, len: 24, done: 15, tone: "bg-[oklch(0.72_0.1_165)]" },
    { name: "Scaffolding", site: "14 Marsh Ave", from: 40, len: 44, phase: true },
    { name: "Erect scaffold L4", who: "Apex Scaffolding", ini: "AS", from: 40, len: 44, done: 20, tone: "bg-[oklch(0.7_0.07_330)]" },
  ];
  const days = ["14 Dec", "21 Dec", "28 Dec"];
  return (
    <AppWindow url="app.whscomply.com/dashboard/programme" tab="Programme · WHSCOMPLY" active="Programme">
      <PageTitle
        title="Programme"
        sub="A live programme the site runs on. High risk tasks show whether their SWMS is signed."
      />
      <Actions dark="Add task" />
      <div className="mx-4 mb-3 mt-3 overflow-hidden rounded-xl border border-line text-[11px]">
        <div className="flex flex-wrap items-center gap-2 px-3 py-2">
          <span className="flex rounded-full bg-tint p-0.5 font-semibold">
            <span className="rounded-full bg-bg px-2.5 py-1">Timeline</span>
            <span className="px-2.5 py-1 text-ink-soft">Table</span>
          </span>
          <span className="flex rounded-full bg-tint p-0.5 font-semibold">
            <span className="rounded-full bg-bg px-2.5 py-1">Week</span>
            <span className="px-2.5 py-1 text-ink-soft">Month</span>
            <span className="px-2.5 py-1 text-ink-soft">Year</span>
          </span>
          <span className="ml-auto rounded-full border border-line px-3 py-1 font-semibold">Today</span>
        </div>
        <div className="grid grid-cols-[8.5rem_1fr] border-y border-line text-[10px] font-semibold text-ink-soft sm:grid-cols-[11rem_1fr]">
          <span className="px-3 py-2">Phase</span>
          <span className="grid grid-cols-3 py-2">
            {days.map((d) => (
              <span key={d} className="border-l border-line pl-2">{d}</span>
            ))}
          </span>
        </div>
        <div className="relative">
          {rows.map((r) => (
            <div key={r.name} className="grid grid-cols-[8.5rem_1fr] items-center border-b border-line last:border-b-0 sm:grid-cols-[11rem_1fr]">
              <span className="flex min-w-0 items-center gap-1.5 px-3 py-1.5">
                {r.phase ? (
                  <span className="truncate font-bold">
                    {r.name} <span className="font-normal text-ink-soft">{r.site}</span>
                  </span>
                ) : (
                  <>
                    <span className="min-w-0 flex-1 truncate pl-2">{r.name}</span>
                    <span className="hidden h-5 w-5 shrink-0 items-center justify-center rounded-full bg-tint text-[8px] font-bold sm:flex">
                      {r.ini}
                    </span>
                  </>
                )}
              </span>
              <span className="relative block h-8">
                {r.phase ? (
                  <span className="absolute top-3 h-1.5 rounded-full bg-ink" style={{ left: `${r.from}%`, width: `${r.len}%` }} />
                ) : (
                  <span
                    className="absolute top-2 flex h-4 items-center overflow-hidden rounded bg-ink/10"
                    style={{ left: `${r.from}%`, width: `${r.len}%` }}
                  >
                    <span className={`h-full ${r.tone}`} style={{ width: `${r.done}%` }} />
                  </span>
                )}
              </span>
            </div>
          ))}
          <span
            aria-hidden="true"
            className="absolute bottom-0 top-0 w-0.5 bg-accent"
            style={{ left: "calc(11rem + 33%)" }}
          />
        </div>
      </div>
    </AppWindow>
  );
}

export function DrawingsMock() {
  return (
    <AppWindow url="app.whscomply.com/drawings/S-203" tab="S-203 · WHSCOMPLY" active="Drawings">
      <PageTitle
        title="S-203 Level 3 slab reinforcement"
        sub="Rev C, current · compared with Rev B"
        right={<Pill tone="solid">Rev C</Pill>}
      />
      <div className="mx-4 mb-4 mt-4 grid gap-3 sm:grid-cols-[1.4fr_1fr]">
        <div className="relative overflow-hidden rounded-xl border border-line bg-white">
          <svg viewBox="0 0 320 200" className="block w-full" role="img" aria-label="A structural plan with two marks">
            <rect x="14" y="14" width="292" height="172" fill="none" stroke="#161616" strokeWidth="1.5" />
            {[0, 1, 2, 3, 4].map((i) => (
              <g key={i}>
                <line x1={50 + i * 55} y1="26" x2={50 + i * 55} y2="174" stroke="#999" strokeDasharray="8 2 1 2" strokeWidth="0.7" />
                <circle cx={50 + i * 55} cy="22" r="6" fill="#fff" stroke="#161616" strokeWidth="0.8" />
              </g>
            ))}
            {[0, 1, 2].map((j) => (
              <line key={j} x1="30" y1={60 + j * 48} x2="290" y2={60 + j * 48} stroke="#999" strokeDasharray="8 2 1 2" strokeWidth="0.7" />
            ))}
            {[0, 1, 2, 3, 4].flatMap((i) => [0, 1, 2].map((j) => <rect key={`${i}${j}`} x={46 + i * 55} y={56 + j * 48} width="8" height="8" fill="#161616" />))}
            <rect x="105" y="70" width="46" height="34" fill="#2b5fa8" fillOpacity="0.15" stroke="#2b5fa8" strokeWidth="0.8" />
            <path d="M118,108 q4,-9 8,0 q4,-9 8,0 q4,-9 8,0 v20 q-4,9 -8,0 q-4,9 -8,0 q-4,9 -8,0 z" fill="none" stroke="#d6322b" strokeWidth="1.2" />
            <rect x="210" y="66" width="52" height="34" fill="none" stroke="#d6322b" strokeWidth="1.6" strokeDasharray="5 3" />
            <circle cx="210" cy="66" r="8" fill="#d6322b" />
            <text x="210" y="69" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">1</text>
            <circle cx="160" cy="146" r="8" fill="#1f6fb2" />
            <text x="160" y="149" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">2</text>
            <rect x="222" y="150" width="82" height="32" fill="#fff" stroke="#161616" strokeWidth="1" />
            <text x="228" y="163" fontSize="7" fontWeight="700" fill="#161616">S-203</text>
            <text x="228" y="175" fontSize="6" fill="#555">Level 3 slab, Rev C</text>
          </svg>
        </div>
        <ul className="space-y-2 text-[12px]">
          {[
            ["1", "RFI-014", "Upstand height at stair void", "#d6322b"],
            ["2", "Defect", "Edge protection gap", "#1f6fb2"],
          ].map(([n, k, t, c]) => (
            <li key={n} className="flex items-start gap-2.5 rounded-xl border border-line p-3">
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white" style={{ background: c }}>
                {n}
              </span>
              <span>
                <span className="block font-semibold">{t}</span>
                <span className="block text-ink-soft">{k} raised from this mark</span>
              </span>
            </li>
          ))}
          <li className="rounded-xl bg-tint px-3 py-2.5 text-ink-soft">Unresolved marks carry over to the next revision.</li>
        </ul>
      </div>
    </AppWindow>
  );
}

export function RfiMock() {
  const rows: [string, string, string, string, string, string][] = [
    ["RFI-006", "Stormwater pit depth and fall", "8 Quarry Rd · To Civil engineer", "Civil engineer", "1 day open", "Due in 5d"],
    ["RFI-005", "Slab edge detail at stair void", "14 Marsh Ave · To Structural engineer", "Structural engineer", "4 days open", "2 days late"],
    ["RFI-004", "Fire collar at riser", "14 Marsh Ave · To Fire engineer", "Us", "Answered", "Ready to close"],
  ];
  return (
    <AppWindow url="app.whscomply.com/dashboard/rfis" tab="RFIs · WHSCOMPLY" active="RFIs">
      <PageTitle
        title="RFIs"
        sub="Raise a request for information, chase it to an answer and keep the reply on the record."
      />
      <Actions dark="Raise RFI" />
      <div className="mx-4 mt-3 grid grid-cols-3 gap-2">
        {[
          ["Waiting on others", "1", "Sent and not yet answered"],
          ["Waiting on us", "2", "Answered, ready to review"],
          ["Overdue", "1", "Past the answer-by date"],
        ].map(([l, n, s]) => (
          <div key={l} className="rounded-xl border border-line p-2.5">
            <p className="text-[10px] text-ink-soft">{l}</p>
            <p className="font-display text-lg font-semibold leading-tight">{n}</p>
            <p className="text-[10px] leading-tight text-ink-soft">{s}</p>
          </div>
        ))}
      </div>
      <div className="mx-4 mb-3 mt-3 overflow-hidden rounded-xl border border-line text-[11px]">
        <div className="flex items-center gap-1.5 px-3 py-2 font-semibold">
          <span className="rounded-full bg-ink px-2.5 py-1 text-bg">Open</span>
          {["Answered", "Closed", "All"].map((f) => (
            <span key={f} className="rounded-full bg-tint px-2.5 py-1">{f}</span>
          ))}
          <span className="ml-auto font-normal text-ink-soft">3 RFIs</span>
        </div>
        {rows.map(([no, t, sub, who, age, st]) => (
          <div key={no} className="flex items-center gap-3 border-t border-line px-3 py-2.5">
            <span className="w-14 shrink-0 font-mono text-[11px] font-bold">{no}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[12px] font-semibold">{t}</span>
              <span className="block truncate text-[10px] text-ink-soft">{sub}</span>
            </span>
            <span className="hidden w-28 shrink-0 text-[10px] text-ink-soft sm:block">
              With<span className="block text-[11px] font-semibold text-ink">{who}</span>
              {age}
            </span>
            <span className="shrink-0">
              <Pill tone={st.includes("late") ? "owed" : "neutral"}>{st}</Pill>
            </span>
          </div>
        ))}
      </div>
    </AppWindow>
  );
}

export function FormsMock() {
  const items: [string, "pass" | "fail" | "na", boolean][] = [
    ["Edge protection fitted to all open edges", "pass", false],
    ["Scaffold tagged and inspected this week", "pass", false],
    ["Site entry is signed and gates secure", "fail", true],
    ["Walkways clear of materials", "pass", false],
  ];
  return (
    <AppWindow url="app.whscomply.com/forms" tab="Forms · WHSCOMPLY" active="Forms">
      <PageTitle title="Site safety walk" sub="14 Marsh Ave · Level 3" right={<Pill tone="neutral">Draft</Pill>} />
      <ul className="mt-3">
        {items.map(([t, r, photo]) => (
          <li key={t} className="border-t border-line px-5 py-3">
            <div className="flex items-center gap-3">
              <p className="min-w-0 flex-1 text-sm font-semibold">{t}</p>
              <span className="flex gap-1 text-[11px] font-bold">
                {(["pass", "fail", "na"] as const).map((x) => (
                  <span key={x} className={`rounded-full px-2.5 py-1 ${r === x ? (x === "fail" ? "bg-accent text-ink" : "bg-ink text-bg") : "bg-tint text-ink-soft"}`}>
                    {x === "na" ? "N/A" : x === "pass" ? "Pass" : "Fail"}
                  </span>
                ))}
              </span>
            </div>
            {photo && (
              <p className="mt-2 flex items-center gap-2 rounded-lg bg-accent/15 px-3 py-2 text-[12px] font-semibold">
                <Icon name="camera" className="h-3.5 w-3.5" /> Photo of the fail needed, then an action is raised to the owner
              </p>
            )}
          </li>
        ))}
      </ul>
      <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-3.5">
        <span className="text-xs text-ink-soft">Signature required to complete</span>
        <span className="rounded-full bg-ink px-4 py-1.5 text-xs font-semibold text-bg">Complete</span>
      </div>
    </AppWindow>
  );
}

export function TimesheetsMock() {
  const rows: [string, string, string[], string, string][] = [
    ["Ana Reyes", "AR", ["8.5", "8.5", "8.5", "8.5", "7"], "41.5", "3.5 overtime"],
    ["Ryan Dunn", "RD", ["8.5", "8.5", "8.5", "8", "8.5"], "42", "4 overtime"],
    ["Priya Shah", "PS", ["8", "8.5", "", "8.5", "8"], "33", "To approve"],
  ];
  return (
    <AppWindow url="app.whscomply.com/timesheets" tab="Timesheets · WHSCOMPLY" active="Timesheets">
      <PageTitle title="Timesheets" sub="Week of 14 Dec, from the site gate" right={<Pill tone="solid">CSV for payroll</Pill>} />
      <div className="mx-4 my-4 overflow-hidden rounded-xl border border-line text-[12px]">
        <div className="grid grid-cols-[1fr_repeat(5,1.5rem)_3rem] items-center gap-1 bg-bg px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-ink-soft sm:grid-cols-[1fr_repeat(5,2rem)_3.5rem_6.5rem]">
          <span>Worker</span>
          {["M", "T", "W", "T", "F"].map((d, i) => (
            <span key={i} className="text-right">{d}</span>
          ))}
          <span className="text-right">Hrs</span>
          <span className="hidden sm:block" />
        </div>
        {rows.map(([n, i, days, total, st]) => (
          <div key={n} className="grid grid-cols-[1fr_repeat(5,1.5rem)_3rem] items-center gap-1 border-t border-line px-3 py-2.5 sm:grid-cols-[1fr_repeat(5,2rem)_3.5rem_6.5rem]">
            <span className="flex min-w-0 items-center gap-2">
              <Avatar initials={i} />
              <span className="truncate font-semibold">{n}</span>
            </span>
            {days.map((d, k) => (
              <span key={k} className="text-right tabular-nums text-ink-soft">{d || "·"}</span>
            ))}
            <span className="text-right font-bold tabular-nums">{total}</span>
            <span className="hidden sm:block">
              <Pill tone={st === "To approve" ? "neutral" : "ok"}>{st}</Pill>
            </span>
          </div>
        ))}
      </div>
    </AppWindow>
  );
}

export function PortalMock() {
  return (
    <AppWindow url="app.whscomply.com/portal" tab="Subcontractor portal · WHSCOMPLY" active="Subcontractors">
      <PageTitle title="Apex Scaffolding" sub="Subcontractor portal · free account" right={<Pill tone="ok">Approved</Pill>} />
      <ul className="mt-3 pb-3">
        {[
          ["RFI", "Slab edge detail at stair void", "Send answer"],
          ["Defect", "Edge protection gap at stair void", "Mark fixed"],
          ["Task", "Erect scaffold, Level 4", "20% done"],
          ["Submittal", "Scaffold design certificate", "Send for review"],
          ["SWMS", "Scaffold alteration, 3 crew unsigned", "Sign"],
        ].map(([k, t, a]) => (
          <li key={t} className="flex items-center gap-3 border-t border-line px-5 py-3">
            <span className="w-16 shrink-0"><Pill tone="neutral">{k}</Pill></span>
            <p className="min-w-0 flex-1 truncate text-sm font-semibold">{t}</p>
            <span className="rounded-full bg-ink px-3 py-1 text-[11px] font-semibold text-bg">{a}</span>
          </li>
        ))}
      </ul>
    </AppWindow>
  );
}
