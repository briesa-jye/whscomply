"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/Icons";
import { aiHeaders } from "@/lib/ai-headers";
import type { Briefing } from "@/lib/briefing-server";
import { accountsOn } from "@/lib/supabase/client";

/** Today's briefing for a signed-in company, or null: a visitor to the demo, or someone who does not run the company. */
export function useBriefing() {
  const [briefing, setBriefing] = useState<Briefing | null>(null);
  useEffect(() => {
    if (!accountsOn) return;
    let gone = false;
    (async () => {
      const headers = await aiHeaders();
      if (!headers.Authorization) return;
      const res = await fetch("/api/briefing", { headers });
      if (!res.ok) return;
      const body = (await res.json()) as { briefing: Briefing | null };
      if (!gone) setBriefing(body.briefing);
    })().catch(() => {});
    return () => {
      gone = true;
    };
  }, []);
  return briefing;
}

const SHOWN = 4;

type Props = { briefing: Briefing; onHelp: (prompt: string) => void; busy?: boolean };

/**
 * The check in its own frame to the right of the chat on a wide screen. Folded to a strip until it is asked for.
 */
export function BriefingPanel(props: Props) {
  const [open, setOpen] = useState(false);
  // drawn into the app's frame, outside the chat's, once the briefing has arrived in the browser
  const slot = document.getElementById("shell-aside");
  if (!slot) return null;
  return createPortal(
    <div className="hidden h-dvh flex-col pb-3 pr-3 pt-16 lg:flex">
      {open ? (
        <aside data-lenis-prevent className="min-h-0 w-80 flex-1 overflow-y-auto overscroll-contain rounded-2xl border border-line bg-surface [scrollbar-width:thin] xl:w-96">
          <DailyBriefing {...props} onFold={() => setOpen(false)} />
        </aside>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={false}
          aria-label={`Open today's check, ${props.briefing.total} to look at`}
          className="flex w-12 flex-1 flex-col items-center gap-3 rounded-2xl border border-line bg-surface py-4 hover:bg-tint"
        >
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
          {props.briefing.total > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-bold text-ink">{props.briefing.total}</span>}
          <span className="font-display text-sm font-extrabold [writing-mode:vertical-rl]">Today&apos;s check</span>
        </button>
      )}
    </div>,
    slot,
  );
}

export function DailyBriefing({ briefing, onHelp, busy, onFold }: Props & { onFold?: () => void }) {
  const [all, setAll] = useState(false);
  // beside the chat there is room for the whole list
  const items = all || onFold ? briefing.items : briefing.items.slice(0, SHOWN);
  const date = new Date(`${briefing.day}T00:00:00`).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section aria-label="Today's check" className={onFold ? "p-5" : "mt-8 rounded-3xl border border-line bg-surface p-5 lg:hidden"}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold tracking-tight">Today&apos;s check</h2>
        {onFold && (
          <button type="button" onClick={onFold} aria-expanded aria-label="Fold today's check away" className="-mr-1 ml-auto flex h-8 w-8 items-center justify-center rounded-full border border-line hover:bg-tint">
            <Icon name="arrow" className="h-4 w-4" />
          </button>
        )}
        <p className={`text-xs text-ink-soft ${onFold ? "order-last basis-full" : ""}`}>
          {date} · {briefing.total === 0 ? "nothing due" : `${briefing.total} ${briefing.total === 1 ? "thing needs" : "things need"} attention`}
        </p>
      </div>
      {briefing.summary && <p className="mt-3 text-[15px] leading-relaxed">{briefing.summary}</p>}
      {items.length > 0 && (
        <ul className="mt-3 divide-y divide-line/70">
          {items.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-3">
              <span aria-hidden className={`h-2 w-2 shrink-0 rounded-full ${i.urgent ? "bg-accent" : "bg-line"}`} />
              <span className="min-w-0 flex-[1_1_14rem]">
                <span className="block text-sm font-semibold">{i.title}</span>
                <span className="block text-xs text-ink-soft">
                  {i.due} · {i.where}
                </span>
              </span>
              <span className="ml-5 flex gap-2">
                <Link href={i.href} className="rounded-full border border-line px-3.5 py-2 text-xs font-semibold hover:bg-tint">
                  Open
                </Link>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onHelp(`Help me with this from today's check: "${i.title}" (${i.where}; ${i.due}). Look it up, then suggest what to do. I will approve any change.`)}
                  className="rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-bg hover:bg-ink/85 disabled:opacity-40"
                >
                  Help me fix it
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {!onFold && briefing.items.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 flex items-center gap-2 text-xs font-semibold text-ink-soft hover:text-ink">
          <Icon name="arrow" className="h-3.5 w-3.5" />
          {all ? "Show fewer" : `Show ${briefing.items.length - SHOWN} more`}
        </button>
      )}
    </section>
  );
}
