"use client";

import { useState } from "react";
import { AI_NOTE, aiBtn, aiBtnLight, AiPanel, AiProblem, Busy, Sparkle, useAi } from "./ai";
import { useScope } from "./DemoStore";
import { field } from "./ui";
import { clientFacts, diaryFacts, type Records } from "@/lib/ai-facts";
import type { ClientReportDraft, DiaryDraft } from "@/lib/ai-types";

const records = (s: ReturnType<typeof useScope>): Records => ({
  projects: s.projects,
  tasks: s.tasks,
  workers: s.workers,
  subs: s.subs,
  gateLog: s.gateLog,
  sitePhotos: s.sitePhotos,
  incidents: s.incidents,
  inspections: s.inspections,
  defects: s.defects,
  rfis: s.rfis,
  diaries: s.diaries,
});

/** Drafts the day's diary entry from the gate log, the programme, photos and anything recorded that day. */
export function DiaryDraftBar({
  projectId,
  read,
  onDraft,
}: {
  projectId: string;
  /** the date and weather currently in the form */
  read: () => { date: string; weather: string };
  onDraft: (d: DiaryDraft) => void;
}) {
  const s = useScope();
  const ai = useAi();
  const [notes, setNotes] = useState("");
  const [done, setDone] = useState(false);
  const go = async () => {
    const { date, weather } = read();
    const d = await ai.run<DiaryDraft>("diaryDraft", { facts: diaryFacts(records(s), projectId, date, weather, notes) });
    if (d) {
      onDraft(d);
      setDone(true);
    }
  };
  return (
    <AiPanel title="Draft today's diary" hint="Fills the entry from who signed on at the gate, the programme, photos and anything recorded that day. Add a line of your own if you like, then check what it wrote.">
      <textarea
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        rows={2}
        placeholder="Anything else from today, for example: pump arrived late, rain stopped the roof crew at 2."
        aria-label="Notes for the draft"
        className={field}
      />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={ai.busy || !projectId} onClick={() => void go()} className={aiBtn}>
          <Sparkle /> {done ? "Draft again" : "Draft the entry"}
        </button>
        {ai.busy && <Busy label="Writing" />}
        {!projectId && <span className="text-xs text-ink-soft">Choose a project first.</span>}
        {done && !ai.busy && <span className="text-xs text-ink-soft">{AI_NOTE}</span>}
      </div>
      <AiProblem problem={ai.problem} />
    </AiPanel>
  );
}

/** A progress update for the owner or client, written from the project's own records. */
export function ClientReportPanel({ projectId, from, to }: { projectId: string; from: string; to: string }) {
  const s = useScope();
  const ai = useAi();
  const [notes, setNotes] = useState("");
  const [out, setOut] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const go = async () => {
    const r = await ai.run<ClientReportDraft>("clientReport", { facts: clientFacts(records(s), projectId, from, to, notes) });
    if (r) setOut(r.text);
  };
  return (
    <AiPanel title="Write the update" hint="Plain words for someone who is not a builder, from your programme, diary, safety and defect records.">
      <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Anything you want the client to hear from you, for example: we need the tile selection by Friday." aria-label="Notes for the update" className={field} />
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" disabled={ai.busy || !projectId} onClick={() => void go()} className={aiBtn}>
          <Sparkle /> {out ? "Write it again" : "Write the update"}
        </button>
        {ai.busy && <Busy label="Writing" />}
      </div>
      <AiProblem problem={ai.problem} />
      {out !== null && (
        <div className="space-y-2">
          <textarea value={out} onChange={(e) => setOut(e.target.value)} rows={16} aria-label="Client update" className={`${field} font-sans`} />
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className={aiBtnLight} onClick={() => void navigator.clipboard?.writeText(out).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
              {copied ? "Copied" : "Copy"}
            </button>
            <span className="text-xs text-ink-soft">{AI_NOTE} Edit it above before you send it.</span>
          </div>
        </div>
      )}
    </AiPanel>
  );
}
