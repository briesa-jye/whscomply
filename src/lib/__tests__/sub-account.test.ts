import { describe, expect, it } from "vitest";
import { subCalls, type SubView } from "../sub-account";

const base: SubView = {
  subs: [{ id: "s1", name: "Apex", trade: "Steel", contact: "Sam", phone: "1", docs: [] }],
  workers: [{ id: "w1", company: "s1", name: "Kai", role: "Fixer", phone: "1", tickets: [{ id: "t1", kind: "White card" }] }],
  swms: [{ id: "sw", signatures: [] }],
  siteRequests: [{ id: "r0", workerId: "w1", projectId: "p1", status: "Pending" }],
  invites: [{ id: "i1", status: "Pending" }],
};
const changed = (fn: (v: SubView) => void) => {
  const next = structuredClone(base);
  fn(next);
  return subCalls(base, next, "s1");
};

describe("subCalls", () => {
  it("sends nothing when nothing changed", () => {
    expect(subCalls(base, structuredClone(base), "s1")).toEqual([]);
  });

  it("answers an invitation before anything that depends on it", () => {
    const calls = changed((v) => {
      v.invites[0].status = "Accepted";
      v.siteRequests.unshift({ id: "r1", workerId: "w1", projectId: "p2", status: "Pending" });
    });
    expect(calls.map((c) => c.fn)).toEqual(["sub_respond_invite", "sub_request_site"]);
  });

  it("adds a worker, then their cards", () => {
    const calls = changed((v) => {
      v.workers.push({ id: "w2", company: "s1", name: "Jo", role: "Fixer", phone: "2", tickets: [{ id: "t2", kind: "First aid" }] });
    });
    expect(calls.map((c) => c.fn)).toEqual(["sub_add_worker", "sub_add_tickets"]);
  });

  it("ignores people who are not the business's own", () => {
    expect(changed((v) => void v.workers.push({ id: "w3", company: "own", name: "Other" }))).toEqual([]);
  });

  it("sends a signature, a withdrawn request, contact details and documents", () => {
    const calls = changed((v) => {
      v.swms[0].signatures = [{ workerId: "w1", path: "M1 1" }];
      v.siteRequests[0].status = "Cancelled";
      v.workers[0].phone = "9";
      v.subs[0].phone = "8";
      v.subs[0].docs = [{ id: "d" }];
    });
    expect(calls.map((c) => c.fn)).toEqual(["sub_worker_contact", "sub_cancel_request", "sub_sign_swms", "sub_update", "sub_save_docs"]);
  });
});
