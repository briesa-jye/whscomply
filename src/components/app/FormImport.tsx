"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { aiBtn, AI_NOTE, AiProblem, Busy, Sparkle, useAi } from "@/components/app/ai";
import { Select } from "@/components/app/Select";
import { btnDark, btnLight, Card, CardHead, Field, field, Pill } from "@/components/app/ui";
import { toAiFile } from "@/lib/ai-client";
import type { AiFile } from "@/lib/ai-types";
import type { MeetingKind } from "@/lib/data";
import { fieldTypeLabel, type FormDefinition, type FormPurpose } from "@/lib/form-engine";
import { blocksToDraft, blocksToText, draftCounts, draftToDefinition, htmlToBlocks, normaliseImport, textToBlocks, type Block, type DraftField, type ImportDraft } from "@/lib/form-import";

const MAX_AI_TEXT = 12_000;

type Original = { kind: "text"; text: string } | { kind: "image"; url: string } | { kind: "pdf"; url: string };

const isDocx = (f: File) => /\.docx$/i.test(f.name) || f.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const NOUN: Record<FormPurpose, string> = { form: "form", inspection: "inspection checklist", prestart: "pre-start template", toolbox: "toolbox talk template", meeting: "template" };

/**
 * Bring in a form a company already uses: a Word file, a PDF, a photo or pasted text. It is read into a draft (by the
 * AI when it is connected, otherwise by a plain reader for text and Word), shown beside the original for checking, then
 * opened in the builder. Nothing can be used until it is published there.
 */
