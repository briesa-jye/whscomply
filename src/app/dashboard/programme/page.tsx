"use client";

import { Select } from "@/components/app/Select";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { Actions, fd, ProjectField, Shell } from "@/components/app/forms";
import { ExportButtons } from "@/components/app/ExportButtons";
import {
  btnDark,
  btnLight,
  Card,
  EmptyState,
  Field,
  field,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import {
  addDays,
  daysUntil,
  TRADES,
  type LinkType,
  type ProgTask,
  type Swms,
  type TaskLink,
} from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import type { Report } from "@/lib/reports";
import { cascade, criticalIds, LINK_TYPES, linkText, lookahead, moveProblem, wouldLoop } from "@/lib/schedule";

/** Change a task's dates, what it follows and whether it needs a SWMS. Moving a task later moves what follows it. */
function TaskDialog({ task, onClose }: { task: ProgTask; onClose: () => void }) {
  const s = useScope();
  const mates = s.tasks.filter((x) => x.projectId === task.projectId && x.id !== task.id);
  const [name, setName] = useState(task.name);
  const [trade, setTrade] = useState(task.trade);
  const [start, setStart] = useState(task.start);
  const [end, setEnd] = useState(task.end);
  const [swms, setSwms] = useState(task.needsSwms);
  const [after, setAfter] = useState<TaskLink[]>(task.after ?? []);
  const [error, setError] = useState("");

  const setLink = (i: number, patch: Partial<TaskLink>) => setAfter(after.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = () => {
    if (!name.trim()) return setError("Give the task a name.");
    const draft = { ...task, name: name.trim(), trade, start, end, needsSwms: swms, after: after.filter((l) => l.id) };
    for (const l of draft.after) if (wouldLoop(s.tasks.map((x) => (x.id === task.id ? { ...x, after: [] } : x)), task.id, l.id)) return setError("Those links go in a circle. A task cannot end up following itself.");
    const problem = moveProblem(draft, start, end, s.tasks.map((x) => (x.id === task.id ? draft : x)));
    if (problem) return setError(problem);
    const next = s.tasks.map((x) => (x.id === task.id ? draft : x));
    const { tasks: settled, moved } = cascade(next);
    s.patch("tasks", task.id, { name: draft.name, trade, start, end, needsSwms: swms, after: draft.after }, { area: "Programme", projectId: task.projectId, act: `changed the task ${draft.name}`, to: `${fmtDate(start)} to ${fmtDate(end)}` });
    for (const id of moved) {
      const m = settled.find((x) => x.id === id)!;
      s.patch("tasks", id, { start: m.start, end: m.end }, { area: "Programme", projectId: m.projectId, act: `moved ${m.name} because ${draft.name} changed`, to: `${fmtDate(m.start)} to ${fmtDate(m.end)}` });
    }
    onClose();
  };

  return (
    <Shell title="Edit task" sub={task.name} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Task" className="sm:col-span-2">
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Trade">
          <Select value={trade} onChange={(e) => setTrade(e.target.value)} className={field}>
            {TRADES.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </Select>
        </Field>
        <Field label="High risk work needing a SWMS?">
          <Select value={swms ? "yes" : "no"} onChange={(e) => setSwms(e.target.value === "yes")} className={field}>
            <option value="no">No</option>
            <option value="yes">Yes</option>
          </Select>
        </Field>
        <Field label="Start">
          <input type="date" className={field} value={start} onChange={(e) => setStart(e.target.value)} />
        </Field>
        <Field label="Finish">
          <input type="date" className={field} value={end} onChange={(e) => setEnd(e.target.value)} />
        </Field>

        <div className="sm:col-span-2">
          <p className="mb-1 text-sm font-medium">Follows</p>
          <p className="mb-2 text-xs text-ink-soft">Link this task to the ones it waits on. It cannot be moved earlier than its links allow, and moves later if they do.</p>
          {after.length === 0 && <p className="mb-2 rounded-xl bg-bg px-3.5 py-3 text-sm text-ink-soft">Not linked to any task.</p>}
          <ul className="space-y-2">
            {after.map((l, i) => (
              <li key={i} className="grid grid-cols-[1fr_auto] gap-2 rounded-xl border border-line p-2.5 sm:grid-cols-[1.4fr_1fr_5.5rem_auto]">
                <Select aria-label="Task it follows" value={l.id} onChange={(e) => setLink(i, { id: e.target.value })} className={field}>
                  <option value="">Choose a task</option>
                  {mates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </Select>
                <Select aria-label="Kind of link" value={l.type} onChange={(e) => setLink(i, { type: e.target.value as LinkType })} className={`${field} max-sm:col-start-1`}>
                  {LINK_TYPES.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.label}
                    </option>
                  ))}
                </Select>
                <label className="flex items-center gap-1.5 text-xs text-ink-soft">
                  <input type="number" aria-label="Days of lag" className={`${field} !px-2`} value={l.lag} onChange={(e) => setLink(i, { lag: Math.round(Number(e.target.value) || 0) })} />
                  days
                </label>
                <button type="button" aria-label="Remove link" onClick={() => setAfter(after.filter((_, j) => j !== i))} className="flex h-10 w-10 items-center justify-center rounded-full text-ink-soft hover:bg-tint hover:text-ink">
                  <Icon name="trash" className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          {mates.length > 0 && (
            <button type="button" onClick={() => setAfter([...after, { id: "", type: "FS", lag: 0 }])} className="mt-2 text-sm font-semibold underline">
              Add a link
            </button>
          )}
        </div>

        {error && (
          <p role="alert" className="text-sm font-semibold text-red-600 sm:col-span-2">
            {error}
          </p>
        )}
        <div className="flex justify-end gap-2 sm:col-span-2">
          <button type="button" className={btnLight} onClick={onClose}>
            Cancel
          </button>
          <button type="button" className={btnDark} onClick={save}>
            Save task
          </button>
        </div>
      </div>
    </Shell>
  );
}

const dayIndex = (iso: string) => daysUntil(iso);

/** Finds a SWMS for the task by shared words, since a task and its SWMS are named by people. */
function swmsFor(task: ProgTask, all: Swms[]) {
  const words = task.name
    .toLowerCase()
    .split(/[^a-z]+/)
    .filter((w) => w.length > 4);
  return all.find(
    (w) =>
      w.projectId === task.projectId &&
      w.status === "Active" &&
      words.some((x) => w.title.toLowerCase().includes(x)),
  );
}

export default function ProgrammePage() {
  const s = useScope();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);

  const tasks = useMemo(
    () => [...s.tasksIn].sort((a, b) => a.start.localeCompare(b.start)),
    [s.tasksIn],
  );
  const min = tasks.length
    ? Math.min(...tasks.map((t) => dayIndex(t.start)), 0)
    : 0;
  const max = tasks.length
    ? Math.max(...tasks.map((t) => dayIndex(t.end)), 7)
    : 14;
  const span = Math.max(1, max - min);
  const pos = (d: number) => `${((d - min) / span) * 100}%`;
  const todayPos = pos(0);
  // each project has its own critical chain
  const critical = useMemo(() => {
    const out = new Set<string>();
    for (const p of s.projects) for (const id of criticalIds(s.tasks.filter((x) => x.projectId === p.id))) out.add(id);
    return out;
  }, [s.tasks, s.projects]);
  const nameOf = (id: string) => s.tasks.find((x) => x.id === id)?.name ?? "a removed task";
  const lookaheadReport = (): Report => {
    const rows = lookahead(tasks, todayISO(), 14);
    return {
      title: "Two week lookahead",
      subtitle: `${s.scopeLabel}. ${fmtDate(todayISO())} to ${fmtDate(addDays(13))}`,
      blocks: [
        {
          kind: "table",
          heading: "Tasks running in the next two weeks",
          columns: ["Task", "Trade", "Start", "Finish", "Done", "Follows", "Critical", ...(s.all ? ["Project"] : [])],
          rows: rows.map((t) => [t.name, t.trade, fmtDate(t.start), fmtDate(t.end), `${t.progress}%`, (t.after ?? []).map((l) => linkText(l, nameOf(l.id))).join("; "), critical.has(t.id) ? "Yes" : "", ...(s.all ? [s.projects.find((p) => p.id === t.projectId)?.name ?? ""] : [])]),
        },
      ],
    };
  };

  return (
    <>
      <PageHeading
        title="Programme"
        sub="A live programme the site runs on. High risk tasks show whether their SWMS is signed before the start date."
        actions={
          <>
            <ExportButtons build={lookaheadReport} name="two-week-lookahead" disabled={!tasks.length} />
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={btnDark}
            >
              <Icon name="plus" className="h-4 w-4" /> Add task
            </button>
          </>
        }
      />
      <Card>
        {tasks.length === 0 ? (
          <EmptyState
            title="No tasks yet."
            body="Add the main tasks so the crew and safety team see what is coming."
          />
        ) : (
          <div className="overflow-x-auto">
            <div className="lg:min-w-[44rem]">
              <div className="relative grid grid-cols-[15rem_1fr] max-lg:hidden border-b border-line bg-bg text-[11px] font-mono uppercase tracking-widest text-ink-soft">
                <div className="px-5 py-3">Task</div>
                <div className="relative py-3">
                  <span className="absolute left-0">
                    {fmtDate(addDays(min))}
                  </span>
                  <span className="absolute right-3">
                    {fmtDate(addDays(max))}
                  </span>
                  <span className="invisible">.</span>
                </div>
              </div>
              <ul className="relative">
                {tasks.map((t) => {
                  const a = dayIndex(t.start);
                  const b = dayIndex(t.end);
                  const swms =
                    t.needsSwms && t.progress < 100
                      ? swmsFor(t, s.swms)
                      : undefined;
                  const unsigned = swms
                    ? swms.required.filter((w) => !swms.signed.includes(w))
                        .length
                    : 0;
                  const soon = a <= 7 && t.progress < 100;
                  const warn =
                    t.needsSwms &&
                    t.progress < 100 &&
                    soon &&
                    (!swms || unsigned > 0);
                  return (
                    <li
                      key={t.id}
                      className="grid grid-cols-[15rem_1fr] items-center border-b border-line last:border-0 max-lg:grid-cols-1"
                    >
                      <div className="min-w-0 px-5 py-3">
                        <p className="truncate text-sm font-semibold">
                          {t.name}
                        </p>
                        <p className="truncate text-xs text-ink-soft">
                          {s.all &&
                            `${s.projects.find((p) => p.id === t.projectId)?.name} · `}
                          {t.trade}
                        </p>
                        {(t.after ?? []).map((l) => (
                          <p key={l.id} className="truncate text-xs text-ink-soft" title={linkText(l, nameOf(l.id))}>
                            ↳ {linkText(l, nameOf(l.id))}
                          </p>
                        ))}
                        <p className="text-xs text-ink-soft lg:hidden">
                          {fmtDate(t.start)} to {fmtDate(t.end)}
                        </p>
                      </div>
                      <div className="relative h-14 max-lg:mx-5 max-lg:h-12">
                        <span
                          aria-hidden="true"
                          className="absolute inset-y-0 w-px bg-accent"
                          style={{ left: todayPos }}
                        />
                        <div
                          className="absolute top-3 h-7 overflow-hidden rounded-md bg-tint ring-1 ring-line"
                          style={{
                            left: pos(a),
                            width: `calc(${pos(b)} - ${pos(a)} + 1.5%)`,
                          }}
                          title={`${fmtDate(t.start)} to ${fmtDate(t.end)}, ${t.progress}% complete`}
                        >
                          <div
                            className="h-full bg-accent/70"
                            style={{ width: `${t.progress}%` }}
                          />
                          <span className="absolute inset-0 flex items-center px-2 text-[11px] font-semibold">
                            {t.progress}%
                          </span>
                        </div>
                      </div>
                      <div className="col-span-2 flex flex-wrap items-center gap-2 px-5 pb-3 max-lg:col-span-1">
                        {critical.has(t.id) && <Pill tone="owed">Critical</Pill>}
                        {t.needsSwms && t.progress < 100 && (
                          <Pill tone={warn ? "owed" : "neutral"}>
                            {swms
                              ? unsigned
                                ? `SWMS: ${unsigned} unsigned`
                                : "SWMS signed"
                              : "No matching SWMS"}
                          </Pill>
                        )}
                        <label className="ml-auto flex items-center gap-2 text-xs text-ink-soft">
                          Progress
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={t.progress}
                            onChange={(e) =>
                              s.patch("tasks", t.id, {
                                progress: Number(e.target.value),
                              })
                            }
                            aria-label={`Progress of ${t.name}`}
                            className="w-28 accent-[var(--ink)]"
                          />
                        </label>
                        <button type="button" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t.id)} className="text-ink-soft hover:text-ink">
                          <Icon name="pencil" className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${t.name}`}
                          onClick={() =>
                            window.confirm("Delete this task?") &&
                            s.remove("tasks", t.id)
                          }
                          className="text-ink-soft hover:text-ink"
                        >
                          <Icon name="trash" className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </div>
        )}
        <p className="border-t border-line bg-bg px-5 py-3 text-xs text-ink-soft">
          The orange line is today. Critical tasks are the chain that decides the finish date. Edit a task to link it to the ones it follows.
        </p>
      </Card>

      {editing && s.tasks.find((x) => x.id === editing) && <TaskDialog key={editing} task={s.tasks.find((x) => x.id === editing)!} onClose={() => setEditing(null)} />}
      {adding && (
        <Shell title="Add a programme task" onClose={() => setAdding(false)}>
          <form
            onSubmit={(e) => {
              const g = fd(e);
              s.add(
                "tasks",
                {
                  projectId: g("projectId"),
                  name: g("name"),
                  trade: g("trade"),
                  start: g("start"),
                  end: g("end"),
                  progress: 0,
                  needsSwms: g("needsSwms") === "yes",
                },
                {
                  area: "Programme",
                  projectId: g("projectId"),
                  act: `added the task ${g("name")}`,
                  to: `${fmtDate(g("start"))} to ${fmtDate(g("end"))}`,
                },
              );
              setAdding(false);
            }}
            className="grid gap-4 sm:grid-cols-2"
          >
            <Field label="Task" className="sm:col-span-2">
              <input name="name" required className={field} />
            </Field>
            <ProjectField />
            <Field label="Trade">
              <Select name="trade" className={field}>
                {TRADES.map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </Select>
            </Field>
            <Field label="Start">
              <input
                name="start"
                type="date"
                required
                defaultValue={todayISO()}
                className={field}
              />
            </Field>
            <Field label="Finish">
              <input
                name="end"
                type="date"
                required
                defaultValue={addDays(7)}
                className={field}
              />
            </Field>
            <Field
              label="High risk work needing a SWMS?"
              className="sm:col-span-2"
            >
              <Select name="needsSwms" defaultValue="no" className={field}>
                <option value="no">No</option>
                <option value="yes">
                  Yes, a signed SWMS is needed before it starts
                </option>
              </Select>
            </Field>
            <div className="sm:col-span-2">
              <Actions onClose={() => setAdding(false)} submit="Add task" />
            </div>
          </form>
        </Shell>
      )}
    </>
  );
}
