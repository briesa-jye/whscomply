"use client";

import { useState } from "react";
import { Card, CardHead, Pill, type Tone } from "./ui";
import type { Chemical } from "@/lib/data";
import {
  chemicalS11,
  parseQuantity,
  S11_DUTY,
  s11,
  s11Label,
  siteS11,
  type S11Row,
  type S11Status,
} from "@/lib/schedule11";

const TONE: Record<S11Status, Tone> = {
  ok: "green",
  near: "amber",
  placard: "red",
  manifest: "solid",
};

const TEXT: Record<S11Status, string> = {
  ok: "Below placard quantity",
  near: "Nearing placard quantity",
  placard: "Placard needed",
  manifest: "Manifest needed",
};

const n = (x: number) =>
  x.toLocaleString("en-AU", { maximumFractionDigits: 1 });

function RowLine({ r }: { r: S11Row }) {
  return (
    <li className="space-y-1 px-5 py-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <span className="min-w-0 flex-1 font-semibold">{r.label}</span>
        <span className="text-xs text-ink-soft">
          {n(r.total)} {r.gas ? "L" : "L or kg"} on site · placard above{" "}
          {n(r.placard)} · manifest above {n(r.manifest)}
        </span>
        <Pill tone={TONE[r.status]}>{TEXT[r.status]}</Pill>
      </div>
      <p className="text-xs text-ink-soft">
        {r.chemicals.map((c) => `${c.name} ${n(c.qty)}`).join(" · ")}
        {r.assumed &&
          ". The category was assumed from incomplete data, using the strictest. Add the packing group to settle it."}
      </p>
    </li>
  );
}

/**
 * One site's chemicals added up against the placard and manifest quantities (Schedule 11,
 * Table 11.1 of the WHS Regulations). Shows what is over or close, and the rest on request.
 */
function SiteTotals({ chemicals }: { chemicals: Chemical[] }) {
  const [all, setAll] = useState(false);
  const site = siteS11(chemicals);
  const urgent = site.rows.filter((r) => r.status !== "ok");
  const shown = all ? site.rows : urgent;
  return (
    <>
      {shown.length === 0 ? (
        <p className="px-5 py-3 text-sm text-ink-soft">
          {site.rows.length === 0
            ? site.unclassified.length > 0
              ? "Nothing is counted yet."
              : "No hazard class in the table applies to what is on site."
            : "Every hazard class is below its placard quantity."}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {shown.map((r) => (
            <RowLine key={r.key} r={r} />
          ))}
        </ul>
      )}
      {(site.unclassified.length > 0 || site.unreadable.length > 0) && (
        <p className="border-t border-line bg-accent/15 px-5 py-3 text-xs font-medium">
          {site.unclassified.length > 0 &&
            `${site.unclassified.length} chemical${site.unclassified.length === 1 ? " is" : "s are"} not classified yet, so not counted. `}
          {site.unreadable.length > 0 &&
            `${site.unreadable.map((c) => c.name).join(", ")}: the quantity needs a number and unit, like 4 x 20 L, to be counted.`}
        </p>
      )}
      {site.rows.length > urgent.length && (
        <div className="border-t border-line px-5 py-2.5">
          <button
            type="button"
            onClick={() => setAll(!all)}
            className="text-xs font-semibold underline"
          >
            {all ? "Show only what is close or over" : `Show all ${site.rows.length} hazard classes`}
          </button>
        </div>
      )}
    </>
  );
}

