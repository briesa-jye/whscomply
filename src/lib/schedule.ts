/**
 * Task links for the programme. A task can follow others, and cannot be moved earlier than its links allow.
 * Pure functions over plain tasks; dates are "yyyy-mm-dd" and every day counts, weekends included.
 *
 *   FS  finish to start   this task starts the day after the other finishes, plus lag
 *   SS  start to start    this task starts when the other starts, plus lag
 *   FF  finish to finish  this task finishes when the other finishes, plus lag
 *   SF  start to finish   this task finishes when the other starts, plus lag
 */

import type { LinkType, ProgTask, TaskLink } from "./data";
import { fmtDate } from "./format";
import { addDaysTo, daysIn } from "./reports";

export const LINK_TYPES: { id: LinkType; label: string }[] = [
  { id: "FS", label: "Finish to start" },
  { id: "SS", label: "Start to start" },
  { id: "FF", label: "Finish to finish" },
  { id: "SF", label: "Start to finish" },
];

const span = (t: Pick<ProgTask, "start" | "end">) => daysIn({ from: t.start, to: t.end });
const byIdOf = (tasks: ProgTask[]) => new Map(tasks.map((t) => [t.id, t]));
const later = (a: string, b: string) => (a > b ? a : b);

/** The earliest day `t` may start, given what it follows, or null when it follows nothing. */
export function earliestStart(t: ProgTask, byId: Map<string, ProgTask>): string | null {
  let best: string | null = null;
  for (const l of t.after ?? []) {
    const p = byId.get(l.id);
    if (!p) continue;
    let s: string;
    if (l.type === "FS") s = addDaysTo(p.end, 1 + l.lag);
    else if (l.type === "SS") s = addDaysTo(p.start, l.lag);
    else if (l.type === "FF") s = addDaysTo(addDaysTo(p.end, l.lag), -(span(t) - 1));
    else s = addDaysTo(addDaysTo(p.start, l.lag), -(span(t) - 1));
    best = best === null ? s : later(best, s);
  }
  return best;
}

/** What is wrong with putting `t` on these dates, or null when the links allow it. */
export function moveProblem(t: ProgTask, start: string, end: string, tasks: ProgTask[]): string | null {
  if (!start || !end) return "Choose both dates.";
  if (end < start) return "The finish is before the start.";
  const byId = byIdOf(tasks);
  const moved = { ...t, start, end };
  const min = earliestStart(moved, byId);
  if (min && start < min) {
    const names = (t.after ?? []).map((l) => byId.get(l.id)?.name).filter(Boolean).join(", ");
    return `It follows ${names}, so it cannot start before ${fmtDate(min)}.`;
  }
  return null;
}

/** True when making `taskId` follow `predId` would make a loop, which no programme can satisfy. */
export function wouldLoop(tasks: ProgTask[], taskId: string, predId: string): boolean {
  if (taskId === predId) return true;
  const byId = byIdOf(tasks);
  const seen = new Set<string>();
  const walk = (id: string): boolean => {
    if (id === taskId) return true;
    if (seen.has(id)) return false;
    seen.add(id);
    return (byId.get(id)?.after ?? []).some((l) => walk(l.id));
  };
  return walk(predId);
}

/** After a change, pushes later any task that now starts too early, and whatever follows it. Never pulls a task earlier. */
export function cascade(tasks: ProgTask[]): { tasks: ProgTask[]; moved: string[] } {
  let list = tasks.map((t) => ({ ...t }));
  const moved = new Set<string>();
  for (let round = 0; round < list.length + 1; round++) {
    const byId = byIdOf(list);
    let changed = false;
    list = list.map((t) => {
      const min = earliestStart(t, byId);
      if (!min || t.start >= min) return t;
      const n = span(t);
      changed = true;
      moved.add(t.id);
      byId.set(t.id, { ...t, start: min, end: addDaysTo(min, n - 1) });
      return { ...t, start: min, end: addDaysTo(min, n - 1) };
    });
    if (!changed) break;
  }
  return { tasks: list, moved: [...moved] };
}

/** Tasks with no slack: the last to finish, and every task whose finish or start is holding up a critical one. */
export function criticalIds(tasks: ProgTask[]): Set<string> {
  const open = tasks.filter((t) => t.progress < 100);
  if (!open.length) return new Set();
  const byId = byIdOf(tasks);
  const last = open.reduce((m, t) => (t.end > m ? t.end : m), open[0].end);
  const crit = new Set<string>(open.filter((t) => t.end === last).map((t) => t.id));
  let grew = true;
  while (grew) {
    grew = false;
    for (const t of tasks) {
      if (!crit.has(t.id)) continue;
      const min = earliestStart(t, byId);
      for (const l of t.after ?? []) {
        const p = byId.get(l.id);
        if (!p || crit.has(p.id) || p.progress >= 100) continue;
        // the link is tight when it is the thing fixing this task's start
        const one = earliestStart({ ...t, after: [l] }, byId);
        if (min && one === min && t.start === min) {
          crit.add(p.id);
          grew = true;
        }
      }
    }
  }
  return crit;
}

/** Tasks that run at any point in the `days` days from `from`, earliest first. */
export function lookahead(tasks: ProgTask[], from: string, days = 14): ProgTask[] {
  const to = addDaysTo(from, days - 1);
  return tasks.filter((t) => t.start <= to && t.end >= from).sort((a, b) => a.start.localeCompare(b.start) || a.end.localeCompare(b.end));
}

export const linkText = (l: TaskLink, name: string) =>
  `${LINK_TYPES.find((x) => x.id === l.type)?.label ?? l.type} after ${name}${l.lag ? `, ${l.lag > 0 ? "+" : ""}${l.lag} day${Math.abs(l.lag) === 1 ? "" : "s"}` : ""}`;
