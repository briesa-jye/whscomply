import type { Metadata } from "next";
import { Suspense } from "react";
import { LoadingLogo } from "@/components/app/LoadingLogo";
import { ThemeApplier } from "@/components/Theme";
import { DemoStoreProvider } from "@/components/app/DemoStore";
import { MeShell } from "@/components/me/MeShell";
import { WorkerGate } from "@/components/me/WorkerGate";

export const metadata: Metadata = {
  title: { default: "My profile", template: "%s | WHSCOMPLY" },
  robots: { index: false, follow: false },
};

export default function MeLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={<LoadingLogo label="Loading your profile" />}
    >
      <DemoStoreProvider>
        <ThemeApplier />
        <WorkerGate>
          <MeShell>{children}</MeShell>
        </WorkerGate>
      </DemoStoreProvider>
    </Suspense>
  );
}
