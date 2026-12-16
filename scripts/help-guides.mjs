/**
 * What each visual walkthrough in Help shows. A step is one screenshot:
 *   go     open this page first (otherwise the screen carries on from the step before)
 *   click  buttons to press before the picture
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
  "workers-tickets": create({
    path: "/dashboard/people", nav: "Workers and tickets", button: "Add worker",
    fieldsTitle: "Enter the worker", fieldsText: "Name, trade and who employs them.",
    fields: [{ f: "Full name", say: "Their name" }, { f: "Role or trade", say: "Their trade" }, { f: "Employer", say: "Direct or subcontractor" }],
    save: "Add worker", saveTitle: "Tick their sites and add", saveText: "Choose the projects they work on. Open the worker afterwards to add their tickets and licences.",
  }),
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
    { title: "Onboard plant", text: "Go to Plant register and press Onboard plant.", go: "/dashboard/plant", marks: [menu("Plant register"), { t: "Onboard plant", say: "Press Onboard plant" }] },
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
    { title: "Company details", text: "Settings holds your business details and appearance.", go: "/dashboard/settings", marks: [{ css: "header a[aria-label=Settings]", say: "Open Settings", on: "desktop" }, { f: "Business name", say: "Your details", on: "phone" }, { t: "Save changes", say: "Save when done" }] },
    { title: "Your team", text: "Invite people and choose their role. Only Owners and Admins can create projects.", click: [{ t: "Team" }], marks: [{ h: "People with access", say: "Change roles here" }, { h: "Invite someone", say: "Invite a new person" }] },
  ],
  assistance: [
    { title: "Open Assistance", text: "Ask a question, or tell it what to get done.", go: "/dashboard/assistant", marks: [{ t: "What needs my attention?", say: "Try a ready-made request" }, { f: "Ask or instruct the assistant", say: "Or type your own" }] },
    { title: "Choose how it works", text: "Autonomous mode makes changes straight away. Switch it off to approve each one first.", marks: [{ t: "Autonomous mode", say: "Switch on or off" }] },
  ],
  "getting-around": [
    { title: "Find your way", text: "Every screen is in the menu on the left. On a phone, use the bar at the bottom.", go: "/dashboard", marks: [{ css: "aside nav", say: "All the screens", on: "desktop" }, { css: "nav[aria-label=Main]", say: "The main tabs", on: "phone" }] },
    { title: "Top bar", text: "Switch project, search, see what needs attention and get help.", marks: [{ css: "header button", say: "Project" }, { css: "header button[aria-label^=Notifications]", say: "Attention" }, { css: "header a[aria-label=Help]", say: "Help", on: "desktop" }] },
  ],
};
