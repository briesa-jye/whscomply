"use client";

import { AssigneeField } from "@/components/app/AssigneeField";
import { Select } from "@/components/app/Select";
import { Fragment, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { Gantt, groupTasks, ZOOMS, type Zoom } from "./Gantt";
import { ClearanceView } from "@/components/app/ClearanceView";
import { clearanceFor, swmsFor } from "@/lib/clearance";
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
  type TaskLink,
} from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import type { Report } from "@/lib/reports";
import { cascade, criticalIds, LINK_TYPES, linkText, lookahead, moveProblem, wouldLoop } from "@/lib/schedule";

type Scope = ReturnType<typeof useScope>;

/** Checks a changed task against its links, saves it, and moves whatever follows it. Returns why not, if it cannot be done. */
function applyTask(s: Scope, task: ProgTask, draft: ProgTask): string | null {
  for (const l of draft.after ?? []) if (wouldLoop(s.tasks.map((x) => (x.id === task.id ? { ...x, after: [] } : x)), task.id, l.id)) return "Those links go in a circle. A task cannot end up following itself.";
  const problem = moveProblem(draft, draft.start, draft.end, s.tasks.map((x) => (x.id === task.id ? draft : x)));
  if (problem) return problem;
  const { tasks: settled, moved } = cascade(s.tasks.map((x) => (x.id === task.id ? draft : x)));
  s.patch("tasks", task.id, { swmsId: draft.swmsId, name: draft.name, trade: draft.trade, start: draft.start, end: draft.end, needsSwms: draft.needsSwms, phase: draft.phase, assignee: draft.assignee, after: draft.after }, { area: "Programme", projectId: task.projectId, act: `changed the task ${draft.name}`, to: `${fmtDate(draft.start)} to ${fmtDate(draft.end)}` });
  for (const id of moved) {
    const m = settled.find((x) => x.id === id)!;
    s.patch("tasks", id, { start: m.start, end: m.end }, { area: "Programme", projectId: m.projectId, act: `moved ${m.name} because ${draft.name} changed`, to: `${fmtDate(m.start)} to ${fmtDate(m.end)}` });
  }
  return null;
}

