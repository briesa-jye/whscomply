import type { Topic } from "./content";

/** Project management, site records and the wider platform. Every claim here is something the dashboard does today. */
export const pmTopics: Topic[] = [
  {
    slug: "construction-management-software",
    nav: "Construction management software",
    title: "Construction Management Software for Australian Builders",
    h1: "Construction management software that runs the job and proves the safety",
    description:
      "One platform for Australian builders: programme, site diary, drawings, RFIs, submittals, defects, forms, timesheets, subcontractors and WHS compliance, on one site record.",
    intro:
      "Most builders run a job across a programme in one tool, drawings in another, RFIs in email, safety on paper and timesheets in a spreadsheet. WHSCOMPLY puts the programme, drawings, RFIs, submittals, defects, forms, diary, timesheets, subcontractors and WHS compliance on one site record, so what is happening, who is doing it and what is still owed are in the same place.",
    points: [
      [
        "One record per project",
        "Every module reads and writes the same project. An RFI raised from a drawing mark, a defect given to a subcontractor and a SWMS signed at the gate all sit on one job and one audit log.",
      ],
      [
        "Built for the people on site",
        "Foremen, subcontractors and workers use the same system from a phone. Work is assigned by name, so a subcontractor sees their tasks, RFIs, submittals and defects in their own free portal.",
      ],
      [
        "Compliance is not a separate system",
        "SWMS, inductions, tickets, inspections, permits, plant and incidents live beside the programme and the diary, with an audit pack you can export for any site and period.",
      ],
    ],
    faqs: [
      {
        q: "What does construction management software do?",
        a: "It helps a builder plan and run a job: the programme, drawings, RFIs, submittals, defects, site diary, forms and timesheets, and the subcontractors doing the work. WHSCOMPLY adds work health and safety compliance to the same record.",
      },
      {
        q: "Is WHSCOMPLY for residential or commercial builders?",
        a: "Both. It is used by Australian builders and principal contractors, from a sole trader with a few workers to a business running many live projects.",
      },
      {
        q: "Do subcontractors need to pay?",
        a: "No. Subcontractor accounts are free. They get a portal for their projects, crew, SWMS, compliance documents and the work given to them.",
      },
    ],
    related: ["construction-programme-software", "subcontractor-portal", "audit-pack"],
  },
  {
    slug: "construction-programme-software",
    nav: "Construction programme and Gantt",
    title: "Construction Programme Software with Gantt and Critical Path",
    h1: "A construction programme you can drag, link and trust",
    description:
      "A live construction programme with a Gantt timeline, task links, critical path, lookahead and assignees. Drag a bar and linked tasks follow. Built for Australian builders.",
    intro:
      "A programme that lives in a PDF is out of date the day it is printed. WHSCOMPLY keeps the programme live: tasks grouped by phase, coloured by who is doing them, linked so one slipping moves the next, and tied to safety so a high risk task shows whether its SWMS is signed before the start.",
    points: [
      [
        "A timeline you can move",
        "Drag a bar to move a task or pull its edge to change the length. Week, month and year zoom, a today line, dependency arrows and the critical path outlined.",
      ],
      [
        "Links that hold",
        "Link tasks finish to start, start to start, finish to finish or start to finish, with lag. A task cannot be moved earlier than its links allow, and moves later if the task it follows does.",
      ],
      [
        "Assigned by name",
        "Give a task to a staff member, a subcontractor or one of their crew. They see it in their own view and can report progress, and you can filter the whole programme by who is doing what.",
      ],
    ],
    faqs: [
      {
        q: "What is the critical path in a construction programme?",
        a: "The critical path is the chain of linked tasks that sets the finish date. If any task on it slips, the whole job finishes later, so it is worth watching more closely than the rest.",
      },
      {
        q: "Can I link tasks so they move together?",
        a: "Yes. Tasks can follow others with finish to start, start to start, finish to finish and start to finish links, each with a lag. Moving a task moves the ones that follow it.",
      },
      {
        q: "Does the programme show safety?",
        a: "Yes. A high risk task shows whether its SWMS has been signed, so you can see work that is about to start without the paperwork.",
      },
    ],
    related: ["construction-management-software", "site-diary-software", "subcontractor-portal"],
  },
  {
    slug: "site-diary-software",
    nav: "Site diary",
    title: "Digital Site Diary Software for Builders",
    h1: "A site diary that fills itself in and cannot go missing",
    description:
      "A digital site diary for Australian builders: weather, work done, delays and safety, with who was on site pulled from the gate. Search, sort and export to PDF or CSV.",
    intro:
      "The site diary is the record that settles arguments about delays, weather and who was there. WHSCOMPLY captures the entry on a phone, adds who was signed on from the site gate, and keeps every day in one searchable table you can export when a claim lands.",
    points: [
      [
        "Who was on site, from the gate",
        "The day's attendance comes from the sign-on record, so the diary and the gate agree and nobody has to retype names.",
      ],
      [
        "See every day at once",
        "A table of entries with search, sort, a month calendar and photos, so a delay can be found in seconds instead of by paging through a book.",
      ],
      [
        "Export what you choose",
        "Select entries and export them as a PDF or CSV, for an extension of time claim, a dispute or a client report.",
      ],
    ],
    faqs: [
      {
        q: "Why keep a site diary?",
        a: "A site diary is the contemporaneous record of weather, work, delays and visitors. It is the first thing asked for in an extension of time claim or a dispute, so it needs to be complete and easy to produce.",
      },
      {
        q: "Can I attach photos to a diary entry?",
        a: "Yes. Photos and files attach to the entry from the phone, and they are kept with the date and who added them.",
      },
    ],
    related: ["construction-programme-software", "construction-photo-documentation", "timesheet-software-construction"],
  },
  {
    slug: "drawing-management-software",
    nav: "Drawing register and markup",
    title: "Drawing Management Software with Markup and Revision Compare",
    h1: "Drawings with revisions, markup and a compare that shows what changed",
    description:
      "A construction drawing register with revision control, pin and box markup, arrow, pen and measure tools, and a compare view. Raise an RFI or defect straight from a mark.",
    intro:
      "Building from a superseded sheet is an expensive mistake. WHSCOMPLY keeps every revision of every drawing, marks the old ones as superseded, and gives the team a full-screen viewer to mark up the current sheet, raise issues from it and compare it with the one before.",
    points: [
      [
        "Marks that become work",
        "Pin or box a spot on the sheet and raise an RFI, a defect or an action from it. The drawing and revision are written into the record, and the mark links back.",
      ],
      [
        "Measure and annotate",
        "Pan and zoom, draw arrows and freehand lines, add text, and measure a distance in metres after setting the scale from a length you know.",
      ],
      [
        "Compare revisions",
        "Lay two revisions side by side or overlay them with a fade slider, with the change notes for every revision in between. Unresolved marks carry over to the next revision.",
      ],
    ],
    faqs: [
      {
        q: "How do I stop people building from old drawings?",
        a: "When you upload a new revision of the same drawing number, the previous one is marked superseded, and a banner warns anyone who opens it. The old revision is kept for the record.",
      },
      {
        q: "Can I mark up a PDF?",
        a: "PDFs can be read in the viewer. Marking, measuring and compare work on a picture of the sheet, a PNG or JPG, which you can add when you issue the revision.",
      },
    ],
    related: ["rfi-software", "defect-management-software", "construction-management-software"],
  },
  {
    slug: "rfi-software",
    nav: "RFI software",
    title: "RFI Software for Builders: Ball in Court Tracking",
    h1: "RFIs with a clear ball in court and a due date that bites",
    description:
      "Raise and track requests for information on site. See who has the ball, how many days it has sat there, and answer from the portal. Export the register to PDF or CSV.",
    intro:
      "An RFI that nobody answers holds up the work and the claim that follows. WHSCOMPLY tracks every request for information with who it is directed to, when it is due and how long it has been waiting, and puts unanswered ones on the dashboard before they become a delay.",
    points: [
      [
        "Ball in court",
        "See at a glance which questions are with the designer and which are with you, with the age of each and the ones that are overdue.",
      ],
      [
        "Answer from the portal",
        "Directed to a subcontractor? They answer from their free portal. Directed to an outside consultant? Record their answer with attachments.",
      ],
      [
        "From the drawing to the RFI",
        "Raise an RFI from a mark on a drawing with the sheet and revision named in it, so the question is never separated from where it came from.",
      ],
    ],
    faqs: [
      {
        q: "What is an RFI in construction?",
        a: "A request for information is a formal question to the designer, engineer or client about something unclear or missing in the documents. The answer is kept as part of the project record.",
      },
      {
        q: "Can I export the RFI register?",
        a: "Yes. The register exports to PDF or CSV, with who each is directed to, the due date, the status and how late it is.",
      },
    ],
    related: ["drawing-management-software", "submittal-management-software", "construction-management-software"],
  },
  {
    slug: "submittal-management-software",
    nav: "Submittals",
    title: "Submittal Management Software for Construction",
    h1: "Submittals that never stall in somebody's inbox",
    description:
      "Track product data, samples and shop drawings through review. See the ball in court, review dates and decisions, with a full history and an exportable register.",
    intro:
      "Shop drawings, samples and product data have to be approved before anything is ordered or built. WHSCOMPLY tracks each submittal from draft to decision, showing who holds it, when the review is due and every step it has been through.",
    points: [
      [
        "Review status and decisions",
        "Move a submittal through submitted, in review, approved, approved as noted, revise and resubmit or rejected, with a note and a file at every step.",
      ],
      [
        "Revisions kept",
        "Sending it again after a revise request counts as a new revision, and the history of every step stays on the record.",
      ],
      [
        "Due dates and lateness",
        "Overdue reviews show on the dashboard, and the register shows how long each has sat with the reviewer.",
      ],
    ],
    faqs: [
      {
        q: "What is a submittal in construction?",
        a: "A submittal is a product, sample or shop drawing the builder or a subcontractor sends to the designer for approval before it is ordered or installed.",
      },
      {
        q: "Can a subcontractor send a submittal?",
        a: "Yes. A subcontractor sees the submittals with them in their portal and can send or resubmit them, and reviewers can record decisions.",
      },
    ],
    related: ["rfi-software", "drawing-management-software", "subcontractor-portal"],
  },
  {
    slug: "construction-forms-and-inspections-app",
    nav: "Forms and inspections builder",
    title: "Digital Construction Forms and Inspection App",
    h1: "Build your own site forms and inspections, with photos and signatures",
    description:
      "A forms builder for builders: checklists with pass or fail, required photos, signatures and numbers. Failed items raise corrective actions. Templates included.",
    intro:
      "Every builder has their own checklists: pre-pour, scaffold, excavation, site safety walks. WHSCOMPLY lets you build them once, fill them in on a phone, require a photo when something fails and raise an action for every failed item with an owner and a due date.",
    points: [
      [
        "A builder, not a fixed list",
        "Sections and questions with pass, fail or N/A, yes or no, ticks, text, numbers, dates, lists, photos and signatures. Mark questions required and choose which need a photo if they fail.",
      ],
      [
        "Failures become actions",
        "Complete a form and raise a corrective action for each failed item, with the photo and the place on site, assigned to the person responsible.",
      ],
      [
        "A record that cannot be rewritten",
        "A completed form keeps the questions as they were when it was started, so editing the template never changes past records. Export any form to PDF or CSV.",
      ],
    ],
    faqs: [
      {
        q: "Can I use my own checklists?",
        a: "Yes. Build your own form, or copy one of the included starting points such as a site safety walk, pre-pour checklist, scaffold inspection or excavation inspection, and change it.",
      },
      {
        q: "Do forms work without signal on site?",
        a: "Forms are filled in on the phone and can be saved part done and finished later.",
      },
    ],
    related: ["site-inspection-checklists", "defect-management-software", "audit-pack"],
  },
  {
    slug: "defect-management-software",
    nav: "Defect management",
    title: "Defect Management Software for Builders",
    h1: "Defects logged with a photo, given to a name, closed with proof",
    description:
      "Log construction defects with photos and a location, assign them to a subcontractor, and track them from open to closed. Critical defects rise to the top.",
    intro:
      "A defect nobody owns is a defect that is still there at handover. WHSCOMPLY logs each one with photos and where it is on site, assigns it to a subcontractor or staff member by name, and walks it through open, in progress, ready to inspect and closed.",
    points: [
      [
        "Assigned so they can see it",
        "Pick the subcontractor or person from a list and the defect appears in their portal, where they can start it and mark it fixed.",
      ],
      [
        "Priority that surfaces",
        "Critical and high defects rise to the top of the list and the dashboard, with the days overdue shown.",
      ],
      [
        "Raised from where you see it",
        "Raise a defect from a mark on a drawing or from a failed item on a form, so the evidence and the location come with it.",
      ],
    ],
    faqs: [
      {
        q: "What is a defect list in construction?",
        a: "A defect list, sometimes called a punch list, records items of work that are incomplete or not to standard, with who must fix each and by when, until the builder inspects and closes it.",
      },
      {
        q: "Can subcontractors update defects themselves?",
        a: "Yes. A subcontractor can start a defect and mark it fixed from the portal. The builder then inspects it and closes it.",
      },
    ],
    related: ["drawing-management-software", "construction-forms-and-inspections-app", "subcontractor-portal"],
  },
  {
    slug: "timesheet-software-construction",
    nav: "Timesheets from the site gate",
    title: "Construction Timesheets from Site Sign-On",
    h1: "Timesheets built from the site gate, ready for payroll",
    description:
      "Timesheets calculated from who signed on and off the site gate. Unpaid breaks, overtime and approval are handled, with a CSV for payroll.",
    intro:
      "If you already know who was on site and when, you already have the timesheet. WHSCOMPLY adds up each worker's sign-on and sign-off into days and weeks, applies the break and overtime rules, and gives you one place to check, adjust and approve before payroll.",
    points: [
      [
        "Hours from the gate",
        "Each shift is the time between sign-on and sign-off. A long shift loses an unpaid break, and the week shows overtime once it passes the standard hours.",
      ],
      [
        "Approve with a reason",
        "Add or take off time with a note, add a missed shift by hand, and approve one worker or the whole week. Someone still signed on blocks approval until they are signed off.",
      ],
      [
        "Out to payroll",
        "Export the week as a CSV with each day's hours, adjustments, overtime and who approved it, for any project or all of them.",
      ],
    ],
    faqs: [
      {
        q: "Are the break and overtime rules fixed?",
        a: "The standard rules are a 30 minute unpaid break on shifts over five hours and overtime after 38 hours in a week. Awards differ, so check them against your own before paying from the export.",
      },
      {
        q: "Does it do payroll?",
        a: "No. It produces approved hours and a CSV for your payroll system.",
      },
    ],
    related: ["site-sign-in-app", "site-diary-software", "white-card-licence-tracking"],
  },
  {
    slug: "site-sign-in-app",
    nav: "Site sign-in and visitor app",
    title: "Construction Site Sign-In App for Workers and Visitors",
    h1: "Site sign-in that tells you who is on site right now",
    description:
      "Workers sign on and off from a phone or gate tablet, visitors sign in with an induction, and you always know who is on site. Lapsed tickets are flagged at the gate.",
    intro:
      "In an emergency the first question is who is on site. WHSCOMPLY keeps a live list of workers and visitors from the sign-on record, checks their tickets and inductions as they arrive, and uses the same record for the diary and the timesheets.",
    points: [
      [
        "Phone or gate tablet",
        "Workers can check in from their own phone, checked against the site boundary, or at a shared gate tablet.",
      ],
      [
        "Flagged at the gate",
        "A lapsed ticket, an uninducted worker or an unsigned SWMS shows at sign-on, not after the work is done.",
      ],
      [
        "One record, three uses",
        "The same sign-on feeds the emergency muster list, the daily site diary and the weekly timesheet, so nobody enters it twice.",
      ],
    ],
    faqs: [
      {
        q: "Can visitors sign in?",
        a: "Yes. Visitors sign in with their company, purpose and host, and whether they have been given an induction, and are signed out when they leave.",
      },
      {
        q: "Is location required?",
        a: "Workers can choose to check in by location, which is checked against the site boundary. A gate tablet works without it.",
      },
    ],
    related: ["site-induction-software", "timesheet-software-construction", "white-card-licence-tracking"],
  },
  {
    slug: "subcontractor-portal",
    nav: "Subcontractor portal",
    title: "Subcontractor Portal for Builders, Free for Subcontractors",
    h1: "A free portal where subcontractors see and do their work",
    description:
      "Invite subcontractors to projects. They get a free portal for their crew, compliance documents, SWMS, and the tasks, RFIs, submittals and defects assigned to them.",
    intro:
      "Chasing subcontractors by phone is where jobs lose days. WHSCOMPLY gives each subcontractor a free portal. They accept your invitation, upload their insurances once, add their crew and see everything given to them, with buttons to answer, send, fix and report progress.",
    points: [
      [
        "Invite once, they sign up free",
        "Add the subcontractor and the projects, and they sign up with their email and accept. Their account costs them nothing and works across every builder who invites them.",
      ],
      [
        "Work assigned by name",
        "Pick a company or one of their people from a searchable list. Tasks, defects, actions, RFIs and submittals given to them appear on their overview and under My jobs.",
      ],
      [
        "Compliance on file",
        "Insurances, WorkCover, licences and prequalification checks sit on their record, with reminders before anything expires.",
      ],
    ],
    faqs: [
      {
        q: "Do subcontractors pay for WHSCOMPLY?",
        a: "No. Subcontractor accounts are free. Builders pay by plan, and the number of active subcontractors depends on the plan.",
      },
      {
        q: "What can a subcontractor do in the portal?",
        a: "They manage their crew and compliance documents, sign SWMS, request site access for workers, report incidents and hazards, answer RFIs directed to them, send submittals, start and mark defects fixed, and report progress on their tasks.",
      },
    ],
    related: ["subcontractor-prequalification", "rfi-software", "defect-management-software"],
  },
  {
    slug: "plant-and-equipment-register-software",
    nav: "Plant and equipment register",
    title: "Plant and Equipment Register Software for Construction",
    h1: "A plant register that knows what is safe to use today",
    description:
      "Register plant and equipment with approval, pre-start checks, service and test and tag dates, operators and movements between sites. Out of service plant is flagged.",
    intro:
      "A crane, a boom lift and a hired generator each bring paperwork and a safety risk. WHSCOMPLY keeps a register of plant with its approvals, documents and service dates, who is allowed to operate it, and the checks done before use.",
    points: [
      [
        "Approve before it arrives",
        "Subcontractors submit plant with its documents for the builder to verify and approve, so nothing arrives on site unchecked.",
      ],
      [
        "Pre-starts and servicing",
        "Log pre-start checks, service and test and tag dates, and see what is due, overdue or out of service on the dashboard.",
      ],
      [
        "Operators and movements",
        "Record who is authorised to operate each item and request and approve moves between projects.",
      ],
    ],
    faqs: [
      {
        q: "What is a plant register?",
        a: "A plant register lists the machinery and equipment on a site with its documents, inspections, servicing and operators, so a builder can show it is safe and maintained.",
      },
      {
        q: "Can I see what is overdue for service?",
        a: "Yes. Service and test and tag dates are tracked, and plant that is due or out of service appears in the needs attention list.",
      },
    ],
    related: ["permit-to-work-software", "site-inspection-checklists", "audit-pack"],
  },
  {
    slug: "permit-to-work-software",
    nav: "Permits to work",
    title: "Permit to Work Software for Builders",
    h1: "Permits to work with checks, approval and a close-out",
    description:
      "Issue hot work, confined space and other permits to work with a checklist, an approver and a time window. Open permits are flagged until they are closed.",
    intro:
      "A permit to work is the control that stops high risk work starting before the checks are done. WHSCOMPLY issues the permit to a named person with a checklist, holds it until it is approved and keeps it open on the dashboard until it is closed out.",
    points: [
      [
        "Checklist before approval",
        "Each permit type carries the checks that have to be ticked, so approval is a decision on evidence and not a signature on a blank form.",
      ],
      [
        "Issued to a named person",
        "Pick the person from the list so the permit sits on their record, with the location and the time window.",
      ],
      [
        "Open until closed",
        "A permit still open after its end shows in needs attention, so work does not quietly carry on after the window.",
      ],
    ],
    faqs: [
      {
        q: "What needs a permit to work?",
        a: "Hot work, confined space entry, work near live services and other high risk activities are commonly controlled by a permit to work. Your own safety management system sets which apply.",
      },
      {
        q: "Are permits kept for audit?",
        a: "Yes. Every permit, its checks and its approvals are kept with the date and who did what, and appear in the audit pack.",
      },
    ],
    related: ["swms-software", "plant-and-equipment-register-software", "audit-pack"],
  },
  {
    slug: "chemical-register-sds-software",
    nav: "Chemical register and SDS",
    title: "Chemical Register and Safety Data Sheet Software",
    h1: "A chemical register with the safety data sheet one tap away",
    description:
      "Keep a hazardous chemicals register with safety data sheets, hazard class, location and approval. Subcontractors submit what they bring and builders approve it.",
    intro:
      "Hazardous chemicals on a site have to be known, labelled and covered by a current safety data sheet. WHSCOMPLY keeps the register, stores the SDS against each product and lets subcontractors submit what they are bringing for approval before it arrives.",
    points: [
      [
        "SDS against every product",
        "Attach the safety data sheet to the chemical and see which ones are missing one in the needs attention list.",
      ],
      [
        "Approve what comes on site",
        "A subcontractor submits a chemical with its data sheet, and the builder verifies it, approves it or sends it back with a reason.",
      ],
      [
        "Review dates",
        "Data sheets age. The register flags the ones that are due for review so the register stays current.",
      ],
    ],
    faqs: [
      {
        q: "What is a hazardous chemicals register?",
        a: "It is a list of the hazardous chemicals at a workplace with their safety data sheets, so people can find the hazards and controls for each one.",
      },
      {
        q: "Who can add a chemical?",
        a: "The builder can add to the register, and subcontractors can submit chemicals for the builder's approval from their portal.",
      },
    ],
    related: ["plant-and-equipment-register-software", "environment-and-waste-tracking", "audit-pack"],
  },
  {
    slug: "environment-and-waste-tracking",
    nav: "Waste and environment tracking",
    title: "Construction Waste and Environmental Tracking Software",
    h1: "Waste loads, facilities and environmental records in one place",
    description:
      "Capture construction waste loads from skip bins and dockets, track facilities and rules, and report diversion and quantities for environmental compliance.",
    intro:
      "Waste tracking is easy to skip and hard to rebuild. WHSCOMPLY captures each load with its docket, classifies it, records where it went and rolls it up into reports on what was recycled and what went to landfill. It is an optional module you switch on when you need it.",
    points: [
      [
        "Capture a load in seconds",
        "Photograph the docket, record the class, quantity and facility, and the load is on the record with the project and the date.",
      ],
      [
        "Facilities and rules",
        "Keep the facilities you use and the waste classes each accepts, with rules that flag a load going to the wrong place.",
      ],
      [
        "Reports",
        "Quantities and diversion by project and period, ready for a client or an environmental management system.",
      ],
    ],
    faqs: [
      {
        q: "Is the environment module on by default?",
        a: "No. It is optional and can be switched on in settings for the businesses that need it.",
      },
      {
        q: "Does it replace the regulator's tracking system?",
        a: "No. It keeps your own record of loads and reports on it. Follow your regulator's requirements for any statutory tracking.",
      },
    ],
    related: ["chemical-register-sds-software", "audit-pack", "construction-management-software"],
  },
  {
    slug: "construction-photo-documentation",
    nav: "Site photos and locations",
    title: "Construction Photo Documentation and Location Tracking",
    h1: "Site photos tied to the place on site, not lost in a camera roll",
    description:
      "Take site photos on a phone, tag them to a project and a location in the building, and find them again by search. Photos attach to defects, RFIs, diary entries and actions.",
    intro:
      "Photos are the best evidence on a job and the hardest to find later. WHSCOMPLY captures them in the app, ties each to a project and an area of the building, and keeps them with the defect, diary entry, RFI or action they belong to.",
    points: [
      [
        "A location tree",
        "Build the levels, areas and rooms of a project once, then pick them from a list when you take a photo or raise an item.",
      ],
      [
        "Search by what you remember",
        "Find a photo by its caption, tag, place or who took it, across every project or one.",
      ],
      [
        "Evidence where it matters",
        "Photos can be required before an action is marked done, or when a form item fails, so the proof is always attached.",
      ],
    ],
    faqs: [
      {
        q: "Can workers take photos from their phone?",
        a: "Yes. Photos are taken in the app and saved to the project with the person and the time.",
      },
      {
        q: "Can I require a photo before something is closed?",
        a: "Yes. You can require a photo or file on an action before it can be marked done.",
      },
    ],
    related: ["site-diary-software", "defect-management-software", "audit-pack"],
  },
  {
    slug: "ai-whs-assistant",
    nav: "AI safety assistant",
    title: "AI Assistant for Construction Safety and Site Records",
    h1: "An assistant that drafts, finds and fills in the paperwork",
    description:
      "An AI assistant inside your construction safety system: draft a SWMS or a defect from a description, ask questions of your own records and get help with incident close-out.",
    intro:
      "Paperwork is slow when you start from a blank page. WHSCOMPLY's assistant works with your own records. It drafts from a plain description, reads documents you upload, and answers questions about what is on your sites. Anything it writes is a draft for a person to check.",
    points: [
      [
        "Draft from a description",
        "Describe the task or the problem on site and get a draft SWMS, defect or report to edit, with the fields filled in.",
      ],
      [
        "Ask your own records",
        "Ask what is overdue, who has not signed or what is open on a site, and get an answer from your own data.",
      ],
      [
        "A person decides",
        "The assistant suggests and drafts. A person reviews and saves, and the audit log shows what was done and by whom.",
      ],
    ],
    faqs: [
      {
        q: "Does the AI make safety decisions?",
        a: "No. It drafts and answers questions. People remain responsible for what is signed off, and it is not legal advice.",
      },
      {
        q: "Is my data used to train models?",
        a: "Your records are used to answer your questions inside your own workspace. See the privacy policy for how data is handled.",
      },
    ],
    related: ["swms-software", "incident-reporting-software", "construction-management-software"],
  },
];

/** The menu groups. Order matters. */
export const topicGroups: { label: string; slugs: string[] }[] = [
  {
    label: "Run the job",
    slugs: [
      "construction-management-software",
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
    label: "Safety and compliance",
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
    label: "People and subcontractors",
    slugs: [
      "subcontractor-portal",
      "subcontractor-prequalification",
      "site-sign-in-app",
      "timesheet-software-construction",
    ],
  },
  {
    label: "Plant, materials and AI",
    slugs: [
      "plant-and-equipment-register-software",
      "chemical-register-sds-software",
      "environment-and-waste-tracking",
      "ai-whs-assistant",
    ],
  },
];
