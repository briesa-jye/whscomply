"use client";

import { useState, type ReactNode } from "react";
import { Icon, type IconName } from "@/components/Icons";

export type Job = {
  label: string;
  icon: IconName;
  line: string;
  panel: ReactNode;
};

/** Pick a job on the left, see that screen of the app on the right. */
export function JobPicker({ jobs }: { jobs: Job[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="mt-12 grid grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[0.75fr_1.25fr]">
      <div className="rounded-2xl border border-line bg-tint/60 p-3 lg:sticky lg:top-28">
        <p className="px-3 pb-3 pt-1 text-xs text-ink-soft">
          What do you need to get done?
        </p>
        <ul>
          {jobs.map((job, i) => {
            const on = i === active;
            return (
              <li key={job.label} className="border-t border-line">
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => setActive(i)}
                  className={`my-1 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 py-3 text-left transition-all duration-200 ${on ? "bg-surface pl-5 shadow-sm" : "hover:bg-surface hover:pl-5"}`}
                >
                  <Icon name={job.icon} className="h-5 w-5 shrink-0" />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{job.label}</span>
                    {on && (
                      <span className="pop block text-sm leading-snug text-ink-soft">
                        {job.line}
                      </span>
                    )}
                  </span>
                  <Icon
                    name="arrow"
                    className={`h-4 w-4 shrink-0 ${on ? "" : "opacity-40"}`}
                  />
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <div key={active} className="pop min-w-0">
        {jobs[active].panel}
      </div>
    </div>
  );
}
