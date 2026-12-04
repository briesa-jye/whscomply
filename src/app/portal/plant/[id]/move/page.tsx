"use client";

import { useParams } from "next/navigation";
import { PlantMove } from "@/components/app/PlantMove";

export default function PortalPlantMovePage() {
  const { id } = useParams<{ id: string }>();
  return <PlantMove id={id} mode="portal" backHref={`/portal/plant/${id}`} />;
}
