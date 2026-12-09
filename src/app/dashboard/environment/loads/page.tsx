"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { btnDark, Card, Chips, EmptyState, PageHeading, Pill } from "@/components/app/ui";
import { LevelPill, StatusPill } from "@/components/env/bits";
import { tonnes, useEnv } from "@/components/env/useEnv";
import { fmtDate } from "@/lib/format";

const FILTERS = ["All", "To verify", "Failing a check", "Verified", "Flagged", "Deleted"] as const;

export default function LoadsPage() {
  const v = useEnv();
  const [f, setF] = useState<(typeof FILTERS)[number]>("All");
  const [q, setQ] = useState("");

  const base = f === "Deleted" ? v.env.movements.filter((m) => m.deletedAt && (v.all || m.projectId === v.scopeId)) : v.loads;
  const list = base
    .filter((m) => {
      if (f === "To verify") return m.status === "submitted";
      if (f === "Failing a check") return m.status !== "verified" && m.checks?.level === "fail";
      if (f === "Verified") return m.status === "verified";
      if (f === "Flagged") return m.status === "flagged";
      return true;
    })
    .filter((m) => `${v.materialName(m.materialId)} ${m.ticketNo} ${m.carrierName} ${v.facilityName(m.facilityId)} ${m.vehicleRego}`.toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt));

  return (
    <>
      <PageHeading
        compact
        title="Loads"
        sub={`${v.scopeLabel}. Every load, newest first. Open one to see why it passes or fails, confirm its class and verify it.`}
        actions={<Link href="/dashboard/environment/capture" className={btnDark}><Icon name="plus" className="h-4 w-4" /> Capture a load</Link>}
      />
      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-line p-3">
          <label className="flex min-w-[12rem] flex-1 items-center gap-2 rounded-full bg-bg px-3 py-2 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
            <Icon name="search" className="h-4 w-4" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search material, ticket, carrier, facility, rego" aria-label="Search loads" className="w-full bg-transparent text-ink outline-none" />
          </label>
          <Chips value={f} options={[...FILTERS]} onChange={setF} />
        </div>
        {list.length === 0 ? (
          <EmptyState title="No loads match" body={v.env.movements.length ? "Try another filter." : "Capture the first load to start the record."} />
        ) : (
          <ul className="divide-y divide-line">
            {list.map((m) => (
              <li key={m.id}>
                <Link href={`/dashboard/environment/loads/${m.id}`} className="grid gap-1 px-5 py-3.5 hover:bg-tint/50 sm:grid-cols-[1fr_auto] sm:items-center">
                  <span className="min-w-0">
                    <span className="font-semibold">{v.materialName(m.materialId)}</span>{" "}
                    <span className="text-sm text-ink-soft">
                      {tonnes(m.tonnes)}{m.tonnesBasis === "estimated" ? " (est.)" : ""} · {m.destination} · {v.facilityName(m.facilityId)}
                    </span>
                    <span className="block text-xs text-ink-soft">
                      {fmtDate(m.date)} · {m.carrierName || "Own vehicles"}{m.ticketNo ? ` · ticket ${m.ticketNo}` : ""}{v.all ? ` · ${v.projectName(m.projectId)}` : ""}{m.rev > 1 ? ` · revision ${m.rev}` : ""}
                    </span>
                  </span>
                  <span className="flex flex-wrap items-center gap-2">
                    {m.deletedAt ? <Pill tone="neutral">Deleted</Pill> : (
                      <>
                        {m.checks && m.status !== "verified" && <LevelPill level={m.checks.level} />}
                        <StatusPill status={m.status} />
                      </>
                    )}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
