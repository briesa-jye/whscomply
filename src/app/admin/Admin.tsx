"use client";

import { useCallback, useEffect, useState } from "react";
import { LoadingLogo } from "@/components/app/LoadingLogo";
import { accountsOn, supabase } from "@/lib/supabase/client";
import { Shell } from "./Shell";
import { NewPassword, SignIn } from "./SignIn";
import { Team } from "./Team";
import { useAdminDark } from "./theme";
import type { Overview } from "./types";
import { Views, type View } from "./Views";

export function Admin() {
  // undefined while we find out who is here
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [view, setView] = useState<View>("dashboard");
  const [me, setMe] = useState("");
  const [dark, toggle] = useAdminDark();

  useEffect(() => {
    if (!accountsOn) return;
    const { data } = supabase().auth.onAuthStateChange((event, session) => {
      if (event === "PASSWORD_RECOVERY") setRecovering(true);
      setToken(session?.access_token ?? null);
      setMe(session?.user.email ?? "");
      if (!session) {
        setData(null);
        setError("");
      }
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const load = useCallback(async (bearer: string) => {
    try {
      const res = await fetch("/api/admin", { headers: { authorization: `Bearer ${bearer}` }, cache: "no-store" });
      const body = await res.json();
      if (!res.ok) return setError(body.message ?? "The figures could not be loaded.");
      setError("");
      setData(body as Overview);
    } catch {
      setError("The figures could not be loaded. Check your connection.");
    }
  }, []);
  useEffect(() => {
    if (!token) return;
    const t = setTimeout(() => void load(token), 0);
    return () => clearTimeout(t);
  }, [token, load]);

  if (!accountsOn) return <p className="p-10 text-center text-sm text-ink-soft">Accounts are not switched on.</p>;
  if (token === undefined) return <LoadingLogo label="Loading admin" />;
  if (!token) return <SignIn />;
  if (recovering) return <NewPassword onDone={() => setRecovering(false)} />;
  return (
    <Shell view={view} onView={setView} dark={dark} onTheme={toggle} me={me} onRefresh={() => void load(token)} onSignOut={() => void supabase().auth.signOut()}>
      {error && <p role="alert" className="mb-4 rounded-lg bg-tint px-3.5 py-3 text-sm text-ink">{error}</p>}
      {!data ? !error && <p className="text-sm text-ink-soft">Loading the figures</p> : view === "admins" ? <Team token={token} /> : <Views view={view} data={data} />}
    </Shell>
  );
}
