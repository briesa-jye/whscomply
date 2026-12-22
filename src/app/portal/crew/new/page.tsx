"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { PageHeading } from "@/components/app/ui";
import { WorkerAddForm } from "@/components/app/WorkerAddForm";
import { WorkerInviteForm } from "@/components/app/WorkerInvites";

const never = () => () => {};

export default function AddCrewPage() {
  const router = useRouter();
  const manual = useSyncExternalStore(never, () => new URLSearchParams(window.location.search).get("manual") === "1", () => false);
  return (
    <>
      <Link href="/portal/crew" className="mb-3 inline-block text-xs font-semibold underline">
        Back to my crew
      </Link>
      {manual ? (
        <>
          <PageHeading title="Add a worker by hand" sub="You enter their details yourself. It is usually quicker to invite them, so they fill in their own." />
          <WorkerAddForm mode="portal" cancelHref="/portal/crew" onDone={(id) => router.push(`/portal/crew/${id}/onboarding`)} />
          <p className="mt-4 text-sm">
            <Link href="/portal/crew/new" className="font-semibold underline">
              Invite them by mobile instead
            </Link>
          </p>
        </>
      ) : (
        <>
          <PageHeading title="Invite a worker" sub="Send an invite to their mobile or email. They put in their own name, role, white card and licences, on their phone." />
          <WorkerInviteForm mode="portal" backHref="/portal/crew" manualHref="/portal/crew/new?manual=1" />
        </>
      )}
    </>
  );
}
