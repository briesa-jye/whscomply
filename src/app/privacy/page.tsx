import type { Metadata } from "next";
import Link from "next/link";
import { ProseSection } from "@/components/Prose";
import { PageHeader } from "@/components/Sections";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: "What WHSCOMPLY keeps, where it is kept, what is sent to other companies and the choices you have.",
  alternates: { canonical: "/privacy" },
};

// This page describes how the software behaves today. Update it when accounts, a database,
// analytics or a new outside service are added.
export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="Privacy" title="Privacy policy">
        This covers the WHSCOMPLY website and the WHSCOMPLY app for iPhone and iPad. Last updated 16 December 2026.
      </PageHeader>

      <div className="mx-auto mt-10 max-w-3xl px-5 sm:px-8">
        <ProseSection title="The short version">
          <ul>
            <li>WHSCOMPLY is currently a demonstration. Please do not enter real personal information.</li>
            <li>What you enter in the dashboard is saved on your own device, not in a WHSCOMPLY database.</li>
            <li>If you use the AI features, what they need is sent to Anthropic to write the reply.</li>
            <li>We do not sell information, show advertising or track you across other apps and websites.</li>
          </ul>
        </ProseSection>

        <ProseSection title="Saved on your device">
          <p>
            Records, photos, attached files, signatures, Assistant conversations, sign-up details and your settings are
            kept in your browser, or inside the app on your phone. They do not sync between devices and we cannot see,
            recover or delete them for you.
          </p>
          <p>
            The demonstration does not create accounts or check passwords. If you complete the sign-up form, only the
            card brand, last four digits, expiry date and name are kept, on your device. The full card number and
            security code are not saved or sent anywhere, and no payment is taken.
          </p>
          <p>
            To delete everything, clear the data for this site in your browser settings, or delete the app from your
            phone.
          </p>
        </ProseSection>

        <ProseSection title="AI features">
          <p>
            The Assistant and AI tools send what you type, any photo or file you attach, and the workspace records
            needed to answer (which can include names, tickets and incident details) through our server to{" "}
            <a href="https://www.anthropic.com/legal/privacy">Anthropic</a>, the maker of Claude, in the United States.
            We do not keep a copy of these requests in a database. Anthropic handles them under its own terms.
          </p>
          <p>
            In the app, you are asked before anything is sent, and you can turn this off in iOS Settings, under
            WHSCOMPLY. On the website, do not use the AI features if you do not want information sent.
          </p>
        </ProseSection>

        <ProseSection title="Hosting and technical information">
          <p>
            The website is hosted by Vercel. Like any web host, it receives your IP address, browser type and the pages
            requested, and keeps logs to run and protect the service. Our AI service also holds your IP address in
            memory for a short time to limit misuse. Vercel and Anthropic may process information outside Australia.
          </p>
          <p>
            We use browser storage to make WHSCOMPLY work and keep it usable on poor signal. We do not use advertising
            or analytics cookies.
          </p>
        </ProseSection>

        <ProseSection title="Location and maps">
          <p>
            Your location is read only while WHSCOMPLY is open, to check you in or out of a site or to centre the map.
            It is compared with the site boundary on your device and is not sent to us. A check-in saves the time,
            that it was made by phone and, if you checked out away from the site, how far away. We do not track you in
            the background.
          </p>
          <p>
            Maps come from <a href="https://wiki.osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap</a>, which receives
            your IP address and the area being viewed. A project&rsquo;s site address is sent to OpenStreetMap to put it on the
            map. For sites in New South Wales, the address and location also go to NSW Spatial Services, which supplies the
            aerial photos and property boundaries.
          </p>
          <p>
            While you type a street address for a project, what you have typed is sent to NSW Spatial Services and to{" "}
            <a href="https://photon.komoot.io">Photon</a>, a search over OpenStreetMap run by komoot, to suggest
            addresses.
          </p>
        </ProseSection>

        <ProseSection title="Camera, dictation and Face ID">
          <p>
            The camera and your photos are used only when you choose to add a picture. If you dictate with your
            keyboard&rsquo;s microphone, your phone handles the audio under its provider&rsquo;s terms and we receive only the
            text. Face ID is handled by your phone: we never receive your face or fingerprint data.
          </p>
        </ProseSection>

        <ProseSection title="When you contact us">
          <p>
            If you email us, including to ask for a demo, we use your details to reply and to follow up on your
            request.
          </p>
        </ProseSection>

        <ProseSection title="Your choices and complaints">
          <p>
            You can ask what personal information we hold about you, and ask us to correct or delete it. Email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. If you have a privacy complaint we will reply
            within 30 days. If you are not satisfied, you can contact the{" "}
            <a href="https://www.oaic.gov.au">Office of the Australian Information Commissioner</a>.
          </p>
          <p>
            We will change the date above when this policy changes. For help using WHSCOMPLY, see{" "}
            <Link href="/support">Support</Link>.
          </p>
        </ProseSection>
      </div>
    </>
  );
}
