import type { Metadata } from "next";
import { Suspense } from "react";
import { DemoStoreProvider } from "@/components/app/DemoStore";
import { QuoteView } from "@/components/QuoteView";

export const metadata: Metadata = {
  title: "Your quote",
  robots: { index: false, follow: false },
};

/** The page a client opens from the link in an email: their quote, and a button to accept it. */
export default function ClientQuotePage() {
  return (
    <Suspense fallback={<p className="p-10 text-center text-sm text-ink-soft">Loading your quote</p>}>
      <DemoStoreProvider>
        <QuoteView />
      </DemoStoreProvider>
    </Suspense>
  );
}
