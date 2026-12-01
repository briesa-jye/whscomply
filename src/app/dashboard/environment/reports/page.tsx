"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { btnDark, btnLight, Card, PageHeading } from "@/components/app/ui";
import { useEnv } from "@/components/env/useEnv";
import { buildReport, REPORTS, reportCsv } from "@/lib/env/reports";
import { download, fileSafe } from "@/lib/iso/markdown";
import { todayISO } from "@/lib/format";

export default function ReportsPage() {
  const v = useEnv();
  const [id, setId] = useState<(typeof REPORTS)[number]["id"]>("project");
  const canExport = v.allowed("export");
  const target = v.scopeId !== "all" ? (v.env.targets.find((t) => t.projectId === v.scopeId)?.diversionPct ?? null) : null;
  const report = useMemo(
    () => buildReport(id, v.env, { projects: v.projects, subs: v.subs, scopeId: v.scopeId, asAt: todayISO(), target }),
    [id, v.env, v.projects, v.subs, v.scopeId, target],
  );
  const base = `${fileSafe(report.title)}-${fileSafe(v.scopeLabel)}-${todayISO()}`;

  return (
    <>
      <PageHeading compact title="Reports" sub={`${v.scopeLabel}. Pick the project in the top bar. Print to PDF or download a spreadsheet.`}
        actions={canExport ? (<>
          <button type="button" onClick={() => download(`${base}.csv`, "text/csv", reportCsv(report))} className={btnLight}><Icon name="download" className="h-4 w-4" /> CSV</button>
          <button type="button" onClick={() => window.print()} className={btnDark}>Print or save as PDF</button>
        </>) : undefined}
      />
      <div className="mb-4 flex flex-wrap gap-2 print:hidden" role="tablist" aria-label="Report">
        {REPORTS.map((r) => (
          <button key={r.id} type="button" role="tab" aria-selected={id === r.id} onClick={() => setId(r.id)} className={`rounded-full px-4 py-2 text-sm font-semibold ${id === r.id ? "bg-ink text-bg" : "bg-tint text-ink-soft hover:text-ink"}`}>{r.title}</button>
        ))}
      </div>
      <p className="mb-3 text-sm text-ink-soft print:hidden">{REPORTS.find((r) => r.id === id)?.sub}</p>
      {!canExport && <p className="mb-3 text-sm font-semibold print:hidden">Your role can view reports but not export them.</p>}

      <Card>
        <article className="iso-doc p-5 sm:p-8">
          <h1>{report.title}</h1>
          <p>{report.subtitle}</p>
          {report.blocks.map((b, i) =>
            b.kind === "text" ? (
              <p key={i}><em>{b.text}</em></p>
            ) : (
              <div key={i}>
                <h3>{b.heading}</h3>
                <div className="tbl">
                  <table>
                    <thead><tr>{b.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
                    <tbody>
                      {b.rows.length === 0 ? <tr><td colSpan={b.columns.length}>Nothing to show.</td></tr> : b.rows.map((r, j) => <tr key={j}>{r.map((c, k) => <td key={k}>{c}</td>)}</tr>)}
                    </tbody>
                  </table>
                </div>
              </div>
            ),
          )}
        </article>
      </Card>
    </>
  );
}
