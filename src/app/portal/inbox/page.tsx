"use client";

import { SubInbox } from "@/components/app/Inbox";
import { usePortal } from "@/components/portal/usePortal";

export default function PortalInboxPage() {
  const p = usePortal();
  return <SubInbox subId={p.subId} />;
}
