"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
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

export function DailyBriefing({ briefing, onHelp }: { briefing: Briefing; onHelp: (prompt: string) => void }) {
  const [all, setAll] = useState(false);
  const items = all ? briefing.items : briefing.items.slice(0, SHOWN);
  const date = new Date(`${briefing.day}T00:00:00`).toLocaleDateString("en-AU", { weekday: "long", day: "numeric", month: "long" });
  return (
    <section aria-label="Today's check" className="mt-8 rounded-3xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-extrabold tracking-tight">Today&apos;s check</h2>
        <p className="text-xs text-ink-soft">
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
                  onClick={() => onHelp(`Help me with this from today's check: "${i.title}" (${i.where}; ${i.due}). Look it up, then suggest what to do. I will approve any change.`)}
                  className="rounded-full bg-ink px-3.5 py-2 text-xs font-semibold text-bg hover:bg-ink/85"
                >
                  Help me fix it
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}
      {briefing.items.length > SHOWN && (
        <button type="button" onClick={() => setAll(!all)} className="mt-2 flex items-center gap-2 text-xs font-semibold text-ink-soft hover:text-ink">
          <Icon name="arrow" className="h-3.5 w-3.5" />
          {all ? "Show fewer" : `Show ${briefing.items.length - SHOWN} more`}
        </button>
      )}
    </section>
  );
}
