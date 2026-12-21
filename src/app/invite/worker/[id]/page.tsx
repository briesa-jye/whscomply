import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { WorkerInviteLanding } from "./WorkerInviteLanding";

export const metadata: Metadata = {
  title: "Worker onboarding",
  description: "Put your white card and licences on file.",
  robots: { index: false, follow: false },
};

async function Landing({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <WorkerInviteLanding id={id} />;
}

export default function WorkerInvitePage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <AuthShell title="Your onboarding" subtitle="Put your white card and licences on file so you can be approved for site.">
      <Suspense fallback={<p className="mt-8 text-center text-sm text-ink-soft">Loading your onboarding</p>}>
        <Landing params={params} />
      </Suspense>
    </AuthShell>
  );
}
