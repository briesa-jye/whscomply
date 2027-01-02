"use client";

import { LoadingLogo } from "./LoadingLogo";
import Link from "next/link";
import { TrialLock } from "./TrialLock";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { push, type Remote } from "@/lib/cloud";
import { attachmentIds, cloudFiles, type CloudFiles, type UploadState } from "@/lib/file-cloud";
import { deviceFiles, setFileCloud, waitingList } from "@/lib/files";
import type { Member, Role } from "@/lib/data";
import { isAppAgent } from "@/lib/in-app";
import { accountsOn, supabase } from "@/lib/supabase/client";
import { supabaseFiles } from "@/lib/supabase/file-remote";
import { supabaseRemote } from "@/lib/supabase/remote";
import { outbox, replay } from "@/lib/outbox";
import { SAMPLE_COMPANY } from "@/lib/sample-company";
import { changes, fromRows, type Known } from "@/lib/sync";
import { cloudBlank, cloudSample, cloudStored, closeCloud, isCloud, onStoreChange, openCloud } from "./DemoStore";

type Status = "idle" | "saving" | "error" | "clash";
type Session = {
  files: CloudFiles;
  remote: Remote;
  role: Role;
  known: Known;
  /** loads the company, with anything unsent from this device on top. Says whether any of that had to be left out. */
  open: () => Promise<boolean>;
  /** notes on the device what is still unsent. False when the device would not keep it. */
  keep: () => boolean;
  /** keeps a saved signature for someone who may not change the company's settings, and says whether there was one to send */
  ownSignature: () => Promise<void>;
  /** an unsent change from an earlier visit could not be applied */
  lost?: boolean;
};

const initialsOf = (name: string) =>
  name
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");

/** Signs the workspace in, if someone is signed in. Returns "demo" when nobody is. */
async function connect(): Promise<Session | "demo" | "no-company" | "worker" | "subcontractor" | "invited"> {
  if (!accountsOn) return "demo";
  const db = supabase();
  const { data } = await db.auth.getSession();
  if (!data.session) return "demo";
  const userId = data.session.user.id;

  const mine = await db.from("memberships").select("org_id,role,organisations(name)").eq("user_id", userId).order("created_at").limit(1);
  if (mine.error) throw mine.error;
  const membership = mine.data[0];
  // someone who was invited but has not joined yet is sent to do that
  if (!membership) return data.session.user.user_metadata?.invite ? "invited" : "no-company";
  if (membership.role === "Worker") return "worker";
  if (membership.role === "Subcontractor") return "subcontractor";
  const org = membership.org_id as string;
  const orgName = (membership.organisations as unknown as { name: string }).name;

  const team = await db.from("memberships").select("user_id,role").eq("org_id", org);
  if (team.error) throw team.error;
  const people = await db.from("profiles").select("user_id,full_name,email").in("user_id", team.data.map((m) => m.user_id));
  if (people.error) throw people.error;
  // workers and subcontractors sign in too, but are not part of the office team
  const members: Member[] = team.data.filter((m) => m.role !== "Worker" && m.role !== "Subcontractor").map((m) => {
    const p = people.data.find((x) => x.user_id === m.user_id);
    return { id: m.user_id, name: p?.full_name || p?.email || "Team member", email: p?.email ?? "", role: m.role as Role, status: "Active", lastActive: "" };
  });
  const me = members.find((m) => m.id === userId)!;

  const files = cloudFiles({ org, remote: supabaseFiles(db, org), local: deviceFiles, waiting: waitingList(org) });
  setFileCloud(files);

  // given at sign up; only used until the company's settings are first saved
  const abn = String(data.session.user.user_metadata?.abn ?? "");

  const signatureKey = `user:${me.email.toLowerCase()}`;
  const mySignature = () => (cloudStored() as unknown as { settings: { signatures?: Record<string, string> } } | null)?.settings.signatures?.[signatureKey] ?? null;
  let kept: string | null = null;

  const unsent = outbox(localStorage, `whs-outbox:${userId}:${org}`);

  const session: Session = {
    files,
    remote: supabaseRemote(db, org),
    role: membership.role as Role,
    known: {},
    async open() {
      const saved = await session.remote.load();
      const { rows, applied, clashed, settled } = replay(saved, unsent.list());
      unsent.drop([...clashed, ...settled]);
      unsent.adopt(applied);
      const blank = cloudBlank({ name: orgName, email: me.email, abn });
      // the sample company fills itself the first time its owner opens it; the save below then stores it all
      const fill = org === SAMPLE_COMPANY && membership.role === "Owner" && !rows.some((r) => r.collection === "settings");
      const workspace = fill ? cloudSample({ name: orgName, email: me.email, owner: me.name, abn }) : fromRows(blank, rows).workspace;
      // what the database holds, without the unsent changes, so that they are still seen as changes
      session.known = fill ? {} : fromRows(blank, saved).known;
      openCloud({ ...workspace, members, settings: { ...workspace.settings, account: "builder", user: { name: me.name, initials: initialsOf(me.name), email: me.email } } });
      kept = mySignature();
      return clashed.length > 0;
    },
    keep() {
      const now = cloudStored();
      return !now || unsent.keep(changes(now, session.known, session.role));
    },
    async ownSignature() {
      // an Owner or Admin's goes up with the rest of the settings
      if (session.role === "Owner" || session.role === "Admin") return;
      const now = mySignature();
      if (now === kept) return;
      const { error } = await db.rpc("save_my_signature", { org, path: now });
      if (error) throw error;
      kept = now;
    },
  };
  session.lost = await session.open();
  // files added on this device before, or still waiting to be sent
  void files
    .backfill(attachmentIds(cloudStored()))
    .catch((e) => console.error("Checking files failed", e))
    .then(() => files.flush());
  return session;
}

