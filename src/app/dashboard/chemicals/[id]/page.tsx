"use client";

import { useParams } from "next/navigation";
import { ChemicalDetail } from "@/components/app/ChemicalDetail";

export default function ChemicalDetailPage() {
  const { id } = useParams<{ id: string }>();
  return <ChemicalDetail id={id} />;
}
