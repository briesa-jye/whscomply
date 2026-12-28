"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type FormEvent } from "react";
import { emailOf, emailProblem, friendlyError } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";
import { useStore } from "./DemoStore";
import { btnDark, btnLight, Card, field } from "./ui";

const never = () => () => {};

/**
 * Invite a worker to a real company: their profile is made now, and one link lets them create their own sign-in for it.
 * Only an Owner or Admin can send one.
 */
export function CloudWorkerInvite() {
  const s = useStore();
  const myRole = s.members.find((m) => m.email === s.settings.user?.email)?.role;
  // the subcontractor's page links here with ?sub=<id>
  const fromSub = useSyncExternalStore(never, () => new URLSearchParams(window.location.search).get("sub") ?? "", () => "");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("");
  const [employer, setEmployer] = useState<string | null>(null);
  const [sites, setSites] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [made, setMade] = useState<{ link: string; email: string } | null>(null);
  const [copied, setCopied] = useState(false);
  const company = employer ?? (fromSub || "own");

  if (myRole !== "Owner" && myRole !== "Admin")
    return (
      <Card>
        <p className="p-5 text-sm">
          Only an Owner or Admin can invite someone to sign in.{" "}
          <Link href="/dashboard/people/new?manual=1" className="font-semibold underline">
            Add the worker by hand
          </Link>
        </p>
      </Card>
    );

  async function submit(e: FormEvent) {
    e.preventDefault();
    const problem = name.trim().length < 2 ? "Enter their name." : emailProblem(email);
    if (problem) return setError(problem);
    setBusy(true);
    setError("");
    try {
      const address = emailOf(email);
      // someone already on file with this email is invited, not added twice
      const id = s.workers.find((w) => w.email && emailOf(w.email) === address)?.id ?? s.addWorker({ name: name.trim(), role: role.trim(), company, phone: "", email: address, projects: sites }, { onboarding: false });
      if (!id) throw new Error("Your plan has no room for another worker.");
      const db = supabase();
      const { data } = await db.auth.getSession();
      const mine = await db.from("memberships").select("org_id").eq("user_id", data.session?.user.id ?? "").order("created_at").limit(1).single();
      if (mine.error) throw mine.error;
      const invite = await db.from("invitations").insert({ org_id: mine.data.org_id, email: address, role: "Worker", person_id: id }).select("id").single();
      if (invite.error) throw invite.error;
      setMade({ link: `${window.location.origin}/account?invite=${invite.data.id}`, email: address });
    } catch (x) {
      setError(friendlyError((x as { message?: string }).message ?? ""));
    }
    setBusy(false);
  }

  if (made)
    return (
      <Card>
        <div className="space-y-3 p-5 text-sm">
          <p className="font-semibold">Send this link to {made.email}</p>
          <p className="break-all rounded-lg bg-tint px-3 py-2">{made.link}</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={btnDark} onClick={() => void navigator.clipboard.writeText(made.link).then(() => setCopied(true))}>
              {copied ? "Copied" : "Copy link"}
            </button>
            <button
              type="button"
              className={btnLight}
              onClick={() => {
                setMade(null);
                setCopied(false);
                setName("");
                setEmail("");
                setRole("");
              }}
            >
              Invite another worker
            </button>
          </div>
          <p className="text-ink-soft">They create their sign-in with that email address. The link works for 14 days.</p>
        </div>
      </Card>
    );

  return (
    <Card>
      <form onSubmit={submit} noValidate className="space-y-4 p-5 text-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block font-semibold">
            Their name
            <input className={`${field} mt-1`} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <label className="block font-semibold">
            Their email
            <input type="email" className={`${field} mt-1`} value={email} onChange={(e) => setEmail(e.target.value)} />
          </label>
          <label className="block font-semibold">
            Role (optional)
            <input className={`${field} mt-1`} value={role} onChange={(e) => setRole(e.target.value)} />
          </label>
          <label className="block font-semibold">
            Employed by
            <select className={`${field} mt-1`} value={company} onChange={(e) => setEmployer(e.target.value)}>
              <option value="own">{s.settings.company.name}</option>
              {s.subs.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        {s.projects.length > 0 && (
          <fieldset>
            <legend className="font-semibold">Sites they work on</legend>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {s.projects
                .filter((p) => !p.closedAt)
                .map((p) => (
                  <label key={p.id} className="flex items-center gap-2">
                    <input type="checkbox" className="h-4 w-4" checked={sites.includes(p.id)} onChange={(e) => setSites(e.target.checked ? [...sites, p.id] : sites.filter((x) => x !== p.id))} />
                    {p.name}
                  </label>
                ))}
            </div>
          </fieldset>
        )}
        {error && (
          <p role="alert" className="font-semibold">
            {error}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-4">
          <button type="submit" disabled={busy} className={btnDark}>
            {busy ? "Creating…" : "Create invite link"}
          </button>
          <Link href="/dashboard/people/new?manual=1" className="font-semibold underline">
            Add them by hand instead
          </Link>
        </div>
      </form>
    </Card>
  );
}
