"use client";

import { useState } from "react";
import { btnDark, btnLight, field, Pill } from "@/components/app/ui";

export type ReviewSlide = { title: string; body: string[]; pictures: number; notes: boolean };
export type ReviewRow = { keep: boolean; title: string; body: string };
export type ImportMode = "replace" | "add";

/**
 * The check-every-slide screen shared by the PowerPoint and PDF imports: untick what is not wanted, fix the wording,
 * choose whether to add or replace, then use it. Nothing is used until the builder presses the button.
 */
export function SlideReview({
  slides,
  fileName,
  warnings,
  hasSlides,
  busy,
  onUse,
  onBack,
}: {
  slides: ReviewSlide[];
  fileName: string;
  warnings: string[];
  hasSlides: boolean;
  busy: boolean;
  onUse: (rows: ReviewRow[], mode: ImportMode) => void;
  onBack: () => void;
}) {
  const [rows, setRows] = useState<ReviewRow[]>(() => slides.map((s) => ({ keep: true, title: s.title, body: s.body.join("\n") })));
  const [mode, setMode] = useState<ImportMode>(hasSlides ? "add" : "replace");
  const kept = rows.filter((r) => r.keep).length;
  const set = (i: number, patch: Partial<ReviewRow>) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));

  return (
    <>
      <p className="text-sm">
        Found <strong>{slides.length}</strong> {slides.length === 1 ? "slide" : "slides"} in {fileName}. Untick any you do not want, and fix the wording.
      </p>
      {warnings.length > 0 && (
        <div className="rounded-xl border border-line bg-tint/50 p-3 text-sm">
          <p className="mb-1 font-semibold">Check these</p>
          <ul className="list-disc space-y-0.5 pl-5">
            {warnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}
      <ol className="space-y-3">
        {slides.map((s, i) => (
          <li key={i} className={`rounded-xl border p-3 ${rows[i].keep ? "border-line" : "border-line opacity-50"}`}>
            <label className="mb-2 flex items-center gap-2 text-xs font-semibold">
              <input type="checkbox" checked={rows[i].keep} onChange={(e) => set(i, { keep: e.target.checked })} className="accent-[var(--ink)]" />
              Slide {i + 1}
              {s.pictures > 0 && <Pill tone="neutral">{s.pictures} {s.pictures === 1 ? "picture" : "pictures"}</Pill>}
              {s.notes && <Pill tone="neutral">speaker notes</Pill>}
            </label>
            <input aria-label={`Slide ${i + 1} title`} value={rows[i].title} onChange={(e) => set(i, { title: e.target.value })} className={`${field} mb-2`} />
            <textarea aria-label={`Slide ${i + 1} text`} rows={Math.min(8, Math.max(2, rows[i].body.split("\n").length))} value={rows[i].body} onChange={(e) => set(i, { body: e.target.value })} className={field} />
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
        <button type="button" onClick={onBack} className={btnLight}>
          Choose a different file
        </button>
        <button type="button" disabled={busy || kept === 0} onClick={() => onUse(rows, mode)} className={`${btnDark} disabled:opacity-40`}>
          {busy ? "Saving…" : `Use ${kept} ${kept === 1 ? "slide" : "slides"}`}
        </button>
      </div>
    </>
  );
}