export function FormImport({ purpose, kinds, category, onDraft, onClose, backLabel }: { purpose: FormPurpose; kinds?: MeetingKind[]; category?: string; onDraft: (d: FormDefinition) => void; onClose: () => void; backLabel: string }) {
  const ai = useAi();
  const [kind, setKind] = useState<MeetingKind | undefined>(kinds?.[0]);
  const [pasted, setPasted] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState<ImportDraft | null>(null);
  const [original, setOriginal] = useState<Original | null>(null);
  const [truncated, setTruncated] = useState(false);
  const [aiDown, setAiDown] = useState(false);
  const url = useRef<string | null>(null);
  const noun = NOUN[purpose];

  useEffect(() => () => { if (url.current) URL.revokeObjectURL(url.current); }, []);

  const read = async () => {
    setError("");
    setDraft(null);
    setTruncated(false);
    setAiDown(false);
    ai.clear();
    setBusy(true);
    try {
      let blocks: Block[] | null = null;
      let text = pasted.trim();
      let aiFile: AiFile | undefined;
      let shown: Original | null = null;
      if (url.current) URL.revokeObjectURL(url.current);
      url.current = null;

      if (file && isDocx(file)) {
        // Word files are opened here, so tables and headings are kept
        const { default: mammoth } = await import("mammoth");
        const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
        blocks = htmlToBlocks(value);
        text = blocksToText(blocks);
        if (!text.trim()) throw new Error("Nothing could be read from that Word file. It may be empty, or made of pictures.");
        shown = { kind: "text", text };
      } else if (file) {
        if (file.type !== "application/pdf" && !file.type.startsWith("image/")) throw new Error("Choose a Word file (.docx), a PDF, a photo, or paste the text.");
        aiFile = await toAiFile(file);
        url.current = URL.createObjectURL(file);
        shown = file.type === "application/pdf" ? { kind: "pdf", url: url.current } : { kind: "image", url: url.current };
        if (pasted.trim()) text = pasted.trim();
        else text = "";
      } else if (text) {
        blocks = textToBlocks(text);
        shown = { kind: "text", text };
      } else {
        throw new Error("Choose a file or paste the text of the form first.");
      }
      setOriginal(shown);

      const forAi = text.length > MAX_AI_TEXT ? text.slice(0, MAX_AI_TEXT) : text;
      if (text.length > MAX_AI_TEXT) setTruncated(true);
      const raw = await ai.run<unknown>("formImport", { text: forAi, purpose, fileName: file?.name ?? "" }, aiFile);
      if (raw) {
        setDraft({ ...normaliseImport(raw, file?.name), reader: "ai" });
        return;
      }
      // the AI is not connected or failed: text and Word can still be read by the plain reader
      if (blocks) {
        setAiDown(true);
        setTruncated(false);
        setDraft(blocksToDraft(blocks, file?.name));
        return;
      }
      throw new Error("A PDF or photo needs the AI tools, which could not be used. Paste the text of the form, or upload it as a Word file, and try again.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "That could not be read.");
    } finally {
      setBusy(false);
    }
  };

  const open = () => {
    if (!draft) return;
    onDraft(draftToDefinition(draft, { purpose, meetingKind: kind, category }, { fileName: file?.name }));
  };

  const counts = draft ? draftCounts(draft) : null;
  const canRead = !busy && (!!file || pasted.trim().length >= 5);

  return (
    <div>
      <div className="mb-5">
        <button type="button" onClick={onClose} className="text-sm font-semibold underline">{backLabel}</button>
      </div>

      <Card>
        <CardHead title="Bring in a form you already use" sub={`Upload it or paste it. It is rebuilt as a ${noun} you can change before anyone uses it.`} />
        <div className="space-y-4 p-5">
          {kinds && kinds.length > 1 && (
            <Field label="Type">
              <Select value={kind ?? ""} onChange={(e) => setKind(e.target.value as MeetingKind)} className={field}>{kinds.map((k) => <option key={k}>{k}</option>)}</Select>
            </Field>
          )}
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-tint">
              <Icon name="clip" className="h-4 w-4" /> {file ? `Chosen: ${file.name}` : "Choose a Word file, PDF or photo"}
              <input type="file" accept=".docx,application/pdf,image/*" aria-label="Choose a file to import" className="sr-only" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setDraft(null); setError(""); }} />
            </label>
            {file && <button type="button" className="text-sm font-semibold underline" onClick={() => { setFile(null); setDraft(null); }}>Remove file</button>}
          </div>
          <label className="block text-sm font-medium">
            {file ? "Or add the text of the form as well (optional)" : "Or paste the text of the form"}
            <textarea value={pasted} onChange={(e) => { setPasted(e.target.value); setDraft(null); }} rows={6} placeholder={"Daily pre-start\n[ ] Seat belt works\n[ ] Lights work\nOperator name: ______"} className={field} />
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <button type="button" disabled={!canRead} onClick={() => void read()} className={aiBtn}><Sparkle /> Read it</button>
            {busy && <Busy label="Reading" />}
          </div>
          <p className="text-xs text-ink-soft">It rebuilds the questions, not the look of the page. It cannot read handwriting reliably, and it does not know your company&apos;s rules. {AI_NOTE}</p>
          {error && <div role="alert" className="rounded-xl bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-700">{error}</div>}
          {!aiDown && <AiProblem problem={ai.problem} />}
        </div>
      </Card>

      {draft && counts && (
        <div className="mt-6 grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHead title="Original" sub={file && isDocx(file) ? `Text read from ${file.name}` : (file?.name ?? "Pasted text")} />
            <div className="max-h-[70vh] overflow-auto p-5">
              {original?.kind === "text" && <pre className="whitespace-pre-wrap break-words font-sans text-sm">{original.text}</pre>}
              {original?.kind === "image" && (
                // a picture picked from this device, so there is nothing for the image optimiser to do
                // eslint-disable-next-line @next/next/no-img-element
                <img src={original.url} alt="The form you uploaded" className="w-full rounded-lg border border-line" />
              )}
              {original?.kind === "pdf" && <object data={original.url} type="application/pdf" className="h-[60vh] w-full rounded-lg border border-line"><a href={original.url} className="font-semibold underline">Open the PDF</a></object>}
            </div>
          </Card>

          <Card>
            <CardHead
              title="What was found"
              sub={`${counts.questions} question${counts.questions === 1 ? "" : "s"}${counts.toCheck ? `, ${counts.toCheck} to check` : ""}`}
              right={<Pill tone={draft.reader === "ai" ? "neutral" : "amber"}>{draft.reader === "ai" ? "Read by the AI" : "Read by the plain reader"}</Pill>}
            />
            <div className="max-h-[70vh] space-y-4 overflow-auto p-5">
              {aiDown && <p className="rounded-xl bg-tint px-4 py-3 text-sm">The AI tools are not connected, so this was read from the page layout alone. It finds lists, boxes and tables, but it guesses more. Check every question marked <strong>Check this</strong>.</p>}
              {truncated && <p className="rounded-xl bg-tint px-4 py-3 text-sm">Only the first {MAX_AI_TEXT.toLocaleString("en-AU")} characters were sent to the AI. Split a long document into separate forms.</p>}
              {draft.notes.length > 0 && (
                <ul className="list-disc space-y-1 rounded-xl bg-tint px-4 py-3 pl-8 text-sm">{draft.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
              )}
              <p className="text-sm"><span className="text-ink-soft">Form name:</span> <span className="font-semibold">{draft.name}</span></p>
              {draft.sections.map((sec, i) => (
                <div key={i}>
                  <p className="mb-1.5 font-mono text-[11px] uppercase tracking-widest text-ink-soft">{sec.title}</p>
                  <ul className="divide-y divide-line rounded-xl border border-line">
                    {sec.fields.map((f, k) => <Found key={k} f={f} />)}
                  </ul>
                </div>
              ))}
              {!draft.sections.length && <p className="text-sm text-ink-soft">Nothing to show. Try the Word version of the form, or paste its text.</p>}
            </div>
          </Card>
        </div>
      )}

      {draft && (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <button type="button" onClick={open} className={btnDark}>Open in the builder</button>
          <button type="button" onClick={() => setDraft(null)} className={btnLight}>Start again</button>
          <p className="text-sm text-ink-soft">You can change anything in the builder. It is saved as a draft and cannot be used until you publish it.</p>
        </div>
      )}
    </div>
  );
}

function Found({ f }: { f: DraftField }) {
  const flag = f.confidence !== "high";
  return (
    <li className={`px-4 py-3 text-sm ${flag ? "bg-amber-500/[0.07]" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <span className="min-w-0 flex-1 font-semibold">{f.label}</span>
        <span className="flex shrink-0 flex-wrap items-center gap-1.5">
          {flag && <Pill tone="amber">Check this</Pill>}
          <Pill tone="neutral">{fieldTypeLabel(f.type)}</Pill>
        </span>
      </div>
      {f.why && <p className="mt-1 text-xs text-ink-soft">{f.why}</p>}
      {f.options && <p className="mt-1 text-xs text-ink-soft">Answers: {f.options.join(", ")}</p>}
      {f.columns && <p className="mt-1 text-xs text-ink-soft">Columns: {f.columns.map((c) => c.label).join(", ")}</p>}
      {f.source && f.source !== f.label && <p className="mt-1 text-xs text-ink-soft">Original: &ldquo;{f.source}&rdquo;</p>}
    </li>
  );
}
