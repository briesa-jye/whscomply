"use client";

import { useParams } from "next/navigation";
import { PlantMove } from "@/components/app/PlantMove";

export default function PlantMovePage() {
  const { id } = useParams<{ id: string }>();
  return <PlantMove id={id} mode="builder" backHref={`/dashboard/plant/${id}`} />;
}
