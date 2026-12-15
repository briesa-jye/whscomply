import { describe, expect, it, vi } from "vitest";
import { seedIncidents, seedMembers, seedProjects, seedSubcontractors, seedWorkers, type Project } from "@/lib/data";
import { buildEnvDemo } from "@/lib/env/demo";
import { emptyEnv, type EnvState } from "@/lib/env/types";
import { AGENT_TOOLS } from "@/lib/agent-tools";
import { describeTool, executeTool, type AppStore } from "../agent";

const TODAY = new Date().toISOString().slice(0, 10);

/** Just enough of the store for the tools under test, with the store's own actions recorded. */
function fake(over: Record<string, unknown> = {}) {
  const calls: Record<string, unknown[][]> = {};
  const rec = (name: string, ret?: unknown) => (...a: unknown[]) => {
    (calls[name] ??= []).push(a);
    return ret;
  };
  let projects: Project[] = structuredClone(seedProjects);
  let env: EnvState = emptyEnv();
  const store = {
    projects,
    workers: seedWorkers,
    subs: seedSubcontractors,
    incidents: structuredClone(seedIncidents),
    invites: [],
    members: seedMembers,
    settings: { warnDays: 30, modules: { environment: false } },
    get env() {
      return env;
    },
    addProject: (i: Record<string, unknown>) => {
      (calls.addProject ??= []).push([i]);
      return "p-new";
    },
    updateProject: rec("updateProject"),
    advanceIncident: rec("advanceIncident"),
    inviteSub: rec("inviteSub"),
    addSub: rec("addSub", "s-new"),
    addWorker: rec("addWorker", "w-new"),
    addChemical: rec("addChemical"),
    envDo: (_l: string, _p: string, fn: (e: EnvState, c: unknown) => EnvState) => {
      env = fn(env, { projects, subs: seedSubcontractors, user: "Sam Kowalski", today: TODAY, now: `${TODAY}T10:00` });
      return null;
    },
    ...over,
  };
  return { store: store as unknown as AppStore, calls, setProjects: (p: Project[]) => ((projects = p), (store.projects = p)), setEnv: (e: EnvState) => (env = e) };
}

const run = (name: string, input: Record<string, unknown>, f = fake()) => executeTool(name, input, f.store);

describe("the new tools are defined", () => {
  it("has a definition, a description and a plain-words step for each", () => {
    const names = ["get_project", "list_waste_loads", "create_project", "update_project", "add_subcontractor", "invite_subcontractor_to_project", "add_worker", "add_chemical", "advance_incident", "capture_waste_load"];
    const f = fake();
    for (const n of names) {
      expect(AGENT_TOOLS.some((t) => t.name === n), n).toBe(true);
      expect(describeTool(n, {}, f.store).title, n).not.toBe(n);
    }
    expect(AGENT_TOOLS.filter((t) => t.write).length).toBeGreaterThanOrEqual(23);
  });

  it("never offers a tool that signs, approves, verifies, closes or deletes", () => {
    const banned = /sign_swms|approve|verify|close|delete|confirm|notifiable|billing|settings/i;
    expect(AGENT_TOOLS.filter((t) => banned.test(t.name)).map((t) => t.name)).toEqual([]);
  });
});

describe("projects", () => {
  it("reads a project and lists what its file is missing", async () => {
    const r = await run("get_project", { project_id: "p-harbour" });
    expect(r.ok).toBe(true);
    const out = JSON.parse(r.text);
    expect(out.stillMissing.length).toBeGreaterThan(5);
    expect(out.fileComplete).toMatch(/%/);
  });

  it("creates a project with its details, and refuses a duplicate or a bad postcode", async () => {
    const f = fake();
    const ok = await run("create_project", { name: "22 Pine Court", address: "22 Pine Court", suburb: "Shellharbour", state: "nsw", postcode: "2529", client: "Lakeview", manager: "Sam", project_type: "New house" }, f);
    expect(ok.ok).toBe(true);
    const arg = f.calls.addProject[0][0] as { details: Record<string, string>; status: string };
    expect(arg.details).toMatchObject({ suburb: "Shellharbour", state: "NSW", postcode: "2529", type: "New house" });
    expect(arg.status).toBe("Starting");
    expect((await run("create_project", { name: "14 Marsh Ave", address: "x", client: "c", manager: "m" })).ok).toBe(false);
    expect((await run("create_project", { name: "New", address: "x", client: "c", manager: "m", postcode: "20" })).text).toMatch(/four digits/);
  });

  it("will not create a project for someone who is not an Owner or Admin", async () => {
    const f = fake({ members: seedMembers.map((m) => ({ ...m, role: "Site manager" })) });
    const r = await run("create_project", { name: "22 Pine Court", address: "22 Pine Court", client: "Lakeview", manager: "Sam" }, f);
    expect(r.ok).toBe(false);
    expect(r.text).toMatch(/Owner or Admin/);
    expect(f.calls.addProject).toBeUndefined();
  });

  it("updates only the fields given and merges into the existing details", async () => {
    const f = fake();
    const r = await run("update_project", { project_id: "p-marsh", stage: "Level 4 slab", working_hours: "7am to 4pm" }, f);
    expect(r.ok).toBe(true);
    const [id, patch, what] = f.calls.updateProject[0] as [string, { stage: string; details: Record<string, unknown> }, string];
    expect(id).toBe("p-marsh");
    expect(patch.stage).toBe("Level 4 slab");
    expect(patch.details.workingHours).toBe("7am to 4pm");
    expect(patch.details.daNumber).toBe("DA/2024/0312"); // untouched
    expect(what).toMatch(/14 Marsh Ave/);
  });

  it("will not touch a closed project, and rejects an unknown status or a bad date", async () => {
    const f = fake();
    const closed = structuredClone(seedProjects);
    closed.find((p) => p.id === "p-marsh")!.closedAt = "2026-11-01";
    f.setProjects(closed);
    expect((await run("update_project", { project_id: "p-marsh", stage: "x" }, f)).text).toMatch(/read-only/);
    expect((await run("update_project", { project_id: "p-quarry", status: "Closed" })).text).toMatch(/Status must be/);
    expect((await run("update_project", { project_id: "p-quarry", planned_end: "next week" })).text).toMatch(/yyyy-mm-dd/);
    expect((await run("update_project", { project_id: "p-quarry" })).ok).toBe(false);
  });
});

