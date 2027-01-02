"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { emailOf, emailProblem, friendlyError, INVITE_ROLES, matchProblem, passwordProblem, type InviteRole } from "@/lib/auth";
import { accountsOn, supabase } from "@/lib/supabase/client";

const field = "mt-1 block w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15";
const primary = "w-full rounded-lg bg-accent py-3 font-semibold text-white transition-colors hover:bg-accent/90 disabled:opacity-70";
const link = "font-semibold text-accent hover:underline";

type Company = { id: string; name: string; role: string };
type Person = { id: string; name: string; email: string; role: string };
type Invite = { id: string; email: string; role: string };

function Heading({ title, sub }: { title: string; sub?: string }) {
  return (
    <>
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
      {sub && <p className="mt-1.5 text-sm text-ink-soft">{sub}</p>}
    </>
  );
}

function Input({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block text-sm font-semibold text-ink">
      {label}
      <input {...props} className={field} />
    </label>
  );
}

function Message({ error, note }: { error: string; note?: string }) {
  if (!error && !note) return null;
  return <p role={error ? "alert" : "status"} className={`rounded-lg px-3.5 py-2.5 text-sm ${error ? "bg-red-50 text-red-700" : "bg-tint text-ink"}`}>{error || note}</p>;
}

/** One form: its own busy, error and note, so every step reports problems the same way. */
function useForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const run = async (work: () => Promise<{ error?: { message: string } | null; note?: string; problem?: string }>) => {
    setBusy(true);
    setError("");
    setNote("");
    try {
      const out = await work();
      if (out.problem) setError(out.problem);
      else if (out.error) setError(friendlyError(out.error.message));
      else if (out.note) setNote(out.note);
    } catch (e) {
      setError(friendlyError(e instanceof Error ? e.message : ""));
    }
    setBusy(false);
  };
  const submit = (work: Parameters<typeof run>[0]) => (e: FormEvent) => {
    e.preventDefault();
    void run(work);
  };
  return { busy, error, note, run, submit };
}

const here = () => `${window.location.origin}/account${window.location.search}`;

function SignedOut() {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const f = useForm();

  const send = f.submit(async () => {
    const problem = emailProblem(email) || (mode === "up" ? (name.trim().length < 2 ? "Enter your name." : passwordProblem(password) || matchProblem(password, again)) : mode === "in" && !password ? "Enter your password." : "");
    if (problem) return { problem };
    const auth = supabase().auth;
    if (mode === "in") return auth.signInWithPassword({ email: emailOf(email), password });
    if (mode === "forgot") {
      const { error } = await auth.resetPasswordForEmail(emailOf(email), { redirectTo: here() });
      return { error, note: "If there is an account for that email, a reset link is on its way. Open it in this browser." };
    }
    const { error } = await auth.signUp({ email: emailOf(email), password, options: { emailRedirectTo: here(), data: { full_name: name.trim() } } });
    return { error, note: "Check your email and open the link in this browser to confirm your account." };
  });

  return (
    <form onSubmit={send} noValidate className="space-y-4">
      <Heading
        title={mode === "in" ? "Sign in" : mode === "up" ? "Create your account" : "Reset your password"}
        sub={mode === "up" ? "Your own sign-in. You set up your company next." : mode === "forgot" ? "We will email you a link." : undefined}
      />
      {mode === "up" && <Input label="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />}
      <Input label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      {mode !== "forgot" && <Input label="Password" type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} value={password} onChange={(e) => setPassword(e.target.value)} />}
      {mode === "up" && <Input label="Confirm password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />}
      <Message error={f.error} note={f.note} />
      <button type="submit" disabled={f.busy} className={primary}>{f.busy ? "One moment…" : mode === "in" ? "Sign in" : mode === "up" ? "Create account" : "Send reset link"}</button>
      <p className="text-center text-sm text-ink-soft">
        {mode === "in" ? (
          <>
            <button type="button" className={link} onClick={() => setMode("forgot")}>Forgot password?</button>
            <span className="px-2">·</span>
            <button type="button" className={link} onClick={() => setMode("up")}>Create an account</button>
          </>
        ) : (
          <button type="button" className={link} onClick={() => setMode("in")}>Back to sign in</button>
        )}
      </p>
    </form>
  );
}

function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const f = useForm();
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={f.submit(async () => {
        const problem = passwordProblem(password) || matchProblem(password, again);
        if (problem) return { problem };
        const { error } = await supabase().auth.updateUser({ password });
        if (!error) onDone();
        return { error };
      })}
    >
      <Heading title="Choose a new password" />
      <Input label="New password" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Input label="Confirm password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      <Message error={f.error} />
      <button type="submit" disabled={f.busy} className={primary}>Save password</button>
    </form>
  );
}

