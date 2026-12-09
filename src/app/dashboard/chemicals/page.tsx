"use client";

import { Select } from "@/components/app/Select";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { StorageThresholds } from "@/components/app/StorageThresholds";
import {
  dgStatus,
  sdsExpiryStatus,
  sdsFileStatus,
} from "@/components/app/ChemicalDetail";
import {
  btnDark,
  btnLight,
  Card,
  EmptyState,
  PageHeading,
  Pill,
  field,
} from "@/components/app/ui";
import { chemicalSds, dgState, sdsExpires, type Chemical } from "@/lib/data";

const FILTERS = [
  "In use",
  "Needs attention",
  "Dangerous goods",
  "Silica",
  "Not classified",
  "Removed",
  "All",
] as const;
type Filter = (typeof FILTERS)[number];
type SortKey = "name" | "hazard" | "owner" | "sds" | "expires";

const PAGE = 25;

const needsAttention = (c: Chemical) =>
  c.status === "In use" && chemicalSds(c) !== "ok";

const unclassified = (c: Chemical) =>
  c.status === "In use" && dgState(c) === "unassessed";

const isDg = (c: Chemical) => c.status === "In use" && dgState(c) === "dg";

const isSilica = (c: Chemical) =>
  c.status === "In use" && c.dg?.silica?.contains === true;

/** Grid used by the header and every row, so the columns line up. */
const COLS =
  "md:grid-cols-[minmax(0,1.8fr)_minmax(0,1.7fr)_minmax(0,1.4fr)_minmax(0,1.5fr)_6.5rem_11rem]";

