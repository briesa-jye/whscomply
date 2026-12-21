import { projectStatus, type Existing, type ImportKind, IMPORT_ORDER, type Item } from "./import";
import type { Project, Subcontractor, Worker } from "./data";

/** The store actions an import needs. */
export type ImportActions = {
  addProject: (p: { name: string; address: string; client: string; stage: string; manager: string; status: Project["status"]; start?: string }) => string;
  addSub: (s: { name: string; trade: string; contact: string; phone: string; email?: string; projects: string[] }) => string;
  addWorker: (w: { name: string; role: string; company: string; phone: string; projects: string[] }, opts?: { onboarding?: boolean }) => string;
  addTicket: (workerId: string, t: { kind: string; number: string; expires: string | null }) => void;
  addDoc: (subId: string, d: { kind: string; expires: string | null }) => void;
  addPlant: (p: { projectId: string; name: string; kind: string; serial: string; owner: string; nextService: string; tagDue: string | null }) => void;
};

export type ImportResult = { added: Record<ImportKind, number>; updated: number; notes: string[] };

const key = (s: string) => s.trim().toLowerCase().replace(/\s+/g, " ");
const index = (list: { id: string; name: string }[]) => new Map(list.map((x) => [key(x.name), x.id]));

/**
 * Put the planned records into the workspace: projects and businesses first, so that workers and plant can be
 * joined to them by name.
 */
export function applyImport(
  batches: { kind: ImportKind; items: Item[] }[],
  have: Existing,
  act: ImportActions,
  options: { business: string; manager: string; plantProject: string },
): ImportResult {
  const result: ImportResult = { added: { projects: 0, subcontractors: 0, workers: 0, plant: 0 }, updated: 0, notes: [] };
  const projects = index(have.projects);
  const subs = index(have.subs as Subcontractor[]);
  const workers = index(have.workers as Worker[]);
  const plant = new Set(have.plant.map((p) => key(p.name)));
  let unassigned = 0;
  let homeless = 0;
  const made = new Set<string>();

  for (const kind of IMPORT_ORDER) {
    for (const item of batches.filter((b) => b.kind === kind).flatMap((b) => b.items)) {
      if (item.status === "skip") continue;
      const v = item.values;
      const id = key(item.name);
      if (kind === "projects" && !projects.has(id)) {
        const made = act.addProject({
          name: item.name,
          address: v.address,
          client: v.client,
          stage: v.stage,
          manager: v.manager || options.manager,
          status: projectStatus(v.status),
          ...(v.start ? { start: v.start } : {}),
        });
        if (made) { projects.set(id, made); result.added.projects++; }
      } else if (kind === "subcontractors" && !subs.has(id)) {
        const sub = act.addSub({ name: item.name, trade: v.trade, contact: v.contact, phone: v.phone, email: v.email, projects: [] });
        if (!sub) continue;
        subs.set(id, sub);
        result.added.subcontractors++;
        for (const [kindName, expires] of [["Public liability insurance", v.liability], ["Workers' compensation", v.comp], ["Contractor licence", v.licence]]) {
          if (expires) act.addDoc(sub, { kind: kindName, expires });
        }
      } else if (kind === "workers") {
        let worker = workers.get(id);
        if (!worker) {
          let company = "own";
          if (v.company && key(v.company) !== key(options.business)) {
            let sub = subs.get(key(v.company));
            if (!sub) {
              sub = act.addSub({ name: v.company, trade: "", contact: "", phone: "", projects: [] });
              if (sub) { subs.set(key(v.company), sub); made.add(v.company); result.added.subcontractors++; }
            }
            company = sub || "own";
          }
          const person = { name: item.name, role: v.role || "Worker", company, phone: v.phone };
          const project = v.project ? projects.get(key(v.project)) : undefined;
          worker = act.addWorker({ ...person, projects: project ? [project] : [] }, { onboarding: false });
          // the plan has no room for another active worker: keep the record, off the project
          if (!worker && project) { worker = act.addWorker({ ...person, projects: [] }, { onboarding: false }); unassigned++; }
          if (!worker) continue;
          workers.set(id, worker);
          result.added.workers++;
        } else result.updated++;
        for (const t of item.tickets) act.addTicket(worker, t);
      } else if (kind === "plant" && !plant.has(id)) {
        const projectId = (v.project && projects.get(key(v.project))) || options.plantProject;
        if (!projectId) { homeless++; continue; }
        act.addPlant({ projectId, name: item.name, kind: v.kind || "Plant", serial: v.serial, owner: v.owner || "Owned", nextService: v.nextService, tagDue: v.tagDue || null });
        plant.add(id);
        result.added.plant++;
      }
    }
  }
  if (made.size) result.notes.push(`Also added ${[...made].join(", ")} as subcontractors, because workers are listed under them.`);
  if (unassigned) result.notes.push(`${unassigned} workers were added without a project, because your plan's active workers are all in use.`);
  if (homeless) result.notes.push(`${homeless} items of plant were left out because there is no project to put them on. Add a project, then import again.`);
  return result;
}
