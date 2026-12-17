"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { arrowFor, type Shot, type VisualStep } from "@/lib/help-visuals";

/** A screenshot with a ring, a number and an arrow on each thing to press. Pressing a ring goes to the next step. */
function Picture({ shot, alt, onNext, phone }: { shot: Shot; alt: string; onNext: () => void; phone?: boolean }) {
  const length = phone ? 130 : 90;
  const many = shot.marks.length > 1;
  // on a phone things sit too close for several arrows, so each ring just carries its number
  const arrows = !phone || !many;
  return (
    <div className={`relative overflow-hidden rounded-2xl border border-line bg-tint shadow-lg ${phone ? "mx-auto max-w-[22rem]" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={shot.src} alt={alt} width={shot.width} height={shot.height} loading="lazy" className="block h-auto w-full" />
      <svg viewBox={`0 0 ${shot.width} ${shot.height}`} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full">
        {shot.marks.map((m, i) => {
          const [x, y, w, h] = [m.box[0] * shot.width, m.box[1] * shot.height, m.box[2] * shot.width, m.box[3] * shot.height];
          const a = arrowFor(m.box, shot.width, shot.height, length, shot.marks.filter((o) => o !== m).map((o) => o.box));
          const angle = (Math.atan2(a.to.y - a.from.y, a.to.x - a.from.x) * 180) / Math.PI;
          return (
            <g key={i}>
              <rect x={x - 5} y={y - 5} width={w + 10} height={h + 10} rx="14" fill="none" stroke="#fff" strokeWidth="8" />
              <rect className="ring" x={x - 5} y={y - 5} width={w + 10} height={h + 10} rx="14" fill="none" stroke="#f2621f" strokeWidth="4" />
              {!arrows && (
                <g>
                  <circle cx={Math.min(x + w, shot.width - 30)} cy={Math.max(y, 30)} r="24" fill="#f2621f" stroke="#fff" strokeWidth="4" />
                  <text x={Math.min(x + w, shot.width - 30)} y={Math.max(y, 30)} dy="0.35em" textAnchor="middle" fontSize="28" fontWeight="800" fill="#fff">
                    {i + 1}
                  </text>
                </g>
              )}
              {arrows && (
              <g className="nudge" style={{ "--nx": `${Math.cos((angle * Math.PI) / 180) * 7}px`, "--ny": `${Math.sin((angle * Math.PI) / 180) * 7}px` } as React.CSSProperties}>
                <g stroke="#fff" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none">
                  <path d={`M${a.from.x} ${a.from.y}L${a.to.x} ${a.to.y}`} />
                  <path d="M-16 -13L0 0L-16 13" transform={`translate(${a.to.x} ${a.to.y}) rotate(${angle})`} />
                </g>
                <g stroke="#f2621f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none">
                  <path d={`M${a.from.x} ${a.from.y}L${a.to.x} ${a.to.y}`} />
                  <path d="M-16 -13L0 0L-16 13" transform={`translate(${a.to.x} ${a.to.y}) rotate(${angle})`} />
                </g>
                {many && (
                  <g>
                    <circle cx={a.from.x} cy={a.from.y} r="17" fill="#f2621f" stroke="#fff" strokeWidth="3" />
                    <text x={a.from.x} y={a.from.y} dy="0.35em" textAnchor="middle" fontSize="20" fontWeight="800" fill="#fff">
                      {i + 1}
                    </text>
                  </g>
                )}
              </g>
              )}
            </g>
          );
        })}
      </svg>
      {shot.marks.map((m, i) => (
        <button
          key={i}
          type="button"
          onClick={onNext}
          aria-label={`${m.say ?? "Highlighted"}: show the next step`}
          className="absolute cursor-pointer rounded-lg hover:bg-accent/15"
          style={{ left: `${m.box[0] * 100}%`, top: `${m.box[1] * 100}%`, width: `${m.box[2] * 100}%`, height: `${m.box[3] * 100}%` }}
        />
      ))}
    </div>
  );
}

/** What each number on the picture means. */
function Legend({ shot }: { shot: Shot }) {
  if (!shot.marks.length) return null;
  return (
    <ol className="mt-3 flex flex-wrap gap-2">
      {shot.marks.map((m, i) => (
        <li key={i} className="flex items-center gap-2 rounded-full border border-line bg-surface py-1.5 pl-1.5 pr-3.5 text-sm font-semibold">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-extrabold text-ink">{i + 1}</span>
          {m.say}
        </li>
      ))}
    </ol>
  );
}

export function Walkthrough({ steps, open, next: onward = [] }: { steps: VisualStep[]; open?: { href: string; label: string }; next?: { id: string; title: string }[] }) {
  const [at, setAt] = useState(0);
  const step = steps[at];
  const last = at === steps.length - 1;
  const go = (n: number) => setAt(Math.min(steps.length - 1, Math.max(0, n)));
  const next = () => go(last ? 0 : at + 1);

  return (
    <section
      aria-label="Step by step"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(at + 1);
        if (e.key === "ArrowLeft") go(at - 1);
      }}
    >
      {steps.length > 1 && (
        <ol className="mb-4 flex flex-wrap gap-2">
          {steps.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => go(i)}
                aria-current={i === at ? "step" : undefined}
                className={`flex min-h-10 items-center gap-2 rounded-full px-3.5 py-2 text-sm font-semibold transition-colors ${i === at ? "bg-ink text-bg" : "border border-line bg-surface hover:border-ink"}`}
              >
                <span className="text-xs font-extrabold">{i + 1}</span>
                <span className={i === at ? "" : "max-sm:sr-only"}>{s.title}</span>
              </button>
            </li>
          ))}
        </ol>
      )}

      <div aria-live="polite">
        <h2 className="font-display text-lg font-extrabold tracking-tight">{step.title}</h2>
        <p className="mt-1 max-w-2xl text-[15px] text-ink-soft">{step.text}</p>
      </div>

      {/* the picture matches the screen you are on */}
      <div key={at} className="mt-4">
        <div className="max-lg:hidden">
          <Picture shot={step.desktop} alt={`Screen for: ${step.title}`} onNext={next} />
          <Legend shot={step.desktop} />
        </div>
        <div className="lg:hidden">
          <Picture shot={step.phone} alt={`Screen for: ${step.title}`} onNext={next} phone />
          <Legend shot={step.phone} />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {steps.length > 1 && (
          <>
            <button type="button" onClick={() => go(at - 1)} disabled={at === 0} className="min-h-11 rounded-full border border-line bg-surface px-5 text-sm font-semibold hover:border-ink disabled:opacity-40">
              Back
            </button>
            {last && onward[0] ? (
              <Link href={`/dashboard/help/${onward[0].id}`} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-5 text-sm font-semibold text-bg hover:bg-ink/85">
                Next guide: {onward[0].title} <Icon name="arrow" className="h-4 w-4" />
              </Link>
            ) : (
              <button type="button" onClick={next} className="min-h-11 rounded-full bg-ink px-5 text-sm font-semibold text-bg hover:bg-ink/85">
                {last ? "Start again" : "Next step"}
              </button>
            )}
            {last && onward[0] && (
              <button type="button" onClick={() => setAt(0)} className="min-h-11 rounded-full border border-line bg-surface px-5 text-sm font-semibold hover:border-ink">
                Start again
              </button>
            )}
            <span className="text-xs font-semibold text-ink-soft">
              Step {at + 1} of {steps.length}
            </span>
          </>
        )}
        {open && (
          <Link href={open.href} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-ink hover:bg-accent/85 sm:ml-auto">
            {open.label} <Icon name="arrow" className="h-4 w-4" />
          </Link>
        )}
      </div>

      {last && onward.length > 0 && (
        <div className="mt-6 border-t border-line pt-5">
          <p className="text-xs font-bold uppercase tracking-wider text-ink-soft">What next</p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {onward.map((g) => (
              <li key={g.id}>
                <Link href={`/dashboard/help/${g.id}`} className="inline-flex min-h-10 items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-ink">
                  {g.title} <Icon name="arrow" className="h-3.5 w-3.5" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
