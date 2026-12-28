"use client";

import { useCallback, useEffect, useState } from "react";
import { emailOf, emailProblem, friendlyError } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";
import { useStore } from "./DemoStore";
import { btnDark, btnLight, Card, CardHead, field } from "./ui";

type State = { org: string; linked: string | null; invite: { id: string; email: string } | null };

/** On a worker's or subcontractor's page, for Owners and Admins: invite them to their own sign-in, or take it away. */
export function WorkerLogin({ workerId, email, role = "Worker" }: { workerId: string; email?: string; role?: "Worker" | "Subcontractor" }) {
  const s = useStore();
  const me = s.members.find((m) => m.email === s.settings.user?.email);
  const allowed = s.cloud && (me?.role === "Owner" || me?.role === "Admin");
  const [state, setState] = useState<State | null>(null);
  const [to, setTo] = useState(email ?? "");
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    const db = supabase();
    const { data } = await db.auth.getSession();
    const mine = await db.from("memberships").select("org_id").eq("user_id", data.session?.user.id ?? "").order("created_at").limit(1).single();
    if (mine.error) return setMessage(friendlyError(mine.error.message));
    const org = mine.data.org_id as string;
    const [member, invite] = await Promise.all([
      db.from("memberships").select("user_id").eq("org_id", org).eq("person_id", workerId).limit(1).maybeSingle(),
      db.from("invitations").select("id,email").eq("org_id", org).eq("person_id", workerId).is("accepted_at", null).gt("expires_at", new Date().toISOString()).limit(1).maybeSingle(),
    ]);
    setState({ org, linked: member.data?.user_id ?? null, invite: invite.data });
  }, [workerId]);

  useEffect(() => {
    if (!allowed) return;
    const t = setTimeout(() => void load(), 0);
    return () => clearTimeout(t);
  }, [allowed, load]);

  if (!allowed || !state) return null;

  const run = async (work: () => PromiseLike<{ error: { message: string } | null }>, done = "") => {
    setMessage("");
    const { error } = await work();
    await load();
    setMessage(error ? friendlyError(error.message) : done);
  };

  return (
    <Card>
      <CardHead title="Their sign-in" sub={role === "Worker" ? "Lets them see their own profile and sign from their phone." : "Lets them see their projects, sign SWMS and keep their crew and documents up to date."} />
      <div className="space-y-3 p-5 text-sm">
        {state.linked ? (
          <>
            <p>They have a sign-in.</p>
            <button
              type="button"
              className={btnLight}
              onClick={() => window.confirm("Remove their sign-in? Their records stay.") && void run(() => supabase().from("memberships").delete().eq("org_id", state.org).eq("user_id", state.linked!))}
            >
              Remove sign-in
            </button>
          </>
        ) : state.invite ? (
          <>
            <p>Invitation waiting for {state.invite.email}. Send them the link; it works for 14 days.</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btnDark} onClick={() => void navigator.clipboard.writeText(`${window.location.origin}/account?invite=${state.invite!.id}`).then(() => setMessage("Link copied."))}>
                Copy link
              </button>
              <button type="button" className={btnLight} onClick={() => void run(() => supabase().from("invitations").delete().eq("id", state.invite!.id))}>
                Withdraw
              </button>
            </div>
          </>
        ) : (
          <form
            noValidate
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              const problem = emailProblem(to);
              if (problem) return setMessage(problem);
              void run(() => supabase().from("invitations").insert({ org_id: state.org, email: emailOf(to), role, person_id: workerId }), "Invitation created. Copy the link and send it to them.");
            }}
          >
            <label className="block font-semibold">
              Their email
              <input type="email" className={`${field} mt-1`} value={to} onChange={(e) => setTo(e.target.value)} />
            </label>
            <button type="submit" className={btnDark}>
              Create invitation
            </button>
          </form>
        )}
        {message && (
          <p role="status" className="text-xs font-semibold">
            {message}
          </p>
        )}
      </div>
    </Card>
  );
}
