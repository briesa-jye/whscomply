"use client";

import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { addDays, daysUntil, type ProgTask } from "@/lib/data";
import { fmtDate } from "@/lib/format";

const ROW = 40;
const HEAD = 56;
export const ZOOMS = ["Week", "Month", "Year"] as const;
export type Zoom = (typeof ZOOMS)[number];
/** pixels per day */
const DAY_W: Record<Zoom, number> = { Week: 26, Month: 8, Year: 2.4 };
const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** the date a day index (days from today) falls on */
const dateOf = (i: number) => {
  const [y, m, d] = addDays(i).split("-").map(Number);
  return new Date(y, m - 1, d);
};
const short = (i: number) => `${dateOf(i).getDate()} ${MONTHS[dateOf(i).getMonth()]}`;

export type Group = { key: string; label: string; sub?: string; tasks: ProgTask[] };

export function groupTasks(tasks: ProgTask[], all: boolean, project: (id: string) => string): Group[] {
  const map = new Map<string, Group>();
  for (const t of tasks) {
    const phase = t.phase?.trim() || t.trade;
    const key = `${t.projectId}|${phase}`;
    if (!map.has(key)) map.set(key, { key, label: phase, sub: all ? project(t.projectId) : undefined, tasks: [] });
    map.get(key)!.tasks.push(t);
  }
  return [...map.values()]
    .map((g) => ({ ...g, tasks: [...g.tasks].sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end)) }))
    .sort((a, b) => a.tasks[0].start.localeCompare(b.tasks[0].start));
}

const HUES = [16, 36, 92, 158, 196, 222, 330];
/** each company keeps one colour, so its bars and avatar always match */
export const hueOf = (name: string) => {
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) % HUES.length;
  return HUES[h];
};
const tint = (h: number, l: number, a = 1) => `hsl(${h} 40% ${l}% / ${a})`;

const initials = (n: string) =>
  n
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((x) => x[0].toUpperCase())
    .join("");

type Seg = { from: number; to: number; label: string };

/** the labelled stretches along the top of the timeline, e.g. weeks or months */
function segments(min: number, max: number, unit: "week" | "month" | "year"): Seg[] {
  const out: Seg[] = [];
  let i = min;
  while (i <= max) {
    const d = dateOf(i);
    let len: number;
    let label: string;
    if (unit === "week") {
      len = 7 - ((d.getDay() + 6) % 7);
      label = short(i);
    } else if (unit === "month") {
      len = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate() - d.getDate() + 1;
      label = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
    } else {
      len = Math.round((new Date(d.getFullYear() + 1, 0, 1).getTime() - d.getTime()) / 86400000);
      label = String(d.getFullYear());
    }
    out.push({ from: i, to: Math.min(max, i + len - 1), label });
    i += len;
  }
  return out;
}

