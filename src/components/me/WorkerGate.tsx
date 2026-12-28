"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { cloudBlank, cloudStored, closeCloud, onStoreChange, openCloud } from "@/components/app/DemoStore";
import { setFileCloud } from "@/lib/files";
import { accountsOn, supabase } from "@/lib/supabase/client";
import { fromRows, type Stored } from "@/lib/sync";
import { workerCalls, type WorkerView } from "@/lib/worker";

type Mine = { company: string; person: string; rows: Stored[] };

/**
 * On a worker's own pages: a signed-in worker gets their part of the company from the database, and what they sign or
 * change is sent back through it. Anyone else is left as they were (the demo, or a builder looking at a profile).
 */
export function WorkerGate({ children }: { children: ReactNode }) {
  const [state, setState] = useState<"loading" | "ready" | "unlinked" | "failed">(accountsOn ? "loading" : "ready");
  const [problem, setProblem] = useState("");

  useEffect(() => {
    let off = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stop: (() => void) | undefined;
    let busy = false;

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
      if (mine.data[0]?.role !== "Worker") return "ready" as const;

      let base: WorkerView;
      let me = "";
      const load = async () => {
        const res = await db.rpc("worker_workspace");
        if (res.error) throw res.error;
        const w = res.data as Mine;
        const { workspace } = fromRows(cloudBlank({ name: w.company, email: "" }), w.rows);
        const worker = workspace.workers.find((x) => x.id === w.person);
        const name = worker?.name ?? "Worker";
        me = w.person;
        setFileCloud(null);
        openCloud({
          ...workspace,
          settings: { ...workspace.settings, account: "worker", workerId: w.person, user: { name, initials: name.split(" ").map((n) => n[0]).join("").slice(0, 2).toUpperCase(), email: user.email ?? "" } },
        });
        base = cloudStored() as unknown as WorkerView;
      };
      await load();

      const save = async () => {
        if (off || busy) return;
        const next = cloudStored() as unknown as WorkerView | null;
        if (!next) return;
        const calls = workerCalls(base, next, me, Intl.DateTimeFormat().resolvedOptions().timeZone);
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
          await load().catch(() => {});
        }
        busy = false;
        timer = setTimeout(save, 400);
      };
      stop = onStoreChange(() => {
        clearTimeout(timer);
        timer = setTimeout(save, 400);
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
    };
  }, []);

  if (state === "loading") return <p className="p-10 text-center text-sm text-ink-soft">Loading your profile</p>;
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
