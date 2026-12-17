"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Icon } from "@/components/Icons";
import { Select } from "@/components/app/Select";
import { PageHeading, field } from "@/components/app/ui";
import {
  COMMON_JOBS,
  HELP,
  HELP_CATEGORIES,
  helpById,
  highlight,
  searchHelp,
  searchTokens,
  START_HERE,
  type HelpArticle,
} from "@/lib/help";
import { closeUp, HOW_DO_I, ONBOARDING, visualsFor } from "@/lib/help-visuals";

function Marked({ text, tokens }: { text: string; tokens: string[] }) {
  return (
    <>
      {highlight(text, tokens).map((p, i) =>
        p.hit ? (
          <mark key={i} className="rounded bg-accent/30 px-0.5 text-ink">
            {p.text}
          </mark>
        ) : (
          <span key={i}>{p.text}</span>
        ),
      )}
    </>
  );
}

/** The top of a picture card: the first screen of the walkthrough, zoomed in on what to press. */
function CloseUp({ id }: { id: string }) {
  const shot = visualsFor(id)[0].desktop;
  // the last thing marked on the first screen is the button itself; earlier ones are the way there
  const box = shot.marks[shot.marks.length - 1]?.box ?? [0.4, 0.2, 0.2, 0.1];
  const at = closeUp(box, shot);
  return (
    <span className="relative block aspect-video overflow-hidden border-b border-line bg-tint">
      <span className="absolute block" style={{ width: `${at.width}%`, left: `${at.left}%`, top: `${at.top}%` }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={shot.src} alt="" width={shot.width} height={shot.height} loading="lazy" className="block h-auto w-full" />
        <span
          className="absolute rounded-lg ring-[3px] ring-accent"
          style={{ left: `${box[0] * 100}%`, top: `${box[1] * 100}%`, width: `${box[2] * 100}%`, height: `${box[3] * 100}%` }}
        />
      </span>
    </span>
  );
}

/** One guide as a picture card: the screen it is about, its name, what it covers and how many steps. */
function Tile({ a }: { a: HelpArticle }) {
  const n = visualsFor(a.id).length;
  return (
    <Link
      href={`/dashboard/help/${a.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-lg"
    >
      {n ? (
        <CloseUp id={a.id} />
      ) : (
        <span className="flex aspect-video items-center justify-center border-b border-line bg-tint text-ink-soft">
          <Icon name={a.icon} className="h-8 w-8" />
        </span>
      )}
      <span className="flex flex-1 items-start justify-between gap-2 p-3.5">
        <span className="min-w-0">
          <span className="block text-sm font-bold leading-snug">{a.title}</span>
          <span className="mt-1 block text-[13px] leading-snug text-ink-soft">{a.summary}</span>
          {n > 0 && (
            <span className="mt-2 block text-xs text-ink-soft">
              {n} {n === 1 ? "step" : "steps"}
            </span>
          )}
        </span>
        <Icon name="arrow" className="mt-0.5 h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
      </span>
    </Link>
  );
}

export function HelpView() {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("all");
  const box = useRef<HTMLInputElement>(null);
  const tokens = useMemo(() => searchTokens(q), [q]);
  const searching = tokens.length > 0;
  const hits = useMemo(() => searchHelp(q).filter((h) => cat === "all" || h.article.category === cat), [q, cat]);

  // press / anywhere on the page to jump to the search box
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key !== "/" || e.metaKey || e.ctrlKey || el?.closest("input, textarea, select, [contenteditable]")) return;
      e.preventDefault();
      box.current?.focus();
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const pick = (ids: string[]) => ids.map(helpById).filter((a): a is HelpArticle => !!a);
  const counts = useMemo(() => Object.fromEntries(HELP_CATEGORIES.map((c) => [c, HELP.filter((a) => a.category === c).length])), []);
  const inCat = (a: HelpArticle) => cat === "all" || a.category === cat;

  return (
    <div>
      <PageHeading title="Help" sub="Short guides to getting around WHSCOMPLY and getting the work done." />

      <div className="mb-8 flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="flex min-w-0 max-w-xl flex-1 items-center gap-2 rounded-full border border-line bg-surface px-4 py-3 text-sm text-ink-soft focus-within:border-ink-soft">
          <Icon name="search" className="h-4 w-4 shrink-0" />
          <span className="sr-only">Search help</span>
          <input
            ref={box}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === "Escape" && setQ("")}
            placeholder="Search help, e.g. permit or injury"
            className="w-full bg-transparent text-[15px] text-ink placeholder:text-ink-soft"
          />
          {q ? (
            <button type="button" onClick={() => setQ("")} aria-label="Clear search" className="rounded-full p-1 hover:bg-tint hover:text-ink">
              <Icon name="close" className="h-4 w-4" />
            </button>
          ) : (
            <kbd className="hidden rounded border border-line px-1.5 font-mono text-[11px] sm:block" aria-hidden="true">
              /
            </kbd>
          )}
        </label>
        <div className="sm:w-60">
          <Select value={cat} onChange={(e) => setCat(e.target.value)} className={field} aria-label="Topic">
            <option value="all">All topics ({HELP.length})</option>
            {HELP_CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c} ({counts[c]})
              </option>
            ))}
          </Select>
        </div>
      </div>

      {searching ? (
        <section aria-live="polite">
          <p className="mb-3 text-sm text-ink-soft">
            {hits.length === 0 ? "No guides match" : `${hits.length} ${hits.length === 1 ? "guide" : "guides"} for`} “{q.trim()}”
            {cat !== "all" && ` in ${cat}`}
          </p>
          {hits.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-ink-soft">
              <p>Try a shorter or different word{cat !== "all" && ", or search all topics"}.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {pick(COMMON_JOBS).map((a) => (
                  <Link key={a.id} href={`/dashboard/help/${a.id}`} className="rounded-full bg-tint px-3.5 py-2 text-sm font-semibold text-ink hover:bg-line">
                    {a.title}
                  </Link>
                ))}
              </div>
            </div>
          ) : (
            <ul className="space-y-2">
              {hits.map(({ article: a, snippet }) => (
                <li key={a.id}>
                  <Link href={`/dashboard/help/${a.id}`} className="flex gap-3 rounded-2xl border border-line bg-surface p-4 transition-colors hover:border-ink">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/20">
                      <Icon name={a.icon} className="h-5 w-5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold">
                        <Marked text={a.title} tokens={tokens} />
                        <span className="ml-2 text-xs font-semibold text-ink-soft">{a.category}</span>
                      </span>
                      <span className="mt-1 block text-[13px] leading-snug text-ink-soft">
                        <Marked text={snippet} tokens={tokens} />
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : (
        <div className="space-y-10">
          {cat === "all" && (
            <>
              <section aria-labelledby="h-onboard">
                <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                  <h2 id="h-onboard" className="font-display text-lg font-extrabold tracking-tight">
                    New here? Get set up
                  </h2>
                  <Link href="/dashboard/help/onboarding" className="text-sm font-semibold underline underline-offset-2">
                    Read the full checklist
                  </Link>
                </div>
                <ol className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5">
                  {ONBOARDING.map(([id, title], i) => (
                    <li key={id}>
                      <Link href={`/dashboard/help/${id}`} className="group block h-full overflow-hidden rounded-2xl border border-line bg-surface transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-lg">
                        <span className="relative block">
                          <CloseUp id={id} />
                          <span className="absolute left-2.5 top-2.5 flex h-7 w-7 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-ink shadow">{i + 1}</span>
                        </span>
                        <span className="flex items-center justify-between gap-2 p-3.5">
                          <span className="min-w-0">
                            <span className="block text-sm font-bold leading-snug">{title}</span>
                            <span className="text-xs text-ink-soft">
                              {visualsFor(id).length} {visualsFor(id).length === 1 ? "step" : "steps"}
                            </span>
                          </span>
                          <Icon name="arrow" className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </section>

              <section aria-labelledby="h-how">
                <h2 id="h-how" className="mb-3 font-display text-lg font-extrabold tracking-tight">
                  How do I…
                </h2>
                <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
                  {HOW_DO_I.map(([id, question]) => (
                    <li key={id}>
                      <Link href={`/dashboard/help/${id}`} className="group block h-full overflow-hidden rounded-2xl border border-line bg-surface transition-all hover:-translate-y-0.5 hover:border-ink hover:shadow-lg">
                        <CloseUp id={id} />
                        <span className="flex items-center justify-between gap-2 p-3.5">
                          <span className="min-w-0">
                            <span className="block text-sm font-bold leading-snug">{question}</span>
                            <span className="text-xs text-ink-soft">
                              {visualsFor(id).length} {visualsFor(id).length === 1 ? "step" : "steps"}
                            </span>
                          </span>
                          <Icon name="arrow" className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>

              <section aria-labelledby="h-start">
                <h2 id="h-start" className="mb-3 font-display text-lg font-extrabold tracking-tight">
                  Start here
                </h2>
                <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
                  {pick(START_HERE).map((a) => (
                    <li key={a.id}>
                      <Tile a={a} />
                    </li>
                  ))}
                </ul>
              </section>
            </>
          )}

          {HELP_CATEGORIES.map((c) => {
            const list = HELP.filter((a) => a.category === c && inCat(a));
            // the numbered cards at the top already show these
            if (!list.length || (c === "Onboarding" && cat === "all")) return null;
            return (
              <section key={c} aria-labelledby={`h-${c}`}>
                <h2 id={`h-${c}`} className="mb-3 flex items-baseline gap-2 font-display text-lg font-extrabold tracking-tight">
                  {c} <span className="text-sm font-semibold text-ink-soft">{list.length}</span>
                </h2>
                <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-4">
                  {list.map((a) => (
                    <li key={a.id}>
                      <Tile a={a} />
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      )}

      <div className="mt-10 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
        <div>
          <p className="font-display text-base font-extrabold">Can&apos;t find it?</p>
          <p className="mt-0.5 text-sm text-ink-soft">Ask Assistance. It knows WHSCOMPLY and can do much of the work for you.</p>
        </div>
        <Link href="/dashboard/assistant" className="inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-bg hover:bg-ink/85">
          <Icon name="sparkle" className="h-4 w-4" /> Ask Assistance
        </Link>
      </div>
    </div>
  );
}