/** Shows the demo to visitors. For a signed-in person it loads their company first, then saves what they change. */
export function CloudGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  // a worker's own view must not show through here while we check who this is
  const [state, setState] = useState<"loading" | "ready" | "no-company" | "failed">(accountsOn && (!isCloud() || cloudStored()?.settings.account !== "builder") ? "loading" : "ready");
  const [status, setStatus] = useState<Status>("idle");
  const [uploads, setUploads] = useState<UploadState>({ waiting: 0, failed: false });
  const [onDevice, setOnDevice] = useState(true);

  useEffect(() => {
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    let session: Session | null = null;
    let stopFiles: (() => void) | undefined;
    const send = () => void session?.files.flush();
    const retry = setInterval(() => {
      if (session?.files.state().waiting) send();
    }, 15000);
    window.addEventListener("online", send);

    const pending = () => !!session && !!cloudStored() && changes(cloudStored()!, session.known, session.role).length > 0;

    const save = async () => {
      if (off || busy || !session) return;
      void session.ownSignature().catch((e) => {
        console.error("Saving the signature failed", e);
        setStatus("error");
      });
      if (!pending()) return;
      busy = true;
      setStatus("saving");
      try {
        const clashed = await push(session.remote, cloudStored()!, session.known, session.role);
        session.keep();
        if (clashed.length) {
          await session.open();
          setStatus("clash");
        } else setStatus("idle");
        busy = false;
        schedule(400);
      } catch (e) {
        console.error("Saving failed", e);
        // part of it may have gone
        setOnDevice(session.keep());
        busy = false;
        setStatus("error");
        schedule(8000);
      }
    };
    const schedule = (ms: number) => {
      clearTimeout(timer);
      timer = setTimeout(save, ms);
    };
    const warn = (e: BeforeUnloadEvent) => {
      if (pending()) e.preventDefault();
    };

    const stopListening = onStoreChange(() => {
      // noted at once, not after the delay, so closing the page straight away loses nothing
      if (session) setOnDevice(session.keep());
      schedule(600);
    });
    const back = () => schedule(100);
    window.addEventListener("online", back);
    window.addEventListener("beforeunload", warn);
    connect().then(
      (result) => {
        if (off) return;
        if (result === "worker") return router.replace("/me");
        if (result === "subcontractor") return router.replace("/portal");
        if (result === "invited") return router.replace("/account");
        if (result === "no-company") return setState(result);
        if (result === "demo") {
          // the apps are for people with an account: the demo is only for visitors to the website
          if (accountsOn && isAppAgent(navigator.userAgent)) return router.replace("/login");
          setFileCloud(null);
          closeCloud();
        } else {
          session = result;
          stopFiles = result.files.watch(setUploads);
          if (result.lost) setStatus("clash");
          setOnDevice(result.keep());
          schedule(600);
        }
        setState("ready");
      },
      (e) => {
        console.error("Could not open the workspace", e);
        if (!off) setState("failed");
      },
    );
    return () => {
      // leaving the dashboard inside the app: send anything still waiting before the next load replaces it
      if (session && !busy && pending()) void push(session.remote, cloudStored()!, session.known, session.role).catch((e) => console.error("Saving failed", e));
      off = true;
      clearTimeout(timer);
      stopListening();
      window.removeEventListener("beforeunload", warn);
      window.removeEventListener("online", send);
      window.removeEventListener("online", back);
      clearInterval(retry);
      stopFiles?.();
    };
  }, [router]);

  if (state === "loading") return <LoadingLogo label="Loading your workspace" />;
  if (state !== "ready")
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="font-display text-xl font-extrabold">{state === "failed" ? "Your workspace did not load" : "Set up your company first"}</p>
        <p className="mt-2 text-sm text-ink-soft">
          {state === "failed" ? "Check your connection, then reload the page. Changes still waiting to be sent from this device are kept." : "Your account is not part of a company yet."}
        </p>
        <Link href="/account" className="mt-5 inline-block text-sm font-bold text-accent-ink underline">
          Go to your account
        </Link>
      </div>
    );

  return (
    <>
      <TrialLock>{children}</TrialLock>
      {(status !== "idle" || uploads.waiting > 0) && (
        <p role="status" aria-live="polite" className="fixed bottom-4 left-4 z-50 max-w-xs rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold shadow-lg">
          {status === "saving" && "Saving"}
          {status === "error" && (onDevice ? "Not sent yet. Your changes are kept on this device and will send when you are back online." : "Not saved yet. Keep this page open, it will try again.")}
          {status === "clash" && (
            <>
              Someone else changed the same thing, so your last change to it was not saved. Check it and try again.{" "}
              <button type="button" onClick={() => setStatus("idle")} className="font-bold underline">
                OK
              </button>
            </>
          )}
          {status === "idle" &&
            (uploads.failed
              ? `${uploads.waiting} ${uploads.waiting === 1 ? "file is" : "files are"} not uploaded yet. Kept on this device, it will try again.`
              : `Uploading ${uploads.waiting} ${uploads.waiting === 1 ? "file" : "files"}`)}
        </p>
      )}
    </>
  );
}
