/**
 * What each visual walkthrough in Help shows. A step is one screenshot:
 *   go     open this page first (otherwise the screen carries on from the step before)
 *   click  buttons to press before the picture
 *   fill   fields to type into, after the clicks: {f: label or placeholder (or css), v: the text, wait: ms to let results load}
 *   marks  what to point at: {t: button or link}, {f: form field}, {h: panel heading}, {nav: menu item}
 *          with `say`, the instruction shown next to that number
 *   phone  anything that differs on a phone
 * After changing this file run scripts/help-shots.mjs.
 */
const menu = (nav, say = `Open ${nav} in the menu`) => ({ nav, say, on: "desktop" });

/** The usual shape: find the screen, press the button, fill the form, save. */
const create = ({ path, nav, button, buttonSay, fields, fieldsTitle, fieldsText, save, saveTitle = "Save it", saveText }) => [
  {
    title: `Start: ${button}`,
    text: `Go to ${nav}, then press ${button}. On a phone, open ${nav} from More.`,
    go: path,
    marks: [menu(nav), { t: button, say: buttonSay ?? `Press ${button}` }],
  },
  { title: fieldsTitle, text: fieldsText, click: [{ t: button }], marks: fields },
  { title: saveTitle, text: saveText, marks: [{ t: save, say: `Press ${save}` }] },
];

