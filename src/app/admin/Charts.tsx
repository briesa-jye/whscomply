"use client";

import { useState } from "react";
import type { Point } from "@/lib/admin-stats";

/** A round number at or above the biggest value, so the gridlines read cleanly. */
function ceiling(max: number) {
  if (max <= 0) return 1;
  const step = 10 ** Math.floor(Math.log10(max));
  return [1, 2, 2.5, 5, 10].map((m) => m * step).find((x) => x >= max)!;
}

/** One series of columns over time. Hover or tab to a column to read it; "Table" lists every number. */
export function Columns({ title, note, points, format }: { title: string; note?: string; points: Point[]; format: (n: number) => string }) {
  const [at, setAt] = useState<number | null>(null);
  const top = ceiling(Math.max(...points.map((p) => p.value)));
  const shown = at === null ? null : points[at];
  const every = Math.ceil(points.length / 6);
  return (
    <figure className="rounded-2xl border border-line bg-surface p-5 max-lg:p-4">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="font-display text-base font-extrabold tracking-tight text-ink">{title}</span>
        <span className="text-xs tabular-nums text-ink-soft" aria-live="polite">{shown ? `${shown.label}: ${format(shown.value)}` : note}</span>
      </figcaption>
      <div className="mt-4 flex gap-2">
        <div className="flex h-40 flex-col justify-between text-right text-[11px] tabular-nums text-ink-soft">
          <span>{format(top)}</span>
          <span>{format(0)}</span>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex h-40 items-end gap-0.5 border-b border-t border-line" onMouseLeave={() => setAt(null)}>
            {points.map((p, i) => (
              <button
                key={`${p.label}-${i}`}
                type="button"
                aria-label={`${p.label}: ${format(p.value)}`}
                onMouseEnter={() => setAt(i)}
                onFocus={() => setAt(i)}
                onBlur={() => setAt(null)}
                className="flex h-full min-w-0 flex-1 items-end justify-center"
              >
                <span
                  className={`block w-full max-w-6 rounded-t-[4px] bg-[#e0662f] ${at !== null && at !== i ? "opacity-40" : ""}`}
                  style={{ height: p.value ? `max(2px, ${(p.value / top) * 100}%)` : 0 }}
                />
              </button>
            ))}
          </div>
          <div className="mt-1 flex gap-0.5 text-[11px] text-ink-soft">
            {points.map((p, i) => (
              <span key={`${p.label}-${i}`} className="min-w-0 flex-1 whitespace-nowrap">{i % every === 0 ? p.label : ""}</span>
            ))}
          </div>
        </div>
      </div>
      <details className="mt-2 text-xs text-ink-soft">
        <summary className="cursor-pointer">Table</summary>
        <table className="mt-2 w-full tabular-nums">
          <tbody>
            {points.map((p, i) => (
              <tr key={`${p.label}-${i}`} className="border-t border-line">
                <td className="py-1">{p.label}</td>
                <td className="py-1 text-right">{format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}
