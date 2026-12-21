"use client";

import { useParams } from "next/navigation";
import { BuilderInbox } from "@/components/app/Inbox";

export default function ConversationPage() {
  const { subId } = useParams<{ subId: string }>();
  return <BuilderInbox subId={subId} />;
}
