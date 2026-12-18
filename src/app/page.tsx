import Link from "next/link";
import {
  DrawingsMock,
  PortalMock,
  ProgrammeMock,
  SiteBoardMock,
} from "@/components/WhsMocks";
import { CtaBand, Eyebrow } from "@/components/Sections";
import { HeroDemo } from "@/components/home/HeroDemo";
import { RoleBand } from "@/components/home/RoleBand";
import { ScreenTabs, type Screen } from "@/components/home/ScreenTabs";
import { Icon } from "@/components/Icons";
import { FaqList } from "@/components/Faq";
import { homeFaqs, topics } from "@/lib/content";
import { faqPage, JsonLd } from "@/lib/jsonld";
import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";
import { Magnetic } from "@/components/Magnetic";
import { Reviews } from "@/components/Reviews";
import { Photo } from "@/components/Photo";

const cta =
  "inline-flex items-center gap-2 rounded-full px-7 py-3.5 font-semibold transition-all duration-200 hover:-translate-y-0.5 active:translate-y-0";

const pains: [string, string][] = [
  [
    "The SWMS on site is not the one the crew signed.",
    "One live version per task. Every signature is kept against the version and the day.",
  ],
  [
    "Nobody knows who is on site until the muster point.",
    "Workers sign on at the gate, so the list of people on site is always current.",
  ],
  [
    "A licence lapses because the reminder was in someone's phone.",
    "Alerts before every expiry, and a lapsed ticket is flagged at sign-on.",
  ],
  [
    "Subcontractor insurances are found out of date after the work starts.",
    "Policy and WorkCover dates are tracked, and the subbie is reminded directly.",
  ],
  [
    "Near misses are mentioned at smoko and never written down.",
    "Report from a phone in a minute, with photos, and follow the same close-out steps every time.",
  ],
  [
    "An audit means days of digging through folders and the ute.",
    "Every write is logged with the previous value, and the audit pack is an export.",
  ],
  [
    "The programme is a PDF, and the job has already moved on.",
    "A live Gantt with linked tasks and a critical path, assigned by name, so a slip shows the moment it happens.",
  ],
  [
    "Trades build from the wrong drawing revision, or an RFI sits unanswered.",
    "Superseded sheets are flagged, marks raise RFIs and defects, and every question shows who has the ball and for how long.",
  ],
];

const screens: Screen[] = [
  { label: "Programme", panel: <ProgrammeMock /> },
  { label: "Drawings", panel: <DrawingsMock /> },
  { label: "Site safety", panel: <SiteBoardMock /> },
  { label: "Subcontractors", panel: <PortalMock /> },
];

/** The paperwork as it usually is, fanned out on the first dark card. */
const scattered: [string, string, string][] = [
  ["Sign-in sheet, clipboard", "water damage, page 2 missing", ""],
  ["SWMS_final_v7_USE THIS.docx", "which one did the crew sign?", ""],
  ["Ute glovebox", "three white cards, no idea whose", ""],
];

const areas: { title: string; tag: string; line: string; cta: string; slugs: string[] }[] = [
  {
    title: "Run",
    tag: "the job",
    cta: "WHSCOMPLY Site management",
    line: "Programme, drawings, RFIs and defects, on the same companies, workers and documents.",
    slugs: [
      "construction-programme-software",
      "site-diary-software",
      "drawing-management-software",
      "rfi-software",
      "submittal-management-software",
      "defect-management-software",
      "construction-forms-and-inspections-app",
      "construction-photo-documentation",
    ],
  },
  {
    title: "Safety",
    tag: "and compliance",
    cta: "WHSCOMPLY Health and safety",
    line: "SWMS, inductions, licences and incidents, signed, tracked and kept for audit.",
    slugs: [
      "swms-software",
      "site-induction-software",
      "white-card-licence-tracking",
      "incident-reporting-software",
      "site-inspection-checklists",
      "toolbox-talk-software",
      "permit-to-work-software",
      "audit-pack",
    ],
  },
  {
    title: "People",
    tag: "and subbies",
    cta: "WHSCOMPLY Subcontractor portal",
    line: "Subcontractors, sign-on and timesheets, so everyone is accounted for.",
    slugs: [
      "subcontractor-portal",
      "subcontractor-prequalification",
      "site-sign-in-app",
      "timesheet-software-construction",
    ],
  },
  {
    title: "Plant",
    tag: "and AI",
    cta: "WHSCOMPLY Plant and AI",
    line: "Equipment, chemicals and waste, plus an assistant for the paperwork.",
    slugs: [
      "plant-and-equipment-register-software",
      "chemical-register-sds-software",
      "environment-and-waste-tracking",
      "ai-whs-assistant",
    ],
  },
];

