/**
 * Rules and reports for forms people build themselves, as the older Forms module had them. Kept so tests pin the
 * behaviour the engine must match; the app now uses form-engine. Retire with the old template shapes.
 */

import type { FormAnswer, FormField, FormRun, FormSection } from "./data";
import { fmtDate } from "./format";
import type { Report } from "./reports";

export const FIELD_TYPES: { id: FormField["type"]; label: string }[] = [
  { id: "passfail", label: "Pass, fail or N/A" },
  { id: "yesno", label: "Yes, no or N/A" },
  { id: "tick", label: "Tick box" },
  { id: "text", label: "Written answer" },
  { id: "number", label: "Number" },
  { id: "date", label: "Date" },
  { id: "choice", label: "Pick from a list" },
  { id: "photo", label: "Photo" },
  { id: "signature", label: "Signature" },
];

export const typeLabel = (t: FormField["type"]) => FIELD_TYPES.find((x) => x.id === t)?.label ?? t;

const filled = (f: FormField, a?: FormAnswer) => {
  if (!a) return false;
  if (f.type === "photo") return !!a.files?.length;
  if (f.type === "signature") return !!a.signature;
  if (f.type === "tick") return a.value === "yes";
  return a.value.trim() !== "";
};

/** What stops a form being completed: a required field with no answer, or a failed item with no photo where one is needed. */
export function runProblems(sections: FormSection[], answers: Record<string, FormAnswer>): { id: string; message: string }[] {
  const out: { id: string; message: string }[] = [];
  for (const s of sections)
    for (const f of s.fields) {
      const a = answers[f.id];
      if (f.required && !filled(f, a)) out.push({ id: f.id, message: `${f.label}: needs an answer.` });
      else if (f.type === "passfail" && f.photoOnFail && a?.value === "fail" && !a.files?.length) out.push({ id: f.id, message: `${f.label}: add a photo of the fail.` });
    }
  return out;
}

/** The pass or fail items that were failed. */
export function failedFields(sections: FormSection[], answers: Record<string, FormAnswer>): FormField[] {
  return sections.flatMap((s) => s.fields).filter((f) => f.type === "passfail" && answers[f.id]?.value === "fail");
}

export function runSummary(sections: FormSection[], answers: Record<string, FormAnswer>) {
  const checks = sections.flatMap((s) => s.fields).filter((f) => f.type === "passfail");
  const n = (v: string) => checks.filter((f) => answers[f.id]?.value === v).length;
  return { checks: checks.length, pass: n("pass"), fail: n("fail"), na: n("na") };
}

/** One field as words, for a report. */
export function answerText(f: FormField, a?: FormAnswer): string {
  if (!a) return "";
  if (f.type === "signature") return a.signature ? "Signed" : "";
  if (f.type === "photo") return a.files?.length ? `${a.files.length} photo${a.files.length === 1 ? "" : "s"}` : "";
  if (f.type === "tick") return a.value === "yes" ? "Ticked" : "";
  if (f.type === "date" && a.value) return fmtDate(a.value);
  if (f.type === "passfail") return ({ pass: "Pass", fail: "Fail", na: "N/A" } as Record<string, string>)[a.value] ?? "";
  if (f.type === "yesno") return ({ yes: "Yes", no: "No", na: "N/A" } as Record<string, string>)[a.value] ?? "";
  return a.value;
}

/** A completed form as the older Forms module held it. New records are reported by form-engine. */
type LegacyRun = Omit<FormRun, "snapshot" | "answers"> & { snapshot: FormSection[]; answers: Record<string, FormAnswer> };

export function runReport(run: LegacyRun, name: string, project: string): Report {
  const sum = runSummary(run.snapshot, run.answers);
  return {
    title: run.title || name,
    subtitle: `${name}. ${project}${run.location ? `, ${run.location}` : ""}. ${fmtDate(run.date)} by ${run.by}`,
    blocks: [
      ...(sum.checks ? [{ kind: "text" as const, text: `${sum.pass} passed, ${sum.fail} failed, ${sum.na} not applicable.${run.raised ? ` ${run.raised} action${run.raised === 1 ? "" : "s"} raised.` : ""}` }] : []),
      ...run.snapshot.map((s) => ({
        kind: "table" as const,
        heading: s.title,
        columns: ["Item", "Answer", "Note"],
        rows: s.fields.map((f) => [f.label, answerText(f, run.answers[f.id]), run.answers[f.id]?.note ?? ""]),
      })),
    ],
  };
}

export const fieldId = () => Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-3);
