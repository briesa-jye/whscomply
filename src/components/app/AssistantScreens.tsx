"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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
 * A real WHSCOMPLY screen shown inside the chat. It is the same page the person would open from the menu, with the
 * menus taken away, so everything works: typing, buttons and saving. The frame grows to the height of the page, so
 * the whole screen is there and the chat scrolls instead of a box inside it.
 */
export function ScreenFrame({ part }: { part: ToolPart }) {
  const screen = part.screen!;
  const [open, setOpen] = useState(() => isFresh(part.id));
  const [at, setAt] = useState(screen.path);
  const [height, setHeight] = useState(560);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const on = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data as { type?: string; id?: string; path?: string; height?: number };
      if (d?.id !== part.id) return;
      if (d.type === "assistant-screen" && d.path) setAt(d.path);
      if (d.type === "assistant-height" && typeof d.height === "number") setHeight(Math.max(320, d.height));
    };
    window.addEventListener("message", on);
    return () => window.removeEventListener("message", on);
  }, [part.id]);

  const src = `${screen.path}${screen.path.includes("?") ? "&" : "?"}embed=1`;
  const moved = at !== screen.path;
  return (
    <li className="overflow-hidden rounded-2xl border border-line bg-surface">
      <div className="flex flex-wrap items-center gap-3 border-b border-line px-4 py-2.5">
        <p className="min-w-0 flex-1 truncate text-sm font-semibold">{screen.title}</p>
        <Link href={at} className="text-xs font-semibold text-ink-soft underline-offset-2 hover:underline">
          Open full page
        </Link>
        {open ? (
          <>
            <button type="button" onClick={() => setOpen(false)} className="text-xs font-semibold text-ink-soft hover:text-ink">
              Hide
            </button>
            <button
              type="button"
              disabled={done}
              onClick={() => {
                setDone(true);
                window.dispatchEvent(
                  new CustomEvent("assistant-say", {
                    detail: `I have finished on the "${screen.title}" screen.${moved ? ` It is now showing ${at}.` : ""} Please check it saved and tell me what you see.`,
                  }),
                );
              }}
              className={`${btnDark} !px-3 !py-1.5 text-xs disabled:opacity-50`}
            >
              {done ? "Told the assistant" : "Done"}
            </button>
          </>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="text-xs font-semibold underline">
            Show screen
          </button>
        )}
      </div>
      {open && <iframe name={part.id} title={screen.title} src={src} style={{ height }} className="block w-full border-0 bg-bg" />}
    </li>
  );
}
