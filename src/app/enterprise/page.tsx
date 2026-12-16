import type { Metadata } from "next";
import { Icon } from "@/components/Icons";
import { PageHeader } from "@/components/Sections";
import { breadcrumbs, JsonLd } from "@/lib/jsonld";
import { SITE_URL } from "@/lib/site";
import { EnquiryForm } from "./EnquiryForm";

export const metadata: Metadata = {
  title: "Enterprise",
  description: "WHSCOMPLY for builders with 31 or more active workers. Tell us about your business and we will get in touch.",
  alternates: { canonical: "/enterprise" },
};

export default function Enterprise() {
  return (
    <>
      <JsonLd
        data={breadcrumbs(SITE_URL, [
          { name: "Home", path: "/" },
          { name: "Pricing", path: "/pricing" },
          { name: "Enterprise", path: "/enterprise" },
        ])}
      />
      <PageHeader
        eyebrow="Enterprise"
        title={
          <>
            More than 30 <span className="tape">workers</span>?
          </>
        }
      >
        Tell us about your business and we&apos;ll get in touch to work out a plan that fits.
      </PageHeader>
      <section className="mx-auto mt-10 grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
        <ul data-reveal className="space-y-4 self-start">
          {["31 or more active workers", "Unlimited subcontractors and projects", "Help rolling out across your teams", "A named contact"].map((t) => (
            <li key={t} className="flex items-start gap-3 text-ink">
              <Icon name="check" className="mt-1 h-5 w-5 shrink-0 text-ink" /> {t}
            </li>
          ))}
        </ul>
        <EnquiryForm />
      </section>
    </>
  );
}
