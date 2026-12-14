"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "./Icons";
import type { Review } from "@/lib/reviews";

const EVERY = 4500;

const subscribeMotion = (cb: () => void) => {
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const readReduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function Stars({ n }: { n: number }) {
  return (
    <p className="flex gap-0.5 text-lg leading-none text-accent" role="img" aria-label={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} aria-hidden="true" className={i <= n ? "" : "opacity-25"}>
          ★
        </span>
      ))}
    </p>
  );
}

/** Cards that move along one at a time. They hold still while someone is reading, touching or has pressed pause. */
export function ReviewCarousel({ reviews }: { reviews: Review[] }) {
  const track = useRef<HTMLUListElement>(null);
  const reduced = useSyncExternalStore(subscribeMotion, readReduced, () => false);
  const [paused, setPaused] = useState(false);
  const [busy, setBusy] = useState(false);

  /** Moves by one card, going back to the start after the last one. */
  function move(dir: 1 | -1) {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const step = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    const end = el.scrollWidth - el.clientWidth;
    let to = el.scrollLeft + dir * step;
    if (dir === 1 && el.scrollLeft >= end - 4) to = 0;
    if (dir === -1 && el.scrollLeft <= 4) to = end;
    el.scrollTo({ left: to, behavior: reduced ? "auto" : "smooth" });
  }

  const running = !paused && !busy && !reduced;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => !document.hidden && move(1), EVERY);
    return () => window.clearInterval(t);
  });

  const round = "flex h-11 w-11 items-center justify-center rounded-full border border-ink/30 hover:border-ink hover:bg-tint";

  return (
    <div
      className="mt-10"
      onMouseEnter={() => setBusy(true)}
      onMouseLeave={() => setBusy(false)}
      onFocusCapture={() => setBusy(true)}
      onBlurCapture={() => setBusy(false)}
      onTouchStart={() => setBusy(true)}
      onTouchEnd={() => setBusy(false)}
    >
      <ul
        ref={track}
        tabIndex={0}
        aria-label="Reviews"
        className="flex snap-x snap-mandatory gap-5 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {reviews.map((r) => (
          <li key={r.quote} className="w-[85%] shrink-0 snap-start sm:w-[calc(50%-0.625rem)] lg:w-[calc(33.333%-0.834rem)]">
            <figure className="flex h-full flex-col gap-5 rounded-3xl border border-line bg-surface p-7">
              {r.rating && <Stars n={r.rating} />}
              <blockquote className="flex-1 text-lg leading-relaxed">&ldquo;{r.quote}&rdquo;</blockquote>
              <figcaption className="border-t border-line pt-4">
                <span className="block font-bold">{r.name}</span>
                <span className="block text-sm text-ink-soft">{r.role} · {r.location}</span>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
      <div className="mt-5 flex items-center justify-end gap-2">
        {!reduced && (
          <button type="button" onClick={() => setPaused(!paused)} className="mr-2 text-sm font-semibold text-ink-soft underline underline-offset-2 hover:text-ink">
            {paused ? "Play" : "Pause"}
          </button>
        )}
        <button type="button" onClick={() => move(-1)} aria-label="Previous review" className={round}>
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
        </button>
        <button type="button" onClick={() => move(1)} aria-label="Next review" className={round}>
          <Icon name="arrow" className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
