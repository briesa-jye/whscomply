"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeading } from "@/components/app/ui";
import { WorkerAddForm } from "@/components/app/WorkerAddForm";

export default function AddCrewPage() {
  const router = useRouter();
  return (
    <>
      <Link href="/portal/crew" className="mb-3 inline-block text-xs font-semibold underline">
        Back to my crew
      </Link>
      <PageHeading
        title="Add a worker"
        sub="Add someone to your crew. They then put in their white card and licences, or you enter them from their cards."
      />
      <WorkerAddForm
        mode="portal"
        cancelHref="/portal/crew"
        onDone={(id) => router.push(`/portal/crew/${id}/onboarding`)}
      />
    </>
  );
}
