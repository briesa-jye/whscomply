"use client";

import { LoadingLogo } from "@/components/app/LoadingLogo";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { cloudBlank, cloudStored, closeCloud, onStoreChange, openCloud } from "@/components/app/DemoStore";
import { cloudFiles } from "@/lib/file-cloud";
import { deviceFiles, setFileCloud, waitingList } from "@/lib/files";
import { accountsOn, supabase } from "@/lib/supabase/client";
import { supabaseFiles } from "@/lib/supabase/file-remote";
import { subCalls, type SubView } from "@/lib/sub-account";
import { fromRows, type Stored } from "@/lib/sync";
import { workerCalls, type WorkerView } from "@/lib/worker";

type Mine = { org: string; company: string; person?: string; sub?: string; rows: Stored[] };
type View = WorkerView & SubView;
export type OwnSignIn = "worker" | "subcontractor";

/** a save still going when the page that made it was left, so the next page does not read before it lands */
let leaving: Promise<unknown> = Promise.resolve();

/**
 * On a worker's or subcontractor's own pages: someone signed in as one gets their part of the company from the database,
 * and what they sign or change is sent back through it. Anyone else is left as they were (the demo, or a builder looking).
 */
export function WorkerGate({ children, kind = "worker" }: { children: ReactNode; kind?: OwnSignIn }) {
  const [state, setState] = useState<"loading" | "ready" | "unlinked" | "failed">(accountsOn ? "loading" : "ready");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop: (() => void) | undefined;
    let busy = false;
    let waiting = false;
    let flush: (() => Promise<void>) | undefined;

    const start = async () => {
      const db = supabase();
      const { data } = await db.auth.getSession();
      if (!data.session) {
        setFileCloud(null);
        closeCloud();
        return "ready" as const;
      }
      const user = data.session.user;
      const mine = await db.from("memberships").select("role").eq("user_id", user.id).order("created_at").limit(1);
      if (mine.error) throw mine.error;
      if (mine.data[0]?.role !== (kind === "worker" ? "Worker" : "Subcontractor")) return "ready" as const;

      let base: View;
      let me = "";
      let files: ReturnType<typeof cloudFiles> | undefined;
      const load = async () => {
        await leaving;
        const res = await db.rpc(kind === "worker" ? "worker_workspace" : "sub_workspace");
        if (res.error) throw res.error;
        const w = res.data as Mine;
        const { workspace } = fromRows(cloudBlank({ name: w.company, email: "" }), w.rows);
        me = (kind === "worker" ? w.person : w.sub) ?? "";
        const business = workspace.subs.find((x) => x.id === me);
        const name = (kind === "worker" ? workspace.workers.find((x) => x.id === me)?.name : business?.contact || business?.name) || "You";
        files ??= cloudFiles({ org: w.org, remote: supabaseFiles(db, w.org), local: deviceFiles, waiting: waitingList(w.org) });
        setFileCloud(files);
        void files.flush();
        openCloud({
          ...workspace,
          settings: {
            ...workspace.settings,
            ...(kind === "worker" ? { account: "worker" as const, workerId: me } : { account: "subcontractor" as const, subId: me }),
            user: { name, initials: name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase(), email: user.email ?? "" },
          },
        });
        base = cloudStored() as unknown as View;
      };
      await load();

      const save = async (last = false) => {
        waiting = false;
        if ((off && !last) || busy) return;
        const next = cloudStored() as unknown as View | null;
        if (!next) return;
        const calls = kind === "worker" ? workerCalls(base, next, me, Intl.DateTimeFormat().resolvedOptions().timeZone) : subCalls(base, next, me);
        if (!calls.length) return;
        busy = true;
        try {
          for (const c of calls) {
            const { error } = await db.rpc(c.fn, c.args);
            if (error) throw error;
          }
          base = next;
          setProblem("");
        } catch (e) {
          console.error("Saving failed", e);
          const x = e as { code?: string; message?: string };
          // our own database rules answer in plain words
          setProblem(x.code === "P0001" && x.message ? `${x.message}. Nothing was saved.` : "Not saved. Check your connection and try again.");
          if (!off) await load().catch(() => {});
        }
        busy = false;
        if (!off) timer = setTimeout(() => void save(), 150);
      };
      flush = () => save(true);
      stop = onStoreChange(() => {
        clearTimeout(timer);
        waiting = true;
        timer = setTimeout(() => void save(), 150);
      });
      return "ready" as const;
    };

    if (accountsOn)
      start().then(
        (next) => !off && setState(next),
        (e: { message?: string }) => {
          console.error("Could not open the profile", e);
          if (!off) setState(e.message?.includes("not linked") ? "unlinked" : "failed");
        },
      );
    return () => {
      off = true;
      clearTimeout(timer);
      stop?.();
      // send what was done just before leaving the page
      if (waiting && flush) leaving = flush();
    };
  }, [kind]);

  if (state === "loading") return <LoadingLogo label="Loading your profile" />;
  if (state !== "ready")
    return (
      <div className="mx-auto max-w-md p-10 text-center">
        <p className="font-display text-xl font-extrabold">{state === "unlinked" ? "Your sign-in is not linked to a profile" : "Your profile did not load"}</p>
        <p className="mt-2 text-sm text-ink-soft">{state === "unlinked" ? "Ask your builder for a new invitation." : "Check your connection, then reload the page."}</p>
        <Link href="/account" className="mt-5 inline-block text-sm font-bold text-accent-ink underline">
          Go to your account
        </Link>
      </div>
    );

  return (
    <>
      {children}
      {problem && (
        <p role="alert" className="fixed bottom-4 left-4 z-50 max-w-xs rounded-xl border border-line bg-surface px-4 py-2 text-xs font-semibold shadow-lg">
          {problem}
        </p>
      )}
    </>
  );
}
