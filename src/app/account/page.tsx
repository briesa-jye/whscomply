import type { Metadata } from "next";
import { AuthShell } from "@/components/AuthShell";
import { Account } from "./Account";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

/** Real accounts. The /login and /signup pages still open the browser-only demo until the app's records are saved to the database. */
export default function AccountPage() {
  return (
    <AuthShell>
      <Account />
    </AuthShell>
  );
}
