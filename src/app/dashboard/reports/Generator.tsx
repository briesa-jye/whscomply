"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { useScope } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, CardHead, Field, field } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { download, fileSafe } from "@/lib/iso/markdown";
import {
  buildReport,
  daysIn,
  periodRange,
  PERIODS,
  rangeLabel,
  rangeProblem,
  reportCsv,
  reportHtml,
  SECTIONS,
  type PeriodKind,
  type Report,
  type SectionId,
} from "@/lib/reports";

const mounted = () => () => {};

/** Opens the report on its own clean page and prints it, so the PDF never carries the app's menus or panels. */
function printReport(report: Report) {
  const html = reportHtml(report, fmtDate(todayISO()));
  // the iPhone and iPad app prints the page itself, because it has no second window
  const native = (window as unknown as { printHtml?: (h: string) => void }).printHtml;
  if (native) return native(html);
  const w = window.open("", "_blank");
  // no window (a blocker, or an older app): print this page, where the report prints on its own
  if (!w) return window.print();
  w.document.write(html);
  w.document.close();
  w.focus();
  setTimeout(() => w.print(), 300);
}

export function Generator() {
  // today's date differs between server and browser, so nothing date-based renders until the page is in the browser
  const ready = useSyncExternalStore(mounted, () => true, () => false);
  return ready ? <Builder /> : null;
}

