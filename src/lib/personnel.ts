/**
 * Who is shown on the Personnel page and on a subcontractor's own page: the builder's workers, subcontractors' workers,
 * or one subcontractor's, narrowed by a search and by how they stand.
 */
import { expiryOf, type Worker } from "./data";

export type PersonnelView = "all" | "own" | "subs";
export type PersonnelStatus = "All" | "Needs attention" | "On site";
export const PERSONNEL_STATUSES: PersonnelStatus[] = ["All", "Needs attention", "On site"];

/** A worker's tickets taken together: the worst of them. */
export function ticketHealth(w: Pick<Worker, "tickets">, warnDays: number): "expired" | "soon" | "ok" {
  const all = w.tickets.map((t) => expiryOf(t.expires, warnDays));
  return all.includes("expired") ? "expired" : all.includes("soon") ? "soon" : "ok";
}

export type PersonnelFilter = {
  view: PersonnelView;
  /** one subcontractor's id, or "" for every subcontractor. Only used in the "subs" view. */
  sub: string;
  q: string;
  status: PersonnelStatus;
  onSite: ReadonlySet<string>;
  warnDays: number;
  companyName: (company: string) => string;
};

export function filterPersonnel(workers: Worker[], f: PersonnelFilter): Worker[] {
  const q = f.q.trim().toLowerCase();
  const out = workers.filter((w) => {
    if (f.view === "own" && w.company !== "own") return false;
    if (f.view === "subs" && (w.company === "own" || (f.sub && w.company !== f.sub))) return false;
    if (q && !`${w.name} ${w.role} ${f.companyName(w.company)}`.toLowerCase().includes(q)) return false;
    if (f.status === "On site") return f.onSite.has(w.id);
    return f.status === "All" || ticketHealth(w, f.warnDays) !== "ok";
  });
  // subcontractors' workers are kept together, company by company
  return f.view === "subs" ? [...out].sort((a, b) => f.companyName(a.company).localeCompare(f.companyName(b.company)) || a.name.localeCompare(b.name)) : out;
}

/** The view and subcontractor asked for in the address, so a link can open the list already narrowed: ?view=subs&sub=<id>. */
export function personnelFromSearch(search: string): { view: PersonnelView; sub: string } {
  const p = new URLSearchParams(search);
  const sub = p.get("sub") ?? "";
  const view = p.get("view");
  return { view: sub ? "subs" : view === "own" || view === "subs" ? view : "all", sub };
}
