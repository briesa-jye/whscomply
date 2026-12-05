"use client";

import { AI_NOTE, AiProblem, Busy, FileButton, Sparkle, useAi } from "./ai";
import { AttachField } from "./Attachments";
import { Field, field } from "./ui";
import { addYears, sdsExpires, SDS_VALID_YEARS } from "@/lib/data";
import type { AiFile, SdsRead } from "@/lib/ai-types";
import { saveAttachment, type Attachment } from "@/lib/files";
import { fmtDate, todayISO } from "@/lib/format";

/** A base64 file from the AI picker back into a File, so it can be stored with the chemical. */
const toFile = (f: AiFile) => {
  const bin = atob(f.data);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new File([bytes], f.name ?? "sds", { type: f.mediaType });
};

/**
 * The safety data sheet part of a form: the file, its issue date, an optional earlier expiry
 * printed on the sheet, and the expiry worked out from them. The AI can read an uploaded sheet
 * and fill the dates, and the product details through `onRead`, but every field stays editable.
 */
export function SdsEntry({
  files,
  onFiles,
  date,
  onDate,
  stated,
  onStated,
  onRead,
  readNote = "Upload the SDS and the AI reads the product, supplier, hazard class, dates and GHS and dangerous goods classification.",
}: {
  files: Attachment[];
  onFiles: (next: Attachment[]) => void;
  date: string;
  onDate: (v: string) => void;
  stated: string;
  onStated: (v: string) => void;
  onRead?: (r: SdsRead) => void;
  readNote?: string;
}) {
  const ai = useAi();
  const expires = sdsExpires(date || null, stated || null);
  const printed =
    !!date && !!stated && stated < addYears(SDS_VALID_YEARS, date);

  const read = async (f: AiFile) => {
    try {
      const a = await saveAttachment(toFile(f));
      onFiles([...files, a]);
    } catch {
      /* the read can still proceed without a stored copy */
    }
    const r = await ai.run<SdsRead>("sds", {}, f);
    if (!r) return;
    if (r.issueDate) onDate(r.issueDate);
    if (r.expiry) onStated(r.expiry);
    onRead?.(r);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-accent/40 bg-accent/[0.07] px-4 py-3">
        <Sparkle />
        <p className="min-w-0 flex-1 text-xs text-ink-soft">
          {readNote} {AI_NOTE}
        </p>
        <FileButton
          label="Read an SDS"
          disabled={ai.busy}
          onFile={(f) => void read(f)}
          onError={(m) => ai.setProblem({ code: "file", message: m })}
        />
        {ai.busy && <Busy label="Reading the SDS" />}
      </div>
      <AiProblem problem={ai.problem} />
      <div>
        <p className="mb-1 text-sm font-medium">The SDS itself</p>
        <AttachField
          files={files}
          onChange={onFiles}
          label="Attach the SDS"
          accept="image/*,.pdf"
        />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="SDS issue date">
          <input
            type="date"
            required
            max={todayISO()}
            value={date}
            onChange={(e) => onDate(e.target.value)}
            className={field}
          />
        </Field>
        <Field
          label="Expiry printed on the sheet (optional)"
          hint="Only if the sheet states one earlier than five years from issue."
        >
          <input
            type="date"
            min={date || undefined}
            value={stated}
            onChange={(e) => onStated(e.target.value)}
            className={field}
          />
        </Field>
      </div>
      {expires && (
        <p className="rounded-xl bg-tint px-4 py-2.5 text-sm">
          <span className="font-semibold">Expires {fmtDate(expires)}</span>
          <span className="text-ink-soft">
            {printed
              ? " (the date printed on the sheet)"
              : ` (${SDS_VALID_YEARS} years from issue)`}
          </span>
        </p>
      )}
    </div>
  );
}
