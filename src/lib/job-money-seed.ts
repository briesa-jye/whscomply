import { addDays } from "@/lib/data";
import { DEFAULT_BUDGET, type Claim, type JobBudget, type Variation } from "@/lib/job-money";

/** Demo money for one live job. */
export const seedJobBudgets: JobBudget[] = [
  {
    ...DEFAULT_BUDGET,
    id: "jb-1",
    projectId: "p-marsh",
    items: [
      { id: "bi-1", name: "Preliminaries", value: 280000, budget: 250000, spent: 118000 },
      { id: "bi-2", name: "Demolition and earthworks", value: 240000, budget: 205000, spent: 207500 },
      { id: "bi-3", name: "Concrete and structure", value: 980000, budget: 850000, spent: 402000 },
      { id: "bi-4", name: "Facade and roofing", value: 620000, budget: 540000, spent: 0 },
      { id: "bi-5", name: "Services", value: 540000, budget: 470000, spent: 36000 },
      { id: "bi-6", name: "Fit-out and finishes", value: 540000, budget: 465000, spent: 0 },
    ],
  },
];

export const seedVariations: Variation[] = [
  { id: "va-1", projectId: "p-marsh", number: "V-001", title: "Remove buried footing", description: "An old concrete footing was found under the north boundary. Break out, cart away and backfill.", cost: 14200, price: 17750, days: 3, status: "Approved", createdOn: addDays(-40), sentOn: addDays(-39), decidedOn: addDays(-36), approvedBy: "Grant Harlow" },
  { id: "va-2", projectId: "p-marsh", number: "V-002", title: "Upgrade entry glazing", description: "Client request: double-glazed entry wall in place of the single glazing in the contract.", cost: 21500, price: 26900, days: 0, status: "Sent", createdOn: addDays(-6), sentOn: addDays(-5) },
];

const lines = (p1: number, p2: number, p3: number, p5: number, v1: number) => [
  { refId: "bi-1", name: "Preliminaries", value: 280000, pct: p1 },
  { refId: "bi-2", name: "Demolition and earthworks", value: 240000, pct: p2 },
  { refId: "bi-3", name: "Concrete and structure", value: 980000, pct: p3 },
  { refId: "bi-4", name: "Facade and roofing", value: 620000, pct: 0 },
  { refId: "bi-5", name: "Services", value: 540000, pct: p5 },
  { refId: "bi-6", name: "Fit-out and finishes", value: 540000, pct: 0 },
  { refId: "va-1", name: "V-001 Remove buried footing", value: 17750, pct: v1 },
];

export const seedClaims: Claim[] = [
  // (280,000 x 25%) + (240,000 x 80%) = 262,000 less 5% retention
  { id: "pc-1", projectId: "p-marsh", number: "PC-001", date: addDays(-48), status: "Paid", lines: lines(25, 80, 0, 0, 0).slice(0, 6), retention: 13100, previous: 0, sentOn: addDays(-48), dueOn: addDays(-34), paidOn: addDays(-35), paid: 273790 },
  // 112,000 + 240,000 + 343,000 + 27,000 + 17,750 = 739,750 less 5% retention
  { id: "pc-2", projectId: "p-marsh", number: "PC-002", date: addDays(-18), status: "Sent", lines: lines(40, 100, 35, 5, 100), retention: 36987.5, previous: 248900, sentOn: addDays(-18), dueOn: addDays(-4) },
];
