"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { btnDark, Card, CardHead } from "@/components/app/ui";
import { prepareImage, saveAttachment, type Attachment } from "@/lib/files";
import { newId, type Slide } from "@/lib/induction";
import { readPptx, type PptxDeck } from "@/lib/pptx";
import { SlideReview, type ImportMode, type ReviewRow } from "./SlideReview";

export type Imported = { title: string; slides: Slide[]; original?: Attachment; mode: ImportMode };

/**
 * Choose a PowerPoint, read it in this browser, and let the builder check every slide before anything is used.
 * Nothing leaves the browser. Nothing is published: the result becomes part of the draft.
 */
export function PowerPointImport({ hasSlides, onImport, onCancel }: { hasSlides: boolean; onImport: (r: Imported) => void; onCancel: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [deck, setDeck] = useState<PptxDeck | null>(null);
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
    } catch (x) {
      setErr((x as Error).message || "Could not read that file.");
    }
    setBusy(false);
  }

  async function use(rows: ReviewRow[], mode: ImportMode) {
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
          <SlideReview
            slides={deck.slides.map((s) => ({ title: s.title, body: s.body, pictures: s.images.length, notes: !!s.notes }))}
            fileName={file?.name ?? ""}
            warnings={deck.warnings}
            hasSlides={hasSlides}
            busy={busy}
            onUse={use}
            onBack={() => { setDeck(null); setFile(null); }}
          />
        )}
        {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
      </div>
    </Card>
  );
}
