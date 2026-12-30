import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingLogo } from "@/components/app/LoadingLogo";
import { ThemeApplier } from "@/components/Theme";
import { DemoStoreProvider } from "@/components/app/DemoStore";
import { PortalShell } from "@/components/portal/PortalShell";
import { WorkerGate } from "@/components/me/WorkerGate";

export const metadata: Metadata = {
  title: { default: "Subcontractor portal", template: "%s | WHSCOMPLY" },
  robots: { index: false, follow: false },
};

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense
      fallback={<LoadingLogo label="Loading your portal" />}
    >
      <DemoStoreProvider>
        <ThemeApplier />
        <WorkerGate kind="subcontractor">
          <PortalShell>{children}</PortalShell>
        </WorkerGate>
      </DemoStoreProvider>
    </Suspense>
  );
}
