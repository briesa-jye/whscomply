import { describe, expect, it } from "vitest";
import { workerCalls, type WorkerView } from "../worker";

const base: WorkerView = { workers: [{ id: "w1", phone: "1", email: "a@b.co" }], talks: [{ id: "t1", signatures: [] }], settings: {} };

describe("worker changes", () => {
  it("does nothing when nothing changed", () => {
    expect(workerCalls(base, structuredClone(base), "w1", "Australia/Perth")).toEqual([]);
  });

  it("sends a new signature once", () => {
    const after: WorkerView = { ...base, talks: [{ id: "t1", signatures: [{ workerId: "w1", path: "M1 1" }] }] };
    expect(workerCalls(base, after, "w1", "Australia/Perth")).toEqual([{ fn: "worker_sign", args: { talk: "t1", path: "M1 1", zone: "Australia/Perth" } }]);
    expect(workerCalls(after, after, "w1", "Australia/Perth")).toEqual([]);
  });

  it("sends contact details and a saved signature", () => {
    const after: WorkerView = { ...base, workers: [{ id: "w1", phone: "2", email: "a@b.co" }], settings: { signatures: { w1: "M2 2" } } };
    expect(workerCalls(base, after, "w1", "z").map((c) => c.fn)).toEqual(["worker_update_me", "worker_save_signature"]);
    expect(workerCalls(after, { ...after, settings: {} }, "w1", "z")).toEqual([{ fn: "worker_save_signature", args: { path: null } }]);
  });

  it("ignores other people", () => {
    const after: WorkerView = { ...base, talks: [{ id: "t1", signatures: [{ workerId: "w2", path: "M1 1" }] }] };
    expect(workerCalls(base, after, "w1", "z")).toEqual([]);
  });
});

describe("what a worker does on site", () => {
  const base = () => ({ workers: [{ id: "w1", tickets: [{ id: "t1", kind: "First aid", number: "1" }] }], talks: [], swms: [{ id: "s1", signatures: [] }], inductions: [], gateLog: [], siteNotes: [], sitePhotos: [], settings: {} });

  it("sends cards and the induction before the check in that needs them", () => {
    const after = {
      ...base(),
      workers: [{ id: "w1", tickets: [{ id: "t1", kind: "First aid", number: "1" }, { id: "t2", kind: "White card", number: "2" }] }],
      inductions: [{ id: "i1", projectId: "p1", signedAs: "Kai" }],
      gateLog: [{ id: "g1", projectId: "p1", kind: "on" as const, fix: { lat: -33, lng: 151, accuracy: 9.6 } }],
    };
    const calls = workerCalls(base(), after, "w1", "Australia/Sydney");
    expect(calls.map((c) => c.fn)).toEqual(["worker_add_tickets", "worker_induct", "worker_gate"]);
    expect(calls[0].args).toMatchObject({ tickets: [{ id: "t2" }], finished: false });
    expect(calls[2].args).toMatchObject({ project: "p1", kind: "on", lat: -33, accuracy: 10 });
  });

  it("sends a SWMS signature, a note and a photo once", () => {
    const after = {
      ...base(),
      swms: [{ id: "s1", signatures: [{ workerId: "w1", path: "M1 1" }] }],
      siteNotes: [{ id: "n1", projectId: "p1", text: "Loose board" }],
      sitePhotos: [{ id: "ph1", projectId: "p1", file: { id: "f1" }, tag: "Hazard", location: "", caption: "" }],
    };
    expect(workerCalls(base(), after, "w1", "z").map((c) => c.fn)).toEqual(["worker_sign_swms", "worker_add_note", "worker_add_photo"]);
    expect(workerCalls(after, after, "w1", "z")).toEqual([]);
  });
});
