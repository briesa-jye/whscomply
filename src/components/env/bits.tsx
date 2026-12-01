"use client";

import Link from "next/link";
import { Icon } from "../Icons";
import { Pill, type Tone } from "../app/ui";
import { adapterFor } from "@/lib/env/jurisdictions";
import type { CheckItem, CheckLevel, Jurisdiction, MovementStatus } from "@/lib/env/types";

export const levelTone = (l: CheckLevel): Tone => (l === "pass" ? "ok" : l === "warn" ? "owed" : "solid");
export const levelWord = (l: CheckLevel) => (l === "pass" ? "Pass" : l === "warn" ? "Check" : "Fails");

export function LevelPill({ level }: { level: CheckLevel }) {
  return <Pill tone={levelTone(level)}>{levelWord(level)}</Pill>;
}

export function StatusPill({ status }: { status: MovementStatus }) {
  const tone: Tone = status === "verified" ? "ok" : status === "flagged" ? "solid" : "owed";
  const text = { draft: "Draft", submitted: "To verify", verified: "Verified", flagged: "Flagged" }[status];
  return <Pill tone={tone}>{text}</Pill>;
}

/** Every verdict with its reason and the next step, so there is never an unexplained badge. */
export function CheckList({ items }: { items: CheckItem[] }) {
  return (
    <ul className="divide-y divide-line">
      {items.map((i) => (
        <li key={i.id} className="flex gap-3 px-5 py-3 text-sm">
          <div className="w-16 shrink-0 pt-0.5">
            <LevelPill level={i.level} />
          </div>
          <div className="min-w-0">
            <p className="font-semibold">{i.label}</p>
            <p className="text-ink-soft">{i.reason}</p>
            {i.next && (
              <p className="mt-0.5 flex items-start gap-1.5 font-medium">
                <Icon name="arrow" className="mt-0.5 h-3.5 w-3.5 shrink-0" /> {i.next}
              </p>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function Disclaimer({ j = "NSW" }: { j?: Jurisdiction }) {
  return (
    <p className="mt-6 text-xs text-ink-soft">
      {adapterFor(j).disclaimer} Levy and emissions figures are estimates. The module records what was done in the EPA system and does not submit anything to the EPA.
    </p>
  );
}

/** Shown wherever rates, thresholds or factors are used, until each has been checked against its source. */
export function UnverifiedBanner({ show = true }: { show?: boolean }) {
  if (!show) return null;
  return (
    <p className="mb-4 flex flex-wrap items-center gap-x-2 rounded-xl border border-accent bg-accent/10 px-4 py-3 text-sm">
      <span className="font-semibold">Rules not yet verified.</span> The levy rates, tracking thresholds, levy areas and emission factors loaded here have not been checked against their sources, and the emission factors are placeholders.
      <Link href="/dashboard/environment/rules" className="font-semibold underline">See each one and its source</Link>
    </p>
  );
}