const steps: [string, string, string, string, string][] = [
  [
    "Set up",
    "Add it once.",
    "Add your projects, crew and subcontractors, load the programme and drawings, and bring your existing SWMS and tickets across.",
    "Projects, people and records in one place",
    "bg-tint",
  ],
  [
    "Sign on",
    "At the gate.",
    "Workers sign on and sign SWMS from their phone or a gate tablet. Hours, the diary and anything owed build up from that one record.",
    "Owed items flagged",
    "bg-tint",
  ],
  [
    "Prove",
    "Export the pack.",
    "Export the audit pack for any site and date range, or give an inspector or client read-only access.",
    "Audit pack ready",
    "bg-tint",
  ],
];

const h2 =
  "text-balance font-display text-[clamp(2rem,4.2vw,3.5rem)] font-extrabold leading-[1.02] tracking-tight";

export default function WhsHome() {
  return (
    <>
      <JsonLd data={faqPage(homeFaqs)} />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          "@id": `${SITE_URL}/#webpage`,
          url: SITE_URL,
          name: `${SITE_NAME}: construction management and WHS compliance software`,
          description: DEFAULT_DESCRIPTION,
          inLanguage: "en-AU",
          isPartOf: { "@id": `${SITE_URL}/#site` },
          about: { "@id": `${SITE_URL}/#app` },
          primaryImageOfPage: `${SITE_URL}/opengraph-image`,
        }}
      />
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ItemList",
          name: "What WHSCOMPLY covers",
          itemListElement: topics.map((tp, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: tp.nav,
            url: `${SITE_URL}/solutions/${tp.slug}`,
          })),
        }}
      />
      {/* hero: pulled up under the clear navigation bar */}
      <section className="on-night relative -mt-20 flex min-h-[min(100svh,54rem)] items-center overflow-hidden bg-night sm:-mt-24">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <div className="hero-light" />
        </div>
        <div className="relative mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)] items-center gap-14 px-5 pb-28 pt-32 sm:px-8 sm:pt-36 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <div data-load>
              <Eyebrow>Construction management and WHS compliance software</Eyebrow>
            </div>
            <h1
              data-load
              className="mt-6 font-display text-[clamp(2.7rem,6.2vw,5.25rem)] font-extrabold leading-[1] tracking-tight"
            >
              Run the whole build.{" "}
              <span className="tape">Prove</span> the safety.
            </h1>
            <p data-load className="mt-7 max-w-lg text-lg text-white/80">
              One platform for Australian builders. Programme, drawings, RFIs,
              defects, site diary and timesheets, with SWMS, inductions, tickets
              and incidents on the same site record. Subcontractors use it free.
            </p>
            <div data-load className="mt-9 flex flex-wrap items-center gap-4">
              <Magnetic>
                <a
                  href="/demo"
                  className={`${cta} bg-accent text-ink hover:bg-accent/90`}
                >
                  Book a demo <Icon name="arrow" className="h-4 w-4" />
                </a>
              </Magnetic>
              <a
                href="/dashboard"
                className={`${cta} border border-white/50 hover:bg-white hover:text-ink`}
              >
                Try the demo dashboard
              </a>
            </div>
            <p data-load className="mt-4 text-sm text-white/60">
              Sample data, no signup. Or{" "}
              <a href="#covers" className="underline underline-offset-2 hover:text-white">
                see what it covers
              </a>
              .
            </p>
          </div>
          <div data-load className="relative">
            <Photo
              name="hero-site"
              alt="A smiling builder in a hard hat and hi-vis vest, arms crossed"
              position="72% center"
              priority
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="aspect-[4/5] rounded-3xl ring-1 ring-white/15 sm:aspect-[5/4] lg:aspect-[4/5]"
            />
            <div className="relative -mt-24 px-3 sm:-mt-28 sm:px-8 lg:-ml-14 lg:mr-2">
              <HeroDemo />
            </div>
          </div>
        </div>
      </section>

      <RoleBand />

      {/* the problem */}
      <section className="on-night relative z-20 -mt-7 overflow-hidden rounded-t-[1.75rem] bg-night py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div data-reveal>
            <h2 className={`${h2} max-w-2xl`}>
              The job and the safety record are already everywhere.
            </h2>
            <p className="mt-5 max-w-xl text-white/70">
              Programme in one tool, drawings in another, RFIs in email, safety on
              clipboards and hours in a spreadsheet. WHSCOMPLY puts it on one
              site record, so a gap shows up before something goes wrong and not
              after.
            </p>
          </div>
          <div data-stagger className="mt-14 grid gap-5 md:grid-cols-3">
            <article>
              <div className="flex aspect-[1/1.02] flex-col justify-center gap-3 rounded-3xl border border-white/10 bg-white/[0.04] p-6">
                {scattered.map(([title, note, tilt]) => (
                  <div
                    key={title}
                    className={`rounded-xl bg-white p-3.5 text-ink shadow-xl ${tilt}`}
                  >
                    <p className="truncate font-mono text-[11px] uppercase tracking-wider">
                      {title}
                    </p>
                    <p className="mt-1 text-[13px] text-ink-soft">{note}</p>
                  </div>
                ))}
              </div>
              <h3 className="mt-6 font-display text-xl font-bold">
                Stop chasing paper
              </h3>
              <p className="mt-2 text-sm text-white/65">
                Today it is found missing when an inspector turns up, and you
                rebuild it from memory.
              </p>
            </article>
            <article>
              <div className="flex aspect-[1/1.02] flex-col justify-center rounded-3xl border border-white/10 bg-[radial-gradient(120%_80%_at_50%_110%,rgb(255_128_74/0.35),transparent_60%)] p-6">
                <div className="rounded-2xl bg-white p-5 text-ink shadow-xl">
                  <p className="flex items-center justify-between gap-3 text-sm font-bold">
                    Scaffold alteration
                    <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] text-ink-soft">
                      Example
                    </span>
                  </p>
                  <p className="mt-4 font-display text-4xl font-extrabold tracking-tight">
                    3 of 4
                  </p>
                  <p className="text-xs text-ink-soft">workers have signed</p>
                  <div className="mt-4 flex gap-1.5" aria-hidden="true">
                    {[0, 1, 2, 3].map((i) => (
                      <span
                        key={i}
                        className={`h-2 flex-1 rounded-full ${i < 3 ? "bg-accent" : "bg-line"}`}
                      />
                    ))}
                  </div>
                </div>
              </div>
              <h3 className="mt-6 font-display text-xl font-bold">
                See what is still owed
              </h3>
              <p className="mt-2 text-sm text-white/65">
                Unsigned SWMS and lapsed tickets are flagged before work starts.
              </p>
            </article>
            <article>
              <div className="flex aspect-[1/1.02] flex-col justify-center rounded-3xl border border-white/10 bg-[radial-gradient(120%_80%_at_50%_110%,rgb(255_186_90/0.3),transparent_60%)] p-6">
                <div className="rounded-2xl bg-white p-5 text-ink shadow-xl">
                  <p className="flex items-center justify-between gap-3 text-sm font-bold">
                    Audit pack
                    <span className="rounded-full bg-tint px-2 py-0.5 text-[11px] text-ink-soft">
                      Example
                    </span>
                  </p>
                  <ul className="mt-3 text-sm">
                    {[
                      "SWMS and signatures",
                      "Inductions",
                      "Incidents and actions",
                    ].map((item) => (
                      <li
                        key={item}
                        className="flex items-center gap-2.5 border-t border-line py-2.5"
                      >
                        <Icon name="check" className="h-3.5 w-3.5" />
                        {item}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 flex items-center justify-center gap-2 rounded-full bg-ink py-2 text-xs font-semibold text-bg">
                    <Icon name="download" className="h-3.5 w-3.5" /> Export
                  </p>
                </div>
              </div>
              <h3 className="mt-6 font-display text-xl font-bold">
                Hand over the proof
              </h3>
              <p className="mt-2 text-sm text-white/65">
                As a PCBU you must be able to show what you did, not just say
                it.
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* one screen, four tabs */}
      <section
        id="features"
        className="relative z-30 -mt-7 scroll-mt-20 rounded-t-[1.75rem] bg-bg pt-24"
      >
        <div className="mx-auto max-w-6xl px-5 text-center sm:px-8">
          <div data-reveal>
            <Eyebrow>The platform</Eyebrow>
            <h2 className={`${h2} mx-auto mt-5 max-w-2xl`}>
              Built for how a site actually runs.
            </h2>
          </div>
          <ScreenTabs screens={screens} />
        </div>
      </section>

      {/* everything it covers */}
      <section id="covers" className="mt-28 scroll-mt-24 bg-[oklch(0.975_0.014_80)] py-24">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <div data-reveal>
            <Eyebrow>One platform, end to end</Eyebrow>
            <h2 className={`${h2} mt-5`}>
              Site management is just one part of WHSCOMPLY
            </h2>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">
              Run the job, keep it safe and manage your people, with the same
              companies, workers and documents on every project.
            </p>
          </div>
          <div data-stagger className="mt-12 grid gap-5 md:grid-cols-2">
            {areas.map((a, i) => {
              const items = a.slugs
                .map((s) => topics.find((x) => x.slug === s))
                .filter((x): x is NonNullable<typeof x> => !!x);
              return (
                <article
                  key={a.title}
                  className="relative flex flex-col rounded-2xl border border-line bg-surface p-8 shadow-[0_28px_50px_-34px_rgb(0_0_0/0.22)]"
                >
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-8 -top-px h-[3px] rounded-b-full ${["bg-accent", "bg-ink", "bg-accent/55", "bg-ink/55"][i]}`}
                  />
                  <h3 className="mt-2 font-display text-3xl" style={{ fontWeight: 500 }}>
                    {a.title}{" "}
                    <span className="eyebrow ml-1 align-middle text-[0.7rem]" style={{ fontWeight: 400 }}>
                      {a.tag}
                    </span>
                  </h3>
                  <p className="mt-4 max-w-md text-ink-soft">{a.line}</p>
                  <ul className="mt-6 flex flex-wrap gap-2">
                    {items.slice(0, 4).map((tp) => (
                      <li key={tp.slug}>
                        <Link
                          href={`/solutions/${tp.slug}`}
                          className="inline-block rounded-full border border-line bg-bg px-3.5 py-1.5 text-sm text-ink-soft transition-colors hover:border-ink hover:text-ink"
                        >
                          {tp.nav}
                        </Link>
                      </li>
                    ))}
                    {items.length > 4 && (
                      <li className="px-1 py-1.5 text-sm text-ink-soft">
                        +{items.length - 4} more
                      </li>
                    )}
                  </ul>
                  <Link
                    href={`/solutions/${items[0].slug}`}
                    className="mt-auto flex items-center gap-2 pt-7 text-sm font-semibold"
                  >
                    {a.cta}{" "}
                    <Icon name="arrow" className="h-4 w-4" />
                  </Link>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* a real site */}
      <section className="mx-auto mt-20 max-w-6xl px-5 sm:px-8">
        <div className="relative aspect-[16/9] overflow-hidden rounded-3xl bg-night sm:aspect-[21/9]">
          <video
            className="absolute inset-0 h-full w-full object-cover"
            src="/video/site-band.mp4"
            poster="/video/site-band.jpg"
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            aria-label="A crew at work on a live construction site"
          />
        </div>
      </section>

      {/* the people on site */}
      <section className="mx-auto mt-28 max-w-6xl px-5 sm:px-8">
        <div data-reveal>
          <Eyebrow>Built for the people on site</Eyebrow>
          <h2 className={`${h2} mt-5 max-w-2xl`}>
            Made for the foreman at 6am, not just the office.
          </h2>
        </div>
        <div data-stagger className="mt-12 grid gap-6 md:grid-cols-3">
          {(
            [
              [
                "team-foreman",
                "A foreman briefing a crew at the start of the day on an Australian building site",
                "Foremen and site managers",
                "Clear the crew, check the SWMS and see what is still owed before work starts.",
              ],
              [
                "team-subbie",
                "A tradesperson on site using a phone",
                "Subcontractors and workers",
                "Sign on, sign SWMS and see the work given to them. Free for subcontractors.",
              ],
              [
                "team-office",
                "A project manager reviewing plans and the programme",
                "Project managers and directors",
                "The programme, drawings, RFIs and the audit pack, without chasing anyone.",
              ],
            ] as const
          ).map(([name, alt, title, line]) => (
            <article key={name}>
              <Photo
                name={name}
                alt={alt}
                sizes="(min-width: 768px) 33vw, 100vw"
                className="aspect-[4/5] rounded-3xl"
              />
              <h3 className="mt-5 font-display text-xl font-extrabold">{title}</h3>
              <p className="mt-2 text-ink-soft">{line}</p>
            </article>
          ))}
        </div>
      </section>

      {/* pain points */}
      <section className="mx-auto mt-28 grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-12 px-5 sm:px-8 lg:grid-cols-[0.8fr_1.2fr]">
        <div data-reveal className="lg:sticky lg:top-28 lg:self-start">
          <Eyebrow>Where it goes wrong</Eyebrow>
          <h2 className={`${h2} mt-5`}>Eight places a job loses time and paperwork.</h2>
          <p className="mt-5 max-w-sm text-ink-soft">
            These are the gaps builders tell us about. Each one has a fix that
            does not depend on someone remembering.
          </p>
        </div>
        <ol data-stagger className="border-t border-ink">
          {pains.map(([pain, fix], i) => (
            <li
              key={pain}
              className="row-hover grid gap-3 border-b border-line py-6 md:grid-cols-[2.5rem_1fr_1fr] md:gap-6"
            >
              <span className="font-mono text-sm text-ink-soft">0{i + 1}</span>
              <p className="font-display text-xl font-extrabold leading-snug">
                {pain}
              </p>
              <p className="text-ink-soft">
                <span className="mb-1 block font-mono text-[0.7rem] uppercase tracking-widest text-ink">
                  With WHSCOMPLY
                </span>
                {fix}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* how it works */}
      <section
        id="how"
        className="mx-auto mt-28 max-w-6xl scroll-mt-24 px-5 sm:px-8"
      >
        <div data-reveal>
          <Eyebrow>How it works</Eyebrow>
          <h2 className={`${h2} mt-5 max-w-2xl`}>
            From first project to audit pack in three steps.
          </h2>
        </div>
        <ol data-stagger className="mt-12 grid gap-5 md:grid-cols-3">
          {steps.map(([title, lead, body, chip, tone], i) => (
            <li
              key={title}
              className={`lift relative flex min-h-[22rem] flex-col overflow-hidden rounded-2xl border border-line p-7 text-ink ${tone}`}
            >
              <span className="font-mono text-xs uppercase tracking-widest">
                Step {i + 1}
              </span>
              <h3 className="mt-3 font-display text-4xl font-extrabold tracking-tight">
                {title}
              </h3>
              <p className="mt-4 max-w-xs text-[15px] leading-snug">
                <span className="mb-1 block font-bold">{lead}</span>
                {body}
              </p>
              <p className="relative mt-auto flex items-center gap-3 rounded-xl bg-white p-4 text-sm font-semibold ring-1 ring-line">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent">
                  <Icon name="check" className="h-3.5 w-3.5" />
                </span>
                {chip}
              </p>
            </li>
          ))}
        </ol>
      </section>

      {/* audit */}
      <section
        id="audit"
        className="on-night relative mt-28 scroll-mt-16 overflow-hidden bg-night py-24"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-40 left-1/4 h-80 w-1/2 rounded-full bg-accent/30 blur-3xl"
        />
        <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
          <div data-reveal className="grid gap-8 lg:grid-cols-2 lg:items-start">
            <h2 className={`${h2} max-w-lg`}>
              The inspector asks. The pack is already built.
            </h2>
            <p className="max-w-md text-white/70 lg:ml-auto lg:pt-2">
              Every sign-on, signature and report is time-stamped and kept with
              who did it. Records are never hard-deleted, so the proof is an
              export, not a week of digging through folders.
            </p>
          </div>
          <dl
            data-stagger
            className="mt-16 grid grid-cols-2 border-t border-white/15 lg:grid-cols-4"
          >
            {[
              [String(topics.length), "Areas of the build in one platform"],
              ["1", "Site record behind all of it"],
              ["8", "States and territories covered"],
              ["$0", "For your subcontractors to use it"],
            ].map(([n, label], i) => (
              <div
                key={label}
                className="flex flex-col-reverse justify-end border-white/15 py-7 pr-5 even:border-l even:pl-6 lg:border-l lg:pl-6 lg:first:border-l-0 lg:first:pl-0"
              >
                <dt className="mt-3 max-w-[14ch] text-sm text-white/70">
                  {label}
                </dt>
                <dd
                  className={`font-display text-[clamp(3rem,6vw,5rem)] font-extrabold leading-none tracking-tighter tabular-nums ${i === 0 ? "text-accent" : ""}`}
                >
                  {n}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <Reviews />

      {/* faq */}
      <section className="mx-auto mt-28 max-w-6xl px-5 sm:px-8">
        <div
          data-reveal
          className="grid grid-cols-[minmax(0,1fr)] gap-10 lg:grid-cols-[0.8fr_1.2fr]"
        >
          <div className="lg:sticky lg:top-28 lg:self-start">
            <Eyebrow>Questions</Eyebrow>
            <h2 className={`${h2} mt-5`}>
              Common questions about construction management and WHS software.
            </h2>
          </div>
          <FaqList faqs={homeFaqs} />
        </div>
      </section>

      <CtaBand />
    </>
  );
}
