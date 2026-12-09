"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useStore } from "@/components/app/DemoStore";
import { PlantSubmitForm } from "@/components/app/PlantSubmitForm";
import { Card, EmptyState, PageHeading } from "@/components/app/ui";

export default function CompletePlantPage() {
  const { id } = useParams<{ id: string }>();
  const s = useStore();
  const router = useRouter();

  if (!s.ready)
    return <p className="py-10 text-center text-sm text-ink-soft">Loading plant</p>;
  const p = s.plant.find((x) => x.id === id);
  // only older records need this: anything onboarded already has its details
  if (!p || p.onboarding)
    return (
      <Card>
        <EmptyState
          title={p ? "This plant's details are already complete." : "This plant was not found."}
        />
        <p className="px-5 pb-5 text-center text-sm">
          <Link
            href={p ? `/dashboard/plant/${p.id}` : "/dashboard/plant"}
            className="font-semibold underline"
          >
            {p ? "Open the plant profile" : "Back to the plant register"}
          </Link>
        </p>
      </Card>
    );

  return (
    <>
      <Link
        href={`/dashboard/plant/${p.id}`}
        className="mb-3 inline-block text-xs font-semibold underline"
      >
        Back to {p.name}
      </Link>
      <PageHeading
        title={`Complete the details for ${p.name}`}
        sub="This plant was added before onboarding existed. Fill in what is missing so it has its type, photo, meter, documents and operators like all other plant. It stays on site and in use while you do this."
      />
      <PlantSubmitForm
        mode="builder"
        existing={p}
        completing
        cancelHref={`/dashboard/plant/${p.id}`}
        onDone={(pid) => router.push(`/dashboard/plant/${pid}`)}
      />
    </>
  );
}
