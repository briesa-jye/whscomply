import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/AuthShell";
import { SignInForm, SignInFromUrl } from "./SignInForm";

export const metadata: Metadata = {
  title: "Sign in",
  description: "Sign in to your WHSCOMPLY workspace.",
  robots: { index: false, follow: false },
  alternates: { canonical: "/login" },
};

export default function LoginPage() {
  return (
    <AuthShell
      title="Sign in"
      subtitle="Enter your email and password to sign in."
    >
      <Suspense fallback={<SignInForm />}>
        <SignInFromUrl />
      </Suspense>
    </AuthShell>
  );
}
