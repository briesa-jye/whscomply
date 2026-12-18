import { describe, expect, it } from "vitest";
import type { FormSection, GateEvent, Submittal } from "../data";
import { failedFields, runProblems, runSummary } from "../forms";
import { advance, nextSteps, nextSubmittalNumber, submittalCourt, submittalLate } from "../submittals";
import { DEFAULT_RULES, shiftsFrom, sheetsFor, timesheetCsv, weekStart } from "../timesheets";

const sections: FormSection[] = [
  {
    id: "s",
    title: "Checks",
    fields: [
      { id: "a", label: "Edge protection", type: "passfail", required: true, photoOnFail: true },
      { id: "b", label: "Housekeeping", type: "passfail", required: true },
      { id: "c", label: "Notes", type: "text", required: false },
      { id: "d", label: "Sign", type: "signature", required: true },
    ],
  },
];

describe("forms", () => {
  it("asks for every required answer", () => {
    expect(runProblems(sections, {}).map((p) => p.id)).toEqual(["a", "b", "d"]);
    const ok = { a: { value: "pass" }, b: { value: "na" }, d: { value: "", signature: "M0 0" } };
    expect(runProblems(sections, ok)).toEqual([]);
  });
  it("needs a photo when a fail is marked photo on fail", () => {
    const answers = { a: { value: "fail" }, b: { value: "pass" }, d: { value: "", signature: "M0 0" } };
    expect(runProblems(sections, answers)[0].message).toMatch(/add a photo/);
    const withPhoto = { ...answers, a: { value: "fail", files: [{ id: "f", name: "x", mime: "image/jpeg", size: 1 }] } };
    expect(runProblems(sections, withPhoto as never)).toEqual([]);
  });
  it("counts and lists failures", () => {
    const answers = { a: { value: "fail" }, b: { value: "pass" } };
    expect(failedFields(sections, answers).map((f) => f.id)).toEqual(["a"]);
    expect(runSummary(sections, answers)).toEqual({ checks: 2, pass: 1, fail: 1, na: 0 });
  });
});

const sub = (o: Partial<Submittal>): Submittal => ({ id: "x", projectId: "p", number: "SUB-001", title: "t", spec: "", from: "Ridgeway", reviewer: "Engineer", due: "2026-03-10", status: "Submitted", raisedOn: "2026-03-01", revision: 1, history: [], ...o });

describe("submittals", () => {
  it("gives the ball to the reviewer, then back to the sender", () => {
    expect(submittalCourt(sub({ status: "In review" })).who).toBe("Engineer");
    expect(submittalCourt(sub({ status: "Revise and resubmit" })).who).toBe("Ridgeway");
    expect(submittalCourt(sub({ status: "Approved" })).side).toBe("none");
  });
  it("is only late while the reviewer holds it", () => {
    expect(submittalLate(sub({}), "2026-03-15")).toBe(5);
    expect(submittalLate(sub({ status: "Revise and resubmit" }), "2026-03-15")).toBe(0);
    expect(submittalLate(sub({}), "2026-03-09")).toBe(0);
  });
  it("offers only sensible next steps and counts a resend as a new revision", () => {
    expect(nextSteps("Draft")).toEqual(["Submitted"]);
    expect(nextSteps("Approved")).toEqual([]);
    const sent = advance(sub({ status: "Revise and resubmit" }), "Submitted", "Ridgeway", "Fixed", "2026-03-20", "2026-03-27");
    expect(sent.revision).toBe(2);
    expect(sent.due).toBe("2026-03-27");
    expect(sent.history).toHaveLength(1);
    expect(advance(sub({ status: "Draft" }), "Submitted", "R", "", "2026-03-02").revision).toBe(1);
  });
  it("numbers each project from one", () => {
    expect(nextSubmittalNumber([], "p")).toBe("SUB-001");
    expect(nextSubmittalNumber([sub({ number: "SUB-004" }), sub({ projectId: "q", number: "SUB-009" })], "p")).toBe("SUB-005");
  });
});

