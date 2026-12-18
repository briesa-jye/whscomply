"use client";

import { EditButton } from "@/components/app/EditRecord";
import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { AttachmentStrip, Thumb } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { ExportButtons } from "@/components/app/ExportButtons";
import { Select } from "@/components/app/Select";
import { Avatar, Card, EmptyState, field, Pill } from "@/components/app/ui";
import type { DiaryEntry } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { diaryReport, diaryStats, monthWeeks, searchDiaries } from "@/lib/registers";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const weekday = (iso: string) => DAYS[(new Date(`${iso.slice(0, 10)}T00:00:00`).getDay() + 6) % 7];
const dateText = (iso: string) => `${weekday(iso)} ${fmtDate(iso)}`;

/** The whole of one diary: the notes, the photos and who was there. */
function Detail({ d }: { d: DiaryEntry }) {
  const s = useScope();
  const nameOf = (id: string) => s.workers.find((w) => w.id === id)?.name ?? "Unknown";
  return (
    <div className="space-y-4 bg-bg px-5 py-4 text-sm">
      {[
        ["Work completed", d.workDone],
        ["Delays", d.delays],
        ["Safety", d.safety],
      ]
        .filter(([, v]) => v)
        .map(([k, v]) => (
          <div key={k}>
            <p className="mb-0.5 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{k}</p>
            <p className="whitespace-pre-wrap">{v}</p>
          </div>
        ))}
      <AttachmentStrip files={d.files} />
      <div>
        <p className="mb-1.5 font-mono text-[11px] uppercase tracking-widest text-ink-soft">Attendance</p>
        <div className="flex flex-wrap gap-2">
          {d.workers.map((id, i) => (
            <span key={id} className="inline-flex items-center gap-2 rounded-full bg-surface px-2.5 py-1 text-xs font-medium ring-1 ring-line">
              <Avatar
                initials={nameOf(id)
                  .split(" ")
                  .map((x) => x[0])
                  .join("")}
                tone={(i % 3) as 0 | 1 | 2}
              />
              {nameOf(id)}
            </span>
          ))}
          {d.workers.length === 0 && <span className="text-ink-soft">Nobody was signed on.</span>}
        </div>
      </div>
      <EditButton coll="diaries" record={d as never} area="Diary" what="diary entry" fields={[{ key: "summary", label: "Summary", type: "area", required: true }, { key: "workDone", label: "Work done", type: "area" }, { key: "delays", label: "Delays", type: "area" }, { key: "safety", label: "Safety", type: "area" }]} />
<button
        type="button"
        onClick={() => window.confirm("Delete this diary entry?") && s.remove("diaries", d.id)}
        className="text-xs font-semibold text-ink-soft underline hover:text-ink"
      >
        Delete entry
      </button>
    </div>
  );
}

const SORTS = ["Date (newest)", "Date (oldest)", "Most people"] as const;

