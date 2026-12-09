"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChemicalForm } from "@/components/app/ChemicalForm";
import { useStore } from "@/components/app/DemoStore";
import { Card, EmptyState } from "@/components/app/ui";

export default function CorrectChemicalPage() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  if (!s.ready)
    return <p className="py-10 text-center text-sm text-ink-soft">Loading</p>;
  const c = s.chemicals.find((x) => x.id === id);
  if (!c || c.onboarding?.status !== "Declined")
    return (
      <Card>
        <EmptyState
          title="Only a declined chemical can be corrected."
          body="Open it in chemical onboarding to see where it stands."
        />
        <p className="px-5 pb-5 text-center text-sm">
          <Link
            href="/dashboard/chemicals/onboarding"
            className="font-semibold underline"
          >
            Back to chemical onboarding
          </Link>
        </p>
      </Card>
    );
  return <ChemicalForm existing={c} />;
}
