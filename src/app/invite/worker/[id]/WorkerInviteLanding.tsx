"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DemoStoreProvider, signInAsWorker, useStore } from "@/components/app/DemoStore";

const primary = "block w-full rounded-lg bg-accent py-3 text-center font-semibold text-white shadow-sm transition-colors hover:bg-accent/90";

function Inner({ id }: { id: string }) {
  const s = useStore();
  const router = useRouter();
  if (!s.ready) return <p className="mt-8 text-center text-sm text-ink-soft">Loading your onboarding</p>;
  const w = s.workers.find((x) => x.id === id);
  if (!w)
    return (
      <div className="mt-8 space-y-4">
        <p className="rounded-lg bg-tint px-4 py-3 text-sm">
          This link is not available. It may have been cancelled, or it was sent from another device: in this demo, onboarding links open only in the browser that made them.
        </p>
        <Link href="/login" className={primary}>
          Go to sign in
        </Link>
      </div>
    );
  const company = w.company === "own" ? s.settings.company.name : (s.subs.find((x) => x.id === w.company)?.name ?? "your employer");
  const done = !!w.onboarding?.completedAt;
  return (
    <div className="mt-8 space-y-4">
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="text-sm text-ink-soft">{company} has added you as</p>
        <p className="mt-1 font-display text-xl font-extrabold">{w.role}</p>
        <p className="mt-1 text-sm text-ink-soft">
          {w.name}. You will be asked for your white card and any licence your role needs, with a photo of each.
        </p>
      </div>
      {done && <p className="rounded-lg bg-tint px-4 py-3 text-sm">Your onboarding is already finished. You can open it again to update a card.</p>}
      <button
        type="button"
        className={primary}
        onClick={() => {
          signInAsWorker(w.id);
          router.push("/me/onboarding");
        }}
      >
        {done ? "Update my details" : "Start my onboarding"}
      </button>
    </div>
  );
}

/** Where a worker's onboarding link lands. The demo has no real logins, so it opens their profile in this browser. */
export function WorkerInviteLanding({ id }: { id: string }) {
  return (
    <DemoStoreProvider>
      <Inner id={id} />
    </DemoStoreProvider>
  );
}
