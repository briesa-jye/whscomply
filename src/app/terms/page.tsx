import type { Metadata } from "next";
import Link from "next/link";
import { ProseSection } from "@/components/Prose";
import { PageHeader } from "@/components/Sections";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: "The terms for using WHSCOMPLY: accounts, your data, what the software does and does not do, and fees.",
  alternates: { canonical: "/terms" },
};

export default function Terms() {
  return (
    <>
      <PageHeader eyebrow="Terms" title="Terms of use">
        These apply when you use the WHSCOMPLY website or app, provided by Briesa. Last updated 28 December 2026.
      </PageHeader>

      <div className="mx-auto mt-10 max-w-3xl px-5 sm:px-8">
        <ProseSection title="Your account">
          <ul>
            <li>You must give accurate details and keep your password to yourself.</li>
            <li>The person who creates a company account is responsible for who is invited and what they can see.</li>
            <li>If you accept for a business, you confirm that you are allowed to.</li>
          </ul>
        </ProseSection>

        <ProseSection title="Your data">
          <p>
            What you put in remains yours. You allow us to store and process it to provide the service. You confirm that you
            have the right to enter it, including personal information about workers and others, and that you have told
            them what the law requires. How we handle it is in the <Link href="/privacy">privacy policy</Link>.
          </p>
          <p>Keep your own copies of records you are legally required to keep.</p>
        </ProseSection>

        <ProseSection title="What the software does not do">
          <ul>
            <li>WHSCOMPLY helps you keep records. It does not make you compliant and is not legal or safety advice.</li>
            <li>You remain responsible for your duties under work health and safety law, and for checking licences and cards.</li>
            <li>Templates and AI suggestions can be wrong or incomplete. A competent person must check them before use.</li>
            <li>It is not for emergencies. In an emergency call 000.</li>
          </ul>
        </ProseSection>

        <ProseSection title="Fair use">
          <p>
            Do not use WHSCOMPLY unlawfully, try to reach another company&rsquo;s data, upload harmful files, or interfere
            with the service. We may suspend an account that does.
          </p>
        </ProseSection>

        <ProseSection title="Fees">
          <p>
            A builder adds a card to start the 14-day free trial, through Stripe. Unless you cancel before the trial ends,
            the plan you chose starts then and is billed monthly in Australian dollars, plus GST where it applies, renewing
            each month until you cancel. You can cancel at any time in Settings; access runs to the end of the trial or the
            period already paid for, and part months are not refunded unless the law requires it. Without a current trial
            or plan the builder&apos;s dashboard is closed; your records are kept and you can still download them. Listed
            plans are on the <Link href="/pricing">pricing page</Link>.
          </p>
        </ProseSection>

        <ProseSection title="AI limits">
          <p>
            Each company has a monthly allowance of AI requests, set by its plan and shown on the{" "}
            <Link href="/pricing">pricing page</Link>. One message to the Assistant or one press of an AI button is one
            request, and a single request is also limited in how many steps it can take. The daily check is not counted.
            Unused requests do not carry over, and the allowance resets on the 1st of each month, Sydney time. When it is
            used up the AI tools stop until then; the rest of WHSCOMPLY keeps working. AI output can be wrong: check it
            before you rely on it.
          </p>
        </ProseSection>

        <ProseSection title="Availability and ending">
          <p>
            We try to keep the service running but cannot promise it will never be interrupted or lose data. It is new and
            changes often. You can stop at any time, and ask for an export or deletion of your company&rsquo;s data. We may
            end the service or an account with reasonable notice, and will give you time to export your data.
          </p>
        </ProseSection>

        <ProseSection title="Liability">
          <p>
            Nothing here limits rights you have under the Australian Consumer Law that cannot be limited. Beyond those
            rights, to the extent the law allows, we are not liable for indirect or consequential loss, and our total
            liability is limited to the fees you paid us in the 12 months before the claim.
          </p>
        </ProseSection>

        <ProseSection title="Changes and law">
          <p>
            We may update these terms and will change the date above. For a material change we will tell account holders
            first. The law of New South Wales applies. Questions: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.
          </p>
        </ProseSection>
      </div>
    </>
  );
}
