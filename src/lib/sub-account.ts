/**
 * A signed-in subcontractor cannot write to the builder's records. What they may change goes through one database
 * function each; this works out which to call from what changed on screen. Pure.
 */
import { stable } from "./sync";

type Card = { id: string; kind: string; status?: string };
type Person = { id: string; company: string; name: string; role?: string; phone?: string; email?: string; roleOptions?: unknown; tickets?: Card[]; onboarding?: { completedAt?: string } };
type Business = { id: string; name: string; trade: string; contact: string; phone: string; alertPrefs?: unknown; docs: unknown[] };

export type SubView = {
  subs: Business[];
  workers: Person[];
  swms: { id: string; signatures?: { workerId: string; path?: string }[] }[];
  siteRequests: { id: string; workerId: string; projectId: string; status: string }[];
  invites: { id: string; status: string }[];
};

export type SubCall =
  | { fn: "sub_respond_invite"; args: { id: string; accept: boolean } }
  | { fn: "sub_add_worker"; args: { id: string; person: unknown } }
  | { fn: "sub_add_tickets"; args: { worker: string; tickets: Card[]; role: string | null; role_options: unknown; finished: boolean } }
  | { fn: "sub_worker_contact"; args: { worker: string; phone: string; email: string } }
  | { fn: "sub_request_site"; args: { id: string; worker: string; project: string } }
  | { fn: "sub_cancel_request"; args: { id: string } }
  | { fn: "sub_sign_swms"; args: { swms: string; worker: string; path: string } }
  | { fn: "sub_update"; args: { patch: unknown } }
  | { fn: "sub_save_docs"; args: { docs: unknown[] } };

export function subCalls(before: SubView, after: SubView, me: string): SubCall[] {
  const calls: SubCall[] = [];

  // accepting comes first: asking for a site on that project depends on it
  for (const i of after.invites) {
    const was = before.invites.find((x) => x.id === i.id);
    if (was?.status === "Pending" && (i.status === "Accepted" || i.status === "Declined"))
      calls.push({ fn: "sub_respond_invite", args: { id: i.id, accept: i.status === "Accepted" } });
  }

  for (const w of after.workers.filter((x) => x.company === me)) {
    let was = before.workers.find((x) => x.id === w.id);
    if (!was) {
      const { id, name, role, phone, email, onboarding } = w;
      calls.push({ fn: "sub_add_worker", args: { id, person: { name, role, phone, email, onboarding } } });
      was = { id, company: me, name, role, phone, email, onboarding, tickets: [] };
    }
    const had = new Map((was.tickets ?? []).map((t) => [t.id, stable(t)]));
    // a card that was edited is sent as a new one, which takes the place of the old one of its kind
    const cards = (w.tickets ?? []).filter((t) => had.get(t.id) !== stable(t)).map((t) => (had.has(t.id) ? { ...t, id: `${t.id}-r${stable(t).length}` } : t));
    const finished = !!w.onboarding?.completedAt && w.onboarding.completedAt !== was.onboarding?.completedAt;
    const roleChanged = (w.role ?? "") !== (was.role ?? "") || stable(w.roleOptions ?? null) !== stable(was.roleOptions ?? null);
    if (cards.length || finished || roleChanged)
      calls.push({ fn: "sub_add_tickets", args: { worker: w.id, tickets: cards, role: w.role || null, role_options: w.roleOptions ?? null, finished } });
    if ((w.phone ?? "") !== (was.phone ?? "") || (w.email ?? "") !== (was.email ?? ""))
      calls.push({ fn: "sub_worker_contact", args: { worker: w.id, phone: w.phone ?? "", email: w.email ?? "" } });
  }

  const asked = new Map(before.siteRequests.map((r) => [r.id, r.status]));
  for (const r of [...after.siteRequests].reverse()) {
    if (!asked.has(r.id) && r.status === "Pending") calls.push({ fn: "sub_request_site", args: { id: r.id, worker: r.workerId, project: r.projectId } });
    else if (asked.get(r.id) === "Pending" && r.status === "Cancelled") calls.push({ fn: "sub_cancel_request", args: { id: r.id } });
  }

  for (const s of after.swms) {
    const had = new Set((before.swms.find((x) => x.id === s.id)?.signatures ?? []).map((g) => g.workerId));
    for (const g of s.signatures ?? []) if (g.path && !had.has(g.workerId)) calls.push({ fn: "sub_sign_swms", args: { swms: s.id, worker: g.workerId, path: g.path } });
  }

  const was = before.subs.find((x) => x.id === me);
  const now = after.subs.find((x) => x.id === me);
  if (was && now) {
    const about = (b: Business) => ({ name: b.name, trade: b.trade, contact: b.contact, phone: b.phone, alertPrefs: b.alertPrefs ?? null });
    if (stable(about(was)) !== stable(about(now))) calls.push({ fn: "sub_update", args: { patch: about(now) } });
    if (stable(was.docs) !== stable(now.docs)) calls.push({ fn: "sub_save_docs", args: { docs: now.docs } });
  }
  return calls;
}
