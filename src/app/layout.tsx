import type { Metadata, Viewport } from "next";
import { Manrope, IBM_Plex_Mono } from "next/font/google";
import { Motion } from "@/components/Motion";
import { PwaRegister } from "@/components/Pwa";
import { Suspense } from "react";
import { SiteChrome } from "@/components/SiteChrome";
import { Navbar } from "@/components/Navbar";
import Link from "next/link";
import { states, topics } from "@/lib/content";
import { topicGroups } from "@/lib/content-pm";
import { FooterBackdrop } from "@/components/FooterBackdrop";
import { JsonLd } from "@/lib/jsonld";
import { CONTACT_EMAIL, DEFAULT_DESCRIPTION, KEYWORDS, PLANS, SITE_NAME, SITE_URL, TAGLINE } from "@/lib/site";
import "./globals.css";

const sans = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});
const mono = IBM_Plex_Mono({
  variable: "--font-plex",
  subsets: ["latin"],
  weight: ["400", "500"],
});

const SITE_TITLE = "WHSCOMPLY | Construction Management and WHS Compliance Software";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: "%s | WHSCOMPLY",
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: KEYWORDS,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: "Construction software",
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "en_AU",
    url: "/",
    title: SITE_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  formatDetection: { telephone: false },
  // lets it be added to an iPhone home screen and open full screen
  appleWebApp: { capable: true, title: "WHSCOMPLY", statusBarStyle: "default" },
  // the browser tab icon. Setting icons here replaces the icon.svg file convention, so it is listed again.
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  // older iPhones only look for this tag
  other: { "apple-mobile-web-app-capable": "yes" },
};

// the browser's top bar and an installed app's title bar follow light and dark
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#1f1e1d" },
  ],
};

