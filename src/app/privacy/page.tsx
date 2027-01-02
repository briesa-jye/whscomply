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

// This page describes how the software behaves today. Update it when analytics, payments or a new outside service are added.
export default function Privacy() {
  return (
    <>
      <PageHeader eyebrow="Privacy" title="Privacy policy">
        This covers the WHSCOMPLY website and app, provided by Briesa. Last updated 28 December 2026.
      </PageHeader>

      <div className="mx-auto mt-10 max-w-3xl px-5 sm:px-8">
        <ProseSection title="The short version">
          <ul>
            <li>With an account, your company&rsquo;s records and files are stored online, in Sydney.</li>
            <li>The demo, used without signing in, keeps what you enter on your own device.</li>
            <li>If you use the AI features, what they need is sent to Anthropic to write the reply.</li>
            <li>We do not sell information, show advertising or track you across other apps and websites.</li>
          </ul>
        </ProseSection>

        <ProseSection title="What we hold">
          <ul>
            <li>About your sign-in: your name, email address and a protected form of your password.</li>
            <li>About your company: what you and your team enter, such as projects, quotes, subcontractors and site records.</li>
            <li>
              About people on site: names, contact details, roles, tickets and licences, inductions, check-ins, signatures,
              photos and incident records. Some of this, such as injury details, is sensitive.
            </li>
          </ul>
          <p>
            The company that keeps the records decides what goes into them and is responsible for telling the people
            concerned. We hold them to provide the service.
          </p>
        </ProseSection>

        <ProseSection title="Where it is kept and who can see it">
          <p>
            Accounts, records and files are stored with <a href="https://supabase.com/privacy">Supabase</a> in its Sydney
            region. Each company can only reach its own. Within a company, what a person sees depends on their role: a
            worker sees their own record, sites and documents to sign, not the company&rsquo;s other records.
          </p>
          <p>
            Sign-up, password, invitation and reminder emails are sent through <a href="https://resend.com/legal/privacy-policy">Resend</a>,
            which may process them outside Australia.
          </p>
          <p>
            Removing a record hides it from the app. A history of changes is kept and cannot be edited. To have your
            company&rsquo;s data exported or permanently deleted, email us, or <Link href="/delete-account">ask for your account to be deleted</Link>.
          </p>
        </ProseSection>

        <ProseSection title="The demo">
          <p>
            Without signing in, records, photos, files, signatures and settings are kept in your browser. They do not sync
            and we cannot see or recover them. To delete them, clear the data for this site in your browser settings. Do not
            enter real personal information into the demo.
          </p>
          <p>If you subscribe, payment is handled by Stripe. We give Stripe your company name and email address; your card details are entered on Stripe&apos;s page and we never see or store them.</p>
        </ProseSection>

        <ProseSection title="AI features">
          <p>
            The Assistant and AI tools send what you type, any photo or file you attach, and the workspace records
            needed to answer (which can include names, tickets and incident details) through our server to{" "}
            <a href="https://www.anthropic.com/legal/privacy">Anthropic</a>, the maker of Claude, in the United States.
            We do not keep a separate copy of these requests. Anthropic handles them under its own terms.
          </p>
          <p>
            In the app, you are asked before anything is sent, and you can turn this off in iOS Settings, under
            WHSCOMPLY, or on Android by holding the app icon and choosing App settings. On the website, do not use the AI features if you do not want information sent.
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
            It is compared with the site boundary on your device. When a signed-in worker checks in, the reading is also
            sent once to our server to confirm it is on the site, and is not stored. A check-in saves the time, that it
            was made by phone and, if you checked out away from the site, how far away. We do not track you in the
            background.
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
            If your builder added you, ask them first: they control your record. We will change the date above when this policy changes. For help using WHSCOMPLY, see{" "}
            <Link href="/support">Support</Link>.
          </p>
        </ProseSection>
      </div>
    </>
  );
}
