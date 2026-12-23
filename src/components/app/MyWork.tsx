"use client";

import Link from "next/link";
import { useMemo } from "react";
import { fmtDate, todayISO } from "@/lib/format";
import { workFor } from "@/lib/mywork";
import { useScope } from "./DemoStore";
import { Card, CardHead, EmptyState, Pill } from "./ui";

/** Everything assigned to one person, found by name, across every project. */
export function MyWork({ names, title = "Assigned to you", emptyTitle = "Nothing is assigned to you.", plain }: { names: string[]; title?: string; emptyTitle?: string; plain?: boolean }) {
  const s = useScope();
  const key = names.join("|");
  const items = useMemo(
    () => workFor(names, { tasks: s.tasks, defects: s.defects, actions: s.actions, rfis: s.rfis, submittals: s.submittals, today: todayISO(), project: (id) => s.projects.find((p) => p.id === id)?.name ?? "" }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key, s.tasks, s.defects, s.actions, s.rfis, s.submittals, s.projects],
  );
  const late = items.filter((i) => i.late).length;
  return (
    <Card>
      <CardHead title={title} sub={items.length ? `${items.length} to do${late ? `, ${late} overdue` : ""}` : undefined} />
      {items.length === 0 ? (
        <EmptyState title={emptyTitle} body="Tasks, defects, actions, RFIs and submittals given by name appear here." />
      ) : (
        <ul className="divide-y divide-line">
          {items.map((i) => (
            <li key={i.id}>
              <Row href={plain ? undefined : i.href}>
                <span className="w-20 shrink-0"><Pill tone="neutral">{i.kind}</Pill></span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{i.title}</span>
                  <span className="block truncate text-xs text-ink-soft">{i.where}</span>
                </span>
                <span className={`shrink-0 text-xs font-semibold tabular-nums ${i.late ? "text-red-600 dark:text-red-400" : "text-ink-soft"}`}>{i.late ? "Overdue " : "Due "}{fmtDate(i.due)}</span>
              </Row>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function Row({ href, children }: { href?: string; children: React.ReactNode }) {
  return href ? (
    <Link href={href} className="flex items-center gap-3 px-5 py-3 hover:bg-tint/50">{children}</Link>
  ) : (
    <div className="flex items-center gap-3 px-5 py-3">{children}</div>
  );
}