const links = [
  ["Solutions", "/solutions"],
  ["Pricing", "/pricing"],
  ["About", "/about"],
  ["Resources", "/resources"],
  ["Login", "/login"],
  ["Sign up", "/signup"],
  ["Support", "/support"],
  ["Privacy", "/privacy"],
  ["Terms", "/terms"],
];

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en-AU"
      suppressHydrationWarning
      className={`${sans.variable} ${mono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html:
              "if(!matchMedia('(prefers-reduced-motion: reduce)').matches)document.documentElement.classList.add('motion')",
          }}
        />
        {/* applies a saved dark theme before the first paint on the signed-in pages, so there is no flash of white */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{var t=localStorage.getItem('whscomply-theme');if(/^\\/(dashboard|portal|me)(\\/|$)/.test(location.pathname)&&(t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme: dark)').matches)))document.documentElement.dataset.theme='dark';if(location.pathname==='/admin'&&localStorage.getItem('whscomply-admin-theme')!=='light')document.documentElement.dataset.theme='dark'}catch(e){}",
          }}
        />
      </head>
      <body className="flex min-h-full flex-col">
        <PwaRegister />
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                "@id": `${SITE_URL}/#org`,
                name: SITE_NAME,
                url: SITE_URL,
                logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.svg` },
                slogan: TAGLINE,
                email: CONTACT_EMAIL,
                areaServed: { "@type": "Country", name: "Australia" },
                contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: CONTACT_EMAIL, areaServed: "AU", availableLanguage: "en-AU" },
              },
              {
                "@type": "WebSite",
                "@id": `${SITE_URL}/#site`,
                url: SITE_URL,
                name: SITE_NAME,
                description: DEFAULT_DESCRIPTION,
                inLanguage: "en-AU",
                publisher: { "@id": `${SITE_URL}/#org` },
              },
              {
                "@type": "SoftwareApplication",
                "@id": `${SITE_URL}/#app`,
                name: SITE_NAME,
                url: SITE_URL,
                description: DEFAULT_DESCRIPTION,
                applicationCategory: "BusinessApplication",
                applicationSubCategory: "Construction management and WHS compliance",
                operatingSystem: "Web, iOS, Android",
                inLanguage: "en-AU",
                publisher: { "@id": `${SITE_URL}/#org` },
                areaServed: { "@type": "Country", name: "Australia" },
                featureList: topics.map((t) => t.nav),
                offers: PLANS.map((p) => ({
                  "@type": "Offer",
                  name: p.name,
                  description: p.blurb,
                  price: String(p.price),
                  priceCurrency: "AUD",
                  url: `${SITE_URL}/pricing`,
                  priceSpecification: { "@type": "UnitPriceSpecification", price: String(p.price), priceCurrency: "AUD", billingDuration: "P1M", unitText: "month" },
                })),
              },
            ],
          }}
        />
        <Suspense fallback={null}>
          <Motion />
        </Suspense>
        <Suspense fallback={null}>
          <SiteChrome
            nav={
              <Navbar
                solutions={topicGroups.flatMap((g) =>
                  g.slugs
                    .map((s) => topics.find((x) => x.slug === s))
                    .filter((x): x is NonNullable<typeof x> => !!x)
                    .map((t) => ({ slug: t.slug, label: t.nav, line: t.points[0][0], group: g.label })),
                )}
              />
            }
            footer={
              <footer className="relative mt-28 overflow-hidden bg-ink text-bg">
                <FooterBackdrop />
                <div className="relative mx-auto max-w-6xl px-5 pt-16 sm:px-8">
                  <div className="flex flex-col justify-between gap-10 md:flex-row">
                    <p className="max-w-sm font-display text-2xl font-semibold leading-snug">
                      Run the whole build. Prove the safety.
                    </p>
                    <ul className="grid grid-cols-2 gap-x-10 gap-y-3 text-sm">
                      {links.map(([label, href]) => (
                        <li key={href}>
                          <Link
                            href={href}
                            className="text-bg/75 transition-colors hover:text-accent"
                          >
                            {label}
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <nav
                    aria-label="Footer"
                    className="mt-14 grid gap-10 border-t border-bg/15 pt-10 text-sm sm:grid-cols-2"
                  >
                    <div>
                      <p className="font-mono text-xs uppercase tracking-widest text-bg/60">
                        Solutions
                      </p>
                      <div className="mt-4 grid gap-6 sm:grid-cols-2">
                        {topicGroups.map((g) => (
                          <div key={g.label}>
                            <p className="mb-2 text-xs font-semibold text-bg/90">{g.label}</p>
                            <ul className="grid gap-1.5">
                              {g.slugs
                                .map((s) => topics.find((x) => x.slug === s))
                                .filter((x): x is NonNullable<typeof x> => !!x)
                                .map((t) => (
                                  <li key={t.slug}>
                                    <Link href={`/solutions/${t.slug}`} className="text-bg/75 transition-colors hover:text-accent">
                                      {t.nav}
                                    </Link>
                                  </li>
                                ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="font-mono text-xs uppercase tracking-widest text-bg/60">
                        <Link href="/states" className="hover:text-accent">
                          By state
                        </Link>
                      </p>
                      <ul className="mt-4 grid grid-cols-2 gap-2">
                        {states.map((st) => (
                          <li key={st.slug}>
                            <Link
                              href={`/states/${st.slug}`}
                              className="text-bg/75 transition-colors hover:text-accent"
                            >
                              {st.name}
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </nav>
                  <div className="h-10" />
                </div>
                <div className="relative border-t border-bg/15 py-5 text-center font-mono text-xs uppercase tracking-widest text-bg/60">
                  © 2026 WHSCOMPLY. Powered by{" "}
                  <a
                    href="https://briesa.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline-offset-2 transition-colors hover:text-accent hover:underline"
                  >
                    Briesa
                  </a>
                  .{" "}
                  <Link href="/admin" rel="nofollow" className="ml-2 underline-offset-2 transition-colors hover:text-accent hover:underline">
                    Admin
                  </Link>
                </div>
              </footer>
            }
          >
            {children}
          </SiteChrome>
        </Suspense>
      </body>
    </html>
  );
}
