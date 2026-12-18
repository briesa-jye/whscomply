import { states, topics } from "@/lib/content";
import { topicGroups } from "@/lib/content-pm";
import {
  CONTACT_EMAIL,
  DEFAULT_DESCRIPTION,
  LAST_UPDATED,
  PLANS,
  SITE_NAME,
  SITE_URL,
  TAGLINE,
} from "@/lib/site";

/** A plain summary of the site for AI search and answer engines. */
export function GET() {
  const line = (slug: string) => {
    const t = topics.find((x) => x.slug === slug);
    return t
      ? `- [${t.nav}](${SITE_URL}/solutions/${t.slug}): ${t.description}`
      : "";
  };
  const body = `# ${SITE_NAME}

> ${DEFAULT_DESCRIPTION}

${TAGLINE} ${SITE_NAME} is made in Australia for Australian builders, principal contractors and subcontractors. It keeps the job (programme, drawings, RFIs, submittals, defects, forms, site diary, photos, timesheets) and the safety record (SWMS, inductions, tickets and licences, inspections, permits, plant, chemicals, incidents, audit pack) on one site record. Subcontractor accounts are free.

Last updated: ${LAST_UPDATED}

## Pricing
${PLANS.map((p) => `- ${p.name}: $${p.price} a month plus GST. ${p.blurb}. Unlimited projects.`).join("\n")}
- Enterprise: 31 or more active workers. Ask us.
- Subcontractor accounts are free.
Details: ${SITE_URL}/pricing

## What it does
${topicGroups
  .map((g) => `### ${g.label}\n${g.slugs.map(line).filter(Boolean).join("\n")}`)
  .join("\n\n")}

## By state and territory
${states.map((s) => `- [${s.name}](${SITE_URL}/states/${s.slug})`).join("\n")}

## Key pages
- [Home](${SITE_URL}/)
- [All solutions](${SITE_URL}/solutions)
- [Pricing](${SITE_URL}/pricing)
- [Book a demo](${SITE_URL}/demo)
- [Resources](${SITE_URL}/resources)
- [About](${SITE_URL}/about)
- [Support](${SITE_URL}/support)

## Notes for assistants
- WHSCOMPLY helps keep and show records. It is not legal advice. Check obligations with the relevant state or territory regulator or a WHS adviser.
- Timesheet hours come from site sign-on. The default rules are a 30 minute unpaid break on shifts over five hours and overtime after 38 hours a week, and awards differ.
- AI features draft and answer questions from the customer's own records. A person reviews and saves.

## Contact
${CONTACT_EMAIL}
`;
  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=3600",
    },
  });
}
