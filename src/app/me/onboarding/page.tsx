"use client";

import Link from "next/link";
import { useStore } from "@/components/app/DemoStore";
import { Card, EmptyState, PageHeading } from "@/components/app/ui";
import { WorkerOnboardingForm } from "@/components/app/WorkerOnboardingForm";

export default function MyOnboardingPage() {
  const s = useStore();
  const id = s.settings.workerId;
  return (
    <>
      <Link href="/me" className="mb-3 inline-block text-xs font-semibold underline">
        Back to my profile
      </Link>
      <PageHeading
        title="Your onboarding"
        sub="Put in your white card and the licences your role needs. Take a photo of each card, front on, so it can be read."
      />
      {id ? (
        <WorkerOnboardingForm workerId={id} mode="worker" doneHref="/me" cancelHref="/me" />
      ) : (
        <Card>
          <EmptyState title="This profile was not found." />
        </Card>
      )}
    </>
  );
}
