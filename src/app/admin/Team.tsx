"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type List = { me: string; admins: { email: string; fixed: boolean }[] };

/** Who else can open this page. */
export function Team({ token }: { token: string }) {
  const [list, setList] = useState<List | null>(null);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const call = useCallback(
    (method: string, body?: object) =>
      fetch("/api/admin/team", { method, cache: "no-store", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body && JSON.stringify(body) })
        .then(async (res) => ({ ok: res.ok, body: await res.json() }))
        .catch(() => ({ ok: false, body: { message: "That did not go through. Check your connection." } })),
    [token],
  );
  const refresh = useCallback(() => call("GET").then((r) => (r.ok ? setList(r.body as List) : setNote(r.body.message))), [call]);
  useEffect(() => {
    const t = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const change = async (method: "POST" | "DELETE", address: string) => {
    setBusy(true);
    setNote("");
    const r = await call(method, { email: address });
    setNote(r.body.message);
    if (r.ok) setEmail("");
    await refresh();
    setBusy(false);
  };
  const invite = (e: FormEvent) => {
    e.preventDefault();
    void change("POST", email);
  };

  return (
    <section className="mt-6 rounded-xl border border-line bg-surface p-4">
      <h2 className="font-display font-bold text-ink">Admins</h2>
      <p className="mt-0.5 text-sm text-ink-soft">Everyone here sees all the figures, and can invite and remove admins.</p>
      <ul className="mt-3 divide-y divide-line text-sm">
        {list?.admins.map((a) => (
          <li key={a.email} className="flex items-center justify-between gap-3 py-2">
            <span className="min-w-0 truncate text-ink">{a.email}{a.email === list.me && <span className="ml-2 text-xs text-ink-soft">You</span>}</span>
            {!a.fixed && a.email !== list.me && (
              <button type="button" disabled={busy} className="shrink-0 text-xs font-semibold underline" onClick={() => window.confirm(`Remove ${a.email} from admin?`) && void change("DELETE", a.email)}>
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      <form onSubmit={invite} className="mt-3 flex flex-wrap gap-2">
        <label className="min-w-0 flex-1 basis-56">
          <span className="sr-only">Email to invite</span>
          <input type="email" required placeholder="cofounder@company.com" value={email} onChange={(e) => setEmail(e.target.value)} className="block w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15" />
        </label>
        <button type="submit" disabled={busy} className="rounded-lg bg-accent px-5 py-2.5 text-sm font-semibold text-ink disabled:opacity-70">{busy ? "One moment…" : "Invite"}</button>
      </form>
      {note && <p role="status" className="mt-3 rounded-lg bg-tint px-3.5 py-2.5 text-sm text-ink">{note}</p>}
    </section>
  );
}
