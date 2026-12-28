"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { CloudWorkerInvite } from "@/components/app/CloudWorkerInvite";
import { useStore } from "@/components/app/DemoStore";
import { PageHeading } from "@/components/app/ui";
import { WorkerAddForm } from "@/components/app/WorkerAddForm";
import { WorkerInviteForm } from "@/components/app/WorkerInvites";

const never = () => () => {};

export default function AddWorkerPage() {
  const router = useRouter();
  const { cloud } = useStore();
  // ?manual=1 is the second way: the supervisor enters the worker's details themselves
  const manual = useSyncExternalStore(never, () => new URLSearchParams(window.location.search).get("manual") === "1", () => false);
  return (
    <>
      <Link href="/dashboard/people" className="mb-3 inline-block text-xs font-semibold underline">
        Back to Personnel
      </Link>
      {manual ? (
        <>
          <PageHeading title="Add a worker by hand" sub="You enter their details yourself. It is usually quicker to invite them, so they fill in their own." />
          <WorkerAddForm mode="builder" cancelHref="/dashboard/people" onDone={(id) => router.push(`/dashboard/people/${id}/onboarding`)} />
          <p className="mt-4 text-sm">
            <Link href="/dashboard/people/new" className="font-semibold underline">
              {cloud ? "Invite them to sign in instead" : "Invite them by mobile instead"}
            </Link>
          </p>
        </>
      ) : cloud ? (
        <>
          <PageHeading title="Invite a worker" sub="Create one link and send it to them. They use it to make their own sign-in." />
          <CloudWorkerInvite />
        </>
      ) : (
        <>
          <PageHeading title="Invite a worker" sub="Send an invite to their mobile or email. They put in their own name, role, white card and licences, on their phone." />
          <WorkerInviteForm mode="builder" backHref="/dashboard/people" manualHref="/dashboard/people/new?manual=1" />
        </>
      )}
    </>
  );
}