function Builder() {
  const s = useScope();
  const today = todayISO();
  const [kind, setKind] = useState<PeriodKind>("month");
  const [offset, setOffset] = useState(-1);
  const [custom, setCustom] = useState(() => {
    const m = periodRange("month", today, -1);
    return { from: m.from, to: m.to };
  });
  const [picked, setPicked] = useState<SectionId[]>(() => SECTIONS.filter((x) => x.on).map((x) => x.id));
  const [title, setTitle] = useState("");
  const [by, setBy] = useState("");
  const [notes, setNotes] = useState("");

  const range = kind === "custom" ? custom : periodRange(kind, today, offset);
  const problem = kind === "custom" ? rangeProblem(range) : null;

  const report = useMemo(
    () =>
      problem
        ? null
        : buildReport(
            {
              projects: s.projectsIn,
              incidents: s.incidentsIn,
              inspections: s.inspectionsIn,
              actions: s.actionsIn,
              swms: s.swmsIn,
              talks: s.talksIn,
              permits: s.permitsIn,
              inductions: s.inductionsIn,
              visitors: s.visitorsIn,
              diaries: s.diariesIn,
              defects: s.defectsIn,
              workers: s.workersIn,
            },
            { range, kind, sections: picked, scopeLabel: s.scopeLabel, all: s.all, title, preparedBy: by, notes },
          ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [s, range.from, range.to, kind, picked, title, by, notes, problem],
  );

  const choose = (k: PeriodKind) => {
    if (k === "custom") {
      const r = periodRange(kind === "custom" ? "month" : kind, today, offset);
      setCustom({ from: r.from, to: r.to });
    } else setOffset(k === kind ? offset : -1);
    setKind(k);
  };
  const toggle = (id: SectionId) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  const base = report ? `${fileSafe(report.title)}-${fileSafe(s.scopeLabel)}` : "report";
  const label = rangeLabel(kind, range);
  const isCurrent = kind !== "custom" && offset === 0;

  return (
    <div className="grid gap-6 xl:grid-cols-[22rem_minmax(0,1fr)]">
      <div className="space-y-5 print:hidden xl:self-start">
        <Card>
          <CardHead title="1. Choose the period" sub={`For ${s.all ? "every project" : s.scopeLabel}. Change the project in the top bar.`} />
          <div className="space-y-4 p-5">
            <Field label="Report for">
              <Select value={kind} onChange={(e) => choose(e.target.value as PeriodKind)} className={field}>
                {PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </Select>
            </Field>
            <p className="-mt-2 text-xs text-ink-soft">{PERIODS.find((p) => p.id === kind)?.note}</p>

            {kind === "custom" ? (
              <div className="grid grid-cols-2 gap-3">
                <Field label="From">
                  <input type="date" className={field} value={custom.from} onChange={(e) => setCustom({ ...custom, from: e.target.value })} />
                </Field>
                <Field label="To">
                  <input type="date" className={field} value={custom.to} onChange={(e) => setCustom({ ...custom, to: e.target.value })} />
                </Field>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <button type="button" aria-label="Earlier period" onClick={() => setOffset(offset - 1)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint">
                  <Icon name="arrow" className="h-5 w-5 rotate-180" />
                </button>
                <span className="text-center">
                  <span className="block text-sm font-bold">{label}</span>
                  <span className="block text-xs text-ink-soft">
                    {fmtDate(range.from)} to {fmtDate(range.to)}
                  </span>
                </span>
                <button type="button" aria-label="Later period" onClick={() => setOffset(offset + 1)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint">
                  <Icon name="arrow" className="h-5 w-5" />
                </button>
              </div>
            )}
            {kind !== "custom" && !isCurrent && (
              <button type="button" onClick={() => setOffset(0)} className="text-sm font-semibold underline">
                Back to this {kind === "fy" ? "financial year" : kind}
              </button>
            )}
            {problem && (
              <p role="alert" className="text-sm font-semibold text-red-600">
                {problem}
              </p>
            )}
            {!problem && kind !== "custom" && isCurrent && <p className="text-xs text-ink-soft">This period is not over yet, so the report shows what has happened so far.</p>}
          </div>
        </Card>

        <Card>
          <CardHead title="2. Choose what goes in" sub={`${picked.length} of ${SECTIONS.length} sections`} />
          <div className="flex gap-4 px-5 pt-4 text-sm font-semibold">
            <button type="button" className="underline" onClick={() => setPicked(SECTIONS.map((x) => x.id))}>
              All
            </button>
            <button type="button" className="underline" onClick={() => setPicked([])}>
              None
            </button>
            <button type="button" className="underline" onClick={() => setPicked(SECTIONS.filter((x) => x.on).map((x) => x.id))}>
              Usual
            </button>
          </div>
          <ul className="p-3">
            {SECTIONS.map((x) => (
              <li key={x.id}>
                <label className="flex cursor-pointer items-start gap-3 rounded-xl px-2 py-2 hover:bg-tint">
                  <input type="checkbox" checked={picked.includes(x.id)} onChange={() => toggle(x.id)} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
                  <span>
                    <span className="block text-sm font-semibold">{x.label}</span>
                    <span className="block text-xs text-ink-soft">{x.note}</span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHead title="3. Add your details" sub="All optional" />
          <div className="space-y-3 p-5">
            <Field label="Report title">
              <input className={field} value={title} placeholder={`Safety report, ${label}`} onChange={(e) => setTitle(e.target.value)} />
            </Field>
            <Field label="Prepared by">
              <input className={field} value={by} onChange={(e) => setBy(e.target.value)} />
            </Field>
            <Field label="Note at the top" hint="For example, a line for the board or the client">
              <textarea className={`${field} min-h-24`} value={notes} onChange={(e) => setNotes(e.target.value)} />
            </Field>
          </div>
        </Card>
      </div>

      <div className="min-w-0">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <p className="text-sm text-ink-soft">
            {report ? `${daysIn(range)} days, ${picked.length} section${picked.length === 1 ? "" : "s"}` : "Fix the dates to see the report."}
          </p>
          <span className="flex gap-2">
            <button type="button" disabled={!report} onClick={() => report && download(`${base}.csv`, "text/csv", reportCsv(report))} className={`${btnLight} disabled:opacity-50`}>
              <Icon name="download" className="h-4 w-4" /> CSV
            </button>
            <button type="button" disabled={!report} onClick={() => report && printReport(report)} className={`${btnDark} disabled:opacity-50`}>
              Print or save as PDF
            </button>
          </span>
        </div>
        <Card>
          {report ? (
            <article className="iso-doc p-5 sm:p-8" aria-label="Report preview">
              <h1>{report.title}</h1>
              <p>{report.subtitle}</p>
              {picked.length === 0 && <p>Choose at least one section to put in the report.</p>}
              {report.blocks.map((b, i) =>
                b.kind === "text" ? (
                  <p key={i}>
                    <em>{b.text}</em>
                  </p>
                ) : (
                  <div key={i}>
                    <h3>{b.heading}</h3>
                    <div className="tbl overflow-x-auto">
                      <table>
                        <thead>
                          <tr>
                            {b.columns.map((c) => (
                              <th key={c}>{c}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {b.rows.map((r, j) => (
                            <tr key={j}>
                              {r.map((c, k) => (
                                <td key={k}>{c}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {b.foot && <p className="text-xs">{b.foot}</p>}
                  </div>
                ),
              )}
            </article>
          ) : (
            <p className="p-8 text-sm text-ink-soft">{problem}</p>
          )}
        </Card>
      </div>
    </div>
  );
}
