import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "@/components/Icons";
import { PageHeading } from "@/components/app/ui";
import { ISO_VAULT_LIVE } from "@/lib/modules";

export const metadata: Metadata = { title: "ISO Vault" };

/** Until ISO Vault is switched on, every page under it shows this instead. */
export default function IsoVaultLayout({ children }: { children: ReactNode }) {
  if (ISO_VAULT_LIVE) return children;
  return (
    <div>
      <PageHeading title="ISO Vault" sub="ISO 9001, ISO 45001 and ISO 14001 documents, written from your business." />
      <div className="mx-auto max-w-xl rounded-2xl border border-line bg-surface p-8 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/20">
          <Icon name="lock" className="h-7 w-7" />
        </span>
        <p className="mt-5 inline-block rounded-full bg-accent/25 px-3 py-1 text-xs font-bold uppercase tracking-wider">Coming soon</p>
        <h2 className="mt-3 font-display text-2xl font-extrabold tracking-tight">ISO Vault is not open yet</h2>
        <p className="mt-2 text-sm text-ink-soft">
          Quality, health and safety, and environmental document sets, with policies, procedures, registers, forms, an internal audit checklist and a
          management review template. We will let you know the moment it is ready.
        </p>
        <Link href="/dashboard" className="mt-6 inline-flex items-center gap-2 rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-bg hover:bg-ink/85">
          Back to the dashboard
        </Link>
      </div>
    </div>
  );
}
