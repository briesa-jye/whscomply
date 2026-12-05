"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import {
  btnDark,
  Card,
  Chips,
  EmptyState,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { fmtDate } from "@/lib/format";

const FILTERS = [
  "To review",
  "Waiting on contractor",
  "Approved",
  "Declined",
  "All",
] as const;

export default function ChemicalOnboardingPage() {
  const s = useScope();
  const [f, setF] = useState<(typeof FILTERS)[number]>("To review");

  const all = s.siteOnboardings.filter(
    (o) => s.all || o.projectId === s.scopeId,
  );
  // chemicals the builder put forward itself, whether still waiting or already on the register
  const own = [
    ...s.chemicalsPendingIn,
    ...s.chemicalsIn.filter((c) => c.onboarding),
  ];
  type Row =
    | { kind: "sub"; at: string; status: string; o: (typeof all)[number] }
    | { kind: "own"; at: string; status: string; c: (typeof own)[number] };
  const rows: Row[] = [
    ...all.map((o) => ({
      kind: "sub" as const,
      at: o.submittedAt ?? o.startedAt,
      status: o.status,
      o,
    })),
    ...own.map((c) => ({
      kind: "own" as const,
      at: c.onboarding!.submittedAt,
      status: c.onboarding!.status,
      c,
    })),
  ];
  const list = rows
    .filter(
      (r) =>
        f === "All" ||
        (f === "To review" && r.status === "Submitted") ||
        (f === "Waiting on contractor" && r.status === "Draft") ||
        (f === "Approved" && r.status === "Approved") ||
        (f === "Declined" && r.status === "Declined"),
    )
    .sort((a, b) => b.at.localeCompare(a.at));
  const waiting = rows.filter((r) => r.status === "Submitted").length;

  return (
    <>
      <PageHeading
        title="Chemical onboarding"
        sub="Chemicals are checked before they join the register: the safety data sheet verified, then your approval. Each subcontractor supplies its SWMS and a safety data sheet for every chemical it will bring, for each project it is allocated to, and until you approve it its workers cannot be approved or signed on. Chemicals your own business brings are put forward here too. Plant is handled separately."
        actions={
          <Link href="/dashboard/chemicals/new" className={btnDark}>
            <Icon name="plus" className="h-4 w-4" /> Add chemical
          </Link>
        }
      />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
          <Chips value={f} options={[...FILTERS]} onChange={setF} />
          <span className="text-xs text-ink-soft">
            {waiting} waiting for review
          </span>
        </div>
        {list.length === 0 ? (
          <EmptyState
            title={f === "To review" ? "Nothing is waiting." : "Nothing here."}
            body="Chemicals you add, and subcontractors' SWMS and SDS once they accept a project invitation, appear here."
          />
        ) : (
          <ul>
            {list.map((r) => {
              if (r.kind === "own") {
                const c = r.c;
                const st = c.onboarding!.status;
                return (
                  <li key={c.id} className="border-b border-line last:border-0">
                    <Link
                      href={`/dashboard/chemicals/onboarding/item/${c.id}`}
                      className="grid items-center gap-3 px-5 py-4 hover:bg-tint/60 md:grid-cols-[1.6fr_1fr_1fr_auto]"
                    >
                      <span className="min-w-0">
                        <span className="block truncate font-semibold">
                          {c.name}
                        </span>
                        <span className="block truncate text-xs text-ink-soft">
                          {c.supplier} ·{" "}
                          {s.projects.find((x) => x.id === c.projectId)?.name ??
                            "Project"}{" "}
                          · Company
                        </span>
                      </span>
                      <span className="text-xs text-ink-soft">
                        1 chemical · {c.onboarding!.verified ? "SDS verified" : "SDS to verify"}
                      </span>
                      <span className="text-xs text-ink-soft">
                        Submitted {fmtDate(c.onboarding!.submittedAt.slice(0, 10))}
                        <span className="block">by {c.onboarding!.submittedBy}</span>
                      </span>
                      <span className="flex items-center gap-2 justify-self-end">
                        <Pill
                          tone={
                            st === "Approved"
                              ? "ok"
                              : st === "Declined"
                                ? "owed"
                                : "neutral"
                          }
                        >
                          {st === "Submitted" ? "To review" : st}
                        </Pill>
                        <Icon name="arrow" className="h-4 w-4 text-ink-soft" />
                      </span>
                    </Link>
                  </li>
                );
              }
              const o = r.o;
              const sub = s.subs.find((x) => x.id === o.subId);
              const proj = s.projects.find((x) => x.id === o.projectId);
              return (
                <li key={o.id} className="border-b border-line last:border-0">
                  <Link
                    href={`/dashboard/chemicals/onboarding/${o.id}`}
                    className="grid items-center gap-3 px-5 py-4 hover:bg-tint/60 md:grid-cols-[1.6fr_1fr_1fr_auto]"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {sub?.name ?? "Subcontractor"}
                      </span>
                      <span className="block truncate text-xs text-ink-soft">
                        {proj?.name ?? "Project"}
                      </span>
                    </span>
                    <span className="text-xs text-ink-soft">
                      {o.swms.length} SWMS · {o.noChemicals ? "no chemicals" : `${o.chemicals.length} chemical${o.chemicals.length === 1 ? "" : "s"}`}
                    </span>
                    <span className="text-xs text-ink-soft">
                      {o.submittedAt
                        ? `Submitted ${fmtDate(o.submittedAt.slice(0, 10))}`
                        : `Started ${fmtDate(o.startedAt.slice(0, 10))}`}
                    </span>
                    <span className="flex items-center gap-2 justify-self-end">
                      <Pill
                        tone={
                          o.status === "Approved"
                            ? "ok"
                            : o.status === "Declined"
                              ? "owed"
                              : "neutral"
                        }
                      >
                        {o.status === "Submitted"
                          ? "To review"
                          : o.status === "Draft"
                            ? "Waiting on contractor"
                            : o.status}
                      </Pill>
                      <Icon name="arrow" className="h-4 w-4 text-ink-soft" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
