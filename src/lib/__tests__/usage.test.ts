import { describe, expect, it } from "vitest";
import type { Invite, Project, Subcontractor, Worker } from "../data";
import { activeSubs, activeWorkers, planBlocker, subCapReason, workerCapReason } from "../usage";

const projects = [{ id: "live", status: "Live" }, { id: "done", status: "Complete" }] as Project[];
const own = (n: number, project = "live") => Array.from({ length: n }, (_, i) => ({ id: `${project}-${i}`, company: "own", projects: [project] }) as Worker);
const subs = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `s${i}`, projects: ["live"] }) as Subcontractor);
const business = (workers: Worker[], list: Subcontractor[] = [], invites: Invite[] = []) => ({ settings: { plan: "Small" as const }, projects, workers, subs: list, invites });

describe("plan limits", () => {
  it("counts only your own workers on a live project", () => {
    const crew = [...own(2), ...own(3, "done"), { id: "x", company: "s1", projects: ["live"] } as Worker];
    expect(activeWorkers(business(crew))).toHaveLength(2);
  });
  it("counts subcontractors on a live project or invited to one", () => {
    const list = [...subs(1), { id: "asked", projects: [] as string[] } as Subcontractor, { id: "idle", projects: ["done"] } as Subcontractor];
    const invites = [{ subId: "asked", projectId: "live", status: "Pending" } as Invite];
    expect(activeSubs(business([], list, invites)).map((s) => s.id)).toEqual(["s0", "asked"]);
  });
  it("stops the 11th worker and the 16th subcontractor on Small, but not ones already counted", () => {
    expect(workerCapReason(business(own(9)), "own", ["live"])).toBeNull();
    expect(workerCapReason(business(own(10)), "own", ["live"])).toContain("10 active workers");
    expect(workerCapReason(business(own(10)), "own", ["live"], "live-0")).toBeNull();
    expect(workerCapReason(business(own(10)), "s1", ["live"])).toBeNull();
    expect(workerCapReason(business(own(10)), "own", [])).toBeNull();
    expect(subCapReason(business([], subs(15)), ["live"])).toContain("15 active subcontractors");
    expect(subCapReason(business([], subs(15)), ["live"], "s3")).toBeNull();
  });
  it("blocks a move to a plan the business does not fit", () => {
    expect(planBlocker("Small", business(own(11)))).toContain("you have 11");
    expect(planBlocker("Medium", business(own(11), subs(50)))).toBeNull();
    expect(planBlocker("Medium", business([], subs(51)))).toContain("50 active subcontractors");
  });
});