type Preview = { email: string; role: string; company: string; name: string | null };

const inviteInAddress = () => new URLSearchParams(window.location.search).get("invite") ?? "";

/** what the link is for, or null when it has been used, has expired or was never real */
async function preview(invitation: string) {
  const { data, error } = await supabase().rpc("invitation_preview", { invitation });
  return error ? null : (data as Preview | null);
}

/** Where an invitation link lands for someone not signed in: make a password for the invited email. */
function Invited({ invitation }: { invitation: string }) {
  const [found, setFound] = useState<Preview | null | undefined>(undefined);
  const [signIn, setSignIn] = useState(false);
  const [sent, setSent] = useState(false);
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const f = useForm();

  useEffect(() => {
    void preview(invitation).then((p) => {
      setFound(p);
      setName(p?.name ?? "");
    });
  }, [invitation]);

  if (signIn) return <SignedOut />;
  if (found === undefined) return <p className="text-sm text-ink-soft">Loading your invitation</p>;
  const haveOne = (
    <p className="text-center text-sm text-ink-soft">
      <button type="button" className={link} onClick={() => setSignIn(true)}>
        I already have an account
      </button>
    </p>
  );
  if (!found)
    return (
      <div className="space-y-4">
        <Heading title="This link no longer works" sub="It may have been used already or have expired. Ask for a new invitation, or sign in if you have set up your password." />
        {haveOne}
      </div>
    );
  if (sent)
    return (
      <div role="status" className="space-y-4">
        <Heading title="Check your email" sub={`Open the link we sent to ${found.email} to confirm it is yours. Then sign in with your new password.`} />
        {haveOne}
      </div>
    );

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={f.submit(async () => {
        const problem = name.trim().length < 2 ? "Enter your name." : passwordProblem(password) || matchProblem(password, again);
        if (problem) return { problem };
        // the invitation is noted on the account, so it is still accepted if the email is confirmed on another device
        const { data, error } = await supabase().auth.signUp({ email: found.email, password, options: { emailRedirectTo: here(), data: { full_name: name.trim(), invite: invitation } } });
        if (error) return { error };
        if (data.user && !data.user.identities?.length) return { problem: "There is already an account for this email. Sign in instead." };
        if (!data.session) setSent(true);
        return {};
      })}
    >
      <Heading title={`Join ${found.company}`} sub="Create a password to set up your sign-in." />
      <Input label="Email" type="email" autoComplete="username" value={found.email} readOnly />
      <Input label="Your name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} />
      <Input label="Password" type="password" autoComplete="new-password" placeholder="At least 10 characters, with a number" value={password} onChange={(e) => setPassword(e.target.value)} />
      <Input label="Confirm password" type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
      <Message error={f.error} />
      <button type="submit" disabled={f.busy} className={primary}>{f.busy ? "One moment…" : "Create password"}</button>
      {haveOne}
    </form>
  );
}

async function loadCompany(userId: string): Promise<Company | null> {
  const db = supabase();
  const mine = await db.from("memberships").select("org_id, role").eq("user_id", userId).order("created_at").limit(1).maybeSingle();
  if (mine.error) throw mine.error;
  if (!mine.data) return null;
  const org = await db.from("organisations").select("name").eq("id", mine.data.org_id).single();
  if (org.error) throw org.error;
  return { id: mine.data.org_id, name: org.data.name, role: mine.data.role };
}

const office = (company: Company | null | undefined) => !!company && company.role !== "Worker" && company.role !== "Subcontractor";

