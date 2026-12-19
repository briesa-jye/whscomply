"use client";

import { Fragment, useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { useScope } from "@/components/app/DemoStore";
import { btnDark, btnLight, Card, EmptyState, Field, field, PageHeading, Pill } from "@/components/app/ui";
import { me, SELF_ID } from "@/lib/data";
import { download, fileSafe } from "@/lib/iso/markdown";
import { fmtDate, todayISO } from "@/lib/format";
import { addDay, dailyLinesCsv, hoursText, shiftsFrom, sheetsFor, timesheetCsv, weekStart, type Sheet } from "@/lib/timesheets";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function AddShift({ week, workerId, projects, s }: { week: string; workerId: string; projects: string[]; s: ReturnType<typeof useScope> }) {
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState(week);
  const [from, setFrom] = useState("07:00");
  const [to, setTo] = useState("15:30");
  const [why, setWhy] = useState("");
  const [pid, setPid] = useState(projects[0] ?? (s.all ? s.projects[0]?.id : s.scopeId) ?? "");
  const bad = !date || date < week || date > addDay(week, 6) || to <= from || !why.trim() || !pid;
  if (!open) return <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold underline">Add a missed shift</button>;
  return (
    <div className="grid gap-2 rounded-xl border border-line bg-surface p-3 sm:grid-cols-2">
      <Field label="Day"><input type="date" min={week} max={addDay(week, 6)} className={field} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Project">
        <Select aria-label="Project" value={pid} onChange={(e) => setPid(e.target.value)} className={field}>
          {s.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
        </Select>
      </Field>
      <Field label="On site from"><input type="time" className={field} value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
      <Field label="Until"><input type="time" className={field} value={to} onChange={(e) => setTo(e.target.value)} /></Field>
      <div className="sm:col-span-2"><Field label="Why"><input className={field} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="Forgot to sign on, phone flat" /></Field></div>
      <div className="flex gap-2 sm:col-span-2">
        <button type="button" disabled={bad} className={`${btnDark} disabled:opacity-50`} onClick={() => { s.addShift(pid, workerId, date, from, to, why.trim()); setOpen(false); setWhy(""); }}>Add shift</button>
        <button type="button" className={btnLight} onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
}

export default function TimesheetsPage() {
  const s = useScope();
  const [week, setWeek] = useState(() => weekStart(todayISO()));
  const [open, setOpen] = useState<string | null>(null);
  const [adjust, setAdjust] = useState("0");
  const [note, setNote] = useState("");

  const shifts = useMemo(() => shiftsFrom(s.gateLog), [s.gateLog]);
  const rows = useMemo(() => sheetsFor(shifts, week, s.timesheets, undefined, s.all ? undefined : s.scopeId).sort((a, b) => nameOf(a.workerId).localeCompare(nameOf(b.workerId))), [shifts, week, s.timesheets, s.all, s.scopeId]); // eslint-disable-line react-hooks/exhaustive-deps
  function nameOf(id: string) {
    return id === SELF_ID ? me.name : (s.workers.find((w) => w.id === id)?.name ?? "A worker");
  }
  const project = (id: string) => s.projects.find((p) => p.id === id)?.name ?? "";

  const hours = rows.reduce((a, r) => a + r.payable, 0);
  const overtime = rows.reduce((a, r) => a + r.overtime, 0);
  const toApprove = rows.filter((r) => !r.approval && r.open === 0).length;
  const thisWeek = weekStart(todayISO());

  const approve = (r: Sheet) => {
    const projectId = r.projects[0];
    s.add("timesheets", { projectId, workerId: r.workerId, week: r.week, adjust: Number(adjust) || 0, note: note.trim(), approvedBy: me.name, approvedOn: todayISO() }, { area: "Timesheets", projectId, act: `approved the timesheet for ${nameOf(r.workerId)}`, to: `${hoursText(r.total + (Number(adjust) || 0))} hours` });
    setOpen(null);
    setAdjust("0");
    setNote("");
  };
  const approveAll = () => rows.filter((r) => !r.approval && r.open === 0).forEach((r) => s.add("timesheets", { projectId: r.projects[0], workerId: r.workerId, week: r.week, adjust: 0, note: "", approvedBy: me.name, approvedOn: todayISO() }, { area: "Timesheets", projectId: r.projects[0], act: `approved the timesheet for ${nameOf(r.workerId)}`, to: `${hoursText(r.total)} hours` }));
  const csv = () => download(`timesheets-${fileSafe(week)}.csv`, "text/csv", timesheetCsv(rows, nameOf, project));
  const daily = () => download(`timesheets-daily-${fileSafe(week)}.csv`, "text/csv", dailyLinesCsv(rows, nameOf, project));

  return (
    <>
      <PageHeading
        title="Timesheets"
        sub="Hours worked, added up from who signed on and off the site gate. Check each week, change it if you need to, approve it and send it to payroll."
        actions={
          <>
            <button type="button" onClick={csv} disabled={!rows.length} className={`${btnLight} disabled:opacity-50`}>
              <Icon name="download" className="h-4 w-4" /> CSV for payroll
            </button>
            <button type="button" onClick={daily} disabled={!rows.length} title="One line per person per day, ordinary and overtime split, for payroll imports that map columns" className={`${btnLight} disabled:opacity-50`}>
              <Icon name="download" className="h-4 w-4" /> Daily lines
            </button>
            <button type="button" onClick={approveAll} disabled={!toApprove} className={`${btnDark} disabled:opacity-50`}>
              <Icon name="check" className="h-4 w-4" /> Approve all ({toApprove})
            </button>
          </>
        }
      />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center rounded-full border border-line bg-surface">
          <button type="button" aria-label="Earlier week" onClick={() => setWeek(addDay(week, -7))} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint"><Icon name="arrow" className="h-4 w-4 rotate-180" /></button>
          <span className="min-w-44 px-2 text-center text-sm font-semibold">{fmtDate(week)} to {fmtDate(addDay(week, 6))}</span>
          <button type="button" aria-label="Later week" disabled={week >= thisWeek} onClick={() => setWeek(addDay(week, 7))} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint disabled:opacity-30"><Icon name="arrow" className="h-4 w-4" /></button>
        </div>
        {week !== thisWeek && <button type="button" onClick={() => setWeek(thisWeek)} className="text-sm font-semibold underline">This week</button>}
        <p className="ml-auto text-xs text-ink-soft">A shift over 5 hours loses a 30 minute unpaid break. Overtime starts at 38 hours.</p>
      </div>
      <div className="mb-4 grid grid-cols-3 gap-3">
        {[["Hours", hoursText(Math.round(hours * 100) / 100) || "0", "Payable this week"], ["Overtime", hoursText(Math.round(overtime * 100) / 100) || "0", "Over 38 hours"], ["To approve", String(toApprove), "Complete weeks not yet approved"]].map(([k, n, note]) => (
          <div key={k} className="rounded-2xl border border-line bg-surface px-4 py-3.5">
            <p className="text-xs font-medium text-ink-soft">{k}</p>
            <p className="mt-1 font-display text-2xl font-extrabold tabular-nums">{n}</p>
            <p className="mt-0.5 hidden text-xs text-ink-soft sm:block">{note}</p>
          </div>
        ))}
      </div>
      <Card>
        {rows.length === 0 ? (
          <EmptyState title="Nobody signed on this week." body="Hours come from the site gate. People who sign on and off appear here." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line text-xs uppercase tracking-wide text-ink-soft">
                <tr>
                  <th scope="col" className="py-3 pl-5 pr-3 font-medium">Worker</th>
                  {DAYS.map((d) => <th key={d} scope="col" className="px-2 py-3 text-right font-medium max-lg:hidden">{d}</th>)}
                  <th scope="col" className="px-3 py-3 text-right font-medium">Hours</th>
                  <th scope="col" className="px-3 py-3 text-right font-medium max-sm:hidden">Overtime</th>
                  <th scope="col" className="py-3 pl-3 pr-5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const isOpen = open === r.workerId;
                  const mine = shifts.filter((x) => x.workerId === r.workerId && x.start.slice(0, 10) >= week && x.start.slice(0, 10) <= addDay(week, 6) && (s.all || x.projectId === s.scopeId));
                  return (
                    <Fragment key={r.workerId}>
                      <tr onClick={() => setOpen(isOpen ? null : r.workerId)} className="cursor-pointer border-b border-line transition-colors hover:bg-tint/60">
                        <td className="py-3 pl-5 pr-3">
                          <button type="button" aria-expanded={isOpen} className="text-left font-semibold">{nameOf(r.workerId)}</button>
                          <span className="block text-xs text-ink-soft">{r.projects.map(project).join(", ")}</span>
                        </td>
                        {r.days.map((h, i) => <td key={i} className={`px-2 py-3 text-right tabular-nums max-lg:hidden ${i > 4 ? "text-ink-soft" : ""}`}>{hoursText(h) || "·"}</td>)}
                        <td className="px-3 py-3 text-right font-semibold tabular-nums">{hoursText(r.payable)}{r.approval && r.approval.adjust !== 0 && <span className="block text-xs font-normal text-ink-soft">{r.approval.adjust > 0 ? "+" : ""}{r.approval.adjust} adjusted</span>}</td>
                        <td className={`px-3 py-3 text-right tabular-nums max-sm:hidden ${r.overtime ? "font-semibold text-accent" : "text-ink-soft"}`}>{hoursText(r.overtime) || "·"}</td>
                        <td className="py-3 pl-3 pr-5">{r.approval ? <Pill tone="ok">Approved</Pill> : r.open ? <Pill tone="owed">Still signed on</Pill> : <Pill tone="neutral">To approve</Pill>}</td>
                      </tr>
                      {isOpen && (
                        <tr className="border-b border-line bg-bg">
                          <td colSpan={11} className="px-5 py-4">
                            <div className="grid gap-5 md:grid-cols-[1fr_18rem]">
                              <ul className="space-y-1.5 text-sm">
                                {mine.map((x, i) => (
                                  <li key={i} className="flex flex-wrap justify-between gap-2 rounded-lg bg-surface px-3 py-2 ring-1 ring-line">
                                    <span>{fmtDate(x.start.slice(0, 10))} · {x.start.slice(11)} to {x.end ? x.end.slice(11) : "still on site"}{s.all && <span className="text-ink-soft"> · {project(x.projectId)}</span>}</span>
                                    <b className="tabular-nums">{x.end ? `${hoursText(x.hours)} h` : "open"}</b>
                                  </li>
                                ))}
                                {!r.approval && <li className="list-none"><AddShift week={week} workerId={r.workerId} projects={r.projects} s={s} /></li>}
                              </ul>
                              {r.approval ? (
                                <div className="space-y-2 text-sm">
                                  <p>Approved by <b>{r.approval.approvedBy}</b> on {fmtDate(r.approval.approvedOn)}.{r.approval.note && <span className="block text-ink-soft">{r.approval.note}</span>}</p>
                                  <button type="button" onClick={() => s.remove("timesheets", r.approval!.id, { area: "Timesheets", projectId: r.approval!.projectId, act: `reopened the timesheet for ${nameOf(r.workerId)}`, to: "Reopened" })} className="text-xs font-semibold text-ink-soft underline hover:text-ink">Reopen this week</button>
                                </div>
                              ) : (
                                <div className="space-y-3">
                                  {r.open > 0 && <p className="rounded-xl bg-red-500/10 px-3 py-2.5 text-xs font-semibold text-red-700 dark:text-red-300">Still signed on, so the hours are not final. Sign them off the gate first.</p>}
                                  <Field label="Add or take off hours"><input type="number" step="0.25" className={field} value={adjust} onChange={(e) => setAdjust(e.target.value)} /></Field>
                                  <Field label="Why"><input className={field} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Forgot to sign off, site meeting" /></Field>
                                  <button type="button" disabled={r.open > 0} onClick={() => approve(r)} className={`${btnDark} disabled:opacity-50`}>Approve week</button>
                                </div>
                              )}
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </>
  );
}