describe("people and records", () => {
  it("adds a subcontractor but says they are not approved, and invites only once", async () => {
    const f = fake();
    const r = await run("add_subcontractor", { name: "Rapid Plumbing", trade: "Plumbing", contact: "Kim", phone: "0400" }, f);
    expect(r.text).toMatch(/not approved/);
    expect((await run("add_subcontractor", { name: "apex scaffolding", trade: "x", contact: "y", phone: "z" })).ok).toBe(false);
    expect((await run("invite_subcontractor_to_project", { subcontractor_id: "s-apex", project_id: "p-harbour" }, f)).ok).toBe(true);
    expect((await run("invite_subcontractor_to_project", { subcontractor_id: "s-apex", project_id: "p-marsh" })).text).toMatch(/already on/);
  });

  it("adds a worker without inducting them, and checks the company and projects", async () => {
    const f = fake();
    expect((await run("add_worker", { name: "Jo", role: "Labourer", company: "own", phone: "0400", project_ids: ["p-marsh"] }, f)).text).toMatch(/not inducted/);
    expect((await run("add_worker", { name: "Jo", role: "x", company: "nobody", phone: "1" })).ok).toBe(false);
    expect((await run("add_worker", { name: "Jo", role: "x", company: "own", phone: "1", project_ids: ["p-nope"] })).ok).toBe(false);
  });

  it("flags a missing safety data sheet", async () => {
    const r = await run("add_chemical", { project_id: "p-marsh", name: "Epoxy", supplier: "Sika", hazard: "toxic", quantity: "2 x 5 L", location: "Shed", has_sds: false });
    expect(r.ok).toBe(true);
    expect(r.text).toMatch(/No safety data sheet/);
  });

  it("only moves an incident forward, and never closes it", async () => {
    const f = fake();
    const inc = f.store.incidents[0];
    expect((await run("advance_incident", { incident_id: inc.id, status: "Closed" }, f)).ok).toBe(false);
    const done = f.store.incidents.find((i) => i.status === "Corrective actions");
    if (done) expect((await run("advance_incident", { incident_id: done.id, status: "Investigating" }, f)).text).toMatch(/already at/);
  });
});

describe("waste loads", () => {
  const demo = () => {
    const r = buildEnvDemo({ projects: seedProjects, subs: seedSubcontractors, actions: [] }, emptyEnv(), { user: "Sam Kowalski", today: TODAY, now: `${TODAY}T09:00` })!;
    return r;
  };

  it("refuses when the module is switched off, and says only a person can switch it on", async () => {
    const r = await run("capture_waste_load", { project_id: "p-marsh", material: "Concrete", quantity: 4, unit: "t", destination: "Recycler" });
    expect(r.ok).toBe(false);
    expect(r.text).toMatch(/switched off/);
    expect((await run("list_waste_loads", {})).text).toMatch(/switched off/);
  });

  it("records a load as a record to check, never as verified", async () => {
    const d = demo();
    const f = fake({ settings: { warnDays: 30, modules: { environment: true } }, projects: [...seedProjects, ...d.projects], subs: [...seedSubcontractors, ...d.subs] });
    f.setEnv(d.env);
    f.setProjects([...seedProjects, ...d.projects]);
    const before = f.store.env.movements.length;
    const r = await run("capture_waste_load", { project_id: "p-env-shell", material: "brick", quantity: 3, unit: "t", weighbridge: true, destination: "Recycler", facility: "Illawarra Resource Recovery", ticket_no: "RR-9001" }, f);
    expect(r.ok).toBe(true);
    expect(r.text).toMatch(/not verified/);
    expect(f.store.env.movements.length).toBe(before + 1);
    const m = f.store.env.movements[0];
    expect(m.status).toBe("submitted");
    expect(m.verifiedBy).toBe("");
    expect(m.ticketNo).toBe("RR-9001");
  });

  it("rejects an unknown material, facility or unit instead of guessing", async () => {
    const d = demo();
    const f = fake({ settings: { warnDays: 30, modules: { environment: true } } });
    f.setEnv(d.env);
    f.setProjects([...seedProjects, ...d.projects]);
    expect((await run("capture_waste_load", { project_id: "p-env-shell", material: "unicorn dust", quantity: 1, unit: "t", destination: "Landfill" }, f)).text).toMatch(/Could not match/);
    expect((await run("capture_waste_load", { project_id: "p-env-shell", material: "concrete", quantity: 1, unit: "t", destination: "Landfill", facility: "Nowhere Tip" }, f)).text).toMatch(/No facility called/);
    expect((await run("capture_waste_load", { project_id: "p-env-shell", material: "concrete", quantity: 1, unit: "kg", destination: "Landfill" }, f)).text).toMatch(/Unit must be/);
    expect((await run("capture_waste_load", { project_id: "p-env-shell", material: "concrete", quantity: 2, unit: "bin", destination: "Landfill" }, f)).text).toMatch(/bin size/);
  });
});

vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => {}, removeItem: () => {} });