/** Change a task's dates, what it follows and whether it needs a SWMS. Moving a task later moves what follows it. */
function TaskDialog({ task, onClose }: { task: ProgTask; onClose: () => void }) {
  const s = useScope();
  const mates = s.tasks.filter((x) => x.projectId === task.projectId && x.id !== task.id);
  const [name, setName] = useState(task.name);
  const [trade, setTrade] = useState(task.trade);
  const [start, setStart] = useState(task.start);
  const [end, setEnd] = useState(task.end);
  const [swms, setSwms] = useState(task.needsSwms);
  const [swmsId, setSwmsId] = useState(task.swmsId ?? "");
  const [phase, setPhase] = useState(task.phase ?? "");
  const [assignee, setAssignee] = useState(task.assignee ?? "");
  const [after, setAfter] = useState<TaskLink[]>(task.after ?? []);
  const [error, setError] = useState("");

  const setLink = (i: number, patch: Partial<TaskLink>) => setAfter(after.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const save = () => {
    if (!name.trim()) return setError("Give the task a name.");
    const draft = { ...task, name: name.trim(), trade, start, end, needsSwms: swms, swmsId: swms && swmsId ? swmsId : undefined, phase: phase.trim() || undefined, assignee: assignee.trim() || undefined, after: after.filter((l) => l.id) };
    const problem = applyTask(s, task, draft);
    if (problem) return setError(problem);
    onClose();
  };

  return (
    <Shell title="Edit task" sub={task.name} onClose={onClose}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Task" className="sm:col-span-2">
          <input className={field} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Phase">
          <input className={field} list="phases" value={phase} onChange={(e) => setPhase(e.target.value)} placeholder={`Defaults to ${trade}`} />
          <datalist id="phases">
            {[...new Set(mates.map((m) => m.phase).filter(Boolean))].map((x) => (
              <option key={x} value={x} />
            ))}
          </datalist>
        </Field>
        <Field label="Assigned to">
          <AssigneeField value={assignee} onChange={setAssignee} />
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
        {swms && (
          <Field label="SWMS that covers it" hint="otherwise matched by name">
            <Select value={swmsId} onChange={(e) => setSwmsId(e.target.value)} className={field}>
              <option value="">Match by name</option>
              {s.swms.filter((w) => w.projectId === task.projectId && w.status !== "Superseded").map((w) => (
                <option key={w.id} value={w.id}>{w.title}, v{w.version}</option>
              ))}
            </Select>
          </Field>
        )}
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

export default function ProgrammePage() {
  const s = useScope();
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [view, setView] = useState<"Table" | "Timeline" | "Readiness">("Timeline");
  const [zoom, setZoom] = useState<Zoom>("Week");
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState(0);

  const [fAssignee, setFAssignee] = useState("All");
  const [fPhase, setFPhase] = useState("All");
  const [fCritical, setFCritical] = useState(false);
  const [fHideDone, setFHideDone] = useState(false);
  const [filtering, setFiltering] = useState(false);
  const [notice, setNotice] = useState("");
  const everyone = useMemo(() => [...s.tasksIn].sort((a, b) => a.start.localeCompare(b.start)), [s.tasksIn]);
  // each project has its own critical chain
  const critical = useMemo(() => {
    const out = new Set<string>();
    for (const p of s.projects) for (const id of criticalIds(s.tasks.filter((x) => x.projectId === p.id))) out.add(id);
    return out;
  }, [s.tasks, s.projects]);
  const assignees = [...new Set(everyone.map((t) => t.assignee || t.trade))].sort();
  const phases = [...new Set(everyone.map((t) => t.phase?.trim() || t.trade))].sort();
  const tasks = everyone.filter(
    (t) =>
      (fAssignee === "All" || (t.assignee || t.trade) === fAssignee) &&
      (fPhase === "All" || (t.phase?.trim() || t.trade) === fPhase) &&
      (!fCritical || critical.has(t.id)) &&
      (!fHideDone || t.progress < 100),
  );
  const activeFilters = (fAssignee !== "All" ? 1 : 0) + (fPhase !== "All" ? 1 : 0) + (fCritical ? 1 : 0) + (fHideDone ? 1 : 0);
  const clearFilters = () => {
    setFAssignee("All");
    setFPhase("All");
    setFCritical(false);
    setFHideDone(false);
  };
  /** a bar was dragged or resized */
  const moveTask = (id: string, start: string, end: string) => {
    const task = s.tasks.find((x) => x.id === id);
    if (!task) return;
    setNotice(applyTask(s, task, { ...task, start, end }) ?? "");
  };
  const swmsState = (t: ProgTask) => {
    const sw = t.needsSwms && t.progress < 100 ? swmsFor(t, s.swms) : undefined;
    const unsigned = sw ? sw.required.filter((w) => !sw.signed.includes(w)).length : 0;
    const warn = t.needsSwms && t.progress < 100 && dayIndex(t.start) <= 7 && (!sw || unsigned > 0);
    return { sw, unsigned, warn };
  };
  const readiness = (t: ProgTask) =>
    t.progress < 100 && dayIndex(t.start) <= 14
      ? clearanceFor(t, { swms: s.swms, workers: s.workers, subs: s.subs, permits: s.permits, plant: s.plant, warn: s.settings.warnDays || 30 })
      : null;
  const warnIds = new Set(tasks.filter((t) => swmsState(t).warn).map((t) => t.id));
  const groups = useMemo(() => groupTasks(tasks, s.all, (id) => s.projects.find((p) => p.id === id)?.name ?? ""), [tasks, s.all, s.projects]);
  const toggleGroup = (k: string) => setCollapsed((c) => { const n = new Set(c); if (n.has(k)) n.delete(k); else n.add(k); return n; });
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
            <ExportButtons build={lookaheadReport} name="two-week-lookahead" disabled={!everyone.length} />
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
        {everyone.length === 0 ? (
          <EmptyState
            title="No tasks yet."
            body="Add the main tasks so the crew and safety team see what is coming."
          />
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
              <div role="tablist" aria-label="Programme view" className="flex rounded-full bg-tint p-1">
                {(["Timeline", "Table", "Readiness"] as const).map((v) => (
                  <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${view === v ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}>
                    <Icon name={v === "Table" ? "list" : v === "Readiness" ? "check" : "calendar"} className="h-4 w-4" /> {v}
                  </button>
                ))}
              </div>
              <button type="button" aria-expanded={filtering} onClick={() => setFiltering((x) => !x)} className={`${btnLight} max-sm:!px-3.5 max-sm:!py-2`}>
                <Icon name="list" className="h-4 w-4" /> Filters
                {activeFilters > 0 && <span className="ml-1 rounded-full bg-ink px-1.5 text-[11px] text-surface">{activeFilters}</span>}
              </button>
              {view === "Timeline" && (
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <div role="group" aria-label="Zoom" className="flex rounded-full bg-tint p-1">
                    {ZOOMS.map((z) => (
                      <button key={z} type="button" aria-pressed={zoom === z} onClick={() => setZoom(z)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${zoom === z ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}>
                        {z}
                      </button>
                    ))}
                  </div>
                  <button type="button" onClick={() => setFocus((n) => n + 1)} className={`${btnLight} max-sm:!px-3.5 max-sm:!py-2`}>
                    <Icon name="calendar" className="h-4 w-4" /> Today
                  </button>
                  <button type="button" onClick={() => setCollapsed(collapsed.size ? new Set() : new Set(groups.map((g) => g.key)))} className={`${btnLight} max-sm:!px-3.5 max-sm:!py-2`}>
                    {collapsed.size ? "Expand all" : "Collapse all"}
                  </button>
                </div>
              )}
            </div>
            {filtering && (
              <div className="flex flex-wrap items-end gap-4 border-b border-line bg-bg px-4 py-3 sm:px-5">
                <Field label="Assigned to">
                  <Select aria-label="Filter by assignee" value={fAssignee} onChange={(e) => setFAssignee(e.target.value)} className={field}>
                    {["All", ...assignees].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Select>
                </Field>
                <Field label="Phase">
                  <Select aria-label="Filter by phase" value={fPhase} onChange={(e) => setFPhase(e.target.value)} className={field}>
                    {["All", ...phases].map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </Select>
                </Field>
                <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-sm">
                  <input type="checkbox" checked={fCritical} onChange={(e) => setFCritical(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                  Critical path only
                </label>
                <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-sm">
                  <input type="checkbox" checked={fHideDone} onChange={(e) => setFHideDone(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
                  Hide finished
                </label>
                {activeFilters > 0 && (
                  <button type="button" onClick={clearFilters} className="pb-2.5 text-sm font-semibold underline">
                    Clear filters
                  </button>
                )}
              </div>
            )}
            {notice && (
              <div role="alert" className="flex items-start justify-between gap-3 border-b border-line bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700 sm:px-5 dark:text-red-300">
                <span>{notice} The task was not moved.</span>
                <button type="button" aria-label="Dismiss" onClick={() => setNotice("")} className="shrink-0 underline">Dismiss</button>
              </div>
            )}
            {tasks.length === 0 ? (
              <EmptyState title="No tasks match these filters." body="Clear a filter to see them again." />
            ) : view === "Readiness" ? (
              <ClearanceView tasks={tasks} />
            ) : view === "Timeline" ? (
              <Gantt groups={groups} zoom={zoom} critical={critical} warn={warnIds} collapsed={collapsed} onToggle={toggleGroup} onOpen={setEditing} onMove={moveTask} focus={focus} />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                    <tr>
                      <th scope="col" className="py-3 pl-5 pr-3 font-medium">Task</th>
                      <th scope="col" className="px-3 py-3 font-medium max-md:hidden">Assignee</th>
                      <th scope="col" className="px-3 py-3 font-medium">Dates</th>
                      <th scope="col" className="px-3 py-3 font-medium max-lg:hidden">Follows</th>
                      <th scope="col" className="px-3 py-3 font-medium">Progress</th>
                      <th scope="col" className="py-3 pl-3 pr-5"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {groups.map((g) => (
                      <Fragment key={g.key}>
                        <tr className="border-b border-line bg-bg">
                          <th colSpan={6} scope="colgroup" className="px-5 py-2.5 text-sm font-bold">
                            {g.label}
                            {g.sub && <span className="ml-2 text-xs font-normal text-ink-soft">{g.sub}</span>}
                          </th>
                        </tr>
                        {g.tasks.map((t) => {
                          const { sw, unsigned, warn } = swmsState(t);
                          return (
                            <tr key={t.id} className="border-b border-line align-top">
                              <td className="py-3 pl-5 pr-3">
                                <p className="font-semibold">{t.name}</p>
                                <span className="mt-1 flex flex-wrap gap-1.5">
                                  {critical.has(t.id) && <Pill tone="owed">Critical</Pill>}
                                  {t.needsSwms && t.progress < 100 && <Pill tone={warn ? "owed" : "neutral"}>{sw ? (unsigned ? `SWMS: ${unsigned} unsigned` : "SWMS signed") : "No matching SWMS"}</Pill>}
                                  {(() => { const c = readiness(t); if (!c) return null; const n = c.checks.filter((x) => x.state === "blocked").length; return <button type="button" onClick={() => setView("Readiness")} title="See what is blocking it"><Pill tone={c.status === "clear" ? "green" : c.status === "watch" ? "amber" : "red"}>{c.status === "blocked" ? `Not clear: ${n}` : c.status === "watch" ? "Clear, watch" : "Clear to start"}</Pill></button>; })()}
                                </span>
                              </td>
                              <td className="px-3 py-3 max-md:hidden">{t.assignee || t.trade}</td>
                              <td className="whitespace-nowrap px-3 py-3 text-ink-soft">{fmtDate(t.start)} to {fmtDate(t.end)}</td>
                              <td className="px-3 py-3 text-xs text-ink-soft max-lg:hidden">
                                {(t.after ?? []).map((l) => (
                                  <p key={l.id}>{linkText(l, nameOf(l.id))}</p>
                                ))}
                              </td>
                              <td className="px-3 py-3">
                                <label className="flex items-center gap-2 text-xs text-ink-soft">
                                  <input type="range" min={0} max={100} step={5} value={t.progress} onChange={(e) => s.patch("tasks", t.id, { progress: Number(e.target.value) })} aria-label={`Progress of ${t.name}`} className="w-24 accent-[var(--ink)]" />
                                  <span className="w-9 tabular-nums">{t.progress}%</span>
                                </label>
                              </td>
                              <td className="whitespace-nowrap py-3 pl-3 pr-5 text-right">
                                <button type="button" aria-label={`Edit ${t.name}`} onClick={() => setEditing(t.id)} className="mr-3 text-ink-soft hover:text-ink">
                                  <Icon name="pencil" className="h-4 w-4" />
                                </button>
                                <button type="button" aria-label={`Delete ${t.name}`} onClick={() => window.confirm("Delete this task?") && s.remove("tasks", t.id)} className="text-ink-soft hover:text-ink">
                                  <Icon name="trash" className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </Fragment>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )}
        <p className="border-t border-line bg-bg px-5 py-3 text-xs text-ink-soft">
          {view === "Readiness" ? "Readiness is checked from your SWMS, subcontractor, worker, permit and plant records. Press Fix on a line to go to where it is sorted." : view === "Timeline" ? "The orange line is today. Arrows join a task to the one it follows. Red outlines are the critical path, the chain that decides the finish date. Press a bar to edit it." : "Critical tasks are the chain that decides the finish date. Edit a task to link it to the ones it follows."}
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
                  phase: g("phase").trim() || undefined,
                  assignee: g("assignee").trim() || undefined,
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
            <Field label="Phase">
              <input name="phase" className={field} placeholder="For example Structure, Level 3" />
            </Field>
            <Field label="Assigned to">
              <AssigneeField name="assignee" />
            </Field>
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
