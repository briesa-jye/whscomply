"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/Icons";

/** Three made-up jobs that play through in turn beside the hero headline. Each card says "Example". */
const SCENES = [
  {
    initials: "F1",
    title: "Concrete pour, Level 3",
    sub: "Before work starts · Example",
    steps: [
      ["SWMS signed", "9 of 9"],
      ["Inductions checked", "All current"],
      ["High risk licences", "3 valid"],
      ["Crane inspection", "7:05am"],
    ],
    doing: [
      "Collecting signatures…",
      "Checking inductions…",
      "Checking licences…",
      "Logging the inspection…",
    ],
    done: "Crew is cleared to start",
  },
  {
    initials: "S2",
    title: "New subcontractor",
    sub: "Prequalification · Example",
    steps: [
      ["Public liability", "In date"],
      ["WorkCover policy", "In date"],
      ["SWMS received", "2 files"],
      ["Workers inducted", "5 of 5"],
    ],
    doing: [
      "Reading the insurance…",
      "Checking WorkCover…",
      "Filing the SWMS…",
      "Inducting the crew…",
    ],
    done: "Subbie is ready for site",
  },
  {
    initials: "NM",
    title: "Near miss, Level 2",
    sub: "Incident close-out · Example",
    steps: [
      ["Reported with photos", "3 photos"],
      ["Area made safe", "10:24am"],
      ["Root cause recorded", "Done"],
      ["Actions assigned", "2 actions"],
    ],
    doing: [
      "Saving the report…",
      "Recording the controls…",
      "Writing the cause…",
      "Assigning actions…",
    ],
    done: "Every step is on the record",
  },
];

export function HeroDemo() {
  const [scene, setScene] = useState(0);
  const [done, setDone] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const current = SCENES[scene];
  const total = current.steps.length;

  useEffect(() => {
    let outer: ReturnType<typeof setTimeout>;
    let inner: ReturnType<typeof setTimeout> | undefined;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // no movement: show the first job already finished
      outer = setTimeout(() => setDone(SCENES[0].steps.length), 0);
    } else if (done < total) {
      outer = setTimeout(() => setDone((d) => d + 1), done === 0 ? 900 : 1500);
    } else {
      outer = setTimeout(() => {
        setLeaving(true);
        inner = setTimeout(() => {
          setScene((s) => (s + 1) % SCENES.length);
          setDone(0);
          setLeaving(false);
        }, 450);
      }, 3200);
    }
    return () => {
      clearTimeout(outer);
      clearTimeout(inner);
    };
  }, [done, total, scene]);

  const complete = done >= total;
  const status = complete ? current.done : current.doing[done];

  return (
    <div
      aria-hidden="true"
      className={`mx-auto w-full max-w-md transition-all duration-500 ${leaving ? "translate-y-3 opacity-0" : "opacity-100"}`}
    >
      <div className="rounded-2xl bg-white p-5 text-ink shadow-[0_30px_70px_-20px_rgb(0_0_0/0.6)]">
        <div className="flex items-center gap-3 border-b border-line pb-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent/25 text-sm font-bold">
            {current.initials}
          </span>
          <div className="min-w-0">
            <p className="truncate font-bold leading-tight">{current.title}</p>
            <p className="truncate text-xs text-ink-soft">{current.sub}</p>
          </div>
        </div>
        {/* fixed height, so the card does not jump as rows arrive */}
        <ul className="min-h-[11.5rem]">
          {current.steps.slice(0, done).map(([label, detail], i) => (
            <li
              key={`${scene}-${label}`}
              className="pop flex items-center justify-between gap-3 border-b border-line py-3 text-sm last:border-0"
            >
              <span className="flex min-w-0 items-center gap-2.5 font-medium">
                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-accent">
                  <Icon name="check" className="h-2.5 w-2.5" />
                </span>
                <span className="truncate">{label}</span>
              </span>
              <span
                className={`shrink-0 text-xs ${i === done - 1 && !complete ? "font-semibold" : "text-ink-soft"}`}
              >
                {detail}
              </span>
            </li>
          ))}
        </ul>
      </div>
      <div
        className={`ml-auto mt-4 flex w-[88%] items-center gap-3 rounded-2xl p-4 text-sm font-semibold shadow-[0_24px_50px_-20px_rgb(0_0_0/0.6)] transition-colors duration-300 ${complete ? "bg-accent text-ink" : "bg-white text-ink"}`}
      >
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-ink text-bg">
          {complete ? (
            <Icon name="check" className="h-4 w-4" />
          ) : (
            <span className="typing-dots">
              <i />
              <i />
              <i />
            </span>
          )}
        </span>
        <span key={status} className="pop">
          {status}
        </span>
      </div>
    </div>
  );
}
