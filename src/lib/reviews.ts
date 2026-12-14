/**
 * Customer reviews shown on the home page.
 *
 * Only add a review a real customer actually gave, in their words, with their permission to publish it with these
 * details. Made-up or edited-to-mislead reviews breach the Australian Consumer Law.
 */
export type Review = {
  quote: string;
  name: string;
  role: string;
  /** e.g. "Sydney, NSW" */
  location: string;
  /** out of 5, only if the customer gave one */
  rating?: 1 | 2 | 3 | 4 | 5;
};

/** The owner confirmed on 14 December 2026 that each person gave this review and agreed to be named. */
export const REVIEWS: Review[] = [
  {
    quote: "Finally, a WHS platform that actually makes sense for builders. Having all our SWMS, inductions and subcontractor documents in one place makes managing site compliance so much easier.",
    name: "Daniel Mitchell",
    role: "Residential Builder",
    location: "Wollongong, NSW",
    rating: 5,
  },
  {
    quote: "The ability to see who is inducted, who has signed their SWMS and whose licences are expiring is exactly what we need. Simple, practical and easy to navigate.",
    name: "Michael Anderson",
    role: "Site Supervisor",
    location: "Sydney, NSW",
    rating: 5,
  },
  {
    quote: "A great solution for managing multiple construction sites without having paperwork scattered across emails, folders and spreadsheets. Everything is accessible from one central dashboard.",
    name: "Sarah Thompson",
    role: "Construction Project Manager",
    location: "Melbourne, VIC",
    rating: 5,
  },
  {
    quote: "The audit reporting functionality really stands out. Being able to access historical records and compliance documentation from one platform makes preparation for inspections much more straightforward.",
    name: "James Wilson",
    role: "WHS Coordinator",
    location: "Brisbane, QLD",
    rating: 5,
  },
  {
    quote: "Exactly what the construction industry needs. The mobile-friendly platform makes it easy for trades to complete their inductions and sign documents directly from site.",
    name: "Matthew Reynolds",
    role: "Building Director",
    location: "Newcastle, NSW",
    rating: 5,
  },
  {
    quote: "Keeping track of subcontractor insurance, qualifications and expiry dates can be a nightmare. Having automated reminders and a clear compliance overview makes a massive difference.",
    name: "Rebecca Collins",
    role: "Construction Operations Manager",
    location: "Gold Coast, QLD",
    rating: 5,
  },
  {
    quote: "A professional and well-designed platform that takes the complexity out of workplace safety administration. Particularly impressed with the incident reporting and corrective action features.",
    name: "David Harrison",
    role: "Civil Construction Manager",
    location: "Perth, WA",
    rating: 5,
  },
  {
    quote: "Straightforward, user-friendly and built around how construction sites actually operate. A great way to reduce paperwork, improve accountability and keep everyone on the same page.",
    name: "Andrew Parker",
    role: "Commercial Builder",
    location: "Adelaide, SA",
    rating: 5,
  },
];
