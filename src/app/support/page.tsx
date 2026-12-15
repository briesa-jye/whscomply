import type { Metadata } from "next";
import Link from "next/link";
import { ProseSection } from "@/components/Prose";
import { PageHeader } from "@/components/Sections";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Support",
  description: "How to get help with WHSCOMPLY on the web, iPhone and iPad.",
  alternates: { canonical: "/support" },
};

export default function Support() {
  return (
    <>
      <PageHeader eyebrow="Support" title="Help with WHSCOMPLY">
        Email us and tell us what you were doing, what happened and which phone or browser you use.
      </PageHeader>

      <div className="mx-auto mt-10 max-w-3xl px-5 sm:px-8">
        <ProseSection title="Contact us">
          <p>
            <a href={`mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent("WHSCOMPLY support")}`}>{CONTACT_EMAIL}</a>
          </p>
          <p>
            <strong>In an emergency, call 000.</strong> Contacting us does not report an incident. Notifiable incidents
            must be reported to your state WHS regulator.
          </p>
        </ProseSection>

        <ProseSection title="Why can't I see my records on another device?">
          <p>
            WHSCOMPLY is currently a demonstration. What you enter is saved only on the device or browser you used. It
            does not sync, and it is lost if you delete the app or clear the site data.
          </p>
        </ProseSection>

        <ProseSection title="The camera does not open">
          <p>
            On iPhone or iPad, open Settings, choose WHSCOMPLY and allow the camera. In a browser, check the camera
            permission for this site.
          </p>
        </ProseSection>

        <ProseSection title="Face ID and AI in the app">
          <p>
            Open iOS Settings and choose WHSCOMPLY. There you can require Face ID each time you return to the app, and
            turn AI features on or off.
          </p>
        </ProseSection>

        <ProseSection title="Deleting your information">
          <p>
            Delete the app, or clear this site&apos;s data in your browser. See the{" "}
            <Link href="/privacy">privacy policy</Link> for what is sent elsewhere.
          </p>
        </ProseSection>
      </div>
    </>
  );
}
