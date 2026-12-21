"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { usePortal } from "@/components/portal/usePortal";
import { Thumb } from "@/components/app/Attachments";
import {
  btnDark,
  Card,
  Chips,
  EmptyState,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { daysUntil, type Plant } from "@/lib/data";
import { fmtDate } from "@/lib/format";

const FILTERS = ["All", "On site", "Off site", "Waiting", "Needs fixing"] as const;

/** Which of the filters an item of plant falls under. */
const stage = (x: Plant): (typeof FILTERS)[number] => {
  const o = x.onboarding?.status;
  if (o === "Submitted") return "Waiting";
  if (o === "Declined" || o === "Withdrawn") return "Needs fixing";
  return x.status === "Off site" ? "Off site" : "On site";
};

/** The words on the pill: once it is approved, where it stands in use. */
const stateOf = (x: Plant) =>
  x.onboarding?.status === "Approved"
    ? x.status
    : x.onboarding?.status === "Submitted"
      ? "Waiting for the builder"
      : (x.onboarding?.status ?? "");
const stateTone = (x: Plant) =>
  x.onboarding?.status === "Approved"
    ? x.status === "In service"
      ? ("ok" as const)
      : x.status === "Out of service"
        ? ("owed" as const)
        : ("neutral" as const)
    : x.onboarding?.status === "Declined"
      ? ("owed" as const)
      : ("neutral" as const);

export default function PortalPlant() {
  const p = usePortal();
  const [f, setF] = useState<(typeof FILTERS)[number]>("All");
  const all = p.plant
    .filter((x) => x.ownerId === p.subId && x.onboarding)
    .sort((a, b) =>
      b.onboarding!.submittedAt.localeCompare(a.onboarding!.submittedAt),
    );
  const mine = all.filter((x) => f === "All" || stage(x) === f);

  return (
    <>
      <PageHeading
        title="My plant"
        sub="Everything you own that works on a builder site. Put it forward once, then assign it to other sites you are allocated to, or take it off site. Each time it arrives at a site the builder inspects it before it is used."
        actions={
          <Link href="/portal/plant/new" className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> Submit plant
          </Link>
        }
      />
      {all.length > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Chips value={f} options={[...FILTERS]} onChange={setF} />
          <span className="text-xs text-ink-soft">
            {mine.length} item{mine.length === 1 ? "" : "s"}
          </span>
        </div>
      )}
      {all.length === 0 ? (
        <Card>
          <EmptyState
            title="No plant submitted yet"
            body="You can submit plant that is not on site yet. It needs its documents and a site you have been allocated to."
          />
        </Card>
      ) : mine.length === 0 ? (
        <Card>
          <EmptyState title="Nothing here." body="No plant matches that filter." />
        </Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {mine.map((x) => {
            const o = x.onboarding!;
            const site = p.projects.find((pr) => pr.id === x.projectId);
            const siteName = (id: string) =>
              p.projects.find((pr) => pr.id === id)?.name ?? "a site";
            const lastMove = x.moves?.[x.moves.length - 1];
            return (
              <Link
                key={x.id}
                href={`/portal/plant/${x.id}`}
                className="block rounded-2xl border border-line bg-surface p-5 transition-colors hover:bg-tint/60"
              >
                <div className="flex items-start gap-3">
                  {x.photo?.[0] ? (
                    <Thumb a={x.photo[0]} className="h-16 w-16" />
                  ) : (
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg border border-dashed border-line text-center text-[10px] text-ink-soft">
                      No photo
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-base font-extrabold tracking-tight">
                      {x.name}
                    </h2>
                    <p className="truncate text-xs text-ink-soft">
                      {x.kind} · {x.serial}
                    </p>
                  </div>
                  <Pill tone={stateTone(x)}>{stateOf(x)}</Pill>
                </div>
                <p className="mt-3 text-xs text-ink-soft">
                  {x.status === "Off site" && o.status === "Approved"
                    ? `Off site, last at ${site?.name ?? "a site"}`
                    : `${site?.name ?? "Site"} · arrives ${fmtDate(o.onSiteFrom)}`}
                </p>
                {o.status === "Approved" && x.status !== "Off site" && (
                  <p
                    className={`mt-1 text-xs ${daysUntil(x.nextService) < 0 ? "font-semibold" : "text-ink-soft"}`}
                  >
                    {daysUntil(x.nextService) < 0
                      ? `Service overdue ${-daysUntil(x.nextService)}d`
                      : `Next service ${fmtDate(x.nextService)}`}
                  </p>
                )}
                {x.move?.status === "Requested" && (
                  <p className="mt-2 text-xs font-semibold">
                    Move to {siteName(x.move.toProjectId)} waiting for the
                    builder
                  </p>
                )}
                {lastMove && x.move?.status !== "Requested" && (
                  <p className="mt-2 text-xs text-ink-soft">
                    Last moved from {siteName(lastMove.fromProjectId)} on{" "}
                    {fmtDate(lastMove.at.slice(0, 10))}
                  </p>
                )}
                {o.status === "Declined" && o.note && (
                  <p className="mt-2 text-sm">
                    <span className="font-semibold">Declined: </span>
                    {o.note}
                  </p>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
