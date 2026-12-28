import type { Metadata } from "next";
import { Suspense } from "react";
import { ThemeApplier } from "@/components/Theme";
import { DemoStoreProvider } from "@/components/app/DemoStore";
import { WorkerGate } from "@/components/me/WorkerGate";

export const metadata: Metadata = {
  title: { default: "Site induction", template: "%s | WHSCOMPLY" },
  robots: { index: false, follow: false },
};

/** The page a worker opens from a site's link or QR code: no menus, one job. */
export default function InductLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink-soft">Loading the induction</p>}>
      <DemoStoreProvider>
        <ThemeApplier />
        <div className="mx-auto min-h-dvh max-w-xl px-4 py-6">
          <WorkerGate>{children}</WorkerGate>
        </div>
      </DemoStoreProvider>
    </Suspense>
  );
}
