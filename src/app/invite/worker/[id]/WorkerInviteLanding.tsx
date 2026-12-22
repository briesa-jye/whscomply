"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { DemoStoreProvider, signInAsWorker, useStore } from "@/components/app/DemoStore";
import { RoleField } from "@/components/app/RoleField";
import { Field, field } from "@/components/app/ui";
import { normaliseEmail } from "@/lib/invite-email";
import { inviteTarget, normaliseMobile } from "@/lib/worker-invites";

const primary = "block w-full rounded-lg bg-accent py-3 text-center font-semibold text-white shadow-sm transition-colors hover:bg-accent/90";

const gone = (
  <div className="mt-8 space-y-4">
    <p className="rounded-lg bg-tint px-4 py-3 text-sm">
      This link is not available. It may have been cancelled, or it was sent from another device: in this demo, invite links open only in the browser that made them.
    </p>
    <Link href="/login" className={primary}>
      Go to sign in
    </Link>
  </div>
);

/** An invite sent to a worker's mobile: they give their name and role, and their profile is made. Then on to their white card and licences. */
function FromInvite({ id }: { id: string }) {
  const s = useStore();
  const router = useRouter();
  const inv = s.workerInvites?.find((x) => x.id === id);
  const open = s.openWorkerInvite;
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [other, setOther] = useState("");
  const [tried, setTried] = useState(false);
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (inv?.status === "Sent") open(id);
  }, [inv?.status, id, open]);
  if (!inv || inv.status === "Cancelled") return gone;
  const builder = s.settings.company.name;
  const employer = inv.company === "own" ? builder : (s.subs.find((x) => x.id === inv.company)?.name ?? builder);
  const sender = inv.via === "builder" ? builder : employer;
  if (inv.status === "Done" && inv.workerId) {
    const workerId = inv.workerId;
    return (
      <div className="mt-8 space-y-4">
        <p className="rounded-lg bg-tint px-4 py-3 text-sm">You have already set up your profile from this invite.</p>
        <button
          type="button"
          className={primary}
          onClick={() => {
            signInAsWorker(workerId);
            router.push("/me/onboarding");
          }}
        >
          Open my onboarding
        </button>
      </div>
    );
  }
  // the way to reach them that the invite did not use, so reminders can go either way. Optional.
  const missing = inv.mobile ? "email" : "mobile";
  const otherBad = !!other.trim() && (missing === "email" ? !normaliseEmail(other) : !normaliseMobile(other));
  const bad = [name.trim().length < 2 && "your full name", !role.trim() && "your role", otherBad && (missing === "email" ? "a real email address, or leave it blank" : "a real mobile number, or leave it blank")].filter((x): x is string => !!x);
  return (
    <form
      noValidate
      className="mt-8 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (bad.length) return;
        const wid = s.acceptWorkerInvite(id, { name, role, ...(missing === "email" ? { email: other } : { mobile: other }) });
        if (!wid) return setProblem("Your profile could not be set up from this invite. Ask whoever sent it to send it again.");
        signInAsWorker(wid);
        router.push("/me/onboarding");
      }}
    >
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="text-sm text-ink-soft">{sender} has invited you to set up your worker profile.</p>
        {employer !== sender && <p className="mt-1 text-sm text-ink-soft">You will be on file as part of {employer}.</p>}
        <p className="mt-1 text-sm text-ink-soft">Sent to {inviteTarget(inv)}.</p>
      </div>
      <Field label="Your full name">
        <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" className={field} />
      </Field>
      <Field label="Your role">
        <RoleField value={role} onChange={setRole} />
      </Field>
      <Field label={missing === "email" ? "Your email" : "Your mobile"} hint="optional, for reminders">
        <input value={other} onChange={(e) => setOther(e.target.value)} type={missing === "email" ? "email" : "tel"} inputMode={missing === "email" ? "email" : "tel"} autoComplete={missing === "email" ? "email" : "tel"} className={field} />
      </Field>
      {tried && bad.length > 0 && <p role="alert" className="rounded-lg bg-accent/15 px-4 py-3 text-sm font-medium">Still needed: {bad.join(" and ")}.</p>}
      {problem && <p role="alert" className="rounded-lg bg-accent/15 px-4 py-3 text-sm font-medium">{problem}</p>}
      <button type="submit" className={primary}>
        Next: my white card and licences
      </button>
    </form>
  );
}

function Inner({ id }: { id: string }) {
  const s = useStore();
  const router = useRouter();
  if (!s.ready) return <p className="mt-8 text-center text-sm text-ink-soft">Loading your onboarding</p>;
  // an invite sent to a mobile, or (older links) a worker who was added by hand
  if (s.workerInvites?.some((x) => x.id === id)) return <FromInvite id={id} />;
  const w = s.workers.find((x) => x.id === id);
  if (!w) return gone;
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
