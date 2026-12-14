/**
 * Customer reviews shown on the home page.
 *
 * Only add a review a real customer actually gave, in their words, with their permission to publish it with these
 * details. Made-up or edited-to-mislead reviews breach the Australian Consumer Law. While the list is empty the
 * home page invites customers to send one instead.
 */
export type Review = {
  quote: string;
  name: string;
  role: string;
  company: string;
  /** e.g. "NSW" */
  state?: string;
  /** out of 5, only if the customer gave one */
  rating?: 1 | 2 | 3 | 4 | 5;
  /** placeholder text, not from a customer: the card says "Example" */
  sample?: boolean;
};

/** Placeholders for layout. Replace each with a real review and delete its `sample` line. */
export const REVIEWS: Review[] = [
  {
    quote: "Everyone signs the SWMS on their phone before they start, so I am not chasing paper at the end of the week.",
    name: "Sample site manager",
    role: "Site manager",
    company: "Residential builder",
    state: "NSW",
    rating: 5,
    sample: true,
  },
  {
    quote: "We see an expiring ticket or insurance before the person turns up at the gate, not after.",
    name: "Sample director",
    role: "Director",
    company: "Commercial fit-out",
    state: "VIC",
    rating: 5,
    sample: true,
  },
  {
    quote: "When we were asked for records, the pack took minutes to pull together instead of days.",
    name: "Sample WHS lead",
    role: "WHS coordinator",
    company: "Civil contractor",
    state: "QLD",
    rating: 4,
    sample: true,
  },
];
