import { Icon } from "./Icons";
import { Eyebrow } from "./Sections";
import { REVIEWS } from "@/lib/reviews";
import { CONTACT_EMAIL } from "@/lib/site";

const REVIEW_LINK = `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("Our WHSCOMPLY review")}&body=${encodeURIComponent(
  "Our review:\n\n\nName:\nRole:\nBusiness:\nState:\n\nYou may publish this review with these details on the WHSCOMPLY website: yes / no",
)}`;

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

export function Reviews() {
  return (
    <section id="reviews" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5 sm:px-8">
      <div data-reveal>
        <Eyebrow>Reviews</Eyebrow>
        <h2 className="mt-5 max-w-2xl font-display text-[clamp(2rem,4.2vw,3.5rem)] font-extrabold leading-[1.02] tracking-tight">
          What builders say, in their own words.
        </h2>
        {REVIEWS.some((r) => r.sample) && <p className="mt-4 text-ink-soft">These are examples to show the layout, not customer reviews. Real ones are on the way.</p>}
      </div>

      {REVIEWS.length > 0 ? (
        <ul data-stagger className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {REVIEWS.map((r) => (
            <li key={`${r.name}-${r.company}`}>
              <figure className="flex h-full flex-col gap-5 rounded-3xl border border-line bg-surface p-7">
                <div className="flex items-center justify-between gap-3">
                  {r.rating ? <Stars n={r.rating} /> : <span />}
                  {r.sample && <span className="rounded-full bg-tint px-3 py-1 text-xs font-bold uppercase tracking-wider">Example</span>}
                </div>
                <blockquote className="flex-1 text-lg leading-relaxed">&ldquo;{r.quote}&rdquo;</blockquote>
                <figcaption className="border-t border-line pt-4">
                  <span className="block font-bold">{r.name}</span>
                  <span className="block text-sm text-ink-soft">
                    {r.role}, {r.company}
                    {r.state && ` · ${r.state}`}
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      ) : (
        <div data-reveal className="mt-10 flex flex-col gap-8 rounded-[2rem] border border-line bg-surface p-8 sm:p-12 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <p className="font-display text-2xl font-extrabold leading-snug">Be one of the first builders to review WHSCOMPLY.</p>
            <p className="mt-3 text-ink-soft">
              We only publish reviews from people who use it, with their permission, so there are none here yet. Tried it on your site? Tell us what
              worked and what did not.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={REVIEW_LINK} className="inline-flex items-center gap-2 rounded-full bg-ink px-7 py-3.5 font-semibold text-bg hover:bg-ink/85">
              Send your review <Icon name="arrow" className="h-4 w-4" />
            </a>
            <a href="/demo" className="inline-flex items-center rounded-full border border-ink/30 px-7 py-3.5 font-semibold hover:border-ink hover:bg-tint">
              Book a demo
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