function SignedIn({ session }: { session: Session }) {
  const userId = session.user.id;
  const [company, setCompany] = useState<Company | null | undefined>(undefined);
  const [failed, setFailed] = useState("");
  const router = useRouter();
  // from the link, or noted on the account when they made their password
  const [invitation] = useState(() => inviteInAddress() || String(session.user.user_metadata?.invite ?? ""));
  // set when the link in the address was made out to a different email
  const [otherEmail, setOtherEmail] = useState("");
  const tried = useRef(false);
  const [wantsTeam] = useState(() => new URLSearchParams(window.location.search).has("team"));
  // filled in from the sign-up page
  const [name, setName] = useState(() => String(session.user.user_metadata?.company_name ?? ""));
  const f = useForm();

  const refresh = useCallback(
    () => loadCompany(userId).then(setCompany, (e: { message?: string }) => setFailed(friendlyError(e.message ?? ""))),
    [userId],
  );
  useEffect(() => {
    void refresh();
  }, [refresh]);
  useEffect(() => {
    const id = inviteInAddress();
    if (id) void preview(id).then((p) => p && p.email !== session.user.email?.toLowerCase() && setOtherEmail(p.email));
  }, [session.user.email]);
  // someone who came through an invitation joins without another button to press
  const { run } = f;
  useEffect(() => {
    if (company !== null || !invitation || otherEmail || tried.current) return;
    tried.current = true;
    void run(async () => {
      const { error } = await supabase().rpc("accept_invitation", { invitation });
      if (!error) await refresh();
      return { error };
    });
  }, [company, invitation, otherEmail, refresh, run]);
  useEffect(() => {
    if (company?.role === "Worker" && !otherEmail) router.replace("/me");
    if (company?.role === "Subcontractor" && !otherEmail) router.replace("/portal");
    // signing in goes to the work; the team list is only shown to someone who came here for it
    if (office(company) && !otherEmail && !wantsTeam) router.replace("/dashboard");
  }, [company, otherEmail, wantsTeam, router]);

  const signOut = <button type="button" className={link} onClick={() => void supabase().auth.signOut()}>Sign out</button>;
  const foot = <p className="mt-6 text-center text-sm text-ink-soft">Signed in as {session.user.email}. {signOut} <span className="px-1">·</span> <Link href="/delete-account" className={link}>Delete my account</Link></p>;

  if (otherEmail)
    return (
      <>
        <Heading title="This invitation is for someone else" sub={`It was sent to ${otherEmail}. Sign out, then open the link again.`} />
        {foot}
      </>
    );
  if (failed) return <>{<Message error={failed} />}{foot}</>;
  if (company === undefined || (office(company) && !wantsTeam)) return <p className="text-sm text-ink-soft">Loading your account</p>;

  if (!company)
    return (
      <>
        {invitation ? (
          <div className="space-y-4">
            <Heading title="Join your team" sub="You have been invited to a company on WHSCOMPLY." />
            <Message error={f.error} />
            <button
              type="button"
              disabled={f.busy}
              className={primary}
              onClick={() =>
                void f.run(async () => {
                  const { error } = await supabase().rpc("accept_invitation", { invitation });
                  if (!error) await refresh();
                  return { error };
                })
              }
            >
              Accept invitation
            </button>
          </div>
        ) : (
          <form
            noValidate
            className="space-y-4"
            onSubmit={f.submit(async () => {
              if (name.trim().length < 2) return { problem: "Enter your company name." };
              const { error } = await supabase().rpc("create_organisation", { org_name: name.trim() });
              if (!error) await refresh();
              return { error };
            })}
          >
            <Heading title="Set up your company" sub="You will be its Owner. If your company is already on WHSCOMPLY, ask for an invitation instead." />
            <Input label="Company name" autoComplete="organization" value={name} onChange={(e) => setName(e.target.value)} />
            <Message error={f.error} />
            <button type="submit" disabled={f.busy} className={primary}>Create company</button>
          </form>
        )}
        {foot}
      </>
    );

  return (
    <>
      <Heading title={company.name} sub={`You are ${/^[AIO]/.test(company.role) ? "an" : "a"} ${company.role}.`} />
      {company.role === "Worker" && (
        <Link href="/me" className={`${primary} mt-4 block text-center`}>
          Open your profile
        </Link>
      )}
      {company.role === "Subcontractor" && (
        <Link href="/portal" className={`${primary} mt-4 block text-center`}>
          Open your portal
        </Link>
      )}
      {company.role !== "Worker" && company.role !== "Subcontractor" && (
        <Panel>
          Your projects and records are saved to your company. That includes uploaded files and photos.{" "}
          <Link href="/dashboard" className={link}>Open your workspace</Link>
        </Panel>
      )}
      {(company.role === "Owner" || company.role === "Admin") && <Team company={company} />}
      {foot}
    </>
  );
}

