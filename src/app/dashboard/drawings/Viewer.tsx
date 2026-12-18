"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Field, field, Pill } from "@/components/app/ui";
import { addDays, me, type Drawing, type DrawingRev, type Markup } from "@/lib/data";
import { getFile, type Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";

type Kind = "image" | "pdf" | "none";

/** the sheet file of a revision as something a page can show */
function useSheet(file?: Attachment): { url: string | null; kind: Kind } {
  const [state, set] = useState<{ id: string; url: string | null }>({ id: "", url: null });
  useEffect(() => {
    if (!file) return;
    let u: string | null = null;
    let live = true;
    getFile(file.id)
      .then((b) => {
        if (b && live) {
          u = URL.createObjectURL(b);
          set({ id: file.id, url: u });
        }
      })
      .catch(() => {});
    return () => {
      live = false;
      if (u) URL.revokeObjectURL(u);
    };
  }, [file]);
  const url = file && state.id === file.id ? state.url : null;
  return { url, kind: !file || !url ? "none" : file.mime.startsWith("image/") ? "image" : file.mime === "application/pdf" ? "pdf" : "none" };
}

const SHEET_W = 1100;
const SHEET_H = 780;

/** What shows when a revision has no picture: a blank sheet with a title block, so marks can still be placed. */
function BlankSheet({ d, rev }: { d: Drawing; rev: DrawingRev }) {
  return (
    <svg viewBox={`0 0 ${SHEET_W} ${SHEET_H}`} className="h-full w-full bg-white text-neutral-700" aria-label={`Blank sheet for ${d.number}`}>
      <defs>
        <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
          <path d="M40 0H0V40" fill="none" stroke="#e5e5e5" strokeWidth="1" />
        </pattern>
      </defs>
      <rect width={SHEET_W} height={SHEET_H} fill="url(#grid)" />
      <rect x="20" y="20" width={SHEET_W - 40} height={SHEET_H - 40} fill="none" stroke="#999" strokeWidth="2" />
      <rect x={SHEET_W - 360} y={SHEET_H - 120} width="340" height="100" fill="#fff" stroke="#999" strokeWidth="2" />
      <text x={SHEET_W - 345} y={SHEET_H - 88} fontSize="18" fontWeight="700" fill="#333">{d.number}</text>
      <text x={SHEET_W - 345} y={SHEET_H - 62} fontSize="14" fill="#555">{d.title.slice(0, 38)}</text>
      <text x={SHEET_W - 345} y={SHEET_H - 38} fontSize="13" fill="#777">{`${d.discipline}  ·  Rev ${rev.rev}  ·  ${fmtDate(rev.date)}`}</text>
      <text x={SHEET_W / 2} y={SHEET_H / 2 - 20} textAnchor="middle" fontSize="20" fill="#bbb">No picture of this sheet is stored.</text>
      <text x={SHEET_W / 2} y={SHEET_H / 2 + 8} textAnchor="middle" fontSize="14" fill="#bbb">You can still place marks on this blank sheet, or add a PNG or JPG of the sheet.</text>
    </svg>
  );
}

function Sheet({ d, rev, file }: { d: Drawing; rev: DrawingRev; file: { url: string | null; kind: Kind } }) {
  if (file.kind === "image" && file.url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={file.url} alt={`${d.number} revision ${rev.rev}`} draggable={false} className="block h-auto w-full select-none" />;
  return (
    <div style={{ aspectRatio: `${SHEET_W} / ${SHEET_H}` }}>
      <BlankSheet d={d} rev={rev} />
    </div>
  );
}

type Draft = { kind: "pin" | "box"; x: number; y: number; w?: number; h?: number };
const TYPES = ["Note", "RFI", "Defect", "Action"] as const;

export function Viewer({ drawing, onClose }: { drawing: Drawing; onClose: () => void }) {
  const s = useScope();
  const d = s.drawings.find((x) => x.id === drawing.id) ?? drawing;
  const [revIdx, setRevIdx] = useState(0);
  const rev = d.revisions[Math.min(revIdx, d.revisions.length - 1)];
  const current = revIdx === 0;
  const sheet = useSheet(rev.file);
  const [tool, setTool] = useState<"look" | "pin" | "box">("look");
  const [zoom, setZoom] = useState(1);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  const stage = useRef<HTMLDivElement>(null);
  const drawing$ = useRef<{ x: number; y: number } | null>(null);
  const marks = rev.markups ?? [];
  const canMark = sheet.kind !== "pdf";

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (draft) setDraft(null);
      else if (tool !== "look") setTool("look");
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, draft, tool]);

  const save = (markups: Markup[], act: string) => {
    const revisions = d.revisions.map((r, i) => (i === revIdx ? { ...r, markups } : r));
    s.patch("drawings", d.id, { revisions }, { area: "Drawings", projectId: d.projectId, act: `${act} on ${d.number} revision ${rev.rev}`, to: `${markups.length} marks` });
  };

  const at = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${d.number} ${d.title}`} className="fixed inset-0 z-[70] flex flex-col bg-bg">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2.5 sm:px-5">
        <div className="min-w-0 flex-1 basis-48">
          <p className="truncate font-mono text-sm font-semibold">{d.number}</p>
          <p className="truncate text-xs text-ink-soft">{d.title}</p>
        </div>
        <div className="w-40">
          <Select aria-label="Revision" value={String(revIdx)} onChange={(e) => { setRevIdx(Number(e.target.value)); setDraft(null); setPicked(null); }} className={field}>
            {d.revisions.map((r, i) => (
              <option key={r.rev + r.date} value={i}>
                {`Rev ${r.rev}${i === 0 ? " (current)" : ""}`}
              </option>
            ))}
          </Select>
        </div>
        {d.revisions.length > 1 && (
          <button type="button" onClick={() => setCompare(true)} className={btnLight}>
            Compare
          </button>
        )}
        <div role="group" aria-label="Tool" className="flex rounded-full bg-tint p-1">
          {([["look", "Look"], ["pin", "Pin"], ["box", "Box"]] as const).map(([k, label]) => (
            <button key={k} type="button" aria-pressed={tool === k} disabled={k !== "look" && !canMark} onClick={() => { setTool(k); setDraft(null); }} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold disabled:opacity-40 ${tool === k ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Zoom" className="flex items-center rounded-full bg-tint p-1 text-sm font-semibold">
          <button type="button" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} className="h-8 w-8 rounded-full hover:bg-surface disabled:opacity-40">−</button>
          <span className="w-12 text-center tabular-nums">{Math.round(zoom * 100)}%</span>
          <button type="button" aria-label="Zoom in" disabled={zoom >= 3} onClick={() => setZoom((z) => Math.min(3, z + 0.25))} className="h-8 w-8 rounded-full hover:bg-surface disabled:opacity-40">+</button>
        </div>
        <button type="button" aria-label="Close drawing" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint">
          <Icon name="close" className="h-5 w-5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="min-h-0 flex-1 overflow-auto bg-tint/60 p-3 sm:p-5">
          {!current && <p className="mb-3 rounded-xl bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-red-700 dark:text-red-300">Rev {rev.rev} is superseded. Build from Rev {d.revisions[0].rev}.</p>}
          {sheet.kind === "pdf" && sheet.url ? (
            <div className="mx-auto h-[70vh] max-w-5xl overflow-hidden rounded-xl border border-line bg-white" style={{ width: `${zoom * 100}%` }}>
              <iframe title={`${d.number} sheet`} src={sheet.url} className="h-full w-full" />
            </div>
          ) : (
            <div style={{ width: `${zoom * 100}%`, maxWidth: zoom <= 1 ? 1100 : undefined }} className="mx-auto">
              <div
                ref={stage}
                className={`relative overflow-hidden rounded-xl border border-line bg-white shadow-sm ${tool === "look" ? "" : "cursor-crosshair touch-none"}`}
                onPointerDown={(e) => {
                  if (tool === "look" || draft || e.button !== 0) return;
                  const p = at(e);
                  if (tool === "pin") return setDraft({ kind: "pin", ...p });
                  drawing$.current = p;
                  (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                  setDraft({ kind: "box", ...p, w: 0, h: 0 });
                }}
                onPointerMove={(e) => {
                  const a = drawing$.current;
                  if (!a || tool !== "box") return;
                  const p = at(e);
                  setDraft({ kind: "box", x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) });
                }}
                onPointerUp={() => {
                  if (!drawing$.current) return;
                  drawing$.current = null;
                  setDraft((x) => (x && (x.w ?? 0) > 0.01 && (x.h ?? 0) > 0.01 ? x : null));
                }}
              >
                <Sheet d={d} rev={rev} file={sheet} />
                {marks.map((m, i) =>
                  m.kind === "box" ? (
                    <button key={m.id} type="button" aria-label={`Mark ${i + 1}: ${m.text}`} onClick={(e) => { e.stopPropagation(); setPicked(m.id); }} onPointerDown={(e) => e.stopPropagation()} className={`absolute rounded-sm border-2 ${picked === m.id ? "border-red-600 bg-red-500/20" : m.done ? "border-green-600/60" : "border-red-500 bg-red-500/10"}`} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, width: `${(m.w ?? 0) * 100}%`, height: `${(m.h ?? 0) * 100}%` }}>
                      <span className="absolute -left-0.5 -top-6 rounded-full bg-red-600 px-2 py-0.5 text-[11px] font-bold text-white">{i + 1}</span>
                    </button>
                  ) : (
                    <button key={m.id} type="button" aria-label={`Mark ${i + 1}: ${m.text}`} onClick={(e) => { e.stopPropagation(); setPicked(m.id); }} onPointerDown={(e) => e.stopPropagation()} className={`absolute flex h-7 w-7 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full rounded-bl-none text-xs font-bold text-white shadow-md ${m.done ? "bg-green-600" : "bg-red-600"} ${picked === m.id ? "ring-4 ring-ink/30" : ""}`} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, rotate: "-45deg" }}>
                      <span style={{ rotate: "45deg" }}>{i + 1}</span>
                    </button>
                  ),
                )}
                {draft && (
                  <span aria-hidden="true" className={draft.kind === "pin" ? "absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-accent shadow" : "absolute border-2 border-dashed border-accent bg-accent/10"} style={draft.kind === "pin" ? { left: `${draft.x * 100}%`, top: `${draft.y * 100}%` } : { left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${(draft.w ?? 0) * 100}%`, height: `${(draft.h ?? 0) * 100}%` }} />
                )}
              </div>
            </div>
          )}
          <p className="mt-3 text-center text-xs text-ink-soft">
            {sheet.kind === "pdf" ? "Marks need a picture of the sheet (PNG or JPG). PDFs can be read here but not marked." : tool === "pin" ? "Press the sheet where the issue is." : tool === "box" ? "Drag a box around the area." : "Choose Pin or Box to mark the sheet."}
          </p>
        </div>

        <aside className="max-h-[45vh] w-full shrink-0 overflow-auto border-t border-line bg-surface lg:max-h-none lg:w-80 lg:border-l lg:border-t-0">
          {draft && <MarkForm d={d} rev={rev} draft={draft} onCancel={() => setDraft(null)} onSave={(m) => { save([...marks, m], "added a mark"); setDraft(null); setTool("look"); setPicked(m.id); }} />}
          <div className="p-4">
            <p className="mb-2 flex items-center justify-between text-sm font-bold">
              Marks <span className="rounded-full bg-tint px-2 py-0.5 text-xs text-ink-soft">{marks.length}</span>
            </p>
            {marks.length === 0 && <p className="rounded-xl bg-bg px-3.5 py-3 text-sm text-ink-soft">Nothing marked on this revision. Choose Pin and press the sheet where something needs raising.</p>}
            <ol className="space-y-2">
              {marks.map((m, i) => (
                <li key={m.id} className={`rounded-xl border p-3 text-sm ${picked === m.id ? "border-ink" : "border-line"}`}>
                  <button type="button" onClick={() => setPicked(m.id)} className="flex w-full items-start gap-2.5 text-left">
                    <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white ${m.done ? "bg-green-600" : "bg-red-600"}`}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block ${m.done ? "text-ink-soft line-through" : "font-semibold"}`}>{m.text}</span>
                      <span className="block text-xs text-ink-soft">{m.by} · {fmtDate(m.on)}</span>
                    </span>
                  </button>
                  <div className="mt-2 flex flex-wrap items-center gap-2 pl-8 text-xs">
                    {m.link && (
                      <Link href={`/dashboard/${m.link.type === "rfi" ? "rfis" : m.link.type === "defect" ? "defects" : "actions"}`} className="inline-flex">
                        <Pill tone="neutral">{m.link.type === "rfi" ? m.link.label : `${m.link.type === "defect" ? "Defect" : "Action"}: ${m.link.label}`}</Pill>
                      </Link>
                    )}
                    <label className="ml-auto flex cursor-pointer items-center gap-1.5 text-ink-soft">
                      <input type="checkbox" checked={!!m.done} onChange={() => save(marks.map((x) => (x.id === m.id ? { ...x, done: !x.done } : x)), m.done ? "reopened a mark" : "resolved a mark")} className="h-3.5 w-3.5 accent-[var(--accent)]" />
                      Resolved
                    </label>
                    <button type="button" aria-label={`Delete mark ${i + 1}`} onClick={() => window.confirm("Delete this mark?") && save(marks.filter((x) => x.id !== m.id), "removed a mark")} className="text-ink-soft hover:text-ink">
                      <Icon name="trash" className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            {current && d.revisions.length > 0 && <p className="mt-3 text-xs text-ink-soft">When you issue a new revision, marks that are not resolved carry over to it.</p>}
          </div>
        </aside>
      </div>
      {compare && <Compare d={d} onClose={() => setCompare(false)} />}
    </div>,
    document.body,
  );
}

