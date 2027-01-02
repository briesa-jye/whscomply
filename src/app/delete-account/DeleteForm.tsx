"use client";

import { useEffect, useState, type FormEvent } from "react";
import { accountsOn, supabase } from "@/lib/supabase/client";

const field = "mt-1 block w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15";

export function DeleteForm() {
  const [session, setSession] = useState<{ email: string; token: string } | null>(null);
  const [email, setEmail] = useState("");
  const [note, setNote] = useState("");
  const [website, setWebsite] = useState("");
  const [sure, setSure] = useState(false);
  const [state, setState] = useState<"idle" | "busy" | "sent">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!accountsOn) return;
    void supabase()
      .auth.getSession()
      .then(({ data }) => {
        const s = data.session;
        if (s?.user.email) setSession({ email: s.user.email, token: s.access_token });
      });
  }, []);

  async function send(e: FormEvent) {
    e.preventDefault();
    if (!sure) return setError("Tick the box to confirm.");
    setState("busy");
    setError("");
    const res = await fetch("/api/delete-account", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(session ? { authorization: `Bearer ${session.token}` } : {}) },
      body: JSON.stringify({ email, note, website }),
    }).catch(() => null);
    if (res?.ok) return setState("sent");
    setError((await res?.json().catch(() => null))?.message ?? "That did not send. Check your connection and try again.");
    setState("idle");
  }

  if (state === "sent")
    return (
      <p role="status" className="rounded-xl bg-tint px-4 py-3 text-sm font-semibold">
        Your request has been sent. We will email you to confirm before anything is deleted.
      </p>
    );

  return (
    <form onSubmit={send} noValidate className="max-w-md space-y-4">
      {session ? (
        <p className="text-sm">
          Account: <strong>{session.email}</strong>
        </p>
      ) : (
        <label className="block text-sm font-semibold">
          Email of the account
          <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
        </label>
      )}
      <label className="block text-sm font-semibold">
        Anything we should know (optional)
        <textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} className={field} />
      </label>
      <input tabIndex={-1} autoComplete="off" aria-hidden="true" value={website} onChange={(e) => setWebsite(e.target.value)} className="hidden" />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={sure} onChange={(e) => setSure(e.target.checked)} className="mt-1" />
        <span>I want this account deleted, and understand it cannot be undone.</span>
      </label>
      {error && (
        <p role="alert" className="text-sm font-semibold text-red-700">
          {error}
        </p>
      )}
      <button type="submit" disabled={state === "busy"} className="rounded-lg bg-accent px-5 py-3 font-semibold text-white disabled:opacity-70">
        {state === "busy" ? "Sending" : "Request deletion"}
      </button>
    </form>
  );
}