const Panel = ({ children }: { children: ReactNode }) => <p className="mt-4 rounded-lg bg-tint px-3.5 py-3 text-sm text-ink">{children}</p>;

function Team({ company }: { company: Company }) {
  const [people, setPeople] = useState<Person[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<InviteRole>("Site manager");
  const [copied, setCopied] = useState("");
  const f = useForm();

  const refresh = useCallback(async () => {
    const db = supabase();
    const [members, pending] = await Promise.all([
      db.from("memberships").select("user_id, role").eq("org_id", company.id).order("created_at"),
      db.from("invitations").select("id, email, role").eq("org_id", company.id).is("accepted_at", null).gt("expires_at", new Date().toISOString()).order("created_at"),
    ]);
    const profiles = await db.from("profiles").select("user_id, full_name, email").in("user_id", (members.data ?? []).map((m) => m.user_id));
    setPeople(
      (members.data ?? []).map((m) => {
        const p = profiles.data?.find((x) => x.user_id === m.user_id);
        return { id: m.user_id, name: p?.full_name || p?.email || "Team member", email: p?.email ?? "", role: m.role };
      }),
    );
    setInvites(pending.data ?? []);
  }, [company.id]);
  useEffect(() => {
    // every setState here runs after the reply arrives, not during the effect
    const t = setTimeout(() => void refresh(), 0);
    return () => clearTimeout(t);
  }, [refresh]);

  const copy = async (id: string) => {
    await navigator.clipboard.writeText(`${window.location.origin}/account?invite=${id}`);
    setCopied(id);
  };

  return (
    <section className="mt-6">
      <h2 className="font-display text-base font-extrabold">Team</h2>
      <ul className="mt-2 divide-y divide-line rounded-xl border border-line">
        {people.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
            <span className="min-w-0"><span className="block truncate font-semibold">{p.name}</span><span className="block truncate text-xs text-ink-soft">{p.email}</span></span>
            <span className="shrink-0 text-xs text-ink-soft">{p.role}</span>
          </li>
        ))}
        {invites.map((i) => (
          <li key={i.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
            <span className="min-w-0"><span className="block truncate">{i.email}</span><span className="block text-xs text-ink-soft">Invited as {i.role}</span></span>
            <span className="flex shrink-0 gap-3 text-xs">
              <button type="button" className={link} onClick={() => void copy(i.id)}>{copied === i.id ? "Copied" : "Copy link"}</button>
              <button type="button" className={link} onClick={() => void f.run(async () => {
                const { error } = await supabase().from("invitations").delete().eq("id", i.id);
                await refresh();
                return { error };
              })}>Withdraw</button>
            </span>
          </li>
        ))}
      </ul>
      <form
        noValidate
        className="mt-3 space-y-3"
        onSubmit={f.submit(async () => {
          const problem = emailProblem(email);
          if (problem) return { problem };
          const { error } = await supabase().from("invitations").insert({ org_id: company.id, email: emailOf(email), role });
          if (error) return { error };
          setEmail("");
          await refresh();
          return { note: "Invitation created. Copy the link and send it to them." };
        })}
      >
        <Input label="Invite someone by email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <label className="block text-sm font-semibold">
          Role
          <select className={field} value={role} onChange={(e) => setRole(e.target.value as InviteRole)}>
            {INVITE_ROLES.map((r) => <option key={r}>{r}</option>)}
          </select>
        </label>
        <Message error={f.error} note={f.note} />
        <button type="submit" disabled={f.busy} className={primary}>Create invitation</button>
      </form>
    </section>
  );
}

export function Account() {
  // undefined while we find out who is here
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    if (!accountsOn) return;
    const { data } = supabase().auth.onAuthStateChange((event, next) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (!accountsOn)
    return (
      <>
        <Heading title="Accounts are not switched on yet" sub="You can still try everything in the demo." />
        <p className="mt-4 text-sm"><Link href="/login" className={link}>Open the demo</Link></p>
      </>
    );
  if (session === undefined) return <p className="text-sm text-ink-soft">Loading your account</p>;
  if (!session) return inviteInAddress() ? <Invited invitation={inviteInAddress()} /> : <SignedOut />;
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />;
  return <SignedIn key={session.user.id} session={session} />;
}
