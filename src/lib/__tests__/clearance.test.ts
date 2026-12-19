import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { clearanceFor, clearAll, swmsFor, type ClearanceInput } from "../clearance";
import type { Permit, Plant, ProgTask, Subcontractor, Swms, Worker } from "../data";

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
});
afterAll(() => vi.useRealTimers());

const day = (n: number) => {
  const d = new Date(2026, 5, 15 + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const task = (o: Partial<ProgTask> = {}): ProgTask => ({
  id: "t1", projectId: "p1", name: "Concrete slab pouring", trade: "Concrete", assignee: "Ridgeway Concreting",
  start: day(1), end: day(3), progress: 0, needsSwms: true, ...o,
});
const worker = (o: Partial<Worker> = {}): Worker => ({
  id: "w1", name: "Sam Ridge", role: "Labourer", company: "s1", phone: "", projects: ["p1"], inducted: ["p1"],
  tickets: [{ id: "k", kind: "General construction induction (white card)", number: "1", expires: null }], ...o,
});
const sub = (o: Partial<Subcontractor> = {}): Subcontractor => ({
  id: "s1", name: "Ridgeway Concreting", trade: "Concrete", contact: "", phone: "", projects: ["p1"], approved: true, docs: [], ...o,
});
const swms = (o: Partial<Swms> = {}): Swms => ({
  id: "sw1", title: "Concrete pour", projectId: "p1", version: 1, status: "Active", highRisk: true, steps: [],
  required: ["w1"], signed: ["w1"], owner: "", updated: day(-1), ...o,
});
const input = (o: Partial<ClearanceInput> = {}): ClearanceInput => ({
  swms: [swms()], workers: [worker()], subs: [sub()], permits: [], plant: [], ...o,
});

describe("clearanceFor", () => {
  it("is clear when everything is in order", () => {
    const c = clearanceFor(task(), input());
    expect(c.status).toBe("clear");
    expect(c.checks.map((x) => x.id)).toEqual(["swms", "contractor", "tickets", "induction"]);
  });

  it("blocks when the SWMS is not signed and names who owes it", () => {
    const c = clearanceFor(task(), input({ swms: [swms({ signed: [] })] }));
    expect(c.status).toBe("blocked");
    expect(c.checks.find((x) => x.id === "swms")?.detail).toContain("Sam Ridge");
  });

  it("blocks high risk work with no SWMS at all", () => {
    expect(clearanceFor(task(), input({ swms: [] })).status).toBe("blocked");
  });

  it("does not ask for a SWMS on low risk work", () => {
    const c = clearanceFor(task({ needsSwms: false }), input({ swms: [] }));
    expect(c.checks.some((x) => x.id === "swms")).toBe(false);
    expect(c.status).toBe("clear");
  });

  it("blocks an unapproved contractor and an expired insurance", () => {
    expect(clearanceFor(task(), input({ subs: [sub({ approved: false })] })).status).toBe("blocked");
    const lapsed = sub({ docs: [{ id: "d", kind: "Public liability", expires: day(-3) }] });
    expect(clearanceFor(task(), input({ subs: [lapsed] })).checks.find((x) => x.id === "contractor")?.state).toBe("blocked");
  });

  it("watches insurance that is about to expire", () => {
    const soon = sub({ docs: [{ id: "d", kind: "WorkCover", expires: day(10) }] });
    expect(clearanceFor(task(), input({ subs: [soon] })).status).toBe("watch");
  });

  it("blocks a worker with no white card or an expired ticket", () => {
    expect(clearanceFor(task(), input({ workers: [worker({ tickets: [] })] })).checks.find((x) => x.id === "tickets")?.state).toBe("blocked");
    const exp = worker({ tickets: [{ id: "k", kind: "White card", number: "1", expires: null }, { id: "e", kind: "Dogging", number: "2", expires: day(-1) }] });
    expect(clearanceFor(task(), input({ workers: [exp] })).checks.find((x) => x.id === "tickets")?.detail).toContain("Expired");
  });

  it("blocks a crew member who is not inducted", () => {
    const c = clearanceFor(task(), input({ workers: [worker({ inducted: [] })] }));
    expect(c.checks.find((x) => x.id === "induction")?.state).toBe("blocked");
  });

  it("watches when no crew is allocated", () => {
    const c = clearanceFor(task(), input({ workers: [] }));
    expect(c.checks.find((x) => x.id === "tickets")?.state).toBe("watch");
  });

  it("wants a permit for permit work, blocking the day before", () => {
    const hot = task({ name: "Hot work: weld base plates", start: day(1) });
    const c = clearanceFor(hot, input({ swms: [swms({ title: "Hot work base plates" })] }));
    expect(c.checks.find((x) => x.id === "permit")?.state).toBe("blocked");
    const far = clearanceFor({ ...hot, start: day(5) }, input({ swms: [swms({ title: "Hot work base plates" })] }));
    expect(far.checks.find((x) => x.id === "permit")?.state).toBe("watch");
  });

  it("accepts an approved permit that covers the day", () => {
    const permit = { id: "pm", projectId: "p1", kind: "Hot work", status: "Approved", from: day(0), until: day(3) } as Permit;
    const hot = task({ name: "Hot work: weld base plates" });
    const c = clearanceFor(hot, input({ swms: [swms({ title: "Hot work base plates" })], permits: [permit] }));
    expect(c.checks.find((x) => x.id === "permit")?.state).toBe("ok");
  });

  it("blocks when the plant it needs is out of service", () => {
    const p = { id: "pl", projectId: "p1", name: "Franna crane", kind: "Mobile crane", status: "Out of service", nextService: day(30), tagDue: null } as Plant;
    const c = clearanceFor(task({ name: "Crane lift of precast panels" }), input({ plant: [p], swms: [swms({ title: "Crane lift precast panels" })] }));
    expect(c.checks.find((x) => x.id === "plant")?.state).toBe("blocked");
  });
});

describe("swmsFor and clearAll", () => {
  it("matches a SWMS by shared words in the same project only", () => {
    expect(swmsFor(task(), [swms({ title: "Concrete pour" })])?.id).toBe("sw1");
    expect(swmsFor(task(), [swms({ projectId: "p2", title: "Concrete pour" })])).toBeUndefined();
  });

  it("uses the SWMS a task is linked to, even when the names do not match", () => {
    const linked = swms({ id: "sw9", title: "Pump and place" });
    expect(swmsFor(task({ swmsId: "sw9" }), [swms(), linked])?.id).toBe("sw9");
    const c = clearanceFor(task({ swmsId: "sw9" }), input({ swms: [linked] }));
    expect(c.checks.find((x) => x.id === "swms")?.state).toBe("ok");
  });

  it("lists tasks that start within a week, not finished ones", () => {
    const rows = clearAll([task({ id: "a", start: day(2) }), task({ id: "b", start: day(20) }), task({ id: "c", progress: 100 })], input());
    expect(rows.map((r) => r.task.id)).toEqual(["a"]);
  });
});
