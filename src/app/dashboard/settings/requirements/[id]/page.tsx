"use client";

import { useParams, useRouter } from "next/navigation";
import { RequirementForm } from "@/components/app/RequirementForm";

export default function ChangeRequirementPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  return <RequirementForm id={id} onDone={() => router.push("/dashboard/settings?tab=requirements")} />;
}
