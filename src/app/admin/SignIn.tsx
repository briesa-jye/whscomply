"use client";

import { useState, type FormEvent } from "react";
import { emailOf, emailProblem, friendlyError, matchProblem, passwordProblem } from "@/lib/auth";
import { supabase } from "@/lib/supabase/client";

const field = "mt-1 block w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink outline-none focus:border-accent focus:ring-4 focus:ring-accent/15";

const panel = "mx-auto mt-16 w-[calc(100%-2rem)] max-w-sm space-y-4 rounded-2xl border border-line bg-surface p-6 sm:mt-24";

// eslint-disable-next-line @next/next/no-img-element
const Brand = () => <img src="/logo.svg" alt="WHSCOMPLY" width={427} height={63} className="h-6 w-auto" />;

const here = () => `${window.location.origin}/admin`;

export function SignIn() {
  const [mode, setMode] = useState<"in" | "up" | "forgot">("in");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const go = (next: typeof mode) => {
    setMode(next);
    setError("");
    setNote("");
  };
  const send = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setNote("");
    const problem = emailProblem(email) || (mode === "up" ? passwordProblem(password) || matchProblem(password, again) : "");
    if (problem) return setError(problem);
    setBusy(true);
    const auth = supabase().auth;
    if (mode === "in") {
      const { error } = await auth.signInWithPassword({ email: emailOf(email), password });
      if (error) setError(friendlyError(error.message));
    } else if (mode === "forgot") {
      const { error } = await auth.resetPasswordForEmail(emailOf(email), { redirectTo: here() });
      if (error) setError(friendlyError(error.message));
      else setNote("If there is an account for that email, a reset link is on its way. Open it in this browser.");
    } else {
      const { data, error } = await auth.signUp({ email: emailOf(email), password, options: { emailRedirectTo: here() } });
      if (error) setError(friendlyError(error.message));
      else if (data.user && !data.user.identities?.length) setError("There is already an account for this email. Sign in, or reset the password.");
      else setNote("Check your email and open the link to confirm it is yours. Then sign in here.");
    }
    setBusy(false);
  };
  const link = "font-semibold text-ink underline";
  return (
    <form onSubmit={send} noValidate className={panel}>
      <Brand />
      <h1 className="font-display text-2xl font-bold text-ink">{mode === "in" ? "Admin sign in" : mode === "up" ? "Create your password" : "Reset your password"}</h1>
      {mode === "up" && <p className="text-sm text-ink-soft">For people who have been invited. Use the email address that was invited.</p>}
      <label className="block text-sm font-semibold text-ink">
        Email
        <input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
      </label>
      {mode !== "forgot" && (
        <label className="block text-sm font-semibold text-ink">
          Password
          <input type="password" autoComplete={mode === "up" ? "new-password" : "current-password"} placeholder={mode === "up" ? "At least 10 characters, with a number" : undefined} value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
        </label>
      )}
      {mode === "up" && (
        <label className="block text-sm font-semibold text-ink">
          Confirm password
          <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
        </label>
      )}
      {error && <p role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-700">{error}</p>}
      {note && <p role="status" className="rounded-lg bg-tint px-3.5 py-2.5 text-sm text-ink">{note}</p>}
      <button type="submit" disabled={busy} className="w-full rounded-lg bg-accent py-3 font-semibold text-ink disabled:opacity-70">
        {busy ? "One moment…" : mode === "in" ? "Sign in" : mode === "up" ? "Create password" : "Send reset link"}
      </button>
      <p className="flex justify-center gap-4 text-sm">
        {mode === "in" ? (
          <>
            <button type="button" className={link} onClick={() => go("up")}>Create my password</button>
            <button type="button" className={link} onClick={() => go("forgot")}>Forgot password?</button>
          </>
        ) : (
          <button type="button" className={link} onClick={() => go("in")}>Back to sign in</button>
        )}
      </p>
    </form>
  );
}

export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState("");
  const send = async (e: FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password) || matchProblem(password, again);
    if (problem) return setError(problem);
    const { error } = await supabase().auth.updateUser({ password });
    if (error) return setError(friendlyError(error.message));
    onDone();
  };
  return (
    <form onSubmit={send} noValidate className={panel}>
      <Brand />
      <h1 className="font-display text-2xl font-bold text-ink">Choose a new password</h1>
      <label className="block text-sm font-semibold text-ink">
        New password
        <input type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} />
      </label>
      <label className="block text-sm font-semibold text-ink">
        Confirm password
        <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} className={field} />
      </label>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <button type="submit" className="w-full rounded-lg bg-accent py-3 font-semibold text-ink">Save password</button>
    </form>
  );
}
