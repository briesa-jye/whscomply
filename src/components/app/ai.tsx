"use client";

import { Select } from "@/components/app/Select";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { callAi } from "@/lib/ai-client";
import { toAiFile } from "@/lib/ai-client";
import type { AiFile, AiTask } from "@/lib/ai-types";
import { todayISO } from "@/lib/format";
import { buildContext } from "@/lib/ai-context";
import { Icon } from "../Icons";
import { useScope } from "./DemoStore";

/** Runs one AI task and tracks whether it is busy or has failed. */
export function useAi() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<{
    code: string;
    message: string;
  } | null>(null);

  const run = useCallback(
    async <T,>(task: AiTask, input: Record<string, unknown>, file?: AiFile) => {
      setBusy(true);
      setProblem(null);
      const r = await callAi<T>(task, input, file);
      setBusy(false);
      if (!r.ok) {
        setProblem({ code: r.code, message: r.message });
        return null;
      }
      return r.data;
    },
    [],
  );

  return { busy, problem, run, clear: () => setProblem(null), setProblem };
}

/** The workspace summary the AI reads, narrowed to the project picked in the top bar. */
export function useAiContext() {
  const s = useScope();
  return useCallback(
    () =>
      buildContext({
        scopeLabel: s.scopeLabel,
        today: todayISO(),
        company: s.settings.company.name,
        allProjects: s.projects,
        projects: s.projectsIn,
        workers: s.workersIn,
        subs: s.subsIn,
        swms: s.swmsIn,
        risks: s.risksIn,
        talks: s.talksIn,
        permits: s.permitsIn,
        plant: s.plantIn,
        chemicals: s.chemicalsIn,
        drills: s.drillsIn,
        visitors: s.visitorsIn,
        docs: s.docsIn,
        inspections: s.inspectionsIn,
        incidents: s.incidentsIn,
        actions: s.actionsIn,
        audit: s.auditIn,
        defects: s.defectsIn,
        rfis: s.rfisIn,
        tasks: s.tasksIn,
        diaries: s.diariesIn,
        notices: s.noticesIn,
        drawings: s.drawingsIn,
      }),
    [s],
  );
}

export function Sparkle({ className = "h-4 w-4" }: { className?: string }) {
  return <Icon name="sparkle" className={className} />;
}

export function AiProblem({
  problem,
}: {
  problem: { code: string; message: string } | null;
}) {
  if (!problem) return null;
  return (
    <div
      role="alert"
      className="rounded-xl border border-accent/40 bg-accent/10 px-4 py-3 text-sm"
    >
      <p className="font-semibold">
        {problem.code === "not_configured"
          ? "The AI is not switched on yet"
          : "That did not work"}
      </p>
      <p className="mt-0.5 text-ink-soft">
        {problem.code === "not_configured"
          ? "Whoever manages WHSCOMPLY needs to add ANTHROPIC_API_KEY to the server and restart it."
          : problem.message}
      </p>
    </div>
  );
}

/** A framed block that holds an AI tool inside a form or page. */
export function AiPanel({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-tint text-ink">
          <Sparkle />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold">{title}</p>
          {hint && <p className="text-xs text-ink-soft">{hint}</p>}
        </div>
      </div>
      <div className="mt-3 space-y-3">{children}</div>
    </div>
  );
}

export const aiBtn =
  "inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-sm font-semibold text-bg transition-colors hover:bg-ink/85 disabled:cursor-not-allowed disabled:opacity-50";
export const aiBtnLight =
  "inline-flex items-center gap-2 whitespace-nowrap rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold transition-colors hover:bg-tint disabled:cursor-not-allowed disabled:opacity-50";

export function Busy({ label }: { label: string }) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-2 text-xs text-ink-soft"
    >
      <span className="h-3 w-3 animate-spin rounded-full border-2 border-ink-soft/30 border-t-ink" />
      {label}
    </span>
  );
}

export const AI_NOTE = "AI can make mistakes. Check it before you save.";

/**
 * Lets an AI fill be taken back. Only what the AI changed is put back, so anything typed by hand since stays.
 * `keys` names what the AI has changed.
 */