/** The register's placard and manifest panel, one block per site in view. */
export function StorageThresholds({
  chemicals,
  projects,
  showSite,
}: {
  chemicals: Chemical[];
  projects: { id: string; name: string }[];
  showSite: boolean;
}) {
  const sites = projects
    .map((p) => ({
      p,
      list: chemicals.filter((c) => c.projectId === p.id),
    }))
    .filter((x) => x.list.some((c) => c.status === "In use"));
  if (sites.length === 0) return null;
  const sums = sites.map((x) => ({ ...x, s: siteS11(x.list) }));
  // nothing to total yet: say so once, briefly, rather than an empty block per site
  if (sums.every((x) => x.s.rows.length === 0)) {
    const unclassified = sums.reduce((n, x) => n + x.s.unclassified.length, 0);
    const unreadable = sums.reduce((n, x) => n + x.s.unreadable.length, 0);
    return (
      <p className="mb-4 rounded-xl bg-tint px-4 py-3 text-xs">
        <span className="font-semibold">Placards and manifests:</span>{" "}
        {unclassified + unreadable > 0
          ? `nothing is counted yet. ${unclassified > 0 ? `${unclassified} chemical${unclassified === 1 ? " is" : "s are"} not classified (open one and choose Classify). ` : ""}${unreadable > 0 ? `${unreadable} ${unreadable === 1 ? "has" : "have"} a quantity without a number and unit.` : ""}`
          : "no hazard class in the table applies to what is on site."}
      </p>
    );
  }
  const worst = sums.reduce<S11Status>(
    (w, x) =>
      ["ok", "near", "placard", "manifest"].indexOf(x.s.status) >
      ["ok", "near", "placard", "manifest"].indexOf(w)
        ? x.s.status
        : w,
    "ok",
  );
  return (
    <Card className="mb-4">
      <CardHead
        title="Placards and manifests"
        sub="Everything in use on a site added up against the placard and manifest quantities in Schedule 11 of the WHS Regulations. A duty starts when a total is exceeded."
        right={<Pill tone={TONE[worst]}>{TEXT[worst]}</Pill>}
      />
      {sums.map((x) => (
        <div key={x.p.id} className="border-t border-line first:border-t-0">
          {showSite && (
            <p className="bg-tint/60 px-5 py-2 text-xs font-semibold">
              {x.p.name}
            </p>
          )}
          <SiteTotals chemicals={x.list} />
        </div>
      ))}
    </Card>
  );
}

/** On one chemical's page: where it counts, and how its site stands against each quantity. */
export function ChemicalThresholds({
  c,
  siteChemicals,
}: {
  c: Chemical;
  siteChemicals: Chemical[];
}) {
  const items = chemicalS11(c);
  const qty = parseQuantity(c.quantity);
  const site = siteS11(siteChemicals);
  const mine = (items ?? []).map((it) => ({
    it,
    row: site.rows.find((r) => !r.mix && r.items[0] === it.item),
    mixRows: site.rows.filter((r) => r.mix && r.items.includes(it.item)),
  }));
  const order: S11Status[] = ["ok", "near", "placard", "manifest"];
  const worst = mine
    .flatMap((m) => [m.row, ...m.mixRows])
    .reduce<S11Status>(
      (w, r) => (r && order.indexOf(r.status) > order.indexOf(w) ? r.status : w),
      "ok",
    );
  return (
    <Card>
      <CardHead
        title="Placard and manifest quantities"
        sub="Schedule 11, Table 11.1 of the WHS Regulations. The total for the whole site decides, not this chemical alone."
      />
      {items === null ? (
        <p className="p-5 text-sm text-ink-soft">
          Classify this chemical (GHS and dangerous goods, above) to see which
          hazard classes it counts towards.
        </p>
      ) : items.length === 0 ? (
        <p className="p-5 text-sm text-ink-soft">
          Its classification does not fall in any row of the table, so no
          placard or manifest quantity applies from it. Explosives, infectious
          substances, radioactive material and miscellaneous class 9 goods are
          not in this table.
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {mine.map(({ it, row, mixRows }) => {
            const x = s11(it.item);
            if (!x) return null;
            return (
              <li key={it.item} className="space-y-1 px-5 py-3 text-sm">
                <div className="flex flex-wrap items-center gap-3">
                  <span className="min-w-0 flex-1 font-semibold">
                    {s11Label(it.item)}
                  </span>
                  {row && <Pill tone={TONE[row.status]}>{TEXT[row.status]}</Pill>}
                </div>
                <p className="text-xs text-ink-soft">
                  {row
                    ? `${n(row.total)} ${row.gas ? "L" : "L or kg"} on site in this class (this chemical ${qty === null ? "has no readable quantity" : n(qty)}). `
                    : qty === null
                      ? "This chemical's quantity needs a number and unit, like 4 x 20 L, to be counted. "
                      : ""}
                  Placard above {n(x.placard)}, manifest above {n(x.manifest)}{" "}
                  {x.gas ? "L water capacity" : "L or kg"}. ADG equivalent {x.adg}.
                  {it.assumed &&
                    " The category was assumed from incomplete data, using the strictest. Add the packing group to settle it."}
                </p>
                {mixRows.map((m) => (
                  <p key={m.key} className="text-xs text-ink-soft">
                    {m.label}: {n(m.total)} of {n(m.placard)} placard,{" "}
                    {n(m.manifest)} manifest ({TEXT[m.status].toLowerCase()}).
                  </p>
                ))}
              </li>
            );
          })}
        </ul>
      )}
      {(worst === "placard" || worst === "manifest") && (
        <p className="border-t border-line bg-accent/15 px-5 py-3 text-xs font-medium">
          {S11_DUTY[worst]}
        </p>
      )}
    </Card>
  );
}
