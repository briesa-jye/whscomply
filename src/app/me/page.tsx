"use client";

import { MyWork } from "@/components/app/MyWork";
import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/Icons";
import { CheckInCard } from "@/components/app/CheckInCard";
import { takePhoto } from "@/components/app/PhotoCapture";
import { NoteModal, SiteUpdates } from "@/components/app/SiteNotes";
import { useStore } from "@/components/app/DemoStore";
import { SignatureView } from "@/components/app/SignaturePad";
import { SignatureEditor } from "@/components/app/SignatureCapture";
import { SharedWith } from "@/components/app/SharedWith";
import { AlertChoices } from "@/components/app/AlertChoices";
import { WORKER_KEYS } from "@/lib/alerts";
import { holdersOf } from "@/lib/shared-with";
import {
  Avatar,
  btnDark,
  btnLight,
  Card,
  CardHead,
  EmptyState,
  PageHeading,
  Pill,
} from "@/components/app/ui";
import { ExpiryPill } from "@/components/portal/ExpiryPill";
import { meetingStatus } from "@/lib/data";
import { myRole } from "@/lib/roles";
import { fmtDate, todayISO } from "@/lib/format";
import { workerInductionState } from "@/lib/induction";

export default function MyProfile() {
  const s = useStore();
  const [writing, setWriting] = useState(false);
  const me = s.workers.find((w) => w.id === s.settings.workerId);

  if (!me)
    return (
      <Card>
        <EmptyState
          title="This profile was not found."
          body="Go back to the builder dashboard and open a worker from a meeting."
        />
      </Card>
    );

  const company =
    me.company === "own"
      ? s.settings.company.name
      : (s.subs.find((x) => x.id === me.company)?.name ?? "Contractor");

  const waiting = s.talks.filter(
    (t) =>
      (t.sentTo ?? []).includes(me.id) &&
      !(t.signatures ?? []).some((g) => g.workerId === me.id) &&
      meetingStatus(t) !== "Completed",
  );
  const toSign = s.swms.filter((x) => x.status === "Active" && x.required.includes(me.id) && !x.signed.includes(me.id));
  const signed = s.talks
    .flatMap((t) =>
      (t.signatures ?? [])
        .filter((g) => g.workerId === me.id)
        .map((g) => ({ t, g })),
    )
    .sort((a, b) => b.g.at.localeCompare(a.g.at));

  return (
    <div className="space-y-6">
      <PageHeading title={me.name} sub={`${s.cloud ? me.role || "Worker" : myRole(s.members)} · ${company}`} />

      <>
          <div>
            <CheckInCard />
            <div className="mb-5 grid grid-cols-2 gap-3">
              <button type="button" onClick={takePhoto} className={`${btnDark} justify-center !py-3.5`}>
                <Icon name="camera" className="h-5 w-5" /> Take photo
              </button>
              <button type="button" onClick={() => setWriting(true)} className={`${btnLight} justify-center !py-3.5`}>
                <Icon name="pencil" className="h-5 w-5" /> Write a note
              </button>
            </div>
            <SiteUpdates notes={s.siteNotes.filter((n) => n.by === me.name)} />
            {writing && <NoteModal onClose={() => setWriting(false)} />}
          </div>

          {(s.cloud ? !me.tickets.some((t) => t.kind.startsWith("General construction induction")) : me.onboarding && !me.onboarding.completedAt) && (
            <Card>
              <CardHead title="Finish your onboarding" sub="Your white card and the licences your role needs are not on file yet, so you cannot be approved for site." right={<Pill tone="owed">Details needed</Pill>} />
              <div className="p-5">
                <Link href="/me/onboarding" className={btnDark}>
                  Start my onboarding
                </Link>
              </div>
            </Card>
          )}

          {/* assigned work is not saved for a real sign-in yet */}
          {!s.cloud && <MyWork names={[me.name]} title="Assigned to you" plain />}
      </>

      {toSign.length > 0 && (
        <Card>
          <CardHead title="SWMS to sign" sub="Read it and sign before you start the work." right={<Pill tone="owed">{toSign.length} waiting</Pill>} />
          <ul className="divide-y divide-line">
            {toSign.map((x) => (
              <li key={x.id}>
                <Link href={`/me/swms/${x.id}`} className="flex items-center gap-3 px-5 py-4 hover:bg-tint/60">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">{x.title}</span>
                    <span className="block truncate text-xs text-ink-soft">{s.projects.find((p) => p.id === x.projectId)?.name} · version {x.version}</span>
                  </span>
                  <span className="text-xs font-semibold underline">Read and sign</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card>
        <CardHead
          title="Waiting for your signature"
          sub="Sign to confirm you were at the briefing or meeting."
          right={
            waiting.length ? (
              <Pill tone="owed">{waiting.length} waiting</Pill>
            ) : (
              <Pill tone="ok">Nothing waiting</Pill>
            )
          }
        />
        {waiting.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">
            When a presenter sends you something to sign, it appears here.
          </p>
        ) : (
          <ul>
            {waiting.map((t) => (
              <li key={t.id} className="border-b border-line last:border-0">
                <Link
                  href={`/me/sign/${t.id}`}
                  className="flex items-center gap-3 px-5 py-4 hover:bg-tint/60"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-semibold">
                      {t.topic}
                    </span>
                    <span className="block truncate text-xs text-ink-soft">
                      {t.kind ?? "Toolbox talk"} ·{" "}
                      {s.projects.find((p) => p.id === t.projectId)?.name} ·{" "}
                      {fmtDate(t.date)}
                      {t.time ? ` ${t.time}` : ""}
                    </span>
                  </span>
                  <span className="text-xs font-semibold underline">Sign</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHead title="Your tickets" />
        {me.tickets.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">No tickets on file.</p>
        ) : (
          <ul className="divide-y divide-line">
            {me.tickets.map((t) => (
              <li
                key={t.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <span className="min-w-0">
                  <span className="block font-semibold">{t.kind}</span>
                  <span className="block text-xs text-ink-soft">
                    {t.classes?.length ? `Class ${t.classes.join(", ")} · ` : ""}
                    {t.number}
                  </span>
                </span>
                <ExpiryPill expires={t.expires} warn={s.settings.warnDays} />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {!s.cloud && <SharedWith holders={holdersOf(s.settings.company.name, [], me.onboarding?.addedAt)} />}

      <Card>
        <CardHead title="Your sites" />
        {me.projects.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">
            You are not allocated to a site yet.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {me.projects.map((id) => (
              <li
                key={id}
                className="flex items-center justify-between gap-2 px-5 py-3 text-sm"
              >
                <span className="font-semibold">
                  {s.projects.find((p) => p.id === id)?.name ?? "Project"}
                </span>
                {me.inducted.includes(id) ? (
                  <Pill tone="ok">Inducted</Pill>
                ) : (
                  <span className="flex items-center gap-2">
                    <Pill tone="owed">{workerInductionState(s, me.id, id, todayISO()) === "none" ? "Not inducted" : "Redo the induction"}</Pill>
                    <Link href={`/induct/${id}`} className={`${btnDark} !px-3 !py-1.5 text-xs`}>
                      Do the induction
                    </Link>
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <AlertChoices
        keys={WORKER_KEYS}
        prefs={me.alertPrefs}
        onPrefs={(alertPrefs) => s.updateWorker(me.id, { alertPrefs })}
        contact={{ email: me.email ?? "", mobile: me.phone, onSave: (c) => s.updateWorker(me.id, { ...(c.email ? { email: c.email } : {}), ...(c.mobile ? { phone: c.mobile } : {}) }) }}
      />

      <Card>
        <CardHead title="Your signature" sub="Draw it once. Wherever you sign after that, you adopt it with one press." />
        {me && <SignatureEditor signerKey={me.id} name={me.name} />}
      </Card>

      <Card>
        <CardHead title="What you have signed" />
        {signed.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">Nothing signed yet.</p>
        ) : (
          <ul className="divide-y divide-line">
            {signed.map(({ t, g }) => (
              <li
                key={`${t.id}-${g.at}`}
                className="flex flex-wrap items-center gap-3 px-5 py-3"
              >
                <Avatar
                  initials={t.topic
                    .split(" ")
                    .slice(0, 2)
                    .map((n) => n[0])
                    .join("")}
                  tone={0}
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">
                    {t.topic}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">
                    {t.kind ?? "Toolbox talk"} · {fmtDate(g.at.slice(0, 10))}{" "}
                    {g.at.slice(11)}
                  </span>
                </span>
                <SignatureView path={g.path} className="h-9 w-auto text-ink" />
              </li>
            ))}
          </ul>
        )}
      </Card>

      {s.cloud && (
        <p className="text-center text-sm">
          <Link href="/delete-account" className="font-semibold text-ink-soft underline">
            Delete my account
          </Link>
        </p>
      )}
    </div>
  );
}
