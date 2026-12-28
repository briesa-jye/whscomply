/**
 * A signed-in worker cannot write to the company's records. What they may change goes through one database function each;
 * this works out which to call from what changed on screen. Pure.
 */
import { stable } from "./sync";

export type WorkerCall =
  | { fn: "worker_sign"; args: { talk: string; path: string; zone: string } }
  | { fn: "worker_update_me"; args: { phone: string; email: string; alerts: unknown } }
  | { fn: "worker_save_signature"; args: { path: string | null } };

export type WorkerView = {
  workers: { id: string; phone?: string; email?: string; alertPrefs?: unknown }[];
  talks: { id: string; signatures?: { workerId: string; path?: string }[] }[];
  settings: { signatures?: Record<string, string> };
};

export function workerCalls(before: WorkerView, after: WorkerView, me: string, zone: string): WorkerCall[] {
  const calls: WorkerCall[] = [];
  for (const t of after.talks) {
    const mine = t.signatures?.find((g) => g.workerId === me);
    const had = before.talks.find((x) => x.id === t.id)?.signatures?.some((g) => g.workerId === me);
    if (mine?.path && !had) calls.push({ fn: "worker_sign", args: { talk: t.id, path: mine.path, zone } });
  }
  const was = before.workers.find((w) => w.id === me);
  const now = after.workers.find((w) => w.id === me);
  const contact = (w: WorkerView["workers"][number]) => ({ phone: w.phone ?? "", email: w.email ?? "", alerts: w.alertPrefs ?? null });
  if (was && now && stable(contact(was)) !== stable(contact(now))) calls.push({ fn: "worker_update_me", args: contact(now) });
  const saved = after.settings.signatures?.[me] ?? null;
  if (saved !== (before.settings.signatures?.[me] ?? null)) calls.push({ fn: "worker_save_signature", args: { path: saved } });
  return calls;
}