export default function ChemicalsPage() {
  const s = useScope();
  const [f, setF] = useState<Filter>("In use");
  const [q, setQ] = useState("");
  const [hazard, setHazard] = useState("All");
  const [owner, setOwner] = useState("All");
  const [sort, setSort] = useState<SortKey>("name");
  const [limit, setLimit] = useState(PAGE);

  const ownerName = (c: Chemical) =>
    c.ownerId
      ? (s.subs.find((x) => x.id === c.ownerId)?.name ?? "Contractor")
      : "Company";
  const siteName = (c: Chemical) =>
    s.projects.find((x) => x.id === c.projectId)?.name ?? "";

  const waiting =
    s.siteOnboardings.filter(
      (o) => o.status === "Submitted" && (s.all || o.projectId === s.scopeId),
    ).length +
    s.chemicalsPendingIn.filter((c) => c.onboarding?.status === "Submitted")
      .length;

  const counts = {
    "In use": s.chemicalsIn.filter((c) => c.status === "In use").length,
    "Needs attention": s.chemicalsIn.filter(needsAttention).length,
    "Dangerous goods": s.chemicalsIn.filter(isDg).length,
    Silica: s.chemicalsIn.filter(isSilica).length,
    "Not classified": s.chemicalsIn.filter(unclassified).length,
    Removed: s.chemicalsIn.filter((c) => c.status === "Removed").length,
    All: s.chemicalsIn.length,
  } satisfies Record<Filter, number>;

  const hazards = useMemo(
    () => [...new Set(s.chemicalsIn.map((c) => c.hazard))].sort(),
    [s.chemicalsIn],
  );
  const owners = useMemo(
    () =>
      [
        ...new Set(
          s.chemicalsIn.map((c) =>
            c.ownerId
              ? (s.subs.find((x) => x.id === c.ownerId)?.name ?? "Contractor")
              : "Company",
          ),
        ),
      ].sort(),
    [s.chemicalsIn, s.subs],
  );

  const list = s.chemicalsIn
    .filter(
      (c) =>
        `${c.name} ${c.supplier} ${c.hazard} ${c.location}`
          .toLowerCase()
          .includes(q.toLowerCase()) &&
        (f === "All" ||
          (f === "Needs attention"
            ? needsAttention(c)
            : f === "Dangerous goods"
              ? isDg(c)
              : f === "Silica"
                ? isSilica(c)
                : f === "Not classified"
                  ? unclassified(c)
                  : c.status === f)) &&
        (hazard === "All" || c.hazard === hazard) &&
        (owner === "All" || ownerName(c) === owner),
    )
    .sort((a, b) => {
      if (sort === "hazard")
        return a.hazard.localeCompare(b.hazard) || a.name.localeCompare(b.name);
      if (sort === "owner")
        return (
          ownerName(a).localeCompare(ownerName(b)) ||
          a.name.localeCompare(b.name)
        );
      if (sort === "expires") {
        const ea = sdsExpires(a.sdsDate, a.sdsExpiry) ?? "9999";
        const eb = sdsExpires(b.sdsDate, b.sdsExpiry) ?? "9999";
        return ea.localeCompare(eb) || a.name.localeCompare(b.name);
      }
      if (sort === "sds") {
        const bad = Number(needsAttention(b)) - Number(needsAttention(a));
        return bad || a.name.localeCompare(b.name);
      }
      return a.name.localeCompare(b.name);
    });
  const shown = list.slice(0, limit);

  const reset = () => setLimit(PAGE);
  const head = (label: string, key?: SortKey) =>
    key ? (
      <button
        type="button"
        onClick={() => {
          setSort(key);
          reset();
        }}
        className={`text-left text-[11px] font-semibold uppercase tracking-wide ${sort === key ? "text-ink underline" : "text-ink-soft hover:text-ink"}`}
      >
        {label}
      </button>
    ) : (
      <span className="text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
        {label}
      </span>
    );

  return (
    <>
      <PageHeading
        title="Hazardous chemicals"
        sub="Every hazardous chemical on site, where it is kept and its safety data sheet. A chemical needs its SDS attached before it is added, and it must be in date: five years from issue, or the earlier expiry printed on it."
        actions={
          <Link href="/dashboard/chemicals/new" className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> Add chemical
          </Link>
        }
      />
      {waiting > 0 && (
        <Link
          href="/dashboard/chemicals/onboarding"
          className="mb-4 flex items-center justify-between gap-3 rounded-xl bg-accent/15 px-4 py-3 text-sm font-medium"
        >
          <span>
            {waiting} chemical onboarding{waiting === 1 ? "" : "s"} waiting for
            approval before {waiting === 1 ? "it joins" : "they join"} the register.
          </span>
          <span className="font-semibold underline">Review</span>
        </Link>
      )}
      <StorageThresholds
        chemicals={s.chemicalsIn}
        projects={s.projects}
        showSite={s.all}
      />
      <Card>
        <div className="space-y-3 border-b border-line p-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-full bg-bg px-3 py-2 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
              <Icon name="search" className="h-4 w-4" />
              <input
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  reset();
                }}
                placeholder="Search product, supplier, hazard or where stored"
                aria-label="Search chemicals"
                className="w-full bg-transparent text-ink outline-none placeholder:text-ink-soft"
              />
            </label>
            <Select
              value={hazard}
              onChange={(e) => {
                setHazard(e.target.value);
                reset();
              }}
              aria-label="Hazard class"
              className={`${field} !w-auto !py-2 text-xs`}
            >
              <option value="All">All hazard classes</option>
              {hazards.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </Select>
            <Select
              value={owner}
              onChange={(e) => {
                setOwner(e.target.value);
                reset();
              }}
              aria-label="Brought by"
              className={`${field} !w-auto !py-2 text-xs`}
            >
              <option value="All">Everyone</option>
              {owners.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </Select>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((o) => (
              <button
                key={o}
                type="button"
                onClick={() => {
                  setF(o);
                  reset();
                }}
                className={`rounded-full px-3 py-1.5 text-xs font-semibold ${f === o ? "bg-ink text-bg" : "border border-line bg-surface hover:bg-tint"}`}
              >
                {o} <span className="opacity-70">{counts[o]}</span>
              </button>
            ))}
          </div>
        </div>
        {list.length === 0 ? (
          <EmptyState
            title="No chemicals here."
            body="Add what is stored on site so the SDS register stays current."
          />
        ) : (
          <>
            <div
              className={`hidden items-center gap-4 border-b border-line bg-tint/60 px-5 py-2 md:grid ${COLS}`}
            >
              {head("Product", "name")}
              {head("Hazard class", "hazard")}
              {head("Stored at")}
              {head(s.all ? "Site and owner" : "Brought by", "owner")}
              {head("SDS", "sds")}
              {head("Expires", "expires")}
            </div>
            <ul>
              {shown.map((c) => {
                const bad = needsAttention(c);
                const file = sdsFileStatus(c);
                const expiry = sdsExpiryStatus(c);
                const dgs = dgStatus(c);
                const removed = c.status === "Removed";
                return (
                  <li key={c.id}>
                    <Link
                      href={`/dashboard/chemicals/${c.id}`}
                      className={`grid items-center gap-x-4 gap-y-1 border-b border-line px-5 py-2.5 text-sm last:border-0 hover:bg-tint/60 ${COLS} ${bad ? "bg-accent/[0.07] shadow-[inset_3px_0_0_var(--accent)]" : ""}`}
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {c.name}
                        </span>
                        <span className="block truncate text-xs text-ink-soft">
                          {c.supplier}
                        </span>
                      </span>
                      <span className="min-w-0 text-xs text-ink-soft md:text-sm md:text-ink">
                        <span className="block truncate" title={c.hazard}>
                          {c.hazard}
                        </span>
                        <span
                          className={`block truncate text-xs ${dgState(c) === "dg" ? "font-semibold text-ink" : "text-ink-soft"}`}
                          title={dgState(c) === "dg" ? `Dangerous good: ${dgs.text}` : dgs.text}
                        >
                          {dgs.text}
                          {c.dg?.silica?.contains && " · Silica"}
                        </span>
                      </span>
                      <span className="min-w-0 truncate text-xs text-ink-soft" title={`${c.location} · ${c.quantity}`}>
                        {c.location} · {c.quantity}
                      </span>
                      <span className="min-w-0 truncate text-xs text-ink-soft">
                        {s.all && `${siteName(c)} · `}
                        {ownerName(c)}
                      </span>
                      <span className="justify-self-start">
                        {removed ? (
                          <Pill tone="neutral">Removed</Pill>
                        ) : (
                          <Pill tone={file.tone}>{file.text}</Pill>
                        )}
                      </span>
                      <span className="justify-self-start">
                        {!removed && (
                          <Pill tone={expiry.tone}>{expiry.text}</Pill>
                        )}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3 text-xs text-ink-soft">
              <span>
                Showing {shown.length} of {list.length}
              </span>
              {list.length > shown.length && (
                <button
                  type="button"
                  onClick={() => setLimit(limit + PAGE)}
                  className={`${btnLight} !px-3 !py-1.5 text-xs`}
                >
                  Show {Math.min(PAGE, list.length - shown.length)} more
                </button>
              )}
            </div>
          </>
        )}
      </Card>
    </>
  );
}