/** Turn a mark into a note, or raise an RFI, defect or action from it. */
function MarkForm({ d, rev, draft, onCancel, onSave }: { d: Drawing; rev: DrawingRev; draft: Draft; onCancel: () => void; onSave: (m: Markup) => void }) {
  const s = useScope();
  const [type, setType] = useState<(typeof TYPES)[number]>("Note");
  const [text, setText] = useState("");
  const [who, setWho] = useState("");
  const [due, setDue] = useState(addDays(7));
  const [error, setError] = useState("");
  const ref = `Marked on ${d.number} Rev ${rev.rev}`;

  const submit = () => {
    if (!text.trim()) return setError("Say what needs attention.");
    if (type !== "Note" && !who.trim()) return setError(type === "RFI" ? "Say who the RFI is directed to." : type === "Defect" ? "Say who is responsible." : "Say who owns the action.");
    const base: Markup = { id: `mk-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`, kind: draft.kind, x: draft.x, y: draft.y, w: draft.w, h: draft.h, text: text.trim(), by: me.name, on: todayISO() };
    if (type === "RFI") {
      const n = s.rfis.filter((r) => r.projectId === d.projectId).length + 1;
      const number = `RFI-${String(n + 10).padStart(3, "0")}`;
      s.add("rfis", { projectId: d.projectId, number, subject: text.trim(), question: `${text.trim()}\n\n${ref}.`, raisedBy: me.name, to: who.trim(), due, status: "Open", answer: "", raisedOn: todayISO(), files: [] }, { area: "RFIs", projectId: d.projectId, act: `raised an RFI from drawing ${d.number}: ${text.trim()}`, to: "Open" });
      return onSave({ ...base, link: { type: "rfi", label: number } });
    }
    if (type === "Defect") {
      s.add("defects", { projectId: d.projectId, title: text.trim(), description: `${ref}.`, location: "", priority: "Medium", assignee: who.trim(), due, raised: todayISO(), raisedBy: me.name, status: "Open", files: [] }, { area: "Defects", projectId: d.projectId, act: `logged a defect from drawing ${d.number}: ${text.trim()}`, to: "Open" });
      return onSave({ ...base, link: { type: "defect", label: text.trim() } });
    }
    if (type === "Action") {
      s.addAction({ projectId: d.projectId, title: text.trim(), source: "Manual", sourceLabel: `Drawing ${d.number}`, owner: who.trim(), due });
      return onSave({ ...base, link: { type: "action", label: text.trim() } });
    }
    onSave(base);
  };

  return (
    <div className="space-y-3 border-b border-line bg-bg p-4">
      <p className="text-sm font-bold">New mark</p>
      <div role="group" aria-label="What is it" className="flex flex-wrap gap-1.5">
        {TYPES.map((x) => (
          <button key={x} type="button" aria-pressed={type === x} onClick={() => setType(x)} className={`rounded-full px-3 py-1.5 text-sm font-semibold ${type === x ? "bg-ink text-surface" : "bg-tint text-ink-soft hover:text-ink"}`}>
            {x}
          </button>
        ))}
      </div>
      <Field label={type === "RFI" ? "Question" : "What needs attention"}>
        <textarea autoFocus rows={3} className={field} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      {type !== "Note" && (
        <div className="grid grid-cols-2 gap-3">
          <Field label={type === "RFI" ? "Directed to" : type === "Defect" ? "Responsible" : "Owner"}>
            <input className={field} value={who} onChange={(e) => setWho(e.target.value)} />
          </Field>
          <Field label="Due">
            <input type="date" className={field} value={due} onChange={(e) => setDue(e.target.value)} />
          </Field>
        </div>
      )}
      {type !== "Note" && <p className="text-xs text-ink-soft">This also raises it as {type === "RFI" ? "an RFI" : type === "Defect" ? "a defect" : "an action"} for the project, with this drawing named in it.</p>}
      {error && <p role="alert" className="text-sm font-semibold text-red-600">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className={btnLight} onClick={onCancel}>Cancel</button>
        <button type="button" className={btnDark} onClick={submit}>Add mark</button>
      </div>
    </div>
  );
}

/** Two revisions of one sheet, side by side or laid over each other. */
function Compare({ d, onClose }: { d: Drawing; onClose: () => void }) {
  const [a, setA] = useState(Math.min(1, d.revisions.length - 1));
  const [b, setB] = useState(0);
  const [mode, setMode] = useState<"Side by side" | "Overlay">("Side by side");
  const [fade, setFade] = useState(50);
  const ra = d.revisions[a];
  const rb = d.revisions[b];
  const fa = useSheet(ra.file);
  const fb = useSheet(rb.file);
  const pictures = fa.kind === "image" && fb.kind === "image";
  // the notes of every revision issued after the older one, up to the newer one
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const changes = d.revisions.slice(lo, hi);
  const older = d.revisions[hi];
  const newer = d.revisions[lo];

  return (
    <div role="dialog" aria-modal="true" aria-label="Compare revisions" className="absolute inset-0 z-10 flex flex-col bg-bg">
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-surface px-3 py-2.5 sm:px-5">
        <p className="font-bold">Compare</p>
        <div className="w-36"><Select aria-label="Earlier revision" value={String(a)} onChange={(e) => setA(Number(e.target.value))} className={field}>{d.revisions.map((r, i) => <option key={r.rev + r.date} value={i}>{`Rev ${r.rev}`}</option>)}</Select></div>
        <span className="text-sm text-ink-soft">with</span>
        <div className="w-36"><Select aria-label="Later revision" value={String(b)} onChange={(e) => setB(Number(e.target.value))} className={field}>{d.revisions.map((r, i) => <option key={r.rev + r.date} value={i}>{`Rev ${r.rev}`}</option>)}</Select></div>
        {pictures && (
          <div role="group" aria-label="Mode" className="flex rounded-full bg-tint p-1">
            {(["Side by side", "Overlay"] as const).map((m) => (
              <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`rounded-full px-3.5 py-1.5 text-sm font-semibold ${mode === m ? "bg-surface text-ink shadow-sm" : "text-ink-soft hover:text-ink"}`}>{m}</button>
            ))}
          </div>
        )}
        <button type="button" aria-label="Close compare" onClick={onClose} className="ml-auto flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint"><Icon name="close" className="h-5 w-5" /></button>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3 sm:p-5">
        <ul className="mb-4 space-y-1.5 rounded-xl border border-line bg-surface p-3.5 text-sm">
          <li className="text-xs font-semibold uppercase tracking-wide text-ink-soft">What changed from Rev {older.rev} to Rev {newer.rev}</li>
          {changes.map((r) => (
            <li key={r.rev + r.date}><b className="font-mono">Rev {r.rev}</b> <span className="text-ink-soft">({fmtDate(r.date)})</span> {r.note}</li>
          ))}
          {a === b && <li className="text-ink-soft">Choose two different revisions.</li>}
        </ul>
        {!pictures ? (
          <p className="rounded-xl bg-tint/70 px-4 py-4 text-sm text-ink-soft">To see the sheets laid over each other, both revisions need a picture (PNG or JPG). Add one when you issue a revision. The notes above are always kept.</p>
        ) : mode === "Side by side" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {[[ra, fa], [rb, fb]].map(([r, f]) => (
              <figure key={(r as DrawingRev).rev}>
                <figcaption className="mb-1.5 text-sm font-semibold">Rev {(r as DrawingRev).rev} <span className="font-normal text-ink-soft">{fmtDate((r as DrawingRev).date)}</span></figcaption>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={(f as { url: string }).url} alt={`Revision ${(r as DrawingRev).rev}`} className="w-full rounded-xl border border-line bg-white" />
              </figure>
            ))}
          </div>
        ) : (
          <div>
            <label className="mb-3 flex items-center gap-3 text-sm">
              <span className="w-28 font-semibold">Rev {ra.rev}</span>
              <input type="range" min={0} max={100} value={fade} onChange={(e) => setFade(Number(e.target.value))} aria-label="Fade between the two revisions" className="flex-1 accent-[var(--ink)]" />
              <span className="w-28 text-right font-semibold">Rev {rb.rev}</span>
            </label>
            <div className="relative mx-auto max-w-5xl overflow-hidden rounded-xl border border-line bg-white">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fa.url!} alt={`Revision ${ra.rev}`} className="block w-full" />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={fb.url!} alt={`Revision ${rb.rev}`} className="absolute inset-0 h-full w-full" style={{ opacity: fade / 100 }} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
