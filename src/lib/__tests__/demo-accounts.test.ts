import { describe, expect, it } from "vitest";
import { SAMPLE_ADMIN, seedMembers, seedProjects, seedSubcontractors, seedWorkers, type Settings, type Talk } from "../data";
import { demoLogin } from "../demo-accounts";
import { demoWorkspace } from "../demo-workspace";

describe("demo logins", () => {
  it("leaves everyone else to the ordinary demo sign in", async () => {
    expect(await demoLogin("someone@example.com", "anything")).toBeNull();
  });
  it("turns away a named login with the wrong password", async () => {
    expect(await demoLogin(" BrianRooney1962@gmail.com ", "not-it")).toBe("wrong-password");
  });
});

describe("a reviewer's workspace", () => {
  const seed = { settings: {} as Settings, projects: seedProjects, workers: seedWorkers, subs: seedSubcontractors, members: seedMembers, swms: [], risks: [], talks: [] as Talk[], inspections: [], incidents: [], actions: [], permits: [], plant: [], chemicals: [], diaries: [], defects: [], rfis: [], tasks: [], notices: [], drawings: [], schedules: [], visitors: [] };
  const w = demoWorkspace(seed, { name: "Alex Reviewer", initials: "AR", email: "alex@example.com" }, SAMPLE_ADMIN);
  it("has four projects under their name", () => {
    expect(w.projects).toHaveLength(4);
    expect(w.settings.user?.name).toBe("Alex Reviewer");
    expect(w.members.find((m) => m.name === "Alex Reviewer")).toMatchObject({ role: "Admin", email: "alex@example.com" });
    expect(JSON.stringify(w)).not.toContain(SAMPLE_ADMIN);
  });
  it("puts people who exist on the fourth project", () => {
    const ids = new Set(w.workers.map((x) => x.id));
    expect(w.talks.flatMap((t) => t.expected).every((id) => ids.has(id))).toBe(true);
  });
});
