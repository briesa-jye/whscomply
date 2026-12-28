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