export function useAiFill<T extends object>(values: T, set: (patch: Partial<T>) => void) {
  // the AI takes a few seconds, and fields may be typed in meanwhile
  const latest = useRef(values);
  useEffect(() => {
    latest.current = values;
  });
  const [before, setBefore] = useState<Partial<T>>({});
  const fill = (next: Partial<T> | ((now: T) => Partial<T>)) => {
    const now = latest.current;
    const patch = typeof next === "function" ? next(now) : next;
    const changed = (Object.keys(patch) as (keyof T)[]).filter((k) => patch[k] !== now[k]);
    // a second fill keeps the values from before the first
    setBefore((b) => ({ ...(Object.fromEntries(changed.map((k) => [k, now[k]])) as Partial<T>), ...b }));
    set(Object.fromEntries(changed.map((k) => [k, patch[k]])) as Partial<T>);
  };
  const undo = () => {
    set(before);
    setBefore({});
  };
  return { fill, undo, keys: Object.keys(before) as (keyof T)[] };
}

/** Label and value for each thing the AI changed that is worth listing. */
export const filledItems = <T extends object>(keys: (keyof T)[], values: T, labels: Partial<Record<keyof T, string>>): [string, string][] =>
  keys.flatMap((k) => (labels[k] && values[k] ? [[labels[k], String(values[k])] as [string, string]] : []));

/** What the AI just put in the form, with a way to take it back. */
export function AiFilled({ items, onUndo }: { items: [string, string][]; onUndo: () => void }) {
  if (!items.length) return null;
  return (
    <div role="status" className="rounded-xl border border-line bg-surface p-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm font-bold">AI filled these in</p>
        <button type="button" onClick={onUndo} className={`${aiBtnLight} max-lg:min-h-11`}>
          Undo
        </button>
      </div>
      <dl className="mt-2 divide-y divide-line">
        {items.map(([label, value]) => (
          <div key={label} className="py-1.5">
            <dt className="text-xs text-ink-soft">{label}</dt>
            <dd className="line-clamp-3 break-words text-sm">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-ink-soft">Change anything in the fields below. {AI_NOTE}</p>
    </div>
  );
}

/** A button that opens the phone camera or file picker and hands back a ready-to-send file. */
export function FileButton({
  label,
  onFile,
  onPick,
  onError,
  disabled,
  accept = "image/*,application/pdf",
}: {
  label: string;
  onFile: (f: AiFile) => void;
  /** the file as chosen, for a form that also keeps it */
  onPick?: (f: File) => void;
  onError?: (m: string) => void;
  disabled?: boolean;
  accept?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => ref.current?.click()}
        className={aiBtnLight}
      >
        <Icon name="clip" className="h-4 w-4" /> {label}
      </button>
      <input
        ref={ref}
        type="file"
        accept={accept}
        className="sr-only"
        tabIndex={-1}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          onPick?.(f);
          try {
            onFile(await toAiFile(f));
          } catch (err) {
            onError?.((err as Error).message);
          }
        }}
      />
    </>
  );
}

/** Tidy, shorten, bullet or translate whatever is in a text box. */
export function TextTools({
  value,
  onChange,
}: {
  value: string;
  onChange: (t: string) => void;
}) {
  const ai = useAi();
  const [lang, setLang] = useState("Vietnamese");
  const go = async (mode: string) => {
    if (!value.trim()) return;
    const r = await ai.run<{ text: string }>("beautify", {
      text: value,
      mode,
      lang,
    });
    if (r?.text) onChange(r.text);
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-ink-soft">
          <Sparkle className="h-3.5 w-3.5" /> Improve
        </span>
        {[
          ["tidy", "Tidy"],
          ["shorten", "Shorten"],
          ["bullets", "Bullets"],
        ].map(([m, l]) => (
          <button
            key={m}
            type="button"
            disabled={ai.busy || !value.trim()}
            onClick={() => void go(m)}
            className="rounded-full bg-tint px-3 py-1 text-xs font-semibold hover:bg-line disabled:opacity-40"
          >
            {l}
          </button>
        ))}
        <Select
          aria-label="Translate to"
          value={lang}
          onChange={(e) => setLang(e.target.value)}
          className="rounded-full bg-tint px-2 py-1 text-xs font-semibold"
        >
          {[
            "Vietnamese",
            "Arabic",
            "Mandarin",
            "Cantonese",
            "Greek",
            "Italian",
            "Hindi",
            "Spanish",
            "Samoan",
            "Tongan",
          ].map((l) => (
            <option key={l}>{l}</option>
          ))}
        </Select>
        <button
          type="button"
          disabled={ai.busy || !value.trim()}
          onClick={() => void go("translate")}
          className="rounded-full bg-tint px-3 py-1 text-xs font-semibold hover:bg-line disabled:opacity-40"
        >
          Translate
        </button>
        {ai.busy && <Busy label="Working" />}
      </div>
      <AiProblem problem={ai.problem} />
    </div>
  );
}
