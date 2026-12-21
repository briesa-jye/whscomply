"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { PageHeading } from "@/components/app/ui";
import { WorkerOnboardingForm } from "@/components/app/WorkerOnboardingForm";

export default function CrewOnboardingPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <>
      <Link href="/portal/crew" className="mb-3 inline-block text-xs font-semibold underline">
        Back to my crew
      </Link>
      <PageHeading
        title="Worker onboarding"
        sub="The white card every worker holds, and the licences their role needs. Everything is mandatory, with a photo of each card."
      />
      <WorkerOnboardingForm workerId={id} mode="assisted" doneHref="/portal/crew" cancelHref="/portal/crew" />
    </>
  );
}
