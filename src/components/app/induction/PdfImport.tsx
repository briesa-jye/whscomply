"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { AiProblem, Busy, Sparkle, useAi } from "@/components/app/ai";
import { aiBtn } from "@/components/app/ai";
import { Card, CardHead } from "@/components/app/ui";
import { toAiFile } from "@/lib/ai-client";
import type { InductionPdfDraft } from "@/lib/ai-types";
import { saveAttachment, type Attachment } from "@/lib/files";
import { slidesFromAi, type Slide } from "@/lib/induction";
import { SlideReview, type ReviewRow } from "./SlideReview";
import type { Imported } from "./PowerPointImport";

/**
 * Choose a PDF and the AI turns its text into slides. The PDF is sent to the AI service to be read (unlike a PowerPoint, which stays in the
 * browser), pictures are not brought across, and the builder checks every slide before anything is used.
 */
export function PdfImport({ hasSlides, onImport, onCancel }: { hasSlides: boolean; onImport: (r: Imported) => void; onCancel: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const ai = useAi();
  const [file, setFile] = useState<File | null>(null);
  const [read, setRead] = useState<{ title: string; slides: Slide[]; notes: string[] } | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  async function choose(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    setErr("");
    if (f.type !== "application/pdf" && !f.name.toLowerCase().endsWith(".pdf")) return setErr("Choose a PDF file.");
    let aiFile;
    try {
      aiFile = await toAiFile(f.type === "application/pdf" ? f : new File([f], f.name, { type: "application/pdf" }));
    } catch (x) {
      return setErr((x as Error).message || "Could not use that file.");
    }
    const r = await ai.run<InductionPdfDraft>("inductionFromPdf", { fileName: f.name }, aiFile);
    if (!r) return;
    const out = slidesFromAi(r);
    if (out.slides.length === 0) return setErr("No slides could be made from that PDF. It may be scanned or empty. Try a PowerPoint, or add the slides by hand.");
    setFile(f);
    setRead(out);
  }

  async function use(rows: ReviewRow[], mode: "replace" | "add") {
    if (!read || !file) return;
    setBusy(true);
    setErr("");
    const slides: Slide[] = [];
    read.slides.forEach((x, i) => {
      if (rows[i].keep) slides.push({ ...x, title: rows[i].title.trim(), body: rows[i].body.split("\n").map((l) => l.trim()).filter(Boolean) });
    });
    let original: Attachment | undefined;
    try {
      original = await saveAttachment(file);
    } catch {
      // over 10 MB: the slides are still used, only the original is not kept
    }
    onImport({ title: read.title, slides, original, mode });
  }

  return (
    <Card>
      <CardHead
        title="Import a PDF"
        sub="The AI reads the text of the PDF and makes slides for you to check. Pictures, tables and diagrams are not brought in."
        right={<button type="button" onClick={onCancel} className="text-xs font-semibold underline">Cancel</button>}
      />
      <div className="space-y-4 p-5">
        <input ref={input} type="file" accept=".pdf,application/pdf" onChange={choose} className="sr-only" aria-label="PDF file" />
        {!read ? (
          <div className="space-y-3">
            <button type="button" disabled={ai.busy} onClick={() => input.current?.click()} className={`${aiBtn}`}>
              <Sparkle /> {ai.busy ? "Reading…" : "Choose a PDF"}
            </button>
            {ai.busy && <Busy label="Reading the PDF, this can take a minute" />}
            <p className="text-sm text-ink-soft">Up to about 4 MB. The PDF is sent to the AI service to be read, so leave out anything private. Check every slide against the original, because the AI can make mistakes.</p>
          </div>
        ) : (
          <SlideReview
            slides={read.slides.map((s) => ({ title: s.title, body: s.body, pictures: 0, notes: !!s.notes }))}
            fileName={file?.name ?? ""}
            warnings={["Pictures in the PDF are not brought in. Add them on the Slides tab.", ...read.notes]}
            hasSlides={hasSlides}
            busy={busy}
            onUse={use}
            onBack={() => { setRead(null); setFile(null); }}
          />
        )}
        <AiProblem problem={ai.problem} />
        {err && <p role="alert" className="text-sm font-semibold text-red-700">{err}</p>}
      </div>
    </Card>
  );
}
