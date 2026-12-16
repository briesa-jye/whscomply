import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { InviteLanding } from "./InviteLanding";

export const metadata: Metadata = {
  title: "Project invitation",
  description: "Join a project on WHSCOMPLY.",
  robots: { index: false, follow: false },
};

export default async function InvitePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AuthShell title="Project invitation" subtitle="Sign in or create an account to join the project.">
      <InviteLanding id={id} />
    </AuthShell>
  );
}
