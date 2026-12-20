"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/Icons";
import { answerQuestions, isFresh, type ToolPart } from "@/app/dashboard/assistant/chatStore";
import { btnDark } from "./ui";

/** Questions the assistant asks, as cards with options to tap. The person can always type their own answer. */
export function AskCard({ part }: { part: ToolPart }) {
  const qs = part.ask?.questions ?? [];
  const [picked, setPicked] = useState<string[]>(() => qs.map(() => ""));
  const waiting = part.status === "pending";

  if (!waiting)
    return (
      <li className="flex items-center gap-2.5 text-[13px] text-ink-soft">
        <Icon name="check" className="h-3.5 w-3.5" />
        {part.status === "done" ? "You answered" : "Questions skipped"}
      </li>
    );

  const set = (i: number, v: string) => setPicked((p) => p.map((x, n) => (n === i ? v : x)));
  const ready = picked.every((x) => x.trim());
  return (
    <li className="rounded-2xl border border-accent/60 bg-accent/[0.07] px-4 py-4">
      <ul className="space-y-5">
        {qs.map((q, i) => (
          <li key={i}>
            <p className="text-sm font-semibold">{q.question}</p>
            {q.options && (
              <div className="mt-2 flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => set(i, o)}
                    aria-pressed={picked[i] === o}
                    className={`rounded-lg border px-3 py-1.5 text-sm ${picked[i] === o ? "border-ink bg-ink text-bg" : "border-line bg-surface hover:border-ink-soft"}`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}
            <input
              value={q.options?.includes(picked[i]) ? "" : picked[i]}
              onChange={(e) => set(i, e.target.value)}
              placeholder={q.options ? "Or type your own answer" : "Type your answer"}
              className="mt-2 w-full rounded-lg border border-line bg-surface px-3 py-2 text-sm"
            />
          </li>
        ))}
      </ul>
      <div className="mt-4 flex justify-end">
        <button type="button" disabled={!ready} onClick={() => answerQuestions(part.id, picked)} className={`${btnDark} disabled:cursor-not-allowed disabled:opacity-40`}>
          Send answers
        </button>
      </div>
    </li>
  );
}

/**
 * A real WHSCOMPLY screen opened over the chat as a large pop-up, so the whole screen can be seen without scrolling a
 * small box. It is the same page the person would open from the menu, with the menus taken away, so everything works:
 * typing, buttons and saving. It stays loaded when closed, so nothing typed is lost.
 */
export function ScreenFrame({ part }: { part: ToolPart }) {
  const screen = part.screen!;
  const [open, setOpen] = useState(() => isFresh(part.id));
  const [loaded, setLoaded] = useState(open);
  const [at, setAt] = useState(screen.path);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; id?: string; path?: string };
      if (d?.type === "assistant-screen" && d.id === part.id && d.path) setAt(d.path);
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [part.id]);

  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open]);

  const show = () => {
    setLoaded(true);
    setOpen(true);
  };
  const finish = () => {
    setDone(true);
    setOpen(false);
    const moved = at !== screen.path;
    window.dispatchEvent(
      new CustomEvent("assistant-say", {
        detail: `I have finished on the "${screen.title}" screen.${moved ? ` It is now showing ${at}.` : ""} Please check it saved and tell me what you see.`,
      }),
    );
  };

  const src = `${screen.path}${screen.path.includes("?") ? "&" : "?"}embed=1`;
  return (
    <li className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3">
      <Icon name="doc" className="h-4 w-4 shrink-0 text-ink-soft" />
      <p className="min-w-0 flex-1 truncate text-sm font-semibold">{screen.title}</p>
      <Link href={at} className="text-xs font-semibold text-ink-soft underline-offset-2 hover:underline">
        Open full page
      </Link>
      <button type="button" onClick={show} className={`${btnDark} !px-3 !py-1.5 text-xs`}>
        {open ? "Screen open" : loaded ? "Back to screen" : "Open screen"}
      </button>
      {loaded &&
        createPortal(
          <div
            className={`fixed inset-0 z-[90] items-center justify-center bg-black/55 p-3 sm:p-6 ${open ? "flex" : "hidden"}`}
            onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}
          >
            <div role="dialog" aria-label={screen.title} className="flex h-full max-h-[56rem] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-line bg-bg text-ink shadow-2xl">
              <div className="flex flex-wrap items-center gap-3 border-b border-line px-5 py-3">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold">{screen.title}</p>
                <Link href={at} className="text-xs font-semibold text-ink-soft underline-offset-2 hover:underline">
                  Open full page
                </Link>
                <button type="button" onClick={() => setOpen(false)} className="text-xs font-semibold text-ink-soft hover:text-ink">
                  Close
                </button>
                <button type="button" disabled={done} onClick={finish} className={`${btnDark} !px-4 !py-1.5 text-xs disabled:opacity-50`}>
                  {done ? "Told the assistant" : "Done"}
                </button>
              </div>
              <iframe name={part.id} title={screen.title} src={src} className="block min-h-0 w-full flex-1 border-0 bg-bg" />
            </div>
          </div>,
          document.body,
        )}
    </li>
  );
}