export function DiaryList() {
  const s = useScope();
  const today = todayISO();
  const [view, setView] = useState<"List" | "Calendar">("List");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<(typeof SORTS)[number]>("Date (newest)");
  const [open, setOpen] = useState<string | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [month, setMonth] = useState(() => ({ y: Number(today.slice(0, 4)), m: Number(today.slice(5, 7)) - 1 }));
  const [day, setDay] = useState<string | null>(null);

  const list = useMemo(() => {
    const found = searchDiaries(s.diariesIn, q);
    return [...found].sort((a, b) => (sort === "Date (oldest)" ? a.date.localeCompare(b.date) : sort === "Most people" ? b.workers.length - a.workers.length || b.date.localeCompare(a.date) : b.date.localeCompare(a.date)));
  }, [s.diariesIn, q, sort]);

  const project = (id: string) => s.projects.find((p) => p.id === id)?.name ?? "";
  const chosen = list.filter((d) => picked.includes(d.id));
  const allOn = list.length > 0 && list.every((d) => picked.includes(d.id));
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  const monthDiaries = new Map<string, DiaryEntry[]>();
  for (const d of s.diariesIn) {
    const k = d.date.slice(0, 10);
    monthDiaries.set(k, [...(monthDiaries.get(k) ?? []), d]);
  }
  const shift = (n: number) => {
    const d = new Date(month.y, month.m + n, 1);
    setMonth({ y: d.getFullYear(), m: d.getMonth() });
    setDay(null);
  };

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-3 sm:px-5">
        <label className="flex min-w-0 flex-1 basis-56 items-center gap-2.5 rounded-xl border border-line bg-bg px-3.5 py-2.5 text-sm text-ink-soft focus-within:ring-2 focus-within:ring-accent">
          <Icon name="search" className="h-4 w-4 shrink-0" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search the notes, weather or author" aria-label="Search diaries" className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-ink-soft" />
        </label>
        <div role="tablist" aria-label="Diary view" className="flex rounded-full bg-tint p-1">
          {(["List", "Calendar"] as const).map((v) => (
            <button key={v} role="tab" type="button" aria-selected={view === v} onClick={() => setView(v)} className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold ${view === v ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}>
              <Icon name={v === "List" ? "list" : "calendar"} className="h-4 w-4" /> {v}
            </button>
          ))}
        </div>
        {view === "List" && (
          <div className="w-44">
            <Select aria-label="Sort diaries" value={sort} onChange={(e) => setSort(e.target.value as (typeof SORTS)[number])} className={field}>
              {SORTS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {view === "List" ? (
        list.length === 0 ? (
          <EmptyState title={q ? `No diaries match "${q}".` : "No diary entries yet."} body={q ? "Try fewer words." : "Write the first entry for today."} />
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-2.5 text-sm sm:px-5">
              <label className="flex cursor-pointer items-center gap-3">
                <input type="checkbox" aria-label="Select every diary" checked={allOn} onChange={() => setPicked(allOn ? [] : list.map((d) => d.id))} className="h-4 w-4 accent-[var(--accent)]" />
                <span className="font-semibold">{picked.length} selected</span>
              </label>
              {chosen.length > 0 ? (
                <ExportButtons name="site-diary-selected" build={() => diaryReport(chosen, { from: "0000-01-01", to: "9999-12-31", scope: s.scopeLabel, all: s.all, project, workers: s.workers, full: true })} />
              ) : (
                <span className="text-xs text-ink-soft">
                  {list.length} {list.length === 1 ? "diary" : "diaries"}
                </span>
              )}
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs text-ink-soft">
                  <tr>
                    <th scope="col" className="w-12 py-3 pl-4 sm:pl-5">
                      <span className="sr-only">Select</span>
                    </th>
                    <th scope="col" className="px-3 py-3 font-medium uppercase tracking-wide">Date</th>
                    <th scope="col" className="px-3 py-3 font-medium uppercase tracking-wide max-md:hidden">Statistics</th>
                    <th scope="col" className="px-3 py-3 font-medium uppercase tracking-wide">Work completed</th>
                    <th scope="col" className="px-3 py-3 font-medium uppercase tracking-wide max-xl:hidden">Photos</th>
                    <th scope="col" className="px-3 py-3 pr-5 font-medium uppercase tracking-wide max-xl:hidden">Delays</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((d) => {
                    const isOpen = open === d.id;
                    const st = diaryStats(d, s.workers);
                    return (
                      <FragmentRow key={d.id}>
                        <tr onClick={() => setOpen(isOpen ? null : d.id)} className={`cursor-pointer border-b border-line align-top transition-colors hover:bg-tint/60 ${d.date.slice(0, 10) === today ? "bg-accent/[0.07]" : ""} ${isOpen ? "border-b-0" : ""}`}>
                          <td className="py-4 pl-4 sm:pl-5" onClick={(e) => e.stopPropagation()}>
                            <input type="checkbox" aria-label={`Select ${dateText(d.date)}`} checked={picked.includes(d.id)} onChange={() => toggle(d.id)} className="h-4 w-4 accent-[var(--accent)]" />
                          </td>
                          <td className="px-3 py-4">
                            <button type="button" aria-expanded={isOpen} className="text-left">
                              <span className="block whitespace-nowrap font-semibold">{dateText(d.date)}</span>
                              <span className="block text-xs text-ink-soft">{d.date.slice(0, 10) === today ? "Today" : d.author}</span>
                              {s.all && <span className="block text-xs text-ink-soft">{project(d.projectId)}</span>}
                            </button>
                            <span className="mt-1 block text-xs text-ink-soft md:hidden">
                              {st.people} on site · {d.weather}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-3 py-4 text-xs text-ink-soft max-md:hidden">
                            <span className="flex items-center gap-1.5 text-sm font-medium text-ink">
                              <Icon name="users" className="h-4 w-4 text-ink-soft" />
                              {st.people} worker{st.people === 1 ? "" : "s"} · {st.companies} {st.companies === 1 ? "company" : "companies"}
                            </span>
                            <span className="mt-1 block">
                              {d.weather}
                              {d.temp !== null && ` ${d.temp}°C`}
                            </span>
                          </td>
                          <td className="px-3 py-4">
                            <span className="line-clamp-3 min-w-[12rem] max-w-md">{d.workDone || d.summary}</span>
                            {d.delays && (
                              <span className="mt-1.5 inline-block xl:hidden">
                                <Pill tone="owed">Delay</Pill>
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-4 max-xl:hidden" onClick={(e) => e.stopPropagation()}>
                            {d.files.length ? (
                              <span className="flex items-center gap-1.5">
                                {d.files.slice(0, 3).map((f) => (
                                  <Thumb key={f.id} a={f} className="h-9 w-9 !rounded-lg" />
                                ))}
                                {d.files.length > 3 && <span className="text-xs font-semibold text-ink-soft">+{d.files.length - 3}</span>}
                              </span>
                            ) : (
                              <span className="text-ink-soft">None</span>
                            )}
                          </td>
                          <td className="px-3 py-4 pr-5 max-xl:hidden">{d.delays ? <Pill tone="owed">Delay</Pill> : <span className="text-ink-soft">None</span>}</td>
                        </tr>
                        {isOpen && (
                          <tr className="border-b border-line">
                            <td colSpan={6} className="p-0">
                              <Detail d={d} />
                            </td>
                          </tr>
                        )}
                      </FragmentRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )
      ) : (
        <div className="p-4 sm:p-5">
          <div className="mb-3 flex items-center justify-between">
            <button type="button" aria-label="Earlier month" onClick={() => shift(-1)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint">
              <Icon name="arrow" className="h-5 w-5 rotate-180" />
            </button>
            <p className="font-bold">
              {MONTHS[month.m]} {month.y}
            </p>
            <button type="button" aria-label="Later month" onClick={() => shift(1)} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint">
              <Icon name="arrow" className="h-5 w-5" />
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase tracking-wide text-ink-soft">
            {DAYS.map((x) => (
              <span key={x}>{x}</span>
            ))}
          </div>
          <div className="mt-1 grid gap-1">
            {monthWeeks(month.y, month.m).map((w, i) => (
              <div key={i} className="grid grid-cols-7 gap-1">
                {w.map((iso, j) => {
                  if (!iso) return <span key={j} />;
                  const ds = monthDiaries.get(iso) ?? [];
                  const people = ds.reduce((n, d) => n + d.workers.length, 0);
                  const rainy = ds.some((d) => d.weather === "Rain" || d.weather === "Storm");
                  return (
                    <button
                      key={iso}
                      type="button"
                      disabled={!ds.length}
                      aria-pressed={day === iso}
                      onClick={() => setDay(day === iso ? null : iso)}
                      className={`flex min-h-16 flex-col items-start rounded-xl border p-1.5 text-left text-xs sm:min-h-20 sm:p-2 ${day === iso ? "border-ink" : "border-line"} ${ds.length ? "bg-surface hover:bg-tint" : "bg-bg text-ink-soft"} ${iso === today ? "ring-2 ring-accent" : ""} ${rainy ? "bg-tint" : ""}`}
                    >
                      <span className="font-semibold">{Number(iso.slice(8))}</span>
                      {ds.length > 0 && (
                        <>
                          <span className="mt-auto hidden text-ink-soft sm:block">{people} on site</span>
                          <span className="hidden text-ink-soft sm:block">{ds[0].weather}</span>
                          <span className="mt-auto h-1.5 w-1.5 rounded-full bg-accent sm:hidden" />
                        </>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-ink-soft">Shaded days were wet. Choose a day to read its diary.</p>
          {day && (monthDiaries.get(day) ?? []).map((d) => (
            <div key={d.id} className="mt-4 overflow-hidden rounded-2xl border border-line">
              <p className="border-b border-line bg-surface px-5 py-3 text-sm font-semibold">
                {dateText(d.date)}
                {s.all && ` · ${project(d.projectId)}`}
                <span className="font-normal text-ink-soft"> · {d.summary}</span>
              </p>
              <Detail d={d} />
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

// a row and the row that opens under it share one key
function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
