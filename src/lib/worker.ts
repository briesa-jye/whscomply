/**
 * A signed-in worker cannot write to the company's records. What they may change goes through one database function each;
 * this works out which to call from what changed on screen. Pure.
 */
import { stable } from "./sync";

type Files = { id: string; name: string; mime: string; size: number }[];
type Card = { id: string; kind: string; status?: string };

export type WorkerCall =
  | { fn: "worker_sign"; args: { talk: string; path: string; zone: string } }
  | { fn: "worker_sign_swms"; args: { swms: string; path: string; zone: string } }
  | { fn: "worker_induct"; args: { project: string; signed_as: string; score: number | null; answers: unknown; zone: string } }
  | { fn: "worker_add_tickets"; args: { tickets: Card[]; role: string | null; role_options: unknown; finished: boolean; zone: string } }
  | { fn: "worker_gate"; args: { project: string; kind: "on" | "off"; lat: number | null; lng: number | null; accuracy: number | null; outside: number | null; zone: string } }
  | { fn: "worker_add_note"; args: { project: string; note: string; files: Files | null; zone: string } }
  | { fn: "worker_add_photo"; args: { project: string; photo: unknown; zone: string } }
  | { fn: "worker_update_me"; args: { phone: string; email: string; alerts: unknown } }
  | { fn: "worker_save_signature"; args: { path: string | null } };

type Person = {
  id: string;
  phone?: string;
  email?: string;
  alertPrefs?: unknown;
  role?: string;
  roleOptions?: unknown;
  tickets?: Card[];
  onboarding?: { completedAt?: string };
};
type Signed = { id: string; signatures?: { workerId: string; path?: string }[] };

export type WorkerView = {
  workers: Person[];
  talks: Signed[];
  swms?: Signed[];
  inductions?: { id: string; projectId: string; signedAs: string; score?: number; detailAnswers?: unknown }[];
  gateLog?: { id: string; projectId: string; kind: "on" | "off"; outside?: number; fix?: { lat: number; lng: number; accuracy: number } }[];
  siteNotes?: { id: string; projectId: string; text: string; files?: Files }[];
  sitePhotos?: { id: string; projectId: string; file: unknown; tag: string; location: string; caption: string }[];
  settings: { signatures?: Record<string, string> };
};

/** items in `after` that were not there before, oldest first (the app keeps these lists newest first) */
const added = <T extends { id: string }>(before: T[] | undefined, after: T[] | undefined) => {
  const had = new Set((before ?? []).map((x) => x.id));
  return (after ?? []).filter((x) => !had.has(x.id)).reverse();
};

function newSignatures(before: Signed[] | undefined, after: Signed[] | undefined, me: string) {
  return (after ?? []).flatMap((t) => {
    const mine = t.signatures?.find((g) => g.workerId === me);
    const had = before?.find((x) => x.id === t.id)?.signatures?.some((g) => g.workerId === me);
    return mine?.path && !had ? [{ id: t.id, path: mine.path }] : [];
  });
}

export function workerCalls(before: WorkerView, after: WorkerView, me: string, zone: string): WorkerCall[] {
  const calls: WorkerCall[] = [];
  const was = before.workers.find((w) => w.id === me);
  const now = after.workers.find((w) => w.id === me);

  // cards and inductions go first: checking in depends on them
  if (was && now) {
    const had = new Map((was.tickets ?? []).map((t) => [t.id, stable(t)]));
    // a card that was edited is sent as a new one, which takes the place of the old one of its kind
    const cards = (now.tickets ?? []).filter((t) => had.get(t.id) !== stable(t)).map((t) => (had.has(t.id) ? { ...t, id: `${t.id}-r${stable(t).length}` } : t));
    const finished = !!now.onboarding?.completedAt && now.onboarding.completedAt !== was.onboarding?.completedAt;
    const roleChanged = (now.role ?? "") !== (was.role ?? "") || stable(now.roleOptions ?? null) !== stable(was.roleOptions ?? null);
    if (cards.length || finished || roleChanged)
      calls.push({ fn: "worker_add_tickets", args: { tickets: cards, role: now.role || null, role_options: now.roleOptions ?? null, finished, zone } });
  }
  for (const r of added(before.inductions, after.inductions))
    calls.push({ fn: "worker_induct", args: { project: r.projectId, signed_as: r.signedAs, score: r.score ?? null, answers: r.detailAnswers ?? null, zone } });
  for (const g of added(before.gateLog, after.gateLog))
    calls.push({ fn: "worker_gate", args: { project: g.projectId, kind: g.kind, lat: g.fix?.lat ?? null, lng: g.fix?.lng ?? null, accuracy: g.fix ? Math.round(g.fix.accuracy) : null, outside: g.outside ?? null, zone } });

  for (const s of newSignatures(before.talks, after.talks, me)) calls.push({ fn: "worker_sign", args: { talk: s.id, path: s.path, zone } });
  for (const s of newSignatures(before.swms, after.swms, me)) calls.push({ fn: "worker_sign_swms", args: { swms: s.id, path: s.path, zone } });
  for (const n of added(before.siteNotes, after.siteNotes)) calls.push({ fn: "worker_add_note", args: { project: n.projectId, note: n.text, files: n.files ?? null, zone } });
  for (const p of added(before.sitePhotos, after.sitePhotos))
    calls.push({ fn: "worker_add_photo", args: { project: p.projectId, photo: { file: p.file, tag: p.tag, location: p.location, caption: p.caption }, zone } });

  const contact = (w: Person) => ({ phone: w.phone ?? "", email: w.email ?? "", alerts: w.alertPrefs ?? null });
  if (was && now && stable(contact(was)) !== stable(contact(now))) calls.push({ fn: "worker_update_me", args: contact(now) });
  const saved = after.settings.signatures?.[me] ?? null;
  if (saved !== (before.settings.signatures?.[me] ?? null)) calls.push({ fn: "worker_save_signature", args: { path: saved } });
  return calls;
}
