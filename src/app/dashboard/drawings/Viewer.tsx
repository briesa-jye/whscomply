"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/Icons";
import { useScope } from "@/components/app/DemoStore";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Field, field, Pill } from "@/components/app/ui";
import { addDays, me, type Drawing, type DrawingRev, type Markup } from "@/lib/data";
import { getFile, type Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";
import { GeneratedSheet, SHEET_H, SHEET_W, UNITS_PER_M } from "./sheets";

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
          // never frame something that is not what the record says it is
          if (file.mime === "application/pdf" && b.type !== "application/pdf") return;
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

const newId = () => `mk-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const COLORS = ["#d6322b", "#1f6fb2", "#2f8a4f", "#c98a00", "#161616"];

/** the sheet itself: the stored picture, or a drawn sheet in the style of its discipline */
function SheetFace({ d, rev, file, project }: { d: Drawing; rev: DrawingRev; file: { url: string | null; kind: Kind }; project: string }) {
  if (file.kind === "image" && file.url)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={file.url} alt={`${d.number} revision ${rev.rev}`} draggable={false} className="pointer-events-none block h-auto w-full select-none" />;
  return (
    <div style={{ aspectRatio: `${SHEET_W} / ${SHEET_H}` }} className="pointer-events-none select-none">
      <GeneratedSheet d={d} rev={rev} project={project} />
    </div>
  );
}

type Tool = "look" | "pin" | "box" | "arrow" | "pen" | "text" | "measure" | "scale";
type Draft = { kind: "pin" | "box"; x: number; y: number; w?: number; h?: number; color?: string };
const TYPES = ["Note", "RFI", "Defect", "Action"] as const;

const TOOLS: { id: Tool; label: string; hint: string; path: string }[] = [
  { id: "look", label: "Pan", hint: "Drag the sheet to move around it. Ctrl and scroll to zoom.", path: "M8 13V5a1.5 1.5 0 013 0v6m0-6.5a1.5 1.5 0 013 0V11m0-4.5a1.5 1.5 0 013 0V12m0-3.5a1.5 1.5 0 013 0V15a6 6 0 01-6 6h-1.5a6 6 0 01-5-2.7L4 14.5a1.6 1.6 0 012.4-2L8 14" },
  { id: "pin", label: "Pin", hint: "Press the sheet where the issue is.", path: "M12 21s-6-5.6-6-10a6 6 0 1112 0c0 4.4-6 10-6 10zm0-8a2 2 0 100-4 2 2 0 000 4z" },
  { id: "box", label: "Box", hint: "Drag a box around the area.", path: "M4 6h16v12H4z" },
  { id: "arrow", label: "Arrow", hint: "Drag from the tail to the point.", path: "M5 19L19 5m0 0h-8m8 0v8" },
  { id: "pen", label: "Pen", hint: "Draw freehand.", path: "M4 20l4-1 11-11a2.1 2.1 0 00-3-3L5 16l-1 4z" },
  { id: "text", label: "Text", hint: "Press the sheet, then type a label.", path: "M5 6V4h14v2M12 4v16m-3 0h6" },
  { id: "measure", label: "Measure", hint: "Drag between two points to read the distance.", path: "M3 15L15 3l6 6L9 21zm4-4l2 2m1-5l2 2m-7 1l2 2" },
];

export function Viewer({ drawing, onClose }: { drawing: Drawing; onClose: () => void }) {
  const s = useScope();
  const d = s.drawings.find((x) => x.id === drawing.id) ?? drawing;
  const project = s.projects.find((p) => p.id === d.projectId)?.name ?? "";
  const [revIdx, setRevIdx] = useState(0);
  const rev = d.revisions[Math.min(revIdx, d.revisions.length - 1)];
  const current = revIdx === 0;
  const sheet = useSheet(rev.file);
  const [tool, setTool] = useState<Tool>("look");
  const [color, setColor] = useState(COLORS[0]);
  const [zoom, setZoom] = useState(1);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [live, setLive] = useState<Markup | null>(null);
  const [typing, setTyping] = useState<{ x: number; y: number; v: string } | null>(null);
  const [calibrate, setCalibrate] = useState<{ len: number; v: string } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [compare, setCompare] = useState(false);
  const [size, setSize] = useState({ w: 1, h: 1 });
  const scroller = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; y: number; sl: number; st: number } | null>(null);
  const marks = rev.markups ?? [];
  const canMark = sheet.kind !== "pdf";
  const generated = sheet.kind === "none";
  // metres: a generated sheet has a known scale; a picture needs one set
  const scale = rev.scale ?? (generated ? UNITS_PER_M / SHEET_W : undefined);
  const active = TOOLS.find((x) => x.id === tool);

  useLayoutEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 }));
    ro.observe(el);
    setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 });
    return () => ro.disconnect();
  }, [sheet.kind, zoom, revIdx]);

  // zoom with Ctrl or Command and the wheel, or a pinch on a trackpad
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      setZoom((z) => Math.min(4, Math.max(0.5, Math.round((z - e.deltaY * 0.004) * 100) / 100)));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (typing) setTyping(null);
      else if (calibrate) setCalibrate(null);
      else if (draft) setDraft(null);
      else if (tool !== "look") setTool("look");
      else onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, draft, tool, typing, calibrate]);

  const patchRev = (patch: Partial<DrawingRev>, act: string, to: string) => {
    const revisions = d.revisions.map((r, i) => (i === revIdx ? { ...r, ...patch } : r));
    s.patch("drawings", d.id, { revisions }, { area: "Drawings", projectId: d.projectId, act: `${act} on ${d.number} revision ${rev.rev}`, to });
  };
  const save = (markups: Markup[], act: string) => patchRev({ markups }, act, `${markups.length} marks`);
  const add = (m: Omit<Markup, "id" | "by" | "on">, act = "added a mark") => {
    const mark: Markup = { ...m, id: newId(), by: me.name, on: todayISO() };
    save([...marks, mark], act);
    setPicked(mark.id);
    return mark;
  };

  const at = (e: { clientX: number; clientY: number }) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)) };
  };
  /** the length of a line on the sheet in metres, if the scale is known */
  const metres = (m: { x: number; y: number; x2?: number; y2?: number }) => {
    if (!scale) return null;
    const dx = (m.x2 ?? m.x) - m.x;
    const dy = ((m.y2 ?? m.y) - m.y) * (size.h / size.w);
    return Math.hypot(dx, dy) / scale;
  };
  const fmtM = (v: number) => (v >= 100 ? `${v.toFixed(0)} m` : v >= 10 ? `${v.toFixed(1)} m` : `${v.toFixed(2)} m`);

  const down = (e: React.PointerEvent) => {
    if (e.button !== 0 || draft || typing || calibrate) return;
    const p = at(e);
    if (tool === "look") {
      const sc = scroller.current!;
      grab.current = { x: e.clientX, y: e.clientY, sl: sc.scrollLeft, st: sc.scrollTop };
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
      return;
    }
    if (!canMark) return;
    if (tool === "pin") return setDraft({ kind: "pin", ...p, color });
    if (tool === "text") return setTyping({ ...p, v: "" });
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const base = { id: "live", by: me.name, on: todayISO(), text: "", color, ...p };
    if (tool === "box") setLive({ ...base, kind: "box", w: 0, h: 0 });
    if (tool === "arrow") setLive({ ...base, kind: "arrow", x2: p.x, y2: p.y });
    if (tool === "measure" || tool === "scale") setLive({ ...base, kind: "measure", x2: p.x, y2: p.y });
    if (tool === "pen") setLive({ ...base, kind: "pen", pts: [p.x, p.y] });
  };
  const move = (e: React.PointerEvent) => {
    if (grab.current) {
      const sc = scroller.current!;
      sc.scrollLeft = grab.current.sl - (e.clientX - grab.current.x);
      sc.scrollTop = grab.current.st - (e.clientY - grab.current.y);
      return;
    }
    if (!live) return;
    const p = at(e);
    if (live.kind === "box") setLive({ ...live, x: Math.min(live.x, p.x), y: Math.min(live.y, p.y), w: Math.abs(p.x - (live.x + (live.w ?? 0) * 0)), h: 0 });
  };
  // a box is drawn from where it started, so keep the start point apart from the live corner
  const start = useRef({ x: 0, y: 0 });
  const downBox = (e: React.PointerEvent) => {
    start.current = at(e);
    down(e);
  };
  const moveAll = (e: React.PointerEvent) => {
    if (grab.current) return move(e);
    if (!live) return;
    const p = at(e);
    const a = start.current;
    if (live.kind === "box") setLive({ ...live, x: Math.min(a.x, p.x), y: Math.min(a.y, p.y), w: Math.abs(p.x - a.x), h: Math.abs(p.y - a.y) });
    else if (live.kind === "arrow" || live.kind === "measure") setLive({ ...live, x2: p.x, y2: p.y });
    else if (live.kind === "pen") {
      const pts = live.pts ?? [];
      const lx = pts[pts.length - 2];
      const ly = pts[pts.length - 1];
      if (Math.hypot(p.x - lx, (p.y - ly) * (size.h / size.w)) > 0.002) setLive({ ...live, pts: [...pts, Math.round(p.x * 10000) / 10000, Math.round(p.y * 10000) / 10000] });
    }
  };
  const up = () => {
    if (grab.current) {
      grab.current = null;
      return;
    }
    const m = live;
    setLive(null);
    if (!m) return;
    const len = Math.hypot(((m.x2 ?? m.x) - m.x) * size.w, ((m.y2 ?? m.y) - m.y) * size.h);
    if (m.kind === "box") return (m.w ?? 0) > 0.01 && (m.h ?? 0) > 0.01 ? setDraft({ kind: "box", x: m.x, y: m.y, w: m.w, h: m.h, color }) : undefined;
    if (m.kind === "pen") return (m.pts?.length ?? 0) >= 6 ? void add({ kind: "pen", x: m.x, y: m.y, pts: m.pts, color, text: "Sketch" }, "drew a sketch") : undefined;
    if (len < 8) return;
    if (m.kind === "arrow") return void add({ kind: "arrow", x: m.x, y: m.y, x2: m.x2, y2: m.y2, color, text: "Arrow" }, "added an arrow");
    if (tool === "scale") return setCalibrate({ len: Math.hypot(m.x2! - m.x, (m.y2! - m.y) * (size.h / size.w)), v: "" });
    if (m.kind === "measure") {
      const v = metres(m);
      add({ kind: "measure", x: m.x, y: m.y, x2: m.x2, y2: m.y2, color, text: v === null ? "Set the scale to read this" : fmtM(v) }, "measured a distance");
    }
  };

  const fit = () => {
    setZoom(1);
    scroller.current?.scrollTo({ left: 0, top: 0 });
  };
  const px = (v: number, of: number) => v * of;
  const arrowHead = (m: Markup) => {
    const x1 = px(m.x, size.w), y1 = px(m.y, size.h), x2 = px(m.x2 ?? m.x, size.w), y2 = px(m.y2 ?? m.y, size.h);
    const a = Math.atan2(y2 - y1, x2 - x1);
    const L = 14;
    return `M${x2},${y2} L${x2 - L * Math.cos(a - 0.45)},${y2 - L * Math.sin(a - 0.45)} L${x2 - L * Math.cos(a + 0.45)},${y2 - L * Math.sin(a + 0.45)} Z`;
  };

  const shape = (m: Markup, i: number, isLive = false) => {
    const c = m.color ?? COLORS[0];
    const sel = picked === m.id;
    const click = isLive ? undefined : (e: React.PointerEvent) => { e.stopPropagation(); setPicked(m.id); };
    const halo = sel ? <g /> : null;
    void halo;
    const common = { onPointerDown: click, style: { cursor: isLive ? undefined : "pointer", pointerEvents: isLive ? ("none" as const) : ("auto" as const) } };
    const tag = (x: number, y: number) => (
      <g pointerEvents="none"><circle cx={x} cy={y} r="9" fill={m.done ? "#2f8a4f" : c} /><text x={x} y={y + 3.5} textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{i + 1}</text></g>
    );
    if (m.kind === "box")
      return (
        <g key={m.id} {...common}>
          {sel && <rect x={px(m.x, size.w) - 4} y={px(m.y, size.h) - 4} width={px(m.w ?? 0, size.w) + 8} height={px(m.h ?? 0, size.h) + 8} fill="none" stroke={c} strokeOpacity="0.35" strokeWidth="6" rx="4" />}
          <rect x={px(m.x, size.w)} y={px(m.y, size.h)} width={px(m.w ?? 0, size.w)} height={px(m.h ?? 0, size.h)} fill={c} fillOpacity="0.1" stroke={c} strokeWidth="2" strokeDasharray={m.done ? "6 4" : undefined} rx="2" />
          {!isLive && tag(px(m.x, size.w), px(m.y, size.h))}
        </g>
      );
    if (m.kind === "arrow")
      return (
        <g key={m.id} {...common}>
          <line x1={px(m.x, size.w)} y1={px(m.y, size.h)} x2={px(m.x2 ?? m.x, size.w)} y2={px(m.y2 ?? m.y, size.h)} stroke="transparent" strokeWidth="14" />
          {sel && <line x1={px(m.x, size.w)} y1={px(m.y, size.h)} x2={px(m.x2 ?? m.x, size.w)} y2={px(m.y2 ?? m.y, size.h)} stroke={c} strokeOpacity="0.3" strokeWidth="9" strokeLinecap="round" />}
          <line x1={px(m.x, size.w)} y1={px(m.y, size.h)} x2={px(m.x2 ?? m.x, size.w)} y2={px(m.y2 ?? m.y, size.h)} stroke={c} strokeWidth="2.5" strokeLinecap="round" />
          <path d={arrowHead(m)} fill={c} />
          {!isLive && tag(px(m.x, size.w), px(m.y, size.h))}
        </g>
      );
    if (m.kind === "pen") {
      const pts = m.pts ?? [];
      const dd = pts.reduce((acc, v, k) => acc + (k % 2 === 0 ? `${k === 0 ? "M" : "L"}${v * size.w},` : `${v * size.h} `), "");
      return (
        <g key={m.id} {...common}>
          <path d={dd} fill="none" stroke="transparent" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" />
          {sel && <path d={dd} fill="none" stroke={c} strokeOpacity="0.3" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" />}
          <path d={dd} fill="none" stroke={c} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          {!isLive && tag(px(m.x, size.w), px(m.y, size.h))}
        </g>
      );
    }
    if (m.kind === "text")
      return (
        <g key={m.id} {...common}>
          <text x={px(m.x, size.w)} y={px(m.y, size.h)} fontSize="15" fontWeight="700" fill={c} stroke="#fff" strokeWidth="4" paintOrder="stroke" style={{ userSelect: "none" }}>{m.text}</text>
          {sel && <rect x={px(m.x, size.w) - 4} y={px(m.y, size.h) - 17} width={m.text.length * 8.6 + 8} height="22" fill="none" stroke={c} strokeOpacity="0.5" strokeDasharray="4 3" rx="3" />}
        </g>
      );
    if (m.kind === "measure") {
      const x1 = px(m.x, size.w), y1 = px(m.y, size.h), x2 = px(m.x2 ?? m.x, size.w), y2 = px(m.y2 ?? m.y, size.h);
      const v = metres(m);
      const label = isLive ? (tool === "scale" ? "" : v === null ? "Set the scale" : fmtM(v)) : m.text;
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
      const a = Math.atan2(y2 - y1, x2 - x1);
      const nx = -Math.sin(a) * 6, ny = Math.cos(a) * 6;
      return (
        <g key={m.id} {...common}>
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth="14" />
          {sel && <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeOpacity="0.3" strokeWidth="9" strokeLinecap="round" />}
          <line x1={x1} y1={y1} x2={x2} y2={y2} stroke={c} strokeWidth="1.8" />
          <line x1={x1 - nx} y1={y1 - ny} x2={x1 + nx} y2={y1 + ny} stroke={c} strokeWidth="2" />
          <line x1={x2 - nx} y1={y2 - ny} x2={x2 + nx} y2={y2 + ny} stroke={c} strokeWidth="2" />
          {label && (
            <g>
              <rect x={mx - label.length * 3.6 - 6} y={my - 20} width={label.length * 7.2 + 12} height="18" rx="9" fill={c} />
              <text x={mx} y={my - 7.5} textAnchor="middle" fontSize="11" fontWeight="700" fill="#fff">{label}</text>
            </g>
          )}
        </g>
      );
    }
    return null;
  };

  const flat = marks.filter((m) => m.kind !== "pin");

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`${d.number} ${d.title}`} className="fixed inset-0 z-[70] flex flex-col bg-bg">
      <div className="flex flex-wrap items-center gap-2 border-b border-line bg-surface px-3 py-2.5 sm:px-5">
        <div className="min-w-0 flex-1 basis-40">
          <p className="truncate font-mono text-sm font-semibold">{d.number}</p>
          <p className="truncate text-xs text-ink-soft">{d.title}</p>
        </div>
        <div className="w-40">
          <Select aria-label="Revision" value={String(revIdx)} onChange={(e) => { setRevIdx(Number(e.target.value)); setDraft(null); setPicked(null); }} className={field}>
            {d.revisions.map((r, i) => (
              <option key={r.rev + r.date} value={i}>{`Rev ${r.rev}${i === 0 ? " (current)" : ""}`}</option>
            ))}
          </Select>
        </div>
        {d.revisions.length > 1 && <button type="button" onClick={() => setCompare(true)} className={btnLight}>Compare</button>}
        <div role="group" aria-label="Zoom" className="flex items-center rounded-full bg-tint p-1 text-sm font-semibold">
          <button type="button" aria-label="Zoom out" disabled={zoom <= 0.5} onClick={() => setZoom((z) => Math.max(0.5, Math.round((z - 0.25) * 100) / 100))} className="h-8 w-8 rounded-full hover:bg-surface disabled:opacity-40">−</button>
          <button type="button" onClick={fit} className="w-14 rounded-full text-center tabular-nums hover:bg-surface" title="Fit to the screen">{Math.round(zoom * 100)}%</button>
          <button type="button" aria-label="Zoom in" disabled={zoom >= 4} onClick={() => setZoom((z) => Math.min(4, Math.round((z + 0.25) * 100) / 100))} className="h-8 w-8 rounded-full hover:bg-surface disabled:opacity-40">+</button>
        </div>
        <button type="button" aria-label="Close drawing" onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-tint"><Icon name="close" className="h-5 w-5" /></button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <div className="relative min-h-0 flex-1">
          {/* tools */}
          <div role="toolbar" aria-label="Markup tools" className="absolute left-1/2 top-3 z-20 flex max-w-[calc(100%-1.5rem)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-2xl border border-line bg-surface/95 p-1.5 shadow-lg backdrop-blur">
            {TOOLS.map((t) => (
              <button key={t.id} type="button" aria-pressed={tool === t.id} title={t.label} disabled={t.id !== "look" && !canMark} onClick={() => { setTool(t.id); setDraft(null); setTyping(null); }} className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-40 ${tool === t.id ? "bg-ink text-surface" : "text-ink-soft hover:bg-tint hover:text-ink"}`}>
                <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={t.path} /></svg>
                {t.label}
              </button>
            ))}
            <span className="mx-1 h-8 w-px shrink-0 bg-line" />
            <div role="group" aria-label="Colour" className="flex shrink-0 items-center gap-1.5 px-1">
              {COLORS.map((c) => (
                <button key={c} type="button" aria-label={`Colour ${c}`} aria-pressed={color === c} onClick={() => setColor(c)} className={`h-6 w-6 rounded-full border-2 ${color === c ? "border-ink" : "border-surface"} shadow-sm`} style={{ background: c }} />
              ))}
            </div>
            <span className="mx-1 h-8 w-px shrink-0 bg-line" />
            <button type="button" title="Take off the last mark" disabled={!marks.length || !canMark} onClick={() => save(marks.slice(0, -1), "undid a mark")} className="flex shrink-0 flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold text-ink-soft hover:bg-tint hover:text-ink disabled:opacity-40">
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3" /></svg>
              Undo
            </button>
            <button type="button" aria-pressed={tool === "scale"} title="Set the scale from a length you know" disabled={!canMark} onClick={() => { setTool("scale"); setDraft(null); }} className={`flex shrink-0 flex-col items-center gap-0.5 rounded-xl px-2.5 py-1.5 text-[11px] font-semibold disabled:opacity-40 ${tool === "scale" ? "bg-ink text-surface" : "text-ink-soft hover:bg-tint hover:text-ink"}`}>
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 8h18v8H3zM7 8v4m4-4v3m4-3v4m4-4v3" /></svg>
              Scale
            </button>
          </div>

          <div ref={scroller} className="h-full overflow-auto bg-[radial-gradient(circle_at_1px_1px,var(--line)_1px,transparent_0)] bg-[length:20px_20px] bg-tint/60 px-3 pb-10 pt-24 sm:px-8">
            {!current && <p className="mx-auto mb-3 max-w-5xl rounded-xl bg-red-500/10 px-3.5 py-2.5 text-sm font-semibold text-red-700 dark:text-red-300">Rev {rev.rev} is superseded. Build from Rev {d.revisions[0].rev}.</p>}
            {sheet.kind === "pdf" && sheet.url ? (
              <div className="mx-auto h-[70vh] max-w-5xl overflow-hidden rounded-xl border border-line bg-white shadow-xl" style={{ width: `${zoom * 100}%` }}>
                <iframe title={`${d.number} sheet`} src={sheet.url} className="h-full w-full" />
              </div>
            ) : (
              <div style={{ width: `${zoom * 100}%`, maxWidth: zoom <= 1 ? 1200 : undefined }} className="mx-auto">
                <div
                  ref={stage}
                  className={`relative select-none overflow-hidden rounded-lg bg-white shadow-[0_20px_60px_-20px_rgba(0,0,0,0.45)] ring-1 ring-black/10 ${tool === "look" ? "cursor-grab active:cursor-grabbing" : "cursor-crosshair"} touch-pan-y`}
                  style={{ touchAction: tool === "look" ? "pan-x pan-y" : "none" }}
                  onPointerDown={downBox}
                  onPointerMove={moveAll}
                  onPointerUp={up}
                  onPointerCancel={() => { grab.current = null; setLive(null); }}
                  onDragStart={(e) => e.preventDefault()}
                >
                  <SheetFace d={d} rev={rev} file={sheet} project={project} />
                  <svg className="absolute inset-0 z-[1]" width={size.w} height={size.h} style={{ pointerEvents: "none" }}>
                    {flat.map((m) => shape(m, marks.indexOf(m)))}
                    {live && shape(live, marks.length, true)}
                    {draft && draft.kind === "box" && <rect x={draft.x * size.w} y={draft.y * size.h} width={(draft.w ?? 0) * size.w} height={(draft.h ?? 0) * size.h} fill={draft.color} fillOpacity="0.1" stroke={draft.color} strokeWidth="2" strokeDasharray="6 4" />}
                  </svg>
                  {marks.map((m, i) =>
                    m.kind === "pin" ? (
                      <button key={m.id} type="button" aria-label={`Mark ${i + 1}: ${m.text}`} onClick={(e) => { e.stopPropagation(); setPicked(m.id); }} onPointerDown={(e) => e.stopPropagation()} className={`absolute z-[2] flex h-8 w-8 -translate-x-1/2 -translate-y-full items-center justify-center rounded-full rounded-bl-none text-xs font-bold text-white shadow-lg transition-transform hover:scale-110 ${picked === m.id ? "ring-4 ring-ink/30" : ""}`} style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%`, rotate: "-45deg", background: m.done ? "#2f8a4f" : (m.color ?? COLORS[0]) }}>
                        <span style={{ rotate: "45deg" }}>{i + 1}</span>
                      </button>
                    ) : null,
                  )}
                  {draft?.kind === "pin" && <span aria-hidden="true" className="absolute z-[2] h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, background: draft.color }} />}
                  {typing && (
                    <input
                      autoFocus
                      value={typing.v}
                      onChange={(e) => setTyping({ ...typing, v: e.target.value })}
                      onPointerDown={(e) => e.stopPropagation()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && typing.v.trim()) {
                          add({ kind: "text", x: typing.x, y: typing.y, color, text: typing.v.trim() }, "added a label");
                          setTyping(null);
                        }
                        if (e.key === "Escape") setTyping(null);
                      }}
                      onBlur={() => setTyping(null)}
                      placeholder="Type, then Enter"
                      className="absolute z-[3] w-44 rounded-lg border border-ink bg-white px-2 py-1 text-sm text-neutral-900 shadow-lg outline-none"
                      style={{ left: `${typing.x * 100}%`, top: `${typing.y * 100}%`, transform: "translateY(-100%)" }}
                    />
                  )}
                </div>
              </div>
            )}
            <p className="mt-4 text-center text-xs text-ink-soft">
              {sheet.kind === "pdf" ? "Marks need a picture of the sheet (PNG or JPG). PDFs can be read here but not marked." : tool === "scale" ? "Drag along a length you know, then say how long it is." : active?.hint}
              {scale ? " Measurements read in metres." : tool === "measure" ? " Set the scale first to read metres." : ""}
            </p>
          </div>

          {calibrate && (
            <div role="dialog" aria-label="Set the scale" className="absolute left-1/2 top-24 z-30 w-72 -translate-x-1/2 space-y-3 rounded-2xl border border-line bg-surface p-4 shadow-2xl">
              <p className="text-sm font-bold">How long is that line?</p>
              <Field label="Length in metres"><input autoFocus type="number" step="0.01" className={field} value={calibrate.v} onChange={(e) => setCalibrate({ ...calibrate, v: e.target.value })} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.form?.requestSubmit?.(); }} /></Field>
              <div className="flex justify-end gap-2">
                <button type="button" className={btnLight} onClick={() => setCalibrate(null)}>Cancel</button>
                <button type="button" className={btnDark} disabled={!(Number(calibrate.v) > 0)} onClick={() => { patchRev({ scale: calibrate.len / Number(calibrate.v) }, "set the scale", `${calibrate.v} m line`); setCalibrate(null); setTool("measure"); }}>Set scale</button>
              </div>
            </div>
          )}
        </div>

        <aside className="max-h-[45vh] w-full shrink-0 overflow-auto border-t border-line bg-surface lg:max-h-none lg:w-80 lg:border-l lg:border-t-0">
          {draft && <MarkForm d={d} rev={rev} draft={draft} onCancel={() => setDraft(null)} onSave={(m) => { save([...marks, m], "added a mark"); setDraft(null); setTool("look"); setPicked(m.id); }} />}
          <div className="p-4">
            <p className="mb-2 flex items-center justify-between text-sm font-bold">
              Marks <span className="rounded-full bg-tint px-2 py-0.5 text-xs text-ink-soft">{marks.length}</span>
            </p>
            {marks.length === 0 && <p className="rounded-xl bg-bg px-3.5 py-3 text-sm text-ink-soft">Nothing marked on this revision. Use the tools above the sheet to pin, box, draw, label or measure.</p>}
            <ol className="space-y-2">
              {marks.map((m, i) => (
                <li key={m.id} className={`rounded-xl border p-3 text-sm ${picked === m.id ? "border-ink" : "border-line"}`}>
                  <button type="button" onClick={() => setPicked(m.id)} className="flex w-full items-start gap-2.5 text-left">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white" style={{ background: m.done ? "#2f8a4f" : (m.color ?? COLORS[0]) }}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className={`block ${m.done ? "text-ink-soft line-through" : "font-semibold"}`}>{m.text}</span>
                      <span className="block text-xs text-ink-soft">{m.kind === "pin" ? "Pin" : m.kind === "box" ? "Box" : m.kind === "arrow" ? "Arrow" : m.kind === "pen" ? "Sketch" : m.kind === "text" ? "Label" : "Measurement"} · {m.by} · {fmtDate(m.on)}</span>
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
            {current && <p className="mt-3 text-xs text-ink-soft">When you issue a new revision, marks that are not resolved carry over to it.</p>}
          </div>
        </aside>
      </div>
      {compare && <Compare d={d} project={project} onClose={() => setCompare(false)} />}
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
    const base: Markup = { id: newId(), kind: draft.kind, x: draft.x, y: draft.y, w: draft.w, h: draft.h, color: draft.color, text: text.trim(), by: me.name, on: todayISO() };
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
function Compare({ d, project, onClose }: { d: Drawing; project: string; onClose: () => void }) {
  const [a, setA] = useState(Math.min(1, d.revisions.length - 1));
  const [b, setB] = useState(0);
  const [mode, setMode] = useState<"Side by side" | "Overlay">("Side by side");
  const [fade, setFade] = useState(50);
  const ra = d.revisions[a];
  const rb = d.revisions[b];
  const fa = useSheet(ra.file);
  const fb = useSheet(rb.file);
  const pictures = fa.kind !== "pdf" && fb.kind !== "pdf";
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
          <p className="rounded-xl bg-tint/70 px-4 py-4 text-sm text-ink-soft">A PDF cannot be laid over another sheet. Add a picture (PNG or JPG) of the sheet when you issue a revision. The notes above are always kept.</p>
        ) : mode === "Side by side" ? (
          <div className="grid gap-4 lg:grid-cols-2">
            {[[ra, fa], [rb, fb]].map(([r, f]) => (
              <figure key={(r as DrawingRev).rev}>
                <figcaption className="mb-1.5 text-sm font-semibold">Rev {(r as DrawingRev).rev} <span className="font-normal text-ink-soft">{fmtDate((r as DrawingRev).date)}</span></figcaption>
                <div className="overflow-hidden rounded-xl border border-line bg-white shadow-lg">
                  <SheetFace d={d} rev={r as DrawingRev} file={f as { url: string | null; kind: Kind }} project={project} />
                </div>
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
            <div className="relative mx-auto max-w-5xl overflow-hidden rounded-xl border border-line bg-white shadow-lg">
              <SheetFace d={d} rev={ra} file={fa} project={project} />
              <div className="absolute inset-0 mix-blend-multiply" style={{ opacity: fade / 100 }}>
                <SheetFace d={d} rev={rb} file={fb} project={project} />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
