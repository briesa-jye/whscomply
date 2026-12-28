import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { Account } from "./Account";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

/** Real accounts: create one, set up a company, invite the team. Builders also sign up at /signup and in at /login. */
export default function AccountPage() {
  return (
    <AuthShell>
      <Account />
    </AuthShell>
  );
}
