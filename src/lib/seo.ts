/** Search results cut titles off at about 60 characters and descriptions at about 160. */
const BRAND = " | WHSCOMPLY";

/** The page title with the brand after it, unless the brand would push it past what is shown. */
export const pageTitle = (title: string) => (title.length + BRAND.length > 60 ? { absolute: title } : title);

/** Shorter text for search results where the description shown on the page is too long for them. */
const SHORT: Record<string, string> = {
  "construction-management-software": "One platform for Australian builders: programme, site diary, drawings, RFIs, defects, timesheets, subcontractors and WHS compliance.",
  "construction-programme-software": "A live construction programme with a Gantt timeline, task links, critical path and lookahead. Built for Australian builders.",
  "site-diary-software": "A digital site diary for Australian builders: weather, work done, delays and safety, with who was on site pulled from the gate.",
  "drawing-management-software": "A construction drawing register with revisions, markup, measure and compare. Raise an RFI or defect straight from a mark.",
  "rfi-software": "Raise and track requests for information on site. See who has the ball and how long it has sat there, and export the register.",
  "site-sign-in-app": "Workers sign on from a phone or gate tablet and visitors sign in with an induction, so you always know who is on site.",
  "subcontractor-portal": "Invite subcontractors to projects. They get a free portal for their crew, compliance documents, SWMS and assigned work.",
  "plant-and-equipment-register-software": "Register plant and equipment with approval, pre-starts, service and test and tag dates, operators and moves between sites.",
  "construction-photo-documentation": "Take site photos on a phone, tag them to a project and location, and find them by search. Attach them to defects and diaries.",
  "ai-whs-assistant": "An AI assistant in your construction safety system: draft a SWMS or defect, ask about your own records and close out incidents.",
};

export const metaDescription = (slug: string, full: string) => SHORT[slug] ?? full;