const ev = (kind: "on" | "off", at: string, workerId = "w1", projectId = "p"): GateEvent => ({ id: `${at}${kind}${workerId}`, projectId, workerId, kind, at });

describe("timesheets", () => {
  it("finds the Monday of a week", () => {
    expect(weekStart("2026-03-04")).toBe("2026-03-02");
    expect(weekStart("2026-03-08")).toBe("2026-03-02");
    expect(weekStart("2026-03-02")).toBe("2026-03-02");
  });
  it("pairs sign-ons and offs and takes off the unpaid break", () => {
    const s = shiftsFrom([ev("off", "2026-03-02 15:30"), ev("on", "2026-03-02 06:30"), ev("on", "2026-03-03 07:00"), ev("off", "2026-03-03 10:00")]);
    expect(s.map((x) => x.hours)).toEqual([8.5, 3]);
  });
  it("leaves a shift with no sign-off open and unpaid", () => {
    const s = shiftsFrom([ev("on", "2026-03-02 06:30")]);
    expect(s[0]).toMatchObject({ end: null, hours: 0 });
  });
  it("totals a week by day with overtime and adjustments", () => {
    const log: GateEvent[] = [];
    for (const d of ["02", "03", "04", "05", "06"]) log.push(ev("on", `2026-03-${d} 06:00`), ev("off", `2026-03-${d} 15:30`));
    const shifts = shiftsFrom(log);
    const [row] = sheetsFor(shifts, "2026-03-02", []);
    expect(row.days.slice(0, 5)).toEqual([9, 9, 9, 9, 9]);
    expect(row.total).toBe(45);
    expect(row.overtime).toBe(7);
    const [adj] = sheetsFor(shifts, "2026-03-02", [{ id: "a", projectId: "p", workerId: "w1", week: "2026-03-02", adjust: -1, note: "", approvedBy: "Sam", approvedOn: "2026-03-09" }]);
    expect(adj.payable).toBe(44);
    expect(adj.approval?.approvedBy).toBe("Sam");
    expect(sheetsFor(shifts, "2026-03-09", [])).toEqual([]);
    expect(DEFAULT_RULES.weekHours).toBe(38);
  });
  it("writes a CSV a payroll person can open", () => {
    const shifts = shiftsFrom([ev("on", "2026-03-02 06:00"), ev("off", "2026-03-02 14:00")]);
    const csv = timesheetCsv(sheetsFor(shifts, "2026-03-02", []), () => "Ryan, Dunn", () => "14 Marsh Ave");
    expect(csv.split("\n")[1]).toContain('"Ryan, Dunn"');
    expect(csv.split("\n")[0]).toContain("Payable");
  });
});

import { workFor } from "../mywork";

describe("my work", () => {
  const base = { tasks: [], defects: [], actions: [], rfis: [], submittals: [], today: "2026-12-18", project: () => "Site" };
  it("finds what is given to a person or their company, and ignores finished work", () => {
    const items = workFor(["Apex Scaffolding", "Jo Lee"], {
      ...base,
      tasks: [
        { id: "1", projectId: "p", name: "Scaffold L3", trade: "x", start: "2026-12-01", end: "2026-12-10", progress: 40, needsSwms: false, assignee: "apex scaffolding" },
        { id: "2", projectId: "p", name: "Done job", trade: "x", start: "2026-12-01", end: "2026-12-10", progress: 100, needsSwms: false, assignee: "Apex Scaffolding" },
        { id: "3", projectId: "p", name: "Not theirs", trade: "x", start: "2026-12-01", end: "2026-12-10", progress: 0, needsSwms: false, assignee: "Other Co" },
      ],
      rfis: [{ id: "r", projectId: "p", number: "RFI-001", subject: "Q", question: "", raisedBy: "", to: "Jo Lee", due: "2026-12-30", status: "Open", answer: "" }],
    } as never);
    expect(items.map((i) => i.title)).toEqual(["Scaffold L3", "RFI-001: Q"]);
    expect(items[0].late).toBe(true);
    expect(items[1].late).toBe(false);
  });
});
