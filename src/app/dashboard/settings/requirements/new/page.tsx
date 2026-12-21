"use client";

import { useRouter } from "next/navigation";
import { RequirementForm } from "@/components/app/RequirementForm";

export default function NewRequirementPage() {
  const router = useRouter();
  return <RequirementForm onDone={() => router.push("/dashboard/settings?tab=requirements")} />;
}
