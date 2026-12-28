"use client";

import { workerRequirementsFor } from "@/lib/requirements";
import { useCallback, useEffect, useState } from "react";
import { Icon } from "@/components/Icons";
import { workerInductionState } from "@/lib/induction";
import { todayISO } from "@/lib/format";
import { SELF_ID, signOnBlockers, siteOnboardingOk, type Project } from "@/lib/data";
import { fmtDistance, hasPerimeter, MAX_ACCURACY_M, placement, sitesByDistance, type Fix } from "@/lib/geo";
import { useStore } from "./DemoStore";
import { btnDark, btnLight, Card, Pill } from "./ui";

/** Set once someone has let the app see their location, so it can look for their site as soon as it opens. */
const ALLOWED_KEY = "whs-location-ok";

const readPosition = () =>
  new Promise<Fix>((resolve, reject) => {
    if (!navigator.geolocation) return reject(new Error("This device cannot share its location."));
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
      (e) =>
        reject(
          new Error(
            e.code === e.PERMISSION_DENIED
              ? "Location is off for WHSCOMPLY. Allow it in your settings, then try again."
              : "Your location could not be found. Step into the open and try again.",
          ),
        ),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 10000 },
    );
  });

const projectsWith = (projects: Project[]) => projects.filter((p) => !p.closedAt && hasPerimeter(p.details?.perimeter));

/**
 * Check in and out of a site from a phone. It only offers a check-in inside the boundary drawn on the project,
 * and a worker still needs their white card and site induction. It looks while the app is open, never in the background.
 */
export function CheckInCard() {
  const s = useStore();
  const worker = s.settings.account === "worker" ? s.workers.find((w) => w.id === s.settings.workerId) : undefined;
  const personId = worker?.id ?? SELF_ID;
  const [fix, setFix] = useState<Fix | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // a worker checks in to the sites they are allocated to; the builder's own people to any open site
  const mine = s.projects.filter((p) => !p.closedAt && (!worker || worker.projects.includes(p.id)));
  const here = s.projects.find((p) => p.onSite.includes(personId));
  const hereBoundary = here?.details?.perimeter;

  const look = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const at = await readPosition();
      setFix(at);
      try {
        localStorage.setItem(ALLOWED_KEY, "1");
      } catch {
        // without storage the person just taps again next time
      }
      return at;
    } catch (e) {
      setError((e as Error).message);
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  // look again each time the app is opened or brought back, once location has been allowed
  useEffect(() => {
    const check = () => {
      let allowed = false;
      try {
        allowed = localStorage.getItem(ALLOWED_KEY) === "1";
      } catch {}
      if (allowed && document.visibilityState === "visible") void look();
    };
    const first = window.setTimeout(check, 0);
    document.addEventListener("visibilitychange", check);
    return () => {
      window.clearTimeout(first);
      document.removeEventListener("visibilitychange", check);
    };
  }, [look]);

  async function checkIn(p: Project) {
    // a fresh reading, so an old one from somewhere else cannot be used
    const at = await look();
    if (!at) return;
    const boundary = p.details?.perimeter;
    if (at.accuracy > MAX_ACCURACY_M) return setError("Your location is not precise enough yet. Step into the open and try again.");
    if (!boundary || !placement(at, boundary).on) return setError(`You are not inside the ${p.name} boundary.`);
    s.signOn(p.id, personId, { by: "location", ...(s.cloud && worker ? { fix: at } : {}) });
  }

  async function checkOut(p: Project) {
    const at = await look();
    const boundary = p.details?.perimeter;
    // leaving is never blocked: without a reading, or off site, the time is still recorded
    const where = at && boundary && hasPerimeter(boundary) && at.accuracy <= MAX_ACCURACY_M ? placement(at, boundary) : null;
    setError("");
    s.signOff(p.id, personId, { by: "location", ...(where && !where.on ? { outside: Math.round(where.metres) } : {}) });
  }

  if (!s.ready) return null;

  const since = here && s.gateLog.find((g) => g.projectId === here.id && g.workerId === personId && g.kind === "on")?.at.slice(11);
  const away = here && fix && hasPerimeter(hereBoundary) && fix.accuracy <= MAX_ACCURACY_M ? placement(fix, hereBoundary) : null;
  const near = fix && fix.accuracy <= MAX_ACCURACY_M ? sitesByDistance(fix, mine, (p) => p.details?.perimeter) : [];
  const onThese = near.filter((n) => n.on);
  const drawn = projectsWith(mine).length;
  const big = "w-full justify-center !py-3.5 text-base";

  return (
    <Card className="mb-5">
      <div className="space-y-3 p-4">
        {here ? (
          <>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs text-ink-soft">Checked in{since ? ` at ${since}` : ""}</p>
                <p className="truncate font-display text-lg font-extrabold">{here.name}</p>
              </div>
              <Pill tone={away && !away.on ? "owed" : "ok"}>{away && !away.on ? "Looks like you left" : "On site"}</Pill>
            </div>
            {away && !away.on && <p className="text-sm">You are about {fmtDistance(away.metres)} outside the site boundary. Check out if you have gone.</p>}
            <button type="button" onClick={() => void checkOut(here)} disabled={busy} className={`${away && !away.on ? btnDark : btnLight} ${big} disabled:opacity-60`}>
              {busy ? "Finding you" : "Check out"}
            </button>
          </>
        ) : onThese.length ? (
          <>
            <p className="text-sm font-semibold">You are on site</p>
            {onThese.map(({ site }) => {
              const why = worker
                ? signOnBlockers(
                    worker,
                    site.id,
                    worker.company === "own" ? undefined : s.subs.find((x) => x.id === worker.company),
                    worker.company === "own" || siteOnboardingOk(s.siteOnboardings, worker.company, site.id),
                    workerRequirementsFor(s.settings.requirements, site.id, worker.company),
                    workerInductionState(s, worker.id, site.id, todayISO()),
                  )
                : [];
              return (
                <div key={site.id} className="space-y-1.5">
                  <button type="button" onClick={() => void checkIn(site)} disabled={busy || why.length > 0} className={`${btnDark} ${big} disabled:opacity-40`}>
                    <Icon name="check" className="h-5 w-5" /> {busy ? "Finding you" : `Check in to ${site.name}`}
                  </button>
                  {why.length > 0 && <p className="text-xs">You cannot check in yet: {why.join(", ").toLowerCase()}. See your site manager.</p>}
                </div>
              );
            })}
          </>
        ) : (
          <>
            <p className="text-sm text-ink-soft">
              {!drawn
                ? worker
                  ? "Your sites have no boundary set yet, so you cannot check in from your phone. See your site manager."
                  : "No site has a boundary yet. Draw one on the project, under Site and emergency."
                : near[0]
                  ? `You are not on a site. The nearest is ${near[0].site.name}, ${fmtDistance(near[0].metres)} away.`
                  : fix
                    ? "Your location is not precise enough yet. Step into the open and try again."
                    : "Arrived on site? Check in from your phone."}
            </p>
            {drawn > 0 && (
              <button type="button" onClick={() => void look()} disabled={busy} className={`${btnDark} ${big} disabled:opacity-60`}>
                {busy ? "Finding you" : fix ? "Look again" : "Find my site"}
              </button>
            )}
          </>
        )}
        {error && (
          <p role="alert" className="rounded-xl border border-accent bg-accent/10 px-3 py-2 text-sm font-semibold">
            {error}
          </p>
        )}
      </div>
    </Card>
  );
}
