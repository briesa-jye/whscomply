import type { Metadata } from "next";
import Link from "next/link";
import { ProseSection } from "@/components/Prose";
import { PageHeader } from "@/components/Sections";
import { CONTACT_EMAIL } from "@/lib/site";
import { DeleteForm } from "./DeleteForm";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "Ask for your WHSCOMPLY account and its data to be deleted.",
  alternates: { canonical: "/delete-account" },
};

export default function DeleteAccount() {
  return (
    <>
      <PageHeader eyebrow="Account" title="Delete your account">
        Ask us to delete your WHSCOMPLY account, whether you use the website or the iPhone or Android app.
      </PageHeader>

      <div className="mx-auto mt-10 max-w-3xl px-5 sm:px-8">
        <ProseSection title="What is deleted">
          <ul>
            <li>Your sign-in: your name, email address and password.</li>
            <li>If you are the only owner of a company, you can ask for the company&rsquo;s records and files to be deleted too.</li>
          </ul>
          <p>
            Records you added to a company that carries on belong to that company, which may have to keep safety records by
            law. It can still see them, and a history of changes is kept.
          </p>
          <p>We confirm by email before anything is deleted, and act on requests within 30 days.</p>
        </ProseSection>

        <ProseSection title="Send the request">
          <DeleteForm />
          <p>
            You can also email <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. See our <Link href="/privacy">privacy policy</Link>.
          </p>
        </ProseSection>
      </div>
    </>
  );
}
