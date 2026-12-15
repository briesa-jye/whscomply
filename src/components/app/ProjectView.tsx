"use client";

import type { ReactNode } from "react";
import { expiryOf, type Project } from "@/lib/data";
import { fmtDate } from "@/lib/format";
import { fullAddress, type Cover, type SectionId } from "@/lib/projects";
import { Pill } from "./ui";
import { PerimeterMap } from "./PerimeterMap";

/** Read-only rows for one section of a project. Shared by the new-project review and the project page. */

const Empty = () => <span className="font-normal text-ink-soft">Not set</span>;
const text = (v?: string) => (v && v.trim() ? v : <Empty />);
const date = (v?: string) => (v ? fmtDate(v) : <Empty />);
const money = (v?: string) => {
  const n = Number((v ?? "").replace(/[^\d.]/g, ""));
  return v && Number.isFinite(n) && n > 0 ? `$${n.toLocaleString("en-AU")}` : <Empty />;
};
const lines = (v?: string) => (v && v.trim() ? <span className="whitespace-pre-line">{v}</span> : <Empty />);

function CoverRow({ c, warnDays }: { c?: Cover; warnDays: number }) {
  if (!c || (!c.policy && !c.insurer && !c.expires)) return <Empty />;
  const st = c.expires ? expiryOf(c.expires, warnDays) : "none";
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span>{[c.insurer, c.policy].filter(Boolean).join(" · ") || "Details missing"}</span>
      {c.expires && <span className="font-normal text-ink-soft">to {fmtDate(c.expires)}</span>}
      {st === "expired" && <Pill tone="solid">Expired</Pill>}
      {st === "soon" && <Pill tone="owed">Expires soon</Pill>}
    </span>
  );
}

const Chips = ({ items, none }: { items?: string[]; none?: string }) =>
  items && items.length ? (
    <span className="flex flex-wrap gap-1.5">
      {items.map((i) => (
        <span key={i} className="rounded-full bg-tint px-2.5 py-1 text-xs font-medium">
          {i}
        </span>
      ))}
    </span>
  ) : none ? (
    <span className="font-normal">{none}</span>
  ) : (
    <Empty />
  );

type Row = [label: string, value: ReactNode, wide?: boolean];

export function sectionRows(id: SectionId, p: Project, warnDays = 30): Row[] {
  const d = p.details ?? {};
  switch (id) {
    case "basics":
      return [
        ["Project name", p.name],
        ["Job number", text(d.number)],
        ["Site address", fullAddress(p), true],
        ["Council", text(d.council)],
        ["Lot and plan", text(d.lot)],
        ["Project type", text(d.type)],
        ["Contract type", text(d.contractType)],
        ["Contract value", money(d.contractValue)],
        ["Storeys", text(d.storeys)],
        ["Floor area", d.floorArea ? `${d.floorArea} m²` : <Empty />],
        ["Scope of work", lines(d.scope), true],
      ];
    case "team":
      return [
        ["Client", text(p.client)],
        ["Client contact", d.clientContact ? [d.clientContact, d.clientPhone].filter(Boolean).join(" · ") : <Empty />],
        ["Client email", text(d.clientEmail)],
        ["Site manager", text(p.manager)],
        ["Site supervisor", text(d.supervisor)],
        ["Safety officer", text(d.safetyOfficer)],
        [
          "Other contacts",
          d.contacts && d.contacts.length ? (
            <ul className="space-y-1">
              {d.contacts.map((c) => (
                <li key={c.id}>
                  <span className="font-semibold">{c.role}</span>{" "}
                  <span className="font-normal text-ink-soft">
                    {[c.name, c.company, c.phone, c.email].filter(Boolean).join(" · ") || "No details"}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          ),
          true,
        ],
      ];
    case "programme":
      return [
        ["Status", p.closedAt ? "Archived" : p.status],
        ["Stage", text(p.stage)],
        ["Started", date(p.start)],
        ["Planned completion", date(d.plannedEnd)],
        ["Practical completion", date(d.practicalCompletion)],
        ["Working hours", text(d.workingHours), true],
      ];
    case "approvals":
      return [
        ["Development consent (DA)", text(d.daNumber)],
        ["Construction certificate (CC)", text(d.ccNumber)],
        ["Builder licence", text(d.builderLicence)],
        ["Principal certifier", text(d.certifier)],
        ["Home warranty", text(d.homeWarranty)],
        ["Regulator notification", text(d.safeWorkRef)],
        ["WHS management plan", d.whsPlan ? `Prepared${d.whsPlanDate ? ` ${fmtDate(d.whsPlanDate)}` : ""}` : <Empty />],
        ["Public liability", <CoverRow key="pl" c={d.publicLiability} warnDays={warnDays} />, true],
        ["Contract works", <CoverRow key="cw" c={d.contractWorks} warnDays={warnDays} />, true],
        ["Workers compensation", <CoverRow key="wc" c={d.workersComp} warnDays={warnDays} />, true],
      ];
    case "site":
      return [
        ["Site boundary", d.perimeter && d.perimeter.length >= 3 ? <PerimeterMap key="map" value={d.perimeter} /> : text(undefined), true],
        ["Assembly point", text(p.assembly)],
        ["Emergency contact", text(p.emergencyContact)],
        ["Nearest hospital", p.hospital ? [p.hospital, d.hospitalPhone].filter(Boolean).join(" · ") : <Empty />],
        ["Wardens", text(p.wardens)],
        ["First aid officers", text(d.firstAiders)],
        ["Site phone", text(d.sitePhone)],
        ["Dial Before You Dig", d.dbydRef ? `${d.dbydRef}${d.dbydDate ? ` (${fmtDate(d.dbydDate)})` : ""}` : <Empty />],
        ["Access and deliveries", lines(d.siteAccess), true],
        ["Known hazards", d.noKnownHazards && !d.hazards ? "None known" : lines(d.hazards), true],
        ["Neighbours", lines(d.neighbours), true],
        ["Levels and areas", <Chips key="loc" items={p.locations} />, true],
      ];
    case "safety":
      return [
        ["High-risk work", <Chips key="hr" items={d.highRisk} none={d.noHighRisk ? "None planned" : undefined} />, true],
        ["PPE required", <Chips key="ppe" items={d.ppe} />, true],
        ["Site rules", lines(d.siteRules), true],
        ["Induction topics", p.inductionTopics.length ? `${p.inductionTopics.length} topics` : <Empty />],
        ["Waste management plan", d.wasteMgmt ? "In place" : <Empty />],
        ["Sediment controls", d.sedimentControls ? "Installed" : <Empty />],
        ["Noise and dust", text(d.noiseLimits)],
        ["Environmental notes", lines(d.envNotes), true],
        ["Other notes", lines(d.notes), true],
      ];
  }
}

export function SectionView({ id, p, warnDays }: { id: SectionId; p: Project; warnDays?: number }) {
  return (
    <dl className="grid gap-x-6 gap-y-4 p-5 sm:grid-cols-2">
      {sectionRows(id, p, warnDays).map(([k, v, wide]) => (
        <div key={k} className={`min-w-0 ${wide ? "sm:col-span-2" : ""}`}>
          <dt className="text-xs text-ink-soft">{k}</dt>
          <dd className="mt-0.5 break-words text-sm font-semibold">{v}</dd>
        </div>
      ))}
    </dl>
  );
}
