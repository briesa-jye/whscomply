"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { PageHeading } from "@/components/app/ui";
import { WorkerAddForm } from "@/components/app/WorkerAddForm";

export default function AddWorkerPage() {
  const router = useRouter();
  return (
    <>
      <Link href="/dashboard/people" className="mb-3 inline-block text-xs font-semibold underline">
        Back to workers
      </Link>
      <PageHeading
        title="Add a worker"
        sub="Your own staff or a subcontractor's. Their white card and the licences their role needs are put on file next, by them or by you."
      />
      <WorkerAddForm
        mode="builder"
        cancelHref="/dashboard/people"
        onDone={(id) => router.push(`/dashboard/people/${id}/onboarding`)}
      />
    </>
  );
}
