"use client";

import { useParams } from "next/navigation";
import { ChemicalReview } from "@/components/app/ChemicalReview";

export default function ChemicalReviewPage() {
  const { id } = useParams<{ id: string }>();
  return <ChemicalReview id={id} />;
}
