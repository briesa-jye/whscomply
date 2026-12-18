"use client";

import { useState, type ReactNode } from "react";

export type Screen = { label: string; panel: ReactNode };

/** Pill tabs over one product screen. No blurbs: the screen is the point. */
export function ScreenTabs({ screens }: { screens: Screen[] }) {
  const [active, setActive] = useState(0);
  return (
    <div className="mt-10">
      <div
        role="tablist"
        aria-label="Product screens"
        className="flex flex-wrap justify-center gap-2"
      >
        {screens.map((s, i) => (
          <button
            key={s.label}
            type="button"
            role="tab"
            aria-selected={i === active}
            onClick={() => setActive(i)}
            className={`min-h-11 rounded-full border px-5 text-sm font-semibold transition-colors ${i === active ? "border-ink bg-ink text-bg" : "border-line hover:border-ink"}`}
          >
            {s.label}
          </button>
        ))}
      </div>
      <div
        key={active}
        role="tabpanel"
        className="pop mx-auto mt-8 h-[46rem] max-w-4xl"
      >
        {screens[active].panel}
      </div>
    </div>
  );
}
