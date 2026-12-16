"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { inviteInfo } from "@/components/app/DemoStore";

const never = () => () => {};
const primary = "block w-full rounded-lg bg-accent py-3 text-center font-semibold text-white shadow-sm transition-colors hover:bg-accent/90";
const secondary = "block w-full rounded-lg border border-line bg-surface py-3 text-center font-semibold transition-colors hover:bg-tint";

/** Where an invitation link lands: who is asking, for which project, then sign in or sign up. */
export function InviteLanding({ id }: { id: string }) {
  // the saved data lives in this browser, so there is nothing to show until we are in it
  const ready = useSyncExternalStore(never, () => true, () => false);
  if (!ready) return <p className="mt-8 text-center text-sm text-ink-soft">Loading your invitation</p>;
  const found = inviteInfo(id);
  if (!found)
    return (
      <div className="mt-8 space-y-4">
        <p className="rounded-lg bg-tint px-4 py-3 text-sm">
          This invitation is not available. It may have been cancelled, or it was sent from another device: in this demo, invitations open only in the browser that made them.
        </p>
        <Link href="/login" className={secondary}>
          Go to sign in
        </Link>
      </div>
    );

  const { invite, sub, project } = found;
  const signIn = `/login?invite=${invite.id}`;
  const signUp = `/signup?type=subcontractor&invite=${invite.id}`;
  return (
    <div className="mt-8 space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="text-sm text-ink-soft">
          {invite.from} invited <span className="font-semibold text-ink">{sub.name}</span> to
        </p>
        <p className="mt-1 font-display text-xl font-extrabold">{project.name}</p>
        <p className="text-sm text-ink-soft">{project.address}</p>
      </div>
      <Link href={sub.claimed ? signIn : signUp} className={primary}>
        {sub.claimed ? "Sign in and join the project" : "Create an account and join"}
      </Link>
      <Link href={sub.claimed ? signUp : signIn} className={secondary}>
        {sub.claimed ? "I don't have an account" : "I already have an account"}
      </Link>
    </div>
  );
}