export const GUIDES = {
  /* ---------- guides that were text only ---------- */
  "phone-app": [
    {
      title: "The bar along the bottom",
      text: "On a phone the menu becomes a bar of tabs: Home, Projects, the camera button, Photos and More.",
      go: "/dashboard",
      marks: [{ css: "aside nav", say: "On a computer this is the menu. On a phone it becomes a bar along the bottom", on: "desktop" }, { css: "nav[aria-label=Main]", say: "Your main tabs", on: "phone" }],
    },
    {
      title: "Camera button and More",
      text: "The orange button takes a photo, reports an incident or logs a defect in one tap. More holds every other module, settings and help.",
      marks: [{ css: "button[aria-label^='Add: take a photo']", say: "Take a photo or report", on: "phone" }, { t: "More", say: "Everything else", on: "phone" }],
    },
  ],
  "install-app": [
    {
      title: "Open the install steps",
      text: "Settings, App and display has an Install the app card with the steps for your phone. It puts WHSCOMPLY on the home screen so it opens full screen.",
      go: "/dashboard/settings",
      click: [{ t: "App and display" }],
      marks: [{ h: "Install the app", say: "Steps for your phone" }],
    },
  ],
  "dark-mode": [
    {
      title: "Open Appearance",
      text: "Go to Settings, App and display, and find Appearance.",
      go: "/dashboard/settings",
      click: [{ t: "App and display" }],
      marks: [{ h: "Appearance", say: "Light, Dark or System" }],
    },
    {
      title: "Choose Dark",
      text: "Dark changes the dashboard, the subcontractor portal and worker pages. It is saved on the device you are using.",
      click: [{ t: "Dark" }],
      marks: [{ t: "Dark", say: "Dark is on" }],
    },
    {
      title: "Or follow your device",
      text: "System follows your device's own light or dark setting, so it changes at night by itself.",
      click: [{ t: "Light" }],
      marks: [{ t: "System", say: "Follow the device" }],
    },
  ],
  "environment-waste": [
    {
      title: "Switch the module on",
      text: "Environment and waste stays hidden until an Owner or Admin switches it on in Settings, Company, Modules.",
      go: "/dashboard/settings",
      click: [{ t: "Company" }, { css: "input[type=checkbox]" }],
      marks: [{ h: "Modules", say: "Optional parts of WHSCOMPLY" }, { css: "input[type=checkbox]", say: "Switch it on" }],
    },
    {
      title: "Capture a load",
      text: "Open Environment and waste and press Capture a load. Photograph the docket, or load the two demo projects to look around.",
      go: "/dashboard/environment",
      marks: [menu("Environment and waste"), { t: "Capture a load", say: "Press Capture a load", on: "desktop" }, { css: "#page-body h1", say: "Environment and waste", on: "phone" }],
    },
  ],
  "iso-vault": [
    {
      title: "Coming soon",
      text: "The ISO Vault for ISO 9001, 45001 and 14001 documents is locked for now. It opens when it is ready.",
      go: "/dashboard/iso-vault",
      marks: [menu("ISO Vault", "ISO Vault is in the menu, locked for now")],
    },
  ],
  "billing-plans": [
    {
      title: "See your plan",
      text: "Settings, Billing shows your current plan and what it covers.",
      go: "/dashboard/settings",
      click: [{ t: "Billing" }],
      marks: [{ h: "Current plan", say: "Your plan" }],
    },
    {
      title: "Move up or down",
      text: "Pick another plan to change. A move to a smaller plan is blocked if you have more active workers or subcontractors than it allows.",
      marks: [{ h: "Change plan", say: "Choose a plan" }],
    },
    {
      title: "Invoices and your card",
      text: "Download tax invoices, and update the card on file.",
      marks: [{ h: "Invoices", say: "Tax invoices" }],
    },
  ],
  "ai-toolkit": [
    {
      title: "The AI toolkit",
      text: "Voice, photo and drafting tools built into each module, and what each one can and cannot do.",
      go: "/dashboard/help/ai-toolkit",
      marks: [{ css: "h1", say: "What the AI can do for you" }],
    },
  ],
  onboarding: [
    {
      title: "Ten steps, in order",
      text: "From creating your account to getting workers on site. Each card opens its own step-by-step guide.",
      go: "/dashboard/help",
      marks: [{ h: "New here? Get set up", say: "Start at step 1" }],
    },
  ],

  /* ---------- onboarding: the order a new business does things in ---------- */
  "onboard-signup": [
    {
      title: "Create your account",
      text: "Choose I'm a builder, then give your name, company, work email and ABN, and choose a password.",
      go: "/signup",
      fill: [
        { css: "input[placeholder='Sam Rivera']", v: "Sam Rivera" },
        { css: "input[placeholder='Ridgeline Homes']", v: "Ridgeline Homes" },
        { css: "input[placeholder='you@company.com.au']", v: "sam@ridgelinehomes.com.au" },
        { css: "input[placeholder='12 345 678 901']", v: "51 824 753 556" },
        { css: "input[placeholder='At least 8 characters']", v: "a-long-password" },
      ],
      marks: [
        { t: "I'm a builder", say: "Choose builder" },
        { css: "input[placeholder='Ridgeline Homes']", say: "Your company" },
        { css: "input[placeholder='12 345 678 901']", say: "Your ABN" },
        { t: "Continue", say: "Press Continue" },
      ],
    },
    {
      title: "Choose your plan",
      text: "Plans go by how many active workers and subcontractors you have. Every plan has unlimited projects and starts with 14 days free. You can change plan later in Settings, Billing.",
      click: [{ t: "Continue" }],
      marks: [{ t: "Small", say: "Pick the size that fits" }, { t: "Continue with", say: "Then continue" }],
    },
  ],
  "onboard-company": [
    {
      title: "Open Settings",
      text: "Use the gear at the top right. On a phone, open Settings from More. The Company tab holds your business details.",
      go: "/dashboard/settings",
      click: [{ t: "Company" }],
      marks: [{ css: "header a[aria-label=Settings]", say: "Open Settings", on: "desktop" }, { f: "Business name", say: "Your business name" }, { f: "ABN", say: "Your ABN" }],
    },
    {
      title: "Add the contact and save",
      text: "The safety contact email is where WHS notices go. Check your details appear on audit packs, then save.",
      marks: [{ f: "Safety contact email", say: "Who WHS notices go to" }, { t: "Save changes", say: "Press Save changes" }],
    },
    {
      title: "Check your plan and card",
      text: "Billing shows your plan, your invoices and, further down, the card on file. You can move up or down a plan at any time.",
      click: [{ t: "Billing" }],
      marks: [{ h: "Current plan", say: "Your plan" }, { h: "Change plan", say: "Move up or down" }],
    },
  ],
  "onboard-team": [
    {
      title: "Open Users",
      text: "Settings, then Users. This lists everyone who can sign in, with their role and whether they have signed in yet.",
      go: "/dashboard/settings",
      marks: [{ css: "table", say: "Everyone who can sign in" }, { t: "Add user", say: "Press Add user" }],
    },
    {
      title: "Add someone",
      text: "Give their name and email, then choose a role. Owners and Admins have full access, and Inspectors get a free, read-only account.",
      click: [{ t: "Add user" }],
      fill: [{ f: "Full name", v: "Jordan Lee" }, { f: "Email", v: "jordan@northgate.example" }],
      marks: [{ f: "Full name", say: "Their name" }, { f: "Email", say: "Their work email" }, { f: "Role", say: "What they can do" }],
    },
    {
      title: "Send the invite",
      text: "They appear in the list as Invited until they sign in. Assign them to projects afterwards from each project's Team tab.",
      marks: [{ t: "Send invite", say: "Press Send invite" }],
    },
  ],
  "onboard-import": [
    {
      title: "Open Import data",
      text: "Settings, then Import data. Only Owners and Admins see it. Drop in the exports from your old system and WHSCOMPLY sorts them for you.",
      go: "/dashboard/settings",
      click: [{ t: "Import data" }],
      marks: [{ h: "1. Spreadsheets", say: "Drop CSV or Excel files here" }],
    },
    {
      title: "Start from a template",
      text: "Your files do not need to match a layout. If you are starting from nothing, download a template for the kind of record you want to add.",
      marks: [{ t: "Workers and tickets", say: "Template for workers" }, { t: "Projects", say: "Template for projects" }],
    },
    {
      title: "Add certificates and files",
      text: "Drop a batch of PDFs and photos. WHSCOMPLY reads each file name to guess who it belongs to, and you confirm each one before it is saved.",
      marks: [{ h: "2. Certificates and files", say: "Drop certificates here" }],
    },
  ],
  "onboard-project": [
    {
      title: "Open Projects",
      text: "Only Owners and Admins can create projects. Go to Projects and press New project.",
      go: "/dashboard/projects",
      marks: [menu("Projects"), { t: "New project", say: "Press New project" }],
    },
    {
      title: "Name it and search the address",
      text: "Give the job a name, then start typing the street address. Matches appear as you type.",
      go: "/dashboard/projects/new",
      fill: [{ f: "Project name", v: "Macquarie Street Townhouses" }, { f: "Street address", v: "1 Macquarie Street Sydney", wait: 3000 }],
      marks: [{ f: "Project name", say: "Name the job" }, { f: "Street address", say: "Start typing the address" }, { css: "[role=listbox][aria-label=Addresses]", say: "Pick yours from the list" }],
    },
    {
      title: "Pick the address",
      text: "Suburb, state and postcode fill in for you. Check them, then choose the project type.",
      click: [{ css: "[role=option]" }],
      marks: [{ f: "Suburb", say: "Filled in for you" }, { f: "Project type", say: "Choose the type of job" }],
    },
    {
      title: "Carry on to the next step",
      text: "There are seven short steps. Only the fields marked required must be filled in, and you can come back to the rest from the project page. Press Next at the bottom of each step.",
      click: [{ t: "Choose the type" }, { t: "New house" }],
      marks: [{ css: "ul[aria-label=Steps], ol[aria-label=Steps]", say: "Seven short steps" }, { f: "Project type", say: "Type chosen" }],
    },
    {
      title: "Say who it is for",
      text: "Enter the client. The site manager starts as you. Change it if someone else is running the job.",
      click: [{ t: "Next" }],
      fill: [{ f: "Client", v: "Lakeview Family Trust" }],
      marks: [{ f: "Client", say: "Who the job is for" }, { f: "Site manager", say: "Who runs the site" }],
    },
    {
      title: "Review and create",
      text: "Keep pressing Next through programme, approvals, site and emergency details, and safety. Then check the summary and create the project.",
      click: [{ t: "Next" }, { t: "Next" }, { t: "Next" }, { t: "Next" }, { t: "Review" }],
      marks: [{ t: "Create project", say: "Press Create project" }],
    },
  ],
  "onboard-project-team": [
    {
      title: "Open the project's Team tab",
      text: "Open any project from Projects, then choose the Team tab.",
      go: "/dashboard/projects/p-marsh",
      marks: [menu("Projects"), { t: "Team", say: "Open the Team tab" }],
    },
    {
      title: "Assign your own people",
      text: "Pick someone from your team to assign them to this project. They then see it in their own list.",
      click: [{ t: "Team" }],
      marks: [{ h: "Staff", say: "Your own people on this job" }, { t: "Assign a staff member", say: "Pick someone from your team" }],
    },
    {
      title: "Invite someone who is not there yet",
      text: "Use Invite new staff to add a person to your team and this project in one go.",
      marks: [{ t: "Invite new staff", say: "Press Invite new staff" }],
    },
  ],
  "onboard-invite-sub": [
    {
      title: "Find Subcontractors on the project",
      text: "On the project's Team tab, the Subcontractors panel lists the businesses on the job. Press Invite subcontractor.",
      go: "/dashboard/projects/p-marsh",
      click: [{ t: "Team" }],
      marks: [{ h: "Subcontractors", say: "Businesses on this job" }, { t: "Invite subcontractor", say: "Press Invite subcontractor" }],
    },
    {
      title: "Choose or add the business",
      text: "Pick a business you already have, or add a new one with its name and email.",
      click: [{ t: "Invite subcontractor" }],
      marks: [{ f: "From your list", say: "Pick one you already have" }, { f: "Business name", say: "Or add a new one" }, { f: "Email", say: "The email they sign up with" }],
    },
    {
      title: "Invite them",
      text: "The project is added to their portal. If they have no account yet, they create one first and the project is added when they do.",
      fill: [{ f: "Business name", v: "Coastal Electrical" }, { f: "Email", v: "office@coastalelectrical.example" }],
      marks: [{ t: "Invite to project", say: "Press Invite to project" }],
    },
    {
      title: "Send them the link",
      text: "Copy the invite link and send it by email or text. They sign in or sign up with it and the project appears in their portal.",
      click: [{ t: "Invite to project" }],
      marks: [{ t: "Copy invite link", say: "Copy their link" }],
    },
  ],
  swms: create({
    path: "/dashboard/swms", nav: "SWMS", button: "New SWMS",
    fieldsTitle: "Describe the work", fieldsText: "Type what the job is in your own words. AI fill drafts the rest, or fill it in yourself.",
    fields: [{ f: "Describe the work", say: "Say what the job is" }, { t: "AI fill", say: "Let AI draft it" }, { f: "Title", say: "Check the title" }],
    save: "Create SWMS", saveTitle: "Add the steps and create it", saveText: "Add each task, its hazard and its controls. Then create it and have the crew sign.",
  }),
  incidents: create({
    path: "/dashboard/incidents", nav: "Incidents", button: "Report incident",
    fieldsTitle: "Say what happened", fieldsText: "Talk or type what happened. You can also photograph handwritten notes.",
    fields: [{ f: "What happened", say: "Describe it" }, { t: "AI fill", say: "Fill the form from your words" }, { t: "Scan notes", say: "Or photograph your notes" }],
    save: "Report incident", saveTitle: "Choose the type and report", saveText: "Pick what kind of incident it was, check the details, then report it.",
  }),
  permits: create({
    path: "/dashboard/permits", nav: "Permits", button: "Request permit",
    fieldsTitle: "Say what the work is", fieldsText: "Pick the type of permit, describe the work and choose the project.",
    fields: [{ f: "Type of permit", say: "Pick the permit type" }, { f: "Work to be done", say: "Describe the work" }, { f: "Project", say: "Choose the site" }],
    save: "Request permit", saveText: "Set the times it is valid for, attach photos if it helps, then request it.",
  }),
  "toolbox-talks": [
    { title: "Start a talk", text: "Go to Toolbox talks, then press Start toolbox talk now.", go: "/dashboard/toolbox", marks: [menu("Toolbox talks"), { t: "Start toolbox talk now", say: "Start now" }, { t: "Schedule for later", say: "Or book it ahead" }] },
    { title: "Set the topic", text: "Give it a topic, project and presenter. AI fill can write the key points.", click: [{ t: "Start toolbox talk now" }], marks: [{ f: "Topic", say: "Type the topic" }, { f: "Project", say: "Choose the site" }, { t: "AI fill", say: "Write the points for me" }] },
    { title: "Begin", text: "Start the talk, then collect attendance from the crew.", marks: [{ t: "Start toolbox talk", say: "Press Start toolbox talk" }] },
  ],
  "workers-tickets": [
    { title: "Open Personnel", text: "Go to Personnel. On a phone, open Personnel from More.", go: "/dashboard/people", marks: [menu("Personnel"), { t: "Invite a worker", say: "Add someone" }] },
    { title: "Choose whose workers", text: "Everyone, your own, or your subcontractors'. Under Subcontractors you can pick one company.", click: [{ t: "Subcontractors (" }], marks: [{ t: "Our workers", say: "Your own people" }, { t: "Subcontractors (", say: "Their crews" }, { css: '[aria-label="Subcontractor"]', say: "Pick one company" }] },
    { title: "Invite a worker", text: "Put in their mobile or email and who they work for. They add their own name, role and cards.", go: "/dashboard/people/new", marks: [{ f: "Mobile", say: "Their mobile" }, { f: "Email", say: "Or their email" }, { f: "Employer", say: "Direct or subcontractor" }, { t: "Create invite", say: "Make the link" }] },
  ],
  reports: [
    { title: "Open Reports", text: "Compliance, incidents and hours in one place.", go: "/dashboard/reports", marks: [menu("Reports"), { h: "Compliance", say: "See where you stand" }] },
    { title: "Send it on", text: "Export the numbers, or have the weekly summary written for you.", go: "/dashboard/reports", marks: [{ t: "Export (CSV)", say: "Download the numbers" }, { t: "Write the summary", say: "Weekly summary for your client" }] },
  ],
  "notices-photos": [
    { title: "Post a notice", text: "Go to Site notices, then press Post notice.", go: "/dashboard/notices", marks: [menu("Site notices"), { t: "Post notice", say: "Press Post notice" }] },
    { title: "Write it", text: "A title, who it applies to, how important it is, and the message.", click: [{ t: "Post notice" }], marks: [{ f: "Title", say: "Short title" }, { f: "Applies to", say: "Who sees it" }, { f: "Message", say: "The message" }] },
    { title: "Take a photo", text: "Photos has its own screen. Take one or pick from your library.", go: "/dashboard/photos", marks: [menu("Photos"), { t: "Take photo", say: "Use the camera" }, { t: "From library", say: "Or choose existing ones" }] },
  ],
  inspections: [
    { title: "Start an inspection", text: "Go to Inspections and press Start inspection.", go: "/dashboard/inspections", marks: [menu("Inspections"), { t: "Start inspection", say: "Run a checklist now" }, { t: "Build a checklist with AI", say: "Or make your own list" }] },
    { title: "Pick the checklist", text: "Choose the site, the checklist and who is inspecting.", click: [{ t: "Start inspection" }], marks: [{ f: "Project", say: "Choose the site" }, { f: "Checklist", say: "Choose the checklist" }, { f: "Inspector", say: "Who is checking" }] },
    { title: "Start", text: "Start it, then mark each item as you walk the site.", marks: [{ t: "Start inspection", say: "Press Start inspection" }] },
  ],
  "risk-register": create({
    path: "/dashboard/risks", nav: "Risk register", button: "Add risk",
    fieldsTitle: "Name the hazard", fieldsText: "Type the hazard. AI fill suggests the ratings and controls.",
    fields: [{ f: "Hazard", say: "Type the hazard" }, { t: "AI fill", say: "Suggest ratings and controls" }, { f: "Project", say: "Choose the site" }],
    save: "Add risk", saveTitle: "Rate it and add", saveText: "Set likelihood and consequence before and after your controls, then add it.",
  }),
  actions: create({
    path: "/dashboard/actions", nav: "Actions", button: "New action",
    fieldsTitle: "Say what needs doing", fieldsText: "The fix, who owns it and when it is due.",
    fields: [{ f: "Action", say: "What needs doing" }, { f: "Owner", say: "Who does it" }, { f: "Due", say: "By when" }],
    save: "Add action", saveText: "Add it. Mark it done from the list when the work is finished, with a photo if you like.",
  }),
  "site-diary": create({
    path: "/dashboard/diary", nav: "Site diary", button: "New entry",
    fieldsTitle: "Record the day", fieldsText: "Project, date, weather and what happened.",
    fields: [{ f: "Project", say: "Choose the site" }, { f: "Weather", say: "Pick the weather" }, { f: "Summary of the day", say: "The day in a line" }],
    save: "Save entry", saveText: "Add delays, safety notes and photos, then save.",
  }),
  defects: create({
    path: "/dashboard/defects", nav: "Defects", button: "Log defect",
    fieldsTitle: "Describe the defect", fieldsText: "Say what is wrong. AI fill works out the title, location and priority.",
    fields: [{ f: "Describe the defect", say: "Say what is wrong" }, { t: "AI fill", say: "Fill in the rest" }, { f: "Title", say: "Check the title" }],
    save: "Log defect", saveText: "Assign it, add a due date and a photo, then log it.",
  }),
  "drawings-rfis-programme": [
    { title: "Add a drawing", text: "In Drawings press Add drawing, then upload the sheet.", go: "/dashboard/drawings", marks: [menu("Drawings"), { t: "Add drawing", say: "Add a drawing or revision" }] },
    { title: "Raise a question", text: "In RFIs press Raise RFI and say who needs to answer.", go: "/dashboard/rfis", marks: [menu("RFIs"), { t: "Raise RFI", say: "Ask the question" }] },
    { title: "Plan the work", text: "In Programme press Add task with a start and finish date.", go: "/dashboard/programme", marks: [menu("Programme"), { t: "Add task", say: "Add a task" }] },
  ],
  plant: [
    { title: "Onboard plant", text: "Go to Plant onboarding and press Onboard plant.", go: "/dashboard/plant/onboarding", marks: [menu("Plant onboarding"), { t: "Onboard plant", say: "Press Onboard plant" }] },
    { title: "Describe the machine", text: "Its name, type and serial number, with a photo.", click: [{ t: "Onboard plant" }], marks: [{ f: "Name or plant number", say: "Name or number" }, { f: "Type of plant", say: "What it is" }, { f: "Serial or ID", say: "Serial number" }] },
    { title: "Say where it goes", text: "Choose the owner, site and operator. Add service records and documents below.", marks: [{ f: "Owner", say: "Who owns it" }, { f: "Site", say: "Which site" }, { f: "Who will operate it", say: "Who runs it" }] },
  ],
  chemicals: [
    { title: "Add a chemical", text: "Go to the chemical register and press Add chemical.", go: "/dashboard/chemicals", marks: [menu("Chemical register"), { t: "Add chemical", say: "Press Add chemical" }] },
    { title: "Start with the SDS", text: "Read the safety data sheet and the details are filled in for you.", click: [{ t: "Add chemical" }], marks: [{ t: "Read an SDS", say: "Fill the form from the SDS" }, { t: "Attach the SDS", say: "Or just attach it" }] },
    { title: "Check and send", text: "Check the product, site and quantity, then put it forward for approval.", marks: [{ t: "Put forward for approval", say: "Send for approval" }] },
  ],
  emergency: create({
    path: "/dashboard/emergency", nav: "Emergency", button: "Record drill or check",
    fieldsTitle: "What was checked", fieldsText: "A drill or an equipment check, on which site and when.",
    fields: [{ f: "Type", say: "Drill or check" }, { f: "Project", say: "Choose the site" }, { f: "Date held", say: "When" }],
    save: "Save record", saveText: "Note who ran it and what was found, then save.",
  }),
  subcontractors: create({
    path: "/dashboard/subcontractors", nav: "Subcontractors", button: "Add subcontractor",
    fieldsTitle: "Enter the business", fieldsText: "Their name, trade and the email they will sign up with.",
    fields: [{ f: "Business name", say: "Business name" }, { f: "Trade", say: "Trade" }, { f: "Email", say: "Their sign-up email" }],
    save: "Add subcontractor", saveTitle: "Tick the projects and add", saveText: "Choose which projects to invite them to. They upload their own insurances.",
  }),
  visitors: [
    { title: "Open site access", text: "Visitors are signed in on a project. Open it, then the Site access tab.", go: "/dashboard/projects/p-marsh", marks: [menu("Projects"), { t: "Site access", say: "Open Site access" }] },
    { title: "Sign in a visitor", text: "Press Sign in visitor.", click: [{ t: "Site access" }], marks: [{ t: "Sign in visitor", say: "Press Sign in visitor" }] },
    { title: "Enter the visitor", text: "Who they are and why they are here. Sign them out from the same list when they leave.", click: [{ t: "Sign in visitor" }], marks: [{ f: "Full name", say: "Their name" }, { f: "Purpose of visit", say: "Why they are here" }, { f: "Host on site", say: "Who they are seeing" }] },
  ],
  inductions: [
    { title: "Open site access", text: "Open the project, then the Site access tab.", go: "/dashboard/projects/p-marsh", marks: [menu("Projects"), { t: "Site access", say: "Open Site access" }] },
    { title: "Induct new workers", text: "Workers waiting to be allowed on site are listed first.", click: [{ t: "Site access" }], marks: [{ t: "Review and induct", say: "Check and induct them" }] },
    { title: "Sign on and off", text: "Keep the list of who is on site current.", marks: [{ t: "Sign on", say: "Sign someone on" }] },
  ],
  "documents-audit": [
    { title: "Add a document", text: "Policies, procedures and plans live in Documents.", go: "/dashboard/documents", marks: [menu("Documents"), { t: "Add document", say: "Press Add document" }] },
    { title: "Get the audit pack", text: "The audit log records every change. Export it when someone asks.", go: "/dashboard/audit", marks: [menu("Audit log"), { t: "Audit pack", say: "Build the pack" }, { t: "Log (CSV)", say: "Or download the log" }] },
  ],
  "projects-switcher": [
    { title: "Open the project list", text: "The button at the top left shows which project you are looking at.", go: "/dashboard", marks: [{ css: "header button", say: "Press here" }] },
    { title: "Pick one", text: "Everything on screen narrows to that project. All projects shows the whole business.", click: [{ css: "header button" }], marks: [{ css: "[role=listbox]", say: "Choose a project" }] },
  ],
  search: [
    { title: "Search from anywhere", text: "Find a SWMS, person, incident or screen by name.", go: "/dashboard", marks: [{ css: "header [role=combobox]", say: "Type here" }], phone: { go: "/dashboard/more", marks: [{ f: "Search", say: "Type here" }] } },
  ],
  notifications: [
    { title: "Check the bell", text: "The number is how many things need attention.", go: "/dashboard", marks: [{ css: "header button[aria-label^=Notifications]", say: "Press the bell" }] },
    { title: "Open an item", text: "Each one takes you to the screen where you can fix it.", click: [{ css: "header button[aria-label^=Notifications]" }], marks: [] },
  ],
  settings: [
    { title: "Company details", text: "Settings holds your business details, who can sign in, your plan and how the app looks. Company has your name, ABN and safety contact.", go: "/dashboard/settings", click: [{ t: "Company" }], marks: [{ css: "header a[aria-label=Settings]", say: "Open Settings", on: "desktop" }, { f: "Business name", say: "Your details", on: "phone" }, { t: "Save changes", say: "Save when done" }] },
    { title: "Your users", text: "Add people and choose their role. Only Owners and Admins can add users or create projects.", click: [{ t: "Users" }], marks: [{ t: "Add user", say: "Add someone" }, { css: "table", say: "Everyone who can sign in" }] },
    { title: "The other sections", text: "Usage, Billing, Notifications, Import data, App and display and Account are along the top.", marks: [{ css: "[role=tablist][aria-label='Settings sections']", say: "Choose a section" }] },
  ],
  assistance: [
    { title: "Open Assistance", text: "Ask a question, or tell it what to get done.", go: "/dashboard/assistant", marks: [{ t: "What needs my attention?", say: "Try a ready-made request" }, { f: "Ask or instruct the assistant", say: "Or type your own" }] },
    { title: "Choose how it works", text: "Autonomous mode makes changes straight away. Switch it off to approve each one first.", marks: [{ t: "Autonomous mode", say: "Switch on or off" }] },
  ],
  "getting-around": [
    { title: "Find your way", text: "Every screen is in the menu on the left. On a phone, use the bar at the bottom.", go: "/dashboard", marks: [{ css: "aside nav", say: "All the screens", on: "desktop" }, { css: "nav[aria-label=Main]", say: "The main tabs", on: "phone" }] },
    { title: "The top bar", text: "Switch project, search, see what needs attention and get help. Your initials, at the far right, open your account.", marks: [{ css: "header button", say: "Project" }, { css: "header button[aria-label^=Notifications]", say: "Attention" }, { css: "header a[aria-label=Help]", say: "Help", on: "desktop" }, { css: "header button[aria-label^='Account menu']", say: "Your account" }] },
    { title: "Assistance and hiding the menu", text: "On a computer, Assistance is at the foot of the menu, beside the button that hides it. On a phone, open More.", marks: [{ css: "aside a[href='/dashboard/assistant']", say: "Open Assistance", on: "desktop" }, { css: "aside button[aria-label='Collapse navigation']", say: "Hide the menu", on: "desktop" }, { t: "More", say: "Assistance and the rest are under More", on: "phone" }] },
    { title: "Your account menu", text: "Settings, Help and Sign out are here, with your name and business. The demo workspace also has Reset demo.", click: [{ css: "header button[aria-label^='Account menu']" }], marks: [{ css: "[role=menu]", say: "Settings, Help, Sign out" }] },
  ],
};
