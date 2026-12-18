"use client";

import { useState } from "react";
import { btnDark, btnLight, Card, CardHead, field, Pill } from "@/components/app/ui";
import { Select } from "@/components/app/Select";
import { useStore } from "@/components/app/DemoStore";
import { addDays, DEFECT_FLOW, type Defect, type ProgTask, type Rfi, type Submittal } from "@/lib/data";
import { fmtDate, todayISO } from "@/lib/format";
import { advance, submittalCourt } from "@/lib/submittals";

type S = ReturnType<typeof useStore>;

function Box({ title, sub, children }: { title: string; sub?: string; children: React.ReactNode }) {
  return (
    <Card className="mb-6">
      <CardHead title={title} sub={sub} />
      {children}
    </Card>
  );
}
const empty = (t: string) => <p className="px-5 py-4 text-sm text-ink-soft">{t}</p>;

/** What a subcontractor can do with the work given to them: answer an RFI, send a submittal, mark a defect fixed, report progress. */
export function PortalWork({ names, projectId, who }: { names: Set<string | undefined>; projectId?: string; who: string }) {
  const s = useStore();
  const mine = (n?: string) => !!n && [...names].some((x) => (x ?? "").toLowerCase() === n.trim().toLowerCase());
  const here = <T extends { projectId: string }>(l: T[]) => (projectId ? l.filter((x) => x.projectId === projectId) : l);
  const rfis = here(s.rfis).filter((r) => mine(r.to) && r.status === "Open");
  const subs = here(s.submittals).filter((x) => {
    const c = submittalCourt(x);
    return c.side !== "none" && mine(c.who);
  });
  const defects = here(s.defects).filter((d) => mine(d.assignee) && d.status !== "Closed");
  const tasks = here(s.tasks).filter((t) => mine(t.assignee) && t.progress < 100);
  return (
    <>
      <Box title="RFIs to answer" sub="Questions the builder has directed to you">
        {rfis.length ? <ul className="divide-y divide-line">{rfis.map((r) => <RfiRow key={r.id} r={r} s={s} />)}</ul> : empty("No RFIs are waiting on you.")}
      </Box>
      <Box title="Submittals" sub="With you to review or to send">
        {subs.length ? <ul className="divide-y divide-line">{subs.map((x) => <SubRow key={x.id} x={x} s={s} who={who} />)}</ul> : empty("No submittals are with you.")}
      </Box>
      <Box title="Defects given to you">
        {defects.length ? <ul className="divide-y divide-line">{defects.map((d) => <DefectRow key={d.id} d={d} s={s} />)}</ul> : empty("No defects are assigned to you.")}
      </Box>
      <Box title="Programme tasks for you" sub="Tell the builder how far along each is">
        {tasks.length ? <ul className="divide-y divide-line">{tasks.map((t) => <TaskRow key={t.id} t={t} s={s} />)}</ul> : empty("No programme tasks are assigned to you.")}
      </Box>
    </>
  );
}

function RfiRow({ r, s }: { r: Rfi; s: S }) {
  const [text, setText] = useState("");
  return (
    <li className="px-5 py-3 text-sm">
      <p className="font-semibold">{r.number}: {r.subject}</p>
      <p className="text-xs text-ink-soft">Due {fmtDate(r.due)} · asked by {r.raisedBy}</p>
      <p className="mt-1.5">{r.question}</p>
      <div className="mt-2 flex gap-2">
        <input aria-label={`Answer to ${r.number}`} className={field} value={text} onChange={(e) => setText(e.target.value)} placeholder="Your answer" />
        <button type="button" disabled={!text.trim()} className={`${btnDark} shrink-0 disabled:opacity-50`} onClick={() => s.patch("rfis", r.id, { answer: text.trim(), status: "Answered" }, { area: "RFIs", projectId: r.projectId, act: `answered ${r.number}`, from: "Open", to: "Answered" })}>Send answer</button>
      </div>
    </li>
  );
}

function SubRow({ x, s, who }: { x: Submittal; s: S; who: string }) {
  const c = submittalCourt(x);
  const [note, setNote] = useState("");
  const go = (to: Submittal["status"]) => {
    const next = advance(x, to, who, note.trim(), todayISO(), to === "Submitted" ? addDays(14) : undefined);
    s.patch("submittals", x.id, { status: next.status, revision: next.revision, due: next.due, history: next.history }, { area: "Submittals", projectId: x.projectId, act: `${to === "Submitted" ? "sent" : "decided"} ${x.number}`, from: x.status, to });
  };
  return (
    <li className="px-5 py-3 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span><b>{x.number}</b>: {x.title}<span className="block text-xs text-ink-soft">{x.spec} · rev {x.revision} · {c.side === "reviewer" ? `review by ${fmtDate(x.due)}` : "to send"}</span></span>
        <Pill tone="neutral">{x.status}</Pill>
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        <input aria-label={`Note on ${x.number}`} className={`${field} min-w-40 flex-1`} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note (optional)" />
        {c.side === "sender" && <button type="button" className={btnDark} onClick={() => go("Submitted")}>{x.status === "Draft" ? "Send for review" : "Resubmit"}</button>}
        {c.side === "reviewer" && (["Approved", "Approved as noted", "Revise and resubmit", "Rejected"] as const).map((d) => <button key={d} type="button" className={btnLight} onClick={() => go(d)}>{d}</button>)}
      </div>
    </li>
  );
}

function DefectRow({ d, s }: { d: Defect; s: S }) {
  const next = DEFECT_FLOW[DEFECT_FLOW.indexOf(d.status) + 1];
  const move = (to: Defect["status"]) => s.patch("defects", d.id, { status: to }, { area: "Defects", projectId: d.projectId, act: `moved the defect ${d.title} to ${to}`, from: d.status, to });
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
      <span><b>{d.title}</b><span className="block text-xs text-ink-soft">{d.location} · due {fmtDate(d.due)}</span></span>
      <span className="flex items-center gap-2">
        <Pill tone="owed">{d.status}</Pill>
        {d.status === "Open" && <button type="button" className={btnLight} onClick={() => move("In progress")}>Start</button>}
        {d.status === "In progress" && next && <button type="button" className={btnDark} onClick={() => move("Ready to inspect")}>Mark fixed</button>}
        {d.status === "Ready to inspect" && <span className="text-xs text-ink-soft">Waiting for the builder to inspect</span>}
      </span>
    </li>
  );
}

function TaskRow({ t, s }: { t: ProgTask; s: S }) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
      <span><b>{t.name}</b><span className="block text-xs text-ink-soft">{fmtDate(t.start)} to {fmtDate(t.end)}</span></span>
      <label className="flex items-center gap-2 text-xs font-semibold">
        Progress
        <span className="w-28">
          <Select aria-label={`Progress on ${t.name}`} value={String(t.progress)} onChange={(e) => s.patch("tasks", t.id, { progress: Number(e.target.value) }, { area: "Programme", projectId: t.projectId, act: `set ${t.name} to ${e.target.value}%`, to: `${e.target.value}%` })} className={field}>
            {[...new Set([0, 10, 25, 50, 75, 90, 100, t.progress])].sort((a, b) => a - b).map((n) => <option key={n} value={n}>{n}%</option>)}
          </Select>
        </span>
      </label>
    </li>
  );
}
