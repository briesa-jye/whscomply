import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { Account } from "./Account";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

/** Real accounts: create one, set up a company, invite the team. /login signs builders in; /signup is still the demo. */
export default function AccountPage() {
  return (
    <AuthShell>
      <Account />
    </AuthShell>
  );
}
