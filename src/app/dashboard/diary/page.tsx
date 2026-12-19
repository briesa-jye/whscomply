"use client";

import { Select } from "@/components/app/Select";
import { useRef, useState } from "react";
import { useAddOpen } from "@/components/app/useAddOpen";
import { Icon } from "@/components/Icons";
import { SummaryPanel } from "@/components/app/ai-tools";
import { TextTools } from "@/components/app/ai";
import { DiaryDraftBar } from "@/components/app/ai-drafts";
import { AttachField } from "@/components/app/Attachments";
import { useScope } from "@/components/app/DemoStore";
import { Actions, fd, Shell } from "@/components/app/forms";
import {
  btnDark,
  Card,
  Field,
  field,
  PageHeading,
} from "@/components/app/ui";
import type { Weather } from "@/lib/data";
import { me, WEATHER } from "@/lib/data";
import type { Attachment } from "@/lib/files";
import { DiaryList } from "./DiaryList";
import { ExportButtons } from "@/components/app/ExportButtons";
import { fmtDate, todayISO } from "@/lib/format";
import { diaryReport } from "@/lib/registers";
import { addDaysTo, rangeProblem } from "@/lib/reports";

function DiaryForm({ onClose }: { onClose: () => void }) {
  const s = useScope();
  const [projectId, setProjectId] = useState(s.all ? "" : s.scopeId);
  const [workDone, setWorkDone] = useState("");
  const [files, setFiles] = useState<Attachment[]>([]);
  const onSite = s.projects.find((p) => p.id === projectId)?.onSite ?? [];
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <Shell
      title="New site diary entry"
      sub="Attendance is taken from who is signed on at the gate right now"
      onClose={onClose}
      wide
    >
      <form
        ref={formRef}
        onSubmit={(e) => {
          const g = fd(e);
          s.add(
            "diaries",
            {
              projectId,
              date: g("date"),
              weather: g("weather") as Weather,
              temp: g("temp") ? Number(g("temp")) : null,
              summary: g("summary"),
              workDone,
              delays: g("delays"),
              safety: g("safety"),
              workers: onSite,
              author: g("author"),
              files,
            },
            {
              area: "Diary",
              projectId,
              act: `wrote the site diary for ${fmtDate(g("date"))}`,
              to: "Recorded",
            },
          );
          onClose();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <DiaryDraftBar
            projectId={projectId}
            read={() => {
              const el = formRef.current?.elements;
              return { date: (el?.namedItem("date") as HTMLInputElement | null)?.value || todayISO(), weather: (el?.namedItem("weather") as HTMLSelectElement | null)?.value || "Fine" };
            }}
            onDraft={(d) => {
              const el = formRef.current?.elements;
              const set = (n: string, v: string) => { const x = el?.namedItem(n) as HTMLInputElement | HTMLTextAreaElement | null; if (x) x.value = v; };
              set("summary", d.summary);
              set("delays", d.delays);
              set("safety", d.safety);
              setWorkDone(d.workDone);
            }}
          />
        </div>
        <Field label="Project">
          <Select
            required
            value={projectId}
            onChange={(e) => setProjectId(e.target.value)}
            className={field}
          >
            {s.all && (
              <option value="" disabled>
                Choose a project
              </option>
            )}
            {s.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Date">
          <input
            name="date"
            type="date"
            required
            defaultValue={todayISO()}
            className={field}
          />
        </Field>
        <Field label="Weather">
          <Select name="weather" defaultValue="Fine" className={field}>
            {WEATHER.map((w) => (
              <option key={w}>{w}</option>
            ))}
          </Select>
        </Field>
        <Field label="Temperature (°C)" hint="optional">
          <input
            name="temp"
            type="number"
            min={-10}
            max={55}
            className={field}
          />
        </Field>
        <Field label="Summary of the day" className="sm:col-span-2">
          <input name="summary" required className={field} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Work completed">
            <textarea
              required
              rows={4}
              value={workDone}
              onChange={(e) => setWorkDone(e.target.value)}
              className={field}
            />
          </Field>
          <div className="mt-2">
            <TextTools value={workDone} onChange={setWorkDone} />
          </div>
        </div>
        <Field label="Delays" hint="optional" className="sm:col-span-2">
          <textarea name="delays" rows={2} className={field} />
        </Field>
        <Field label="Safety notes" hint="optional" className="sm:col-span-2">
          <textarea name="safety" rows={2} className={field} />
        </Field>
        <Field label="Written by">
          <input
            name="author"
            required
            defaultValue={me.name}
            className={field}
          />
        </Field>
        <div>
          <p className="text-sm font-medium">Attendance</p>
          <p className="mt-1 text-sm text-ink-soft">
            {projectId
              ? `${onSite.length} signed on at the gate`
              : "Choose a project"}
          </p>
        </div>
        <div className="sm:col-span-2">
          <p className="mb-1 text-sm font-medium">Photos</p>
          <AttachField files={files} onChange={setFiles} />
        </div>
        <div className="sm:col-span-2">
          <Actions onClose={onClose} submit="Save entry" />
        </div>
      </form>
    </Shell>
  );
}

export default function DiaryPage() {
  const s = useScope();
  const [adding, setAdding] = useAddOpen();
  const [week, setWeek] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [range, setRange] = useState(() => ({ from: addDaysTo(todayISO(), -29), to: todayISO() }));
  const [names, setNames] = useState(false);

  return (
    <>
      <PageHeading
        title="Site diary"
        sub="The day on site, captured daily: weather, work done, delays, safety and who was there. Sign-ons roll into attendance automatically."
        actions={
          <>
            <button
              type="button"
              onClick={() => setExporting((x) => !x)}
              aria-expanded={exporting}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-tint"
            >
              <Icon name="download" className="h-4 w-4" /> Export
            </button>
            <button
              type="button"
              onClick={() => setWeek((w) => !w)}
              className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-tint"
            >
              {week ? "Hide" : "Weekly summary"}
            </button>
            <button
              type="button"
              onClick={() => setAdding(true)}
              className={btnDark}
            >
              <Icon name="plus" className="h-4 w-4" /> New entry
            </button>
          </>
        }
      />
      {exporting && (
        <Card className="mb-6">
          <div className="flex flex-wrap items-end gap-4 p-5">
            <Field label="From">
              <input type="date" className={field} value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} />
            </Field>
            <Field label="To">
              <input type="date" className={field} value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} />
            </Field>
            <label className="flex cursor-pointer items-center gap-2 pb-2.5 text-sm">
              <input type="checkbox" checked={names} onChange={(e) => setNames(e.target.checked)} className="h-4 w-4 accent-[var(--accent)]" />
              List who was on site each day
            </label>
            <span className="ml-auto pb-0.5">
              <ExportButtons
                name="site-diary"
                disabled={!!rangeProblem(range)}
                build={() =>
                  diaryReport(s.diariesIn, { ...range, scope: s.scopeLabel, all: s.all, project: (id) => s.projects.find((p) => p.id === id)?.name ?? "", workers: s.workers, full: names })
                }
              />
            </span>
          </div>
          <p className="border-t border-line bg-bg px-5 py-3 text-xs text-ink-soft">
            {rangeProblem(range) ?? `${s.diariesIn.filter((d) => d.date.slice(0, 10) >= range.from && d.date.slice(0, 10) <= range.to).length} entries between these dates, for a delay claim, a client or your records.`}
          </p>
        </Card>
      )}
      {week && (
        <div className="mb-6">
          <SummaryPanel />
        </div>
      )}
      <DiaryList />
      {adding && <DiaryForm onClose={() => setAdding(false)} />}
    </>
  );
}
