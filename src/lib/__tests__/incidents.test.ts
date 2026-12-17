/**
 * Characterisation tests (overhaul phase A0): these pin what the incident rules do TODAY, so that moving them to a
 * server (plan items B1, C3, C10) cannot change a notifiable flag, a hold point or a rate by accident.
 * If one of these fails after a deliberate change, update the test in the same commit and say why.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Incident } from "../data";
import {
  depthOf,
  incidentMeasures,
  incidentSteps,
  isFirstAidOnly,
  isLostTime,
  isObservationType,
  isRecordable,
  kindOf,
  needsInsurer,
  nextToDo,
  outcomeIsNotifiable,
  outcomeTest,
  NOTIFIABLE_TESTS,
  OUTCOMES,
  INCIDENT_KINDS,
  daysBetween,
  daysToClose,
} from "../incidents";

beforeAll(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 5, 15, 9, 0));
});
afterAll(() => vi.useRealTimers());

const base: Incident = {
  id: "i1",
  projectId: "p1",
  type: "Injury",
  title: "Cut to hand",
  date: "2026-06-10",
  time: "10:00",
  location: "Level 1",
  reporter: "Ryan Dunn",
  people: "",
  description: "",
  severity: "Low",
  notifiable: null,
  status: "Reported",
  cause: "",
};
const inc = (o: Partial<Incident> = {}): Incident => ({ ...base, ...o });
const ids = (steps: { id: string }[]) => steps.map((s) => s.id);
const todo = (steps: { id: string; done: boolean }[]) => steps.filter((s) => !s.done).map((s) => s.id);

describe("injury classification and the notifiable flag", () => {
  it("flags only a fatality and an inpatient admission as notifiable straight away", () => {
    expect(OUTCOMES.filter((o) => outcomeIsNotifiable(o.value)).map((o) => o.value)).toEqual(["Inpatient", "Fatality"]);
    expect(outcomeTest("Fatality")).toBe("death");
    expect(outcomeTest("Inpatient")).toBe("inpatient");
  });
  it("does not flag first aid, medical treatment, lost time, or nothing chosen", () => {
    for (const o of ["First aid", "Medical treatment", "Lost time", ""] as const) expect(outcomeIsNotifiable(o)).toBe(false);
    expect(outcomeIsNotifiable(undefined)).toBe(false);
  });
  it("keeps the notifiable tests that the Act lists, each with a unique id", () => {
    const list = NOTIFIABLE_TESTS.map((t) => t.id);
    expect(new Set(list).size).toBe(list.length);
    expect(list).toEqual(expect.arrayContaining(["death", "inpatient", "amputation", "head", "eye", "burn", "degloving", "spinal"]));
    expect(new Set(NOTIFIABLE_TESTS.map((t) => t.group))).toEqual(
      new Set(["A death", "Serious injury or illness", "Dangerous incident"]),
    );
  });
});

describe("what kind of report it is", () => {
  it("separates hazard and near miss reports from incident reports", () => {
    expect(isObservationType("Hazard")).toBe(true);
    expect(isObservationType("Near miss")).toBe(true);
    expect(isObservationType("Injury")).toBe(false);
    expect(isObservationType("Dangerous incident")).toBe(false);
  });
  it("asks for the injured person only on an injury or illness, and a classification only on an injury", () => {
    expect(INCIDENT_KINDS.filter((k) => k.people).map((k) => k.type)).toEqual(["Injury", "Illness"]);
    expect(INCIDENT_KINDS.filter((k) => k.outcome).map((k) => k.type)).toEqual(["Injury"]);
  });
  it("falls back to a known kind rather than crashing on an old record", () => {
    expect(kindOf("Injury").type).toBe("Injury");
  });
});

describe("recordable, first aid and lost time", () => {
  it("treats first aid as not recordable and not needing an insurer", () => {
    const x = inc({ outcome: "First aid" });
    expect(isFirstAidOnly(x)).toBe(true);
    expect(isRecordable(x)).toBe(false);
    expect(needsInsurer(x)).toBe(false);
  });
  it("counts medical treatment, illness and lost time as recordable", () => {
    expect(isRecordable(inc({ outcome: "Medical treatment" }))).toBe(true);
    expect(isRecordable(inc({ type: "Illness" }))).toBe(true);
    expect(isRecordable(inc({ type: "Near miss", lostTime: true }))).toBe(true);
    expect(isRecordable(inc({ type: "Near miss" }))).toBe(false);
  });
  it("needs an insurer for an injury beyond first aid and for any illness", () => {
    expect(needsInsurer(inc({ outcome: "Medical treatment" }))).toBe(true);
    expect(needsInsurer(inc({ type: "Illness" }))).toBe(true);
    expect(needsInsurer(inc({ type: "Property damage" }))).toBe(false);
  });
  it("counts lost time from the flag or from a lost-time, inpatient or fatal outcome", () => {
    expect(isLostTime(inc({ lostTime: true }))).toBe(true);
    for (const outcome of ["Lost time", "Inpatient", "Fatality"] as const) expect(isLostTime(inc({ outcome }))).toBe(true);
    expect(isLostTime(inc({ outcome: "Medical treatment" }))).toBe(false);
  });
});

describe("how deep the investigation has to be", () => {
  it("is Full for a notifiable, dangerous, lost-time or high-potential event, however small the injury", () => {
    expect(depthOf(inc({ notifiable: true, outcome: "First aid" }))).toBe("Full");
    expect(depthOf(inc({ type: "Dangerous incident" }))).toBe("Full");
    expect(depthOf(inc({ outcome: "Lost time" }))).toBe("Full");
    expect(depthOf(inc({ type: "Near miss", potential: "High" }))).toBe("Full");
    expect(depthOf(inc({ type: "Near miss", potential: "Extreme" }))).toBe("Full");
  });
  it("is Brief for a near miss, a hazard or first aid, and Standard otherwise", () => {
    expect(depthOf(inc({ type: "Near miss" }))).toBe("Brief");
    expect(depthOf(inc({ type: "Hazard" }))).toBe("Brief");
    expect(depthOf(inc({ outcome: "First aid" }))).toBe("Brief");
    expect(depthOf(inc({ outcome: "Medical treatment" }))).toBe("Standard");
    expect(depthOf(inc({ type: "Property damage" }))).toBe("Standard");
  });
});

describe("what must be done before an incident can leave each stage", () => {
  it("always needs photos or files and what was done straight away to leave Reported", () => {
    const s = incidentSteps(inc({ type: "Near miss" }), []).Reported;
    expect(ids(s)).toEqual(expect.arrayContaining(["files", "immediate", "assessed"]));
    expect(todo(s)).toEqual(expect.arrayContaining(["files", "immediate", "assessed"]));
  });
  it("needs who was hurt and a classification for an injury, but not for a near miss", () => {
    expect(ids(incidentSteps(inc(), []).Reported)).toEqual(expect.arrayContaining(["injured", "outcome"]));
    expect(ids(incidentSteps(inc({ type: "Near miss" }), []).Reported)).not.toContain("injured");
  });
  it("needs the plant identified for a plant incident, and accepts either the register or a typed name", () => {
    const plant = inc({ type: "Plant or equipment incident" });
    expect(todo(incidentSteps(plant, []).Reported)).toContain("plant");
    expect(todo(incidentSteps({ ...plant, plantId: "pl1" }, []).Reported)).not.toContain("plant");
    expect(todo(incidentSteps({ ...plant, plantName: "Scissor lift" }, []).Reported)).not.toContain("plant");
  });
  it("blocks on the regulator notice and an undisturbed site once it is notifiable", () => {
    const x = inc({ notifiable: true, outcome: "Fatality" });
    expect(todo(incidentSteps(x, []).Reported)).toEqual(expect.arrayContaining(["notice", "preserved"]));
    const done = inc({ ...x, notice: { reference: "R-1", date: "2026-06-10" } as Incident["notice"], preserved: true });
    expect(todo(incidentSteps(done, []).Reported)).not.toContain("notice");
    expect(todo(incidentSteps(done, []).Reported)).not.toContain("preserved");
  });
  it("does not ask for a notice when the incident is not notifiable", () => {
    expect(ids(incidentSteps(inc({ notifiable: false }), []).Reported)).not.toContain("notice");
    // and not yet assessed (null) does not ask for one either: it asks for the assessment
    expect(ids(incidentSteps(inc({ notifiable: null }), []).Reported)).not.toContain("notice");
  });
  it("asks for an investigator only on a Full investigation and witnesses only above Brief", () => {
    const full = incidentSteps(inc({ type: "Dangerous incident" }), []).Investigating;
    const standard = incidentSteps(inc({ outcome: "Medical treatment" }), []).Investigating;
    const brief = incidentSteps(inc({ type: "Near miss" }), []).Investigating;
    expect(ids(full)).toEqual(expect.arrayContaining(["investigator", "witnesses"]));
    expect(ids(standard)).toContain("witnesses");
    expect(ids(standard)).not.toContain("investigator");
    expect(ids(brief)).not.toContain("witnesses");
    expect(ids(brief)).toEqual(expect.arrayContaining(["potential", "cause", "causes"]));
  });
  it("accepts 'no one saw it' in place of a witness statement", () => {
    const x = inc({ outcome: "Medical treatment" });
    expect(todo(incidentSteps(x, []).Investigating)).toContain("witnesses");
    expect(todo(incidentSteps({ ...x, noWitnesses: true }, []).Investigating)).not.toContain("witnesses");
  });
  it("holds the close on open corrective actions and on the close-out note", () => {
    const x = inc({ outcome: "Medical treatment", status: "Corrective actions" });
    const open = incidentSteps(x, [{ status: "Open" }])["Corrective actions"];
    expect(todo(open)).toEqual(expect.arrayContaining(["done", "note", "shared"]));
    expect(open.find((s) => s.id === "done")?.hint).toBe("1 still open.");
    const none = incidentSteps(x, [])["Corrective actions"];
    expect(todo(none)).toContain("raised");
    const brief = incidentSteps(inc({ type: "Near miss" }), [])["Corrective actions"];
    expect(ids(brief)).not.toContain("raised");
    expect(ids(brief)).not.toContain("riskReviewed");
  });
  it("has nothing to do once closed", () => {
    expect(incidentSteps(inc({ status: "Closed" }), []).Closed).toEqual([]);
    expect(nextToDo(inc({ status: "Closed" }), [])).toBe("");
  });
  it("names the first thing still to do, in the order a person would do it", () => {
    expect(nextToDo(inc({ type: "Near miss" }), [])).toBe("Photos or files attached");
    const ready = inc({
      type: "Near miss",
      files: [{ id: "f", name: "a.jpg" } as never],
      immediate: "Made safe",
      notifiable: false,
    });
    expect(nextToDo(ready, [])).toBe("Ready to move on");
  });
});

describe("dates and the register measures", () => {
  it("counts whole days between two dates, including across a month end", () => {
    expect(daysBetween("2026-06-10", "2026-06-15")).toBe(5);
    expect(daysBetween("2026-05-30", "2026-06-02")).toBe(3);
    expect(daysBetween("2026-06-15", "2026-06-10")).toBe(-5);
  });
  it("gives days to close only for a closed incident with a close date", () => {
    expect(daysToClose(inc({ status: "Closed", stepAt: { Closed: "2026-06-14" } }))).toBe(4);
    expect(daysToClose(inc({ status: "Closed" }))).toBeNull();
    expect(daysToClose(inc({ stepAt: { Closed: "2026-06-14" } }))).toBeNull();
  });
  it("summarises the register", () => {
    const list = [
      inc({ id: "a", notifiable: null }),
      inc({ id: "b", type: "Near miss", notifiable: false, date: "2026-06-14" }),
      inc({ id: "c", notifiable: true, outcome: "Fatality", date: "2026-06-01" }),
      inc({ id: "d", status: "Closed", notifiable: false, stepAt: { Closed: "2026-06-12" }, date: "2026-06-08" }),
    ];
    const m = incidentMeasures(list);
    expect(m.total).toBe(4);
    expect(m.open).toBe(3);
    expect(m.awaiting).toBe(1);
    expect(m.notifiable).toBe(1);
    expect(m.warnings).toBe(1);
    expect(m.injuries).toBe(3);
    expect(m.avgClose).toBe(4);
    // the days since the last lost-time injury come from the fatality on 1 June
    expect(m.sinceLti).toBe(14);
    // the most recent incident that was not a near miss or hazard is the one on 10 June
    expect(m.sinceHarm).toBe(5);
  });
  it("has no days-since figure when there has never been a lost-time injury", () => {
    expect(incidentMeasures([inc({ type: "Near miss" })]).sinceLti).toBeNull();
    expect(incidentMeasures([]).oldest).toBeNull();
  });
});
