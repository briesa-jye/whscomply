import { ReviewCarousel } from "./ReviewCarousel";
import { Eyebrow } from "./Sections";
import { REVIEWS } from "@/lib/reviews";

export function Reviews() {
  if (!REVIEWS.length) return null;
  return (
    <section id="reviews" className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5 sm:px-8">
      <div data-reveal>
        <Eyebrow>Reviews</Eyebrow>
        <h2 className="mt-5 max-w-2xl font-display text-[clamp(2rem,4.2vw,3.5rem)] font-extrabold leading-[1.02] tracking-tight">
          What builders say, in their own words.
        </h2>
      </div>
      <ReviewCarousel reviews={REVIEWS} />
    </section>
  );
}
