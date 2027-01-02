import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { FaqList } from "@/components/Faq";
import { CtaBand, PageHeader } from "@/components/Sections";
import { Photo } from "@/components/Photo";
import { topicGroups } from "@/lib/content-pm";
import { breadcrumbs, faqPage, JsonLd } from "@/lib/jsonld";
import { topicBySlug, topics } from "@/lib/content";
import { LAST_UPDATED, SITE_NAME, SITE_URL } from "@/lib/site";
import { metaDescription, pageTitle } from "@/lib/seo";

const PHOTO_BY_GROUP: Record<string, string> = {
  "Run the job": "solution-run",
  "Safety and compliance": "solution-safety",
  "People and subcontractors": "solution-people",
  "Plant, materials and AI": "solution-plant",
};
const photoFor = (slug: string) =>
  PHOTO_BY_GROUP[topicGroups.find((g) => g.slugs.includes(slug))?.label ?? ""] ??
  "solution-run";

export function generateStaticParams() {
  return topics.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/solutions/[slug]">): Promise<Metadata> {
  const t = topicBySlug((await params).slug);
  if (!t) return {};
  const description = metaDescription(t.slug, t.description);
  return {
    title: pageTitle(t.title),
    description,
    alternates: { canonical: `/solutions/${t.slug}` },
    openGraph: {
      title: t.title,
      description,
      url: `/solutions/${t.slug}`,
      type: "article",
    },
    twitter: { card: "summary_large_image", title: t.title, description: t.description },
  };
}

export default async function Topic({
  params,
}: PageProps<"/solutions/[slug]">) {
  const t = topicBySlug((await params).slug);
  if (!t) notFound();
  const related = t.related
    .map((s) => topicBySlug(s))
    .filter((x): x is NonNullable<typeof x> => !!x);

  return (
    <>
      <JsonLd
        data={breadcrumbs(SITE_URL, [
          { name: "Home", path: "/" },
          { name: "Solutions", path: "/solutions" },
          { name: t.nav, path: `/solutions/${t.slug}` },
        ])}
      />
      <JsonLd data={faqPage(t.faqs)} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: t.title,
          description: t.description,
          url: `${SITE_URL}/solutions/${t.slug}`,
          dateModified: LAST_UPDATED,
          isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
          about: t.nav,
          inLanguage: "en-AU",
          mainEntity: { "@id": `${SITE_URL}/#app` },
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Service",
          name: t.nav,
          serviceType: t.nav,
          description: t.description,
          url: `${SITE_URL}/solutions/${t.slug}`,
          areaServed: { "@type": "Country", name: "Australia" },
          provider: { "@id": `${SITE_URL}/#org` },
          hasOfferCatalog: {
            "@type": "OfferCatalog",
            name: t.nav,
            itemListElement: t.points.map(([h, d]) => ({
              "@type": "Offer",
              itemOffered: { "@type": "Service", name: h, description: d },
            })),
          },
        }}
      />
      <PageHeader eyebrow="Solutions" title={t.h1}>
        {t.intro}
      </PageHeader>

      <section className="mx-auto mt-12 max-w-6xl px-5 sm:px-8">
        <Photo
          name={photoFor(t.slug)}
          alt={`${t.nav}: ${photoFor(t.slug) === "solution-safety" ? "a multi-storey apartment building" : "a crew at work on an Australian building site"}`}
          priority
          sizes="(min-width: 1152px) 1152px, 100vw"
          className="aspect-[16/9] rounded-3xl sm:aspect-[21/9]"
        />
      </section>

      <section className="mx-auto mt-16 max-w-6xl px-5 sm:px-8">
        <ul
          data-stagger
          className="grid gap-10 border-t border-ink pt-8 md:grid-cols-3"
        >
          {t.points.map(([h, d]) => (
            <li key={h}>
              <h2 className="font-display text-2xl font-extrabold">{h}</h2>
              <p className="mt-3 text-ink-soft">{d}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="mx-auto mt-24 max-w-3xl px-5 sm:px-8">
        <h2 className="font-display text-[clamp(1.9rem,3.6vw,2.6rem)] font-extrabold leading-[1.05] tracking-tight">
          Questions about {t.nav.toLowerCase()}
        </h2>
        <div className="mt-8">
          <FaqList faqs={t.faqs} />
        </div>
      </section>

      <section className="mx-auto mt-24 max-w-6xl px-5 sm:px-8">
        <p className="eyebrow">Related</p>
        <ul className="mt-5 divide-y divide-line border-y border-line">
          {related.map((r) => (
            <li key={r.slug}>
              <Link
                href={`/solutions/${r.slug}`}
                className="row-hover block py-3 font-medium"
              >
                {r.nav}
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <CtaBand />
    </>
  );
}
