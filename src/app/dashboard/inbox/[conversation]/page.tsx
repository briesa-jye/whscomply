"use client";

import { useParams } from "next/navigation";
import { Inbox } from "@/components/app/Inbox";

export default function ConversationPage() {
  const { conversation } = useParams<{ conversation: string }>();
  return <Inbox side="builder" conversation={conversation} />;
}
