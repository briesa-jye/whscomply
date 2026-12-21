"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { btnDark, btnLight, Card, CardHead, field, Pill } from "@/components/app/ui";
import { prepareImage, saveAttachment, type Attachment } from "@/lib/files";
import { newId, type Slide } from "@/lib/induction";
import { readPptx, type PptxDeck } from "@/lib/pptx";

export type Imported = { title: string; slides: Slide[]; original?: Attachment; mode: "replace" | "add" };

type Row = { keep: boolean; title: string; body: string };

/**
 * Choose a PowerPoint, read it in this browser, and let the builder check every slide before anything is used.
 * Nothing leaves the browser. Nothing is published: the result becomes part of the draft.
 */
export function PowerPointImport({ hasSlides, onImport, onCancel }: { hasSlides: boolean; onImport: (r: Imported) => void; onCancel: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [deck, setDeck] = useState<PptxDeck | null>(null);
  const [rows, setRows] = useState<Row[]>([]);
  const [mode, setMode] = useState<"replace" | "add">(hasSlides ? "add" : "replace");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErr("");
    setBusy(true);
    try {
      const d = await readPptx(await f.arrayBuffer());
      if (d.slides.length === 0) throw new Error("No slides were found in that file.");
      setFile(f);
      setDeck(d);
      setRows(d.slides.map((s) => ({ keep: true, title: s.title, body: s.body.join("\n") })));
    } catch (x) {
      setErr((x as Error).message || "Could not read that file.");
    }
    setBusy(false);
  }

  async function use() {
    if (!deck || !file) return;
    setBusy(true);
    setErr("");
    try {
      const slides: Slide[] = [];
      for (let i = 0; i < deck.slides.length; i++) {
        if (!rows[i].keep) continue;
        const images: Attachment[] = [];
        for (const img of deck.slides[i].images) images.push(await saveAttachment(await prepareImage(new File([img.data as BlobPart], img.name, { type: img.type }))));
        const notes = deck.slides[i].notes;
        slides.push({ id: newId("s"), title: rows[i].title.trim(), body: rows[i].body.split("\n").map((l) => l.trim()).filter(Boolean), images, ...(notes ? { notes } : {}) });
      }
      let original: Attachment | undefined;
      try {
        original = await saveAttachment(file);
      } catch {
        // over 10 MB: the slides are still used, only the original is not kept
      }
      onImport({ title: deck.title, slides, original, mode });
    } catch (x) {
      setErr((x as Error).message || "Could not save the slides.");
      setBusy(false);
    }
  }

  const kept = rows.filter((r) => r.keep).length;

  return (
    <Card>
      <CardHead title="Import a PowerPoint" sub="The text and pictures of each slide are brought in for you to check. Layout, charts, diagrams and video are not." right={<button type="button" onClick={onCancel} className="text-xs font-semibold underline">Cancel</button>} />
      <div className="space-y-4 p-5">
        <input ref={input} type="file" accept=".pptx,application/vnd.openxmlformats-officedocument.presentationml.presentation" onChange={choose} className="sr-only" aria-label="PowerPoint file" />
        {!deck ? (
          <div className="space-y-3">
            <button type="button" disabled={busy} onClick={() => input.current?.click()} className={btnDark}>
              {busy ? "Reading…" : "Choose a .pptx file"}
            </button>
            <p className="text-sm text-ink-soft">An old .ppt file needs to be saved as .pptx in PowerPoint first. The file stays in this browser.</p>
          </div>
        ) : (
          <>
            <p className="text-sm">
              Found <strong>{deck.slides.length}</strong> {deck.slides.length === 1 ? "slide" : "slides"} in {file?.name}. Untick any you do not want, and fix the wording.
            </p>
            {deck.warnings.length > 0 && (
              <div className="rounded-xl border border-line bg-tint/50 p-3 text-sm">
                <p className="mb-1 font-semibold">Check these</p>
                <ul className="list-disc space-y-0.5 pl-5">
                  {deck.warnings.map((w, i) => (
                    <li key={i}>{w}</li>
                  ))}
                </ul>
              </div>
            )}
            <ol className="space-y-3">
              {deck.slides.map((s, i) => (
                <li key={i} className={`rounded-xl border p-3 ${rows[i].keep ? "border-line" : "border-line opacity-50"}`}>
                  <label className="mb-2 flex items-center gap-2 text-xs font-semibold">
                    <input type="checkbox" checked={rows[i].keep} onChange={(e) => setRows((r) => r.map((x, k) => (k === i ? { ...x, keep: e.target.checked } : x)))} className="accent-[var(--ink)]" />
                    Slide {i + 1}
                    {s.images.length > 0 && <Pill tone="neutral">{s.images.length} {s.images.length === 1 ? "picture" : "pictures"}</Pill>}
                    {s.notes && <Pill tone="neutral">speaker notes</Pill>}
                  </label>
                  <input aria-label={`Slide ${i + 1} title`} value={rows[i].title} onChange={(e) => setRows((r) => r.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} className={`${field} mb-2`} />
                  <textarea aria-label={`Slide ${i + 1} text`} rows={Math.min(8, Math.max(2, rows[i].body.split("\n").length))} value={rows[i].body} onChange={(e) => setRows((r) => r.map((x, k) => (k === i ? { ...x, body: e.target.value } : x)))} className={field} />
                </li>
              ))}
            </ol>
            {hasSlides && (
              <fieldset className="space-y-1.5 text-sm">
                <legend className="font-semibold">This induction already has slides</legend>
                {([["add", "Add these after the slides already there"], ["replace", "Replace the slides already there"]] as const).map(([v, label]) => (
                  <label key={v} className="flex items-center gap-2">
                    <input type="radio" name="importmode" checked={mode === v} onChange={() => setMode(v)} className="accent-[var(--ink)]" />
                    {label}
                  </label>
                ))}
              </fieldset>
            )}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => { setDeck(null); setFile(null); }} className={btnLight}>
                Choose a different file
              </button>
              <button type="button" disabled={busy || kept === 0} onClick={use} className={`${btnDark} disabled:opacity-40`}>
                {busy ? "Saving…" : `Use ${kept} ${kept === 1 ? "slide" : "slides"}`}
              </button>
            </div>
          </>
        )}
        {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
      </div>
    </Card>
  );
}
