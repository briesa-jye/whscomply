"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { Thumb } from "@/components/app/Attachments";
import { ClientReportPanel } from "@/components/app/ai-drafts";
import { useScope } from "@/components/app/DemoStore";
import { btnLight, Card, EmptyState, Field, field, PageHeading } from "@/components/app/ui";
import { fmtDate, todayISO } from "@/lib/format";
import { addDaysTo } from "@/lib/reports";

export default function ClientUpdatePage() {
  const s = useScope();
  const [pick, setPick] = useState("");
  const projectId = s.all ? pick : s.scopeId;
  const [from, setFrom] = useState(() => addDaysTo(todayISO(), -6));
  const [to, setTo] = useState(todayISO());
  const p = s.projects.find((x) => x.id === projectId);

  const view = useMemo(() => {
    const mine = s.tasks.filter((t) => t.projectId === projectId);
    const overall = mine.length ? Math.round(mine.reduce((a, t) => a + t.progress, 0) / mine.length) : 0;
    return {
      overall,
      finished: mine.filter((t) => t.progress >= 100 && t.end >= from && t.end <= to),
      coming: mine.filter((t) => t.progress < 100 && t.start > to && t.start <= addDaysTo(to, 14)).sort((a, b) => a.start.localeCompare(b.start)),
      photos: s.sitePhotos.filter((x) => x.projectId === projectId && x.tag === "Progress" && x.at.slice(0, 10) >= from && x.at.slice(0, 10) <= to).slice(0, 8),
      rfis: s.rfis.filter((x) => x.projectId === projectId && x.status === "Open"),
      defects: s.defects.filter((x) => x.projectId === projectId && x.status !== "Closed").length,
    };
  }, [s.tasks, s.sitePhotos, s.rfis, s.defects, projectId, from, to]);

  return (
    <>
      <PageHeading
        title="Client update"
        sub="A plain progress update for the owner: where the job is, what finished, what is next and what you need from them. Write it with AI, check it, print it or save it as a PDF."
        actions={
          <button type="button" disabled={!p} onClick={() => window.print()} className={`${btnLight} disabled:opacity-50`}>
            <Icon name="download" className="h-4 w-4" /> Print or save as PDF
          </button>
        }
      />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {s.all && (
          <Field label="Project">
            <Select value={pick} onChange={(e) => setPick(e.target.value)} className={field}>
              <option value="">Choose a project</option>
              {s.projects.map((x) => (
                <option key={x.id} value={x.id}>{x.name}</option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="From"><input type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className={field} /></Field>
        <Field label="To"><input type="date" value={to} min={from} max={todayISO()} onChange={(e) => setTo(e.target.value)} className={field} /></Field>
      </div>

      {!p ? (
        <EmptyState title="Choose a project" body="The update is written from one project's records." />
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="space-y-4 print:hidden">
            <ClientReportPanel projectId={p.id} from={from} to={to} />
            <p className="text-xs text-ink-soft">A private link the owner can open without logging in comes with accounts, when WHSCOMPLY moves from the demo to live data. Until then, print it or save it as a PDF and send that.</p>
          </div>
          <Card className="iso-doc">
            <div className="space-y-5 p-6">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-ink-soft">Progress update</p>
                <h2 className="mt-1 text-xl font-semibold">{p.name}</h2>
                <p className="text-sm text-ink-soft">{p.client ? `For ${p.client} · ` : ""}{fmtDate(from)} to {fmtDate(to)}</p>
              </div>
              <div>
                <div className="flex items-baseline justify-between text-sm"><span className="font-semibold">Overall progress</span><span className="tabular-nums">{view.overall}%</span></div>
                <div className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-tint"><div className="h-full rounded-full bg-ink" style={{ width: `${view.overall}%` }} /></div>
                <p className="mt-1.5 text-xs text-ink-soft">{p.stage}</p>
              </div>
              <Section title="Finished this period" empty="Nothing finished in this period." items={view.finished.map((t) => t.name)} />
              <Section title="Coming up in the next two weeks" empty="Nothing scheduled to start." items={view.coming.map((t) => `${t.name} (${fmtDate(t.start)})`)} />
              <Section title="We need from you" empty="Nothing outstanding." items={view.rfis.map((r) => `${r.subject} (answer by ${fmtDate(r.due)})`)} />
              <p className="text-sm text-ink-soft">{view.defects} open defect{view.defects === 1 ? "" : "s"} being worked through.</p>
              {view.photos.length > 0 && (
                <div>
                  <h3 className="text-sm font-semibold">Progress photos</h3>
                  <div className="mt-2 grid grid-cols-4 gap-2">
                    {view.photos.map((x) => (
                      <Thumb key={x.id} a={x.file} className="aspect-square h-auto w-full !rounded-xl" onOpen={() => {}} />
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </>
  );
}

function Section({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h3 className="text-sm font-semibold">{title}</h3>
      {items.length ? (
        <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm">{items.map((i) => <li key={i}>{i}</li>)}</ul>
      ) : (
        <p className="mt-1 text-sm text-ink-soft">{empty}</p>
      )}
    </div>
  );
}
