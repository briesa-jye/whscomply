"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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

/** Cards that move along one at a time. They hold still while someone is hovering, touching or has focused them, and can be swiped by hand. */
export function ReviewCarousel({ reviews }: { reviews: Review[] }) {
  const track = useRef<HTMLUListElement>(null);
  const reduced = useSyncExternalStore(subscribeMotion, readReduced, () => false);
  const [busy, setBusy] = useState(false);

  /** Moves on by one card, going back to the start after the last one. */
  function move() {
    const el = track.current;
    const card = el?.firstElementChild as HTMLElement | null;
    if (!el || !card) return;
    const step = card.offsetWidth + parseFloat(getComputedStyle(el).columnGap || "0");
    const atEnd = el.scrollLeft >= el.scrollWidth - el.clientWidth - 4;
    el.scrollTo({ left: atEnd ? 0 : el.scrollLeft + step, behavior: "smooth" });
  }

  const running = !busy && !reduced;
  useEffect(() => {
    if (!running) return;
    const t = window.setInterval(() => !document.hidden && move(), EVERY);
    return () => window.clearInterval(t);
  });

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
    </div>
  );
}