export function Gantt({
  groups,
  zoom,
  critical,
  warn,
  collapsed,
  onToggle,
  onOpen,
  onMove,
  focus,
}: {
  groups: Group[];
  zoom: Zoom;
  critical: Set<string>;
  /** tasks that start soon with a SWMS that is not signed */
  warn: Set<string>;
  collapsed: Set<string>;
  onToggle: (key: string) => void;
  onOpen: (id: string) => void;
  /** a bar was dragged or resized to these dates */
  onMove: (id: string, start: string, end: string) => void;
  /** change this to scroll back to today */
  focus: number;
}) {
  const dw = DAY_W[zoom];
  const scroller = useRef<HTMLDivElement>(null);
  const all = useMemo(() => groups.flatMap((g) => g.tasks), [groups]);
  // a bar being dragged: how many days it has moved, and how
  const [drag, setDrag] = useState<{ id: string; mode: "move" | "start" | "end"; delta: number } | null>(null);
  const grab = useRef({ x: 0, moved: false, handled: false });

  // the dates shown run from the Monday before the first task to a few weeks past the last
  const { min, max } = useMemo(() => {
    const first = Math.min(0, ...all.map((t) => daysUntil(t.start))) - 7;
    const last = Math.max(35, ...all.map((t) => daysUntil(t.end))) + 14;
    const lead = (dateOf(first).getDay() + 6) % 7;
    const lo = first - lead;
    const need = zoom === "Year" ? 420 : zoom === "Month" ? 150 : 70;
    return { min: lo, max: Math.max(last, lo + need) };
  }, [all, zoom]);
  const days = max - min + 1;
  const width = days * dw;
  const x = (i: number) => (i - min) * dw;

  // one entry per visible row, so bars and arrows know where they sit
  const rows = useMemo(() => {
    const r: ({ kind: "group"; g: Group; lo: number; hi: number } | { kind: "task"; t: ProgTask })[] = [];
    for (const g of groups) {
      r.push({ kind: "group", g, lo: Math.min(...g.tasks.map((t) => daysUntil(t.start))), hi: Math.max(...g.tasks.map((t) => daysUntil(t.end))) });
      if (!collapsed.has(g.key)) for (const t of g.tasks) r.push({ kind: "task", t });
    }
    return r;
  }, [groups, collapsed]);
  const rowOf = new Map<string, number>();
  rows.forEach((r, i) => r.kind === "task" && rowOf.set(r.t.id, i));

  useLayoutEffect(() => {
    scroller.current?.scrollTo({ left: Math.max(0, x(0) - 120), behavior: "auto" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [zoom, focus, min]);

  const shift = (t: ProgTask, d: { mode: "move" | "start" | "end"; delta: number }) => {
    const n = d.mode === "start" ? Math.min(d.delta, daysUntil(t.end) - daysUntil(t.start)) : d.mode === "end" ? Math.max(d.delta, daysUntil(t.start) - daysUntil(t.end)) : d.delta;
    return { start: d.mode === "end" ? t.start : addDays(n, t.start), end: d.mode === "start" ? t.end : addDays(n, t.end) };
  };
  /** pointer handlers that turn a drag on a bar or its edge into a date change. Touch only taps, so the page can still scroll. */
  const pointer = (t: ProgTask, mode: "move" | "start" | "end") => ({
    onPointerDown: (e: React.PointerEvent) => {
      if (e.button !== 0 || e.pointerType === "touch") return;
      e.stopPropagation();
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      grab.current = { x: e.clientX, moved: false, handled: false };
      setDrag({ id: t.id, mode, delta: 0 });
    },
    onPointerMove: (e: React.PointerEvent) => {
      if (!drag || drag.id !== t.id || drag.mode !== mode) return;
      const d = Math.round((e.clientX - grab.current.x) / dw);
      if (Math.abs(e.clientX - grab.current.x) > 4) grab.current.moved = true;
      if (d !== drag.delta) setDrag({ ...drag, delta: d });
    },
    onPointerUp: (e: React.PointerEvent) => {
      if (!drag || drag.id !== t.id || drag.mode !== mode) return;
      e.stopPropagation();
      const done = drag;
      setDrag(null);
      grab.current.handled = true;
      if (!grab.current.moved) return onOpen(t.id);
      if (done.delta === 0) return;
      const n = shift(t, done);
      onMove(t.id, n.start, n.end);
    },
    onPointerCancel: () => setDrag(null),
    // a tap on a touch screen arrives as a click only. A mouse press was already dealt with on release.
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (grab.current.handled) grab.current.handled = false;
      else onOpen(t.id);
    },
  });

  const top = segments(min, max, zoom === "Week" ? "week" : zoom === "Month" ? "month" : "year");
  const bottom = zoom === "Week" ? null : segments(min, max, zoom === "Month" ? "week" : "month");

  // elbow arrows for every link between two visible tasks
  const arrows: { d: string; key: string }[] = [];
  for (const r of rows) {
    if (r.kind !== "task") continue;
    const t = r.t;
    for (const l of t.after ?? []) {
      const p = all.find((q) => q.id === l.id);
      if (!p || !rowOf.has(p.id)) continue;
      const fromEnd = l.type === "FS" || l.type === "FF";
      const toStart = l.type === "FS" || l.type === "SS";
      const sx = fromEnd ? x(daysUntil(p.end) + 1) : x(daysUntil(p.start));
      const tx = toStart ? x(daysUntil(t.start)) : x(daysUntil(t.end) + 1);
      const y1 = rowOf.get(p.id)! * ROW + ROW / 2;
      const y2 = rowOf.get(t.id)! * ROW + ROW / 2;
      const out = sx + (fromEnd ? 8 : -8);
      const into = tx + (toStart ? -8 : 8);
      const mid = y1 + Math.sign(y2 - y1 || 1) * (ROW / 2);
      // finish to start with room between the bars goes straight across, anything else steps around
      const d = l.type === "FS" && out <= into ? `M${sx},${y1} H${out} V${y2} H${tx}` : `M${sx},${y1} H${out} V${mid} H${into} V${y2} H${tx}`;
      arrows.push({ d, key: `${p.id}>${t.id}` });
    }
  }

  return (
    <div ref={scroller} className="relative max-h-[72vh] overflow-auto">
      <div className="flex" style={{ width: "max-content", minWidth: "100%" }}>
        {/* names */}
        <div className="sticky left-0 z-30 w-44 shrink-0 border-r border-line bg-surface sm:w-64 md:w-[22rem]">
          <div className="sticky top-0 z-40 flex items-end border-b border-line bg-surface px-4 pb-2.5 text-sm font-semibold" style={{ height: HEAD }}>
            <span className="flex-1">Phase</span>
            <span className="hidden w-36 md:block">Assignee</span>
          </div>
          {rows.map((r) =>
            r.kind === "group" ? (
              <button key={r.g.key} type="button" aria-expanded={!collapsed.has(r.g.key)} onClick={() => onToggle(r.g.key)} className="flex w-full items-center gap-2 border-b border-line bg-bg px-4 text-left text-sm font-bold hover:bg-tint/70" style={{ height: ROW }}>
                <Icon name="arrow" className={`h-3.5 w-3.5 shrink-0 text-ink-soft transition-transform ${collapsed.has(r.g.key) ? "" : "rotate-90"}`} />
                <span className="truncate">{r.g.label}</span>
                {r.g.sub && <span className="hidden truncate text-xs font-normal text-ink-soft sm:inline">{r.g.sub}</span>}
                <span className="ml-auto rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-ink-soft">{r.g.tasks.length}</span>
              </button>
            ) : (
              <button key={r.t.id} type="button" onClick={() => onOpen(r.t.id)} aria-label={`Open ${r.t.name}`} className="flex w-full items-center border-b border-line pl-9 pr-4 text-left text-sm hover:bg-tint/60" style={{ height: ROW }}>
                <span className="min-w-0 flex-1 truncate">{r.t.name}</span>
                <span className="hidden w-36 items-center gap-2 md:flex">
                  <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-ink" style={{ background: tint(hueOf(r.t.assignee || r.t.trade), 56, 0.35) }}>{initials(r.t.assignee || r.t.trade)}</span>
                  <span className="truncate text-xs">{r.t.assignee || r.t.trade}</span>
                </span>
              </button>
            ),
          )}
        </div>

        {/* timeline */}
        <div className="relative shrink-0" style={{ width }}>
          <div className="sticky top-0 z-20 border-b border-line bg-surface" style={{ height: HEAD }}>
            <div className="relative h-7">
              {top.map((s) => (
                <span key={s.from} className="absolute top-0 flex h-7 items-center overflow-hidden whitespace-nowrap border-l border-line px-2 text-xs font-bold" style={{ left: x(s.from), width: (s.to - s.from + 1) * dw }}>
                  {s.label}
                </span>
              ))}
            </div>
            <div className="relative h-7">
              {zoom === "Week"
                ? Array.from({ length: days }, (_, k) => {
                    const d = dateOf(min + k).getDay();
                    return (
                      <span key={k} className={`absolute flex h-7 items-center justify-center text-[10px] ${d === 0 || d === 6 ? "text-ink-soft/60" : "text-ink-soft"} ${min + k === 0 ? "font-bold text-ink" : ""}`} style={{ left: k * dw, width: dw }}>
                        {LETTERS[d]}
                      </span>
                    );
                  })
                : bottom?.map((s) => (
                    <span key={s.from} className="absolute flex h-7 items-center overflow-hidden whitespace-nowrap border-l border-line px-1.5 text-[11px] text-ink-soft" style={{ left: x(s.from), width: (s.to - s.from + 1) * dw }}>
                      {zoom === "Month" ? dateOf(s.from).getDate() : s.label.split(" ")[0]}
                    </span>
                  ))}
            </div>
          </div>

          <div className="relative" style={{ height: rows.length * ROW }}>
            {/* weekends and gridlines */}
            {zoom !== "Year" &&
              Array.from({ length: days }, (_, k) => {
                const d = dateOf(min + k).getDay();
                return d === 0 || d === 6 ? <span key={k} aria-hidden="true" className="absolute inset-y-0 bg-ink/[0.035]" style={{ left: k * dw, width: dw }} /> : null;
              })}
            {top.map((s) => (
              <span key={s.from} aria-hidden="true" className="absolute inset-y-0 border-l border-line/70" style={{ left: x(s.from) }} />
            ))}
            {rows.map((r, i) => (
              <span key={i} aria-hidden="true" className={`absolute inset-x-0 border-b border-line ${r.kind === "group" ? "bg-bg/80" : ""}`} style={{ top: i * ROW, height: ROW }} />
            ))}

            {/* today */}
            <span aria-hidden="true" className="absolute inset-y-0 z-10 w-0.5 bg-accent" style={{ left: x(0) + dw / 2 - 1 }} />

            {rows.map((r, i) => {
              if (r.kind === "group")
                return (
                  <span key={r.g.key} className="absolute z-[1] h-2.5 rounded-sm bg-ink" style={{ top: i * ROW + (ROW - 10) / 2, left: x(r.lo), width: Math.max(dw, (r.hi - r.lo + 1) * dw) }} title={`${r.g.label}: ${short(r.lo)} to ${short(r.hi)}`} />
                );
              const t = r.t;
              const shown = drag?.id === t.id ? shift(t, drag) : t;
              const a = daysUntil(shown.start);
              const b = daysUntil(shown.end);
              const left = x(a);
              const w = Math.max(dw, (b - a + 1) * dw);
              const done = t.progress >= 100;
              const hue = hueOf(t.assignee || t.trade);
              return (
                <div key={t.id}>
                  <div
                    role="button"
                    tabIndex={0}
                    aria-label={`${t.name}, ${fmtDate(t.start)} to ${fmtDate(t.end)}, ${t.progress}% complete. Enter to edit, left and right arrows to move a day.`}
                    title={`${t.name}\n${fmtDate(t.start)} to ${fmtDate(t.end)}, ${t.progress}% complete${critical.has(t.id) ? "\nOn the critical path" : ""}${warn.has(t.id) ? "\nSWMS not signed" : ""}`}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") onOpen(t.id);
                      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
                        e.preventDefault();
                        const n = e.key === "ArrowLeft" ? -1 : 1;
                        onMove(t.id, e.shiftKey ? t.start : addDays(n, t.start), addDays(n, t.end));
                      }
                    }}
                    {...pointer(t, "move")}
                    className={`group absolute z-[2] select-none overflow-hidden rounded-md text-left outline-none transition-shadow hover:shadow-md focus-visible:ring-2 focus-visible:ring-ink ${drag?.id === t.id ? "cursor-grabbing shadow-lg" : "cursor-grab"} ${critical.has(t.id) ? "ring-2 ring-red-500/70" : "ring-1 ring-black/10"}`}
                    style={{ top: i * ROW + 7, height: ROW - 14, left, width: w, background: tint(hue, 56, done ? 1 : 0.22) }}
                  >
                    {!done && t.progress > 0 && <span className="absolute inset-y-0 left-0" style={{ width: `${t.progress}%`, background: tint(hue, 56) }} />}
                    {w > 70 && <span className="pointer-events-none absolute inset-0 flex items-center truncate px-2.5 text-[11px] font-semibold text-ink mix-blend-normal [text-shadow:0_0_3px_var(--surface)]">{t.name}</span>}
                    <span {...pointer(t, "start")} aria-hidden="true" className="absolute inset-y-0 left-0 w-2 cursor-ew-resize bg-ink/0 hover:bg-ink/30 group-hover:bg-ink/15" />
                    <span {...pointer(t, "end")} aria-hidden="true" className="absolute inset-y-0 right-0 w-2 cursor-ew-resize bg-ink/0 hover:bg-ink/30 group-hover:bg-ink/15" />
                  </div>
                  <span className="pointer-events-none absolute z-[2] flex items-center gap-1.5 whitespace-nowrap text-[11px] text-ink-soft" style={{ top: i * ROW, height: ROW, left: left + w + 8 }}>
                    {warn.has(t.id) && <Icon name="alert" className="h-3.5 w-3.5 text-red-600" />}
                    {drag?.id === t.id ? <b className="text-ink">{short(daysUntil(shown.start))} to {short(daysUntil(shown.end))}</b> : zoom !== "Year" && (t.assignee || t.trade)}
                    {drag?.id !== t.id && zoom === "Week" && <span className="text-ink-soft/70">· {t.progress}%</span>}
                  </span>
                </div>
              );
            })}

            <svg aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-[3]" width={width} height={rows.length * ROW}>
              <defs>
                <marker id="head" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="6" markerHeight="6" orient="auto">
                  <path d="M0,0 L8,4 L0,8 z" fill="currentColor" />
                </marker>
              </defs>
              <g className="text-ink-soft" fill="none" stroke="currentColor" strokeWidth="1.25">
                {arrows.map((a) => (
                  <path key={a.key} d={a.d} markerEnd="url(#head)" />
                ))}
              </g>
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
