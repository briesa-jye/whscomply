"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Icon } from "@/components/Icons";
import { inviteInfo, joinByInvite, signInAs, signInDemo } from "@/components/app/DemoStore";
import { demoLogin } from "@/lib/demo-accounts";
import { emailOf, friendlyError } from "@/lib/auth";
import { accountsOn, supabase } from "@/lib/supabase/client";

const field =
  "block w-full rounded-lg border border-line bg-surface px-3.5 py-2.5 text-[15px] text-ink shadow-sm outline-none transition-colors placeholder:text-ink-soft/70 focus:border-accent focus:ring-4 focus:ring-accent/15";

export function SignInForm({ invite = "" }: { invite?: string }) {
  const router = useRouter();
  const [found] = useState(() => (invite ? inviteInfo(invite) : null));
  const [email, setEmail] = useState(found?.sub.email ?? "");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [keep, setKeep] = useState(true);
  const [account, setAccount] = useState<"builder" | "subcontractor">(found ? "subcontractor" : "builder");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  // builders have real accounts; subcontractor sign-ins are not built yet, so that side is still the demo
  const real = accountsOn && account === "builder" && !found;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setNote("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError("Enter a valid email address.");
      return;
    }
    if (!password) {
      setError("Enter your password.");
      return;
    }
    setError("");
    setBusy(true);
    const demo = await demoLogin(email, password);
    if (demo === "wrong-password") {
      setBusy(false);
      setError("That password does not match this email.");
      return;
    }
    if (demo) {
      signInDemo(demo);
      return router.push("/dashboard");
    }
    if (real) {
      try {
        const { error } = await supabase().auth.signInWithPassword({ email: emailOf(email), password });
        if (!error) return router.push("/dashboard");
        setError(friendlyError(error.message));
      } catch (x) {
        setError(friendlyError(x instanceof Error ? x.message : ""));
      }
      return setBusy(false);
    }
    // Demo workspace: there is no account check yet, so any details open the dashboard.
    const project = found && account === "subcontractor" ? joinByInvite(found.invite.id) : null;
    if (project) return router.push(`/portal/projects/${project}`);
    signInAs(account, email);
    router.push(account === "subcontractor" ? "/portal" : "/dashboard");
  }

  async function forgot() {
    setError("");
    if (real && email.trim()) {
      const { error } = await supabase().auth.resetPasswordForEmail(emailOf(email), { redirectTo: `${window.location.origin}/account` });
      if (error) return setError(friendlyError(error.message));
    }
    setNote(
      email.trim()
        ? `If ${email.trim()} has an account, a reset link is on its way.`
        : "Enter your email above, then press Forgot password again.",
    );
  }

  return (
    <form onSubmit={submit} noValidate className="mt-8 space-y-5">
      {found && (
        <p className="rounded-lg bg-tint px-3.5 py-2.5 text-sm">
          Sign in to join <span className="font-semibold">{found.project.name}</span>. {found.invite.from} invited {found.sub.name}.
        </p>
      )}
      <div
        role="radiogroup"
        aria-label="Account type"
        className="grid grid-cols-2 gap-1 rounded-xl bg-tint p-1"
      >
        {(
          [
            ["builder", "Builder"],
            ["subcontractor", "Subcontractor"],
          ] as const
        ).map(([v, text]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={account === v}
            onClick={() => setAccount(v)}
            className={`rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
              account === v
                ? "bg-surface text-ink shadow-sm"
                : "text-ink-soft hover:text-ink"
            }`}
          >
            {text}
          </button>
        ))}
      </div>
      <div>
        <label
          htmlFor="email"
          className="mb-1.5 block text-sm font-semibold text-ink"
        >
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="email"
          placeholder="you@company.com.au"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={error.includes("email") || undefined}
          className={field}
        />
      </div>

      <div>
        <label
          htmlFor="password"
          className="mb-1.5 block text-sm font-semibold text-ink"
        >
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={error.includes("password") || undefined}
            className={`${field} pr-11`}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            aria-pressed={show}
            className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-lg text-ink-soft transition-colors hover:text-ink"
          >
            <Icon
              name={show ? "eye" : "eye-off"}
              className="h-[18px] w-[18px]"
            />
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3">
        <label className={`flex cursor-pointer items-center gap-2.5 text-sm text-ink ${real ? "invisible" : ""}`}>
          <input
            type="checkbox"
            checked={keep}
            onChange={(e) => setKeep(e.target.checked)}
            className="h-4 w-4 rounded border-line accent-accent"
          />
          Keep me logged in
        </label>
        <button
          type="button"
          onClick={() => void forgot()}
          className="text-sm font-semibold text-accent hover:underline"
        >
          Forgot password?
        </button>
      </div>

      {(error || note) && (
        <p
          role={error ? "alert" : "status"}
          className={`rounded-lg px-3.5 py-2.5 text-sm ${error ? "bg-red-50 text-red-700" : "bg-tint text-ink"}`}
        >
          {error || note}
        </p>
      )}

      <button
        type="submit"
        disabled={busy}
        className="w-full rounded-lg bg-accent py-3 font-semibold text-white shadow-sm transition-colors hover:bg-accent/90 disabled:opacity-70"
      >
        {busy ? "Signing in…" : "Sign in"}
      </button>

      {real && (
        <p className="text-center text-sm text-ink-soft">
          Just looking?{" "}
          <button
            type="button"
            onClick={() => {
              signInAs("builder", "");
              router.push("/dashboard");
            }}
            className="font-semibold text-accent hover:underline"
          >
            Open the demo
          </button>
        </p>
      )}

      <p className="text-center text-sm text-ink-soft">
        Don&apos;t have an account?{" "}
        <Link
          href={account === "subcontractor" ? `/signup?type=subcontractor${found ? `&invite=${found.invite.id}` : ""}` : "/signup"}
          className="font-semibold text-accent hover:underline"
        >
          Sign up
        </Link>
      </p>
    </form>
  );
}

/** The sign-in form, picking up a project invitation from the address. */
export function SignInFromUrl() {
  return <SignInForm invite={useSearchParams().get("invite") ?? ""} />;
}
