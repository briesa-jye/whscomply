import type { ReactNode } from "react";
import { Card, CardHead } from "./ui";

/**
 * Small charts for the project dashboard, drawn in plain HTML so they follow the app's colours
 * and need no library. One baseline, thin marks, a 2px gap between touching marks, 4px rounded
 * data ends, hairline grid, values printed on the marks, a legend for two or more series, and a
 * hover and keyboard readout on every column. Each also carries a table for screen readers.
 */

export type ChartSeries = { key: string; name: string; color: string };
export type ChartColumn = { label: string; values: Record<string, number> };

/** A tick ceiling that is a clean even number, at least 2. */
const ceiling = (max: number) => {
  if (max <= 2) return 2;
  if (max <= 4) return 4;
  if (max <= 6) return 6;
  if (max <= 10) return 10;
  return Math.ceil(max / 10) * 10;
};

function Legend({ series }: { series: ChartSeries[] }) {
  if (series.length < 2) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 px-5 pb-4 text-xs text-ink-soft">
      {series.map((s) => (
        <li key={s.key} className="flex items-center gap-1.5">
          <span
            className="h-2.5 w-2.5 rounded-[2px]"
            style={{ background: s.color }}
          />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/** Stacked columns over a run of labels (months), first series at the bottom. */
export function ColumnChart({
  cols,
  series,
  unit,
}: {
  cols: ChartColumn[];
  series: ChartSeries[];
  /** what one unit is, for the readout, such as "incident" */
  unit: string;
}) {
  const totals = cols.map((c) =>
    series.reduce((n, s) => n + (c.values[s.key] ?? 0), 0),
  );
  const top = ceiling(Math.max(0, ...totals));
  const ticks = [top, top / 2, 0];
  return (
    <div>
      <div className="relative mx-5 mt-7 h-36 pl-7">
        {ticks.map((t) => (
          <div
            key={t}
            className="absolute inset-x-0 border-t border-line"
            style={{ bottom: `${(t / top) * 100}%` }}
          >
            <span className="absolute -top-2 left-0 w-6 text-right text-[10px] tabular-nums text-ink-soft">
              {t}
            </span>
          </div>
        ))}
        <div className="absolute inset-y-0 left-7 right-0 flex items-stretch gap-2">
          {cols.map((c, i) => {
            const total = totals[i];
            const live = series.filter((s) => (c.values[s.key] ?? 0) > 0);
            const readout = `${c.label}: ${total} ${unit}${total === 1 ? "" : "s"}${
              series.length > 1
                ? ` (${series.map((s) => `${c.values[s.key] ?? 0} ${s.name.toLowerCase()}`).join(", ")})`
                : ""
            }`;
            return (
              <div
                key={c.label + i}
                tabIndex={0}
                role="img"
                aria-label={readout}
                className="group relative flex flex-1 flex-col items-center justify-end outline-none"
              >
                {total > 0 && (
                  <div
                    className="relative flex w-full max-w-6 flex-col-reverse gap-[2px] transition-opacity group-hover:opacity-75 group-focus-visible:opacity-75"
                    style={{ height: `${(total / top) * 100}%` }}
                  >
                    <span className="absolute -top-4 left-1/2 -translate-x-1/2 text-[11px] font-semibold tabular-nums">
                      {total}
                    </span>
                    {live.map((s, k) => (
                      <span
                        key={s.key}
                        style={{
                          flexGrow: c.values[s.key],
                          flexBasis: 0,
                          background: s.color,
                        }}
                        className={`min-h-[3px] ${k === live.length - 1 ? "rounded-t-[4px]" : ""}`}
                      />
                    ))}
                  </div>
                )}
                <span
                  className={`pointer-events-none absolute top-0 z-10 hidden w-max max-w-[14rem] rounded-lg bg-ink px-3 py-2 text-xs leading-5 text-bg shadow-lg group-hover:block group-focus-visible:block ${
                    i < cols.length / 3 ? "left-0" : i >= (cols.length * 2) / 3 ? "right-0" : "left-1/2 -translate-x-1/2"
                  }`}
                >
                  <span className="block">
                    <span className="font-semibold">{total}</span> {c.label}
                  </span>
                  {series.length > 1 &&
                    series.map((s) => (
                      <span key={s.key} className="flex items-center gap-1.5">
                        <span className="h-0.5 w-2.5 shrink-0" style={{ background: s.color }} />
                        {c.values[s.key] ?? 0} {s.name.toLowerCase()}
                      </span>
                    ))}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mx-5 mb-3 mt-2 flex gap-2 pl-7">
        {cols.map((c, i) => (
          <span
            key={c.label + i}
            className="min-w-0 flex-1 text-center text-[11px] text-ink-soft"
          >
            {c.label}
          </span>
        ))}
      </div>
      <Legend series={series} />
      <table className="sr-only">
        <thead>
          <tr>
            <th>Period</th>
            {series.map((s) => (
              <th key={s.key}>{s.name}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {cols.map((c, i) => (
            <tr key={c.label + i}>
              <td>{c.label}</td>
              {series.map((s) => (
                <td key={s.key}>{c.values[s.key] ?? 0}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export type BarRow = {
  key: string;
  label: string;
  /** 0 to 100 */
  pct: number;
  /** the figure printed at the end */
  note: string;
  /** drawn in the accent, for the one thing that is late or short */
  hot?: boolean;
};

/** One thin bar per named row, aligned, each against its own whole. */
export function BarList({ rows }: { rows: BarRow[] }) {
  return (
    <ul className="space-y-3.5 px-5 py-4">
      {rows.map((r) => (
        <li key={r.key} title={`${r.label}: ${r.note}`}>
          <span className="mb-1.5 flex items-baseline justify-between gap-3">
            <span className="min-w-0 truncate text-sm">{r.label}</span>
            <span className="shrink-0 text-xs tabular-nums text-ink-soft">
              {r.note}
            </span>
          </span>
          <span
            className="block h-2 overflow-hidden rounded-full bg-tint"
            role="progressbar"
            aria-label={r.label}
            aria-valuenow={r.pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <span
              className="block h-full rounded-full"
              style={{
                width: `${Math.max(0, Math.min(100, r.pct))}%`,
                background: r.hot ? "var(--accent)" : "var(--ink)",
              }}
            />
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A chart in a card: a title that says what is plotted, a plain-words subtitle, then the chart. */
export function ChartCard({
  title,
  sub,
  children,
}: {
  title: string;
  sub: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHead title={title} sub={sub} />
      {children}
    </Card>
  );
}
