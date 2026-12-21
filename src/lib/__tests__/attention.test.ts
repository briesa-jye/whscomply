/**
 * Characterisation tests (overhaul phase A0): what needs attention today, and when a ticket or document is
 * counted as expiring. The notification service (plan item B4) reuses these rules on a server, so they must not drift.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { attentionFor } from "../attention";
import {
  approvalBlockers,
  daysUntil,
  expiryOf,
  rating,
  signOnBlockers,
  type Action,
  type Incident,
  type Risk,
  type Subcontractor,
  type Swms,
  type Worker,
} from "../data";
import type { InductionReminder } from "../induction";

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
});
afterAll(() => vi.useRealTimers());

/** n days from the pinned "today" (15 June 2026) */
const day = (n: number) => {
  const d = new Date(2026, 5, 15 + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

describe("when something is expiring", () => {
  it("counts whole days to a date, negative once it has passed", () => {
    expect(daysUntil(day(0))).toBe(0);
    expect(daysUntil(day(10))).toBe(10);
    expect(daysUntil(day(-3))).toBe(-3);
  });
  it("is expired the day after, and soon on the day itself up to the warning window", () => {
    expect(expiryOf(day(-1), 30)).toBe("expired");
    expect(expiryOf(day(0), 30)).toBe("soon");
    expect(expiryOf(day(30), 30)).toBe("soon");
    expect(expiryOf(day(31), 30)).toBe("valid");
    expect(expiryOf(null, 30)).toBe("none");
  });
  it("uses the warning window it is given", () => {
    expect(expiryOf(day(45), 60)).toBe("soon");
    expect(expiryOf(day(45), 30)).toBe("valid");
    expect(expiryOf(day(1), 0)).toBe("valid");
  });
});

describe("who can be approved and who can sign on", () => {
  const card = { id: "t1", kind: "General construction induction (white card)", number: "1", expires: null };
  const crane = { id: "t2", kind: "High risk work licence, crane", number: "2", expires: day(-1) };
  it("needs a white card", () => {
    expect(approvalBlockers({ tickets: [] })).toEqual(["No white card on file"]);
    expect(approvalBlockers({ tickets: [card] })).toEqual([]);
  });
  it("blocks an expired ticket, singular and plural", () => {
    expect(approvalBlockers({ tickets: [card, crane] })).toEqual(["Expired ticket"]);
    expect(approvalBlockers({ tickets: [card, crane, { ...crane, id: "t3" }] })).toEqual(["Expired tickets"]);
  });
  it("blocks on an unapproved contractor first, then the site onboarding", () => {
    expect(approvalBlockers({ tickets: [card] }, { approved: false })).toEqual(["Contractor not approved"]);
    expect(approvalBlockers({ tickets: [card] }, { approved: true }, false)).toEqual(["Site onboarding not approved"]);
  });
  it("also needs the site induction to sign on", () => {
    const w = { tickets: [card], inducted: [] as string[] };
    expect(signOnBlockers(w, "p1")).toEqual(["Needs a site induction first"]);
    expect(signOnBlockers({ ...w, inducted: ["p1"] }, "p1")).toEqual([]);
  });
});

describe("risk rating", () => {
  it("bands likelihood times consequence", () => {
    expect(rating(1, 1)).toBe("Low");
    expect(rating(2, 2)).toBe("Low");
    expect(rating(1, 5)).toBe("Medium");
    expect(rating(3, 3)).toBe("Medium");
    expect(rating(2, 5)).toBe("High");
    expect(rating(4, 4)).toBe("Extreme");
    expect(rating(5, 5)).toBe("Extreme");
  });
});

const none = {
  workers: [] as Worker[],
  subs: [] as Subcontractor[],
  swms: [] as Swms[],
  invites: [],
  actions: [] as Action[],
  risks: [] as Risk[],
  incidents: [] as Incident[],
  talks: [],
  permits: [],
  plant: [],
  chemicals: [],
  pendingChemicals: [],
  drills: [],
  docs: [],
  visitors: [],
  defects: [],
  rfis: [],
  schedules: [],
  inspections: [],
  requests: [],
  onboardings: [],
  inductionReminders: [] as InductionReminder[],
  warnDays: 30,
  notify: { tickets: true, insurances: true, actions: true, incidents: true },
  projectName: (id: string) => `Project ${id}`,
  workerName: (id: string) => `Worker ${id}`,
  subName: (id: string) => `Sub ${id}`,
};
const run = (over: Partial<typeof none>) => attentionFor({ ...none, ...over } as never);

const worker = (expires: string | null, kind = "First aid"): Worker => ({
  id: "w1",
  name: "Ryan Dunn",
  role: "Carpenter",
  company: "own",
  phone: "",
  projects: ["p1"],
  tickets: [{ id: "t1", kind, number: "9", expires }],
  inducted: [],
});
const action = (due: string, status: Action["status"] = "Open"): Action => ({
  id: "a1",
  projectId: "p1",
  title: "Fix guard rail",
  source: "Manual",
  sourceLabel: "Site walk",
  owner: "Sam Kowalski",
  due,
  status,
});
const risk = (review: string, status: Risk["status"] = "Open"): Risk => ({
  id: "r1",
  projectId: "p1",
  hazard: "Falls from height",
  category: "Falls",
  likelihood: 3,
  consequence: 4,
  controls: "",
  resL: 1,
  resC: 4,
  owner: "Sam Kowalski",
  review,
  status,
});
const incident = (o: Partial<Incident> = {}): Incident => ({
  id: "i1",
  projectId: "p1",
  type: "Near miss",
  title: "Dropped tie",
  date: day(-1),
  time: "10:00",
  location: "",
  reporter: "Ryan Dunn",
  people: "",
  description: "",
  severity: "Low",
  notifiable: false,
  status: "Reported",
  cause: "",
  ...o,
});

describe("what needs attention", () => {
  it("is empty when nothing is due", () => {
    expect(run({})).toEqual([]);
  });
  it("lists a ticket that is expiring or expired, and not one that is fine", () => {
    expect(run({ workers: [worker(day(10))] })[0]).toMatchObject({ kind: "ticket", where: "Ticket expiring", due: "In 10 days" });
    expect(run({ workers: [worker(day(-4))] })[0]).toMatchObject({ kind: "ticket", due: "Expired 4 days ago", tone: "owed" });
    expect(run({ workers: [worker(day(90))] })).toEqual([]);
    expect(run({ workers: [worker(null)] })).toEqual([]);
  });
  it("reminds a high risk work licence at 90, 30 and 7 days, each as its own item", () => {
    const hrw = (n: number) => run({ workers: [worker(day(n), "High risk work licence")] });
    expect(hrw(91)).toEqual([]);
    expect(hrw(90)[0]).toMatchObject({ id: "t-t1-90", where: "Licence expiring: 90-day reminder", due: "In 90 days" });
    expect(hrw(30)[0]).toMatchObject({ id: "t-t1-30" });
    expect(hrw(7)[0]).toMatchObject({ id: "t-t1-7", where: "Licence expiring: 7-day reminder" });
    expect(hrw(-4)[0]).toMatchObject({ due: "Expired 4 days ago", tone: "owed" });
  });
  it("reminds the older per-kind licences and the yellow and gold cards the same way", () => {
    expect(run({ workers: [worker(day(60), "High risk work licence, crane")] })[0]).toMatchObject({ id: "t-t1-90" });
    expect(run({ workers: [worker(day(60), "Gold card (telehandler)")] })[0]).toMatchObject({ id: "t-t1-90" });
    expect(run({ workers: [worker(day(60), "First aid")] })).toEqual([]);
  });
  it("raises one item for the licences and cards waiting to be checked", () => {
    const w = worker(day(300), "High risk work licence");
    w.tickets[0].status = "pending_verification";
    expect(run({ workers: [w] })[0]).toMatchObject({ id: "licence-checks", title: "1 licence or card to check", href: "/dashboard/people/checks" });
    w.tickets[0].status = undefined;
    expect(run({ workers: [w] })).toEqual([]);
  });
  it("puts the licences to check ahead of things that are only overdue, because they stop a sign-on today", () => {
    const w = worker(day(300), "High risk work licence");
    w.tickets[0].status = "pending_verification";
    const lapsed = { ...worker(day(-12)), id: "w2", name: "Jae Kim" };
    const list = run({ workers: [w, lapsed], actions: [action(day(-40))] });
    expect(list.map((x) => x.id)[0]).toBe("licence-checks");
    expect(list.length).toBe(3);
  });
  it("lists workers who have to redo a site induction ahead of overdue things, and those whose runs out soon after", () => {
    const list = run({
      actions: [action(day(-40))],
      inductionReminders: [{ projectId: "p1", redo: ["a", "b"], expired: ["c"], soon: [{ workerId: "d", expires: day(12) }, { workerId: "e", expires: day(5) }] }],
    });
    expect(list[0]).toMatchObject({ id: "induction-redo-p1", kind: "induction", title: "3 workers have to redo the site induction", href: "/dashboard/inductions", tone: "owed", due: "Before they sign on" });
    expect(list[0].where).toContain("2 after a change, 1 expired");
    const soon = list.find((x) => x.id === "induction-soon-p1");
    expect(soon).toMatchObject({ title: "2 site inductions run out soon", due: "In 5 days", tone: "neutral" });
    expect(soon?.where).toContain("and others");
    expect(run({ inductionReminders: [] })).toEqual([]);
    expect(run({ inductionReminders: [{ projectId: "p1", redo: ["a"], expired: [], soon: [] }] })[0].title).toBe("1 worker has to redo the site induction");
  });
  it("respects the settings switches for tickets, documents, actions and incidents", () => {
    const off = { tickets: false, insurances: false, actions: false, incidents: false };
    expect(run({ workers: [worker(day(-4))], notify: off })).toEqual([]);
    expect(run({ actions: [action(day(-2))], notify: off })).toEqual([]);
    expect(run({ incidents: [incident()], notify: off })).toEqual([]);
  });
  it("lists an open action from a week before it is due, owed once due or overdue", () => {
    expect(run({ actions: [action(day(8))] })).toEqual([]);
    expect(run({ actions: [action(day(7))] })[0]).toMatchObject({ kind: "action", due: "In 7 days", tone: "neutral" });
    expect(run({ actions: [action(day(0))] })[0]).toMatchObject({ due: "Due today", tone: "owed" });
    expect(run({ actions: [action(day(-1))] })[0]).toMatchObject({ due: "Overdue 1 day", tone: "owed" });
    expect(run({ actions: [action(day(-3))] })[0]).toMatchObject({ due: "Overdue 3 days" });
    expect(run({ actions: [action(day(-3), "Done")] })).toEqual([]);
  });
  it("lists a risk review from a week before it is due, unless the risk is closed", () => {
    expect(run({ risks: [risk(day(7))] })[0]).toMatchObject({ kind: "risk", title: "Review risk: Falls from height" });
    expect(run({ risks: [risk(day(8))] })).toEqual([]);
    expect(run({ risks: [risk(day(-5), "Closed")] })).toEqual([]);
  });
  it("lists an active SWMS that has people who have not signed, and not a draft", () => {
    const swms = { id: "s1", projectId: "p1", title: "Formwork", status: "Active", required: ["a", "b", "c"], signed: ["a"], owner: "Sam Kowalski" } as unknown as Swms;
    expect(run({ swms: [swms] })[0]).toMatchObject({ kind: "swms", title: "Formwork: 2 unsigned", rank: -1 });
    expect(run({ swms: [{ ...swms, status: "Draft" } as Swms] })).toEqual([]);
    expect(run({ swms: [{ ...swms, signed: ["a", "b", "c"] } as Swms] })).toEqual([]);
  });
  it("lists every open incident, and asks for the notifiable decision first", () => {
    expect(run({ incidents: [incident({ notifiable: null })] })[0]).toMatchObject({ kind: "incident", due: "Assess notifiability", tone: "owed" });
    expect(run({ incidents: [incident()] })[0]).toMatchObject({ due: "Reported", tone: "neutral" });
    expect(run({ incidents: [incident({ potential: "High" })] })[0]).toMatchObject({ tone: "owed" });
    expect(run({ incidents: [incident({ status: "Closed" })] })).toEqual([]);
  });
  it("puts the most overdue first", () => {
    const list = run({ actions: [action(day(3)), { ...action(day(-6)), id: "a2", title: "Older" }] });
    expect(list.map((x) => x.title)).toEqual(["Older", "Fix guard rail"]);
  });
});
