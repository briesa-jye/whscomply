import type { IconName } from "@/components/Icons";

export type HelpArticle = {
  id: string;
  title: string;
  category: HelpCategory;
  icon: IconName;
  summary: string;
  /** Markdown subset: ## headings, - lists, 1. steps, **bold**. */
  body: string;
  /** Where in WHSCOMPLY to go to do this. */
  open?: { href: string; label: string };
};

export const HELP_CATEGORIES = [
  "Onboarding",
  "Getting started",
  "Site safety",
  "Site management",
  "Plant and materials",
  "People",
  "Assistance and AI",
  "Business and settings",
] as const;
export type HelpCategory = (typeof HELP_CATEGORIES)[number];

export const HELP: HelpArticle[] = [
  /* ---------- onboarding: the order a new business does things in ---------- */
  {
    id: "onboarding",
    title: "Onboarding: your first day",
    category: "Onboarding",
    icon: "check",
    summary: "The order to set a new business up in, from signing up to your first crew on site.",
    open: { href: "/dashboard/help", label: "See the step-by-step guides" },
    body: `## The order that works
1. **Create your account.** Sign up as a builder, choose a plan and start your 14 days free.
2. **Set up your business.** Add your name, ABN and safety contact in Settings.
3. **Add your team.** Invite the people who run projects and give each a role.
4. **Bring your data across.** If you used other software, import your projects, workers, subcontractors and plant from a spreadsheet.
5. **Add your workers.** Each worker has their own tickets and licences, with expiry dates.
6. **Add your subcontractors.** Add each business once. They keep their own insurances and licences up to date.
7. **Start your first project.** Create it, then fill in the rest from the project page when you have time.
8. **Assign your staff.** Put your own people on the project.
9. **Invite your subcontractors.** Each one gets the project in their own portal.
10. **Get workers on site.** Approve inductions and sign people on and off.

## Do it in any order
Steps 3 to 6 do not depend on each other. You do need your business set up before you start a project, and a project before you assign anyone to it. Assistance can also do much of this for you: ask it to add a worker or set up a project and it will do the work and show you what it did.

## If you only have ten minutes
Create the project, add the first few workers, and invite one subcontractor. That is enough to run a real induction and sign-on on the next job.

## Who can do what
Only **Owners and Admins** can create projects, assign staff to them and import data. **Inspectors** get a free, read-only account.`,
  },
  {
    id: "onboard-signup",
    title: "Create your account",
    category: "Onboarding",
    icon: "user",
    summary: "Sign up as a builder and set up your company. Free for 14 days.",
    open: { href: "/signup", label: "Open sign up" },
    body: `## Sign up
Go to the sign-up page and choose **I'm a builder**. Enter your name, company name, work email, the company ABN and a password of at least ten characters with a number (typed twice), then press **Create account**. Open the link we email you, in the same browser, then press **Create company**.

Then pick a plan and add a card on Stripe's page. Nothing is charged for 14 days, and if you cancel before then you pay nothing.

## Plans
Plans go by **active workers** and **active subcontractors**. Active means on a live project, so finishing a job frees the room again.
- **Sole Trader** covers up to 3 active workers and 10 active subcontractors.
- **Small** covers up to 10 active workers and 15 active subcontractors.
- **Medium** covers 11 to 30 active workers and up to 50 active subcontractors.
- **Enterprise** is for 31 or more active workers. Use the enquiry form and we will get in touch.

Every plan has unlimited projects, and every plan starts with 14 days free.

## Later
You can change plan at any time in **Settings, Billing**. WHSCOMPLY will not let you move to a plan that is smaller than your current crew, and tells you why.

## If you are a subcontractor
Subcontractor accounts are not switched on yet. **I'm a subcontractor** on the sign-up page opens a demo.`,
  },
  {
    id: "onboard-company",
    title: "Set up your business",
    category: "Onboarding",
    icon: "building",
    summary: "Add your business name, ABN and safety contact, and check your plan and card.",
    open: { href: "/dashboard/settings", label: "Open Settings" },
    body: `## Your details
Open **Settings** from the gear at the top right (on a phone, from **More**). On the **Company** tab, check your business name and ABN, add a phone number, and add a **safety contact email**. Your name and ABN appear on audit packs and reports, and the safety contact is where WHS notices are sent. Press **Save changes**.

## Appearance
Light or dark is under **App and display**. See "Dark mode".

## Your plan and card
The **Billing** tab shows your current plan, the plans you can move to, your invoices and the card on file. Moving to a smaller plan is blocked if you have more active workers or subcontractors than that plan allows.

## Next
Add your team.`,
  },
  {
    id: "onboard-team",
    title: "Add your team",
    category: "Onboarding",
    icon: "users",
    summary: "Invite the people who run your projects and give each one the right role.",
    open: { href: "/dashboard/settings", label: "Open Settings" },
    body: `## Open Users
Go to **Settings, Users**. It lists everyone who can sign in, with their role, email and whether they are active or still invited. Use the search box to find someone.

## Add someone
Press **Add user**, enter their full name and email, choose a role and press **Send invite**. They show as **Invited** until they sign in. Only Owners and Admins can add or change users.

## The roles
- **Owner** and **Admin** have full access. Only they can create projects, assign staff to projects and import data.
- **Site manager** runs projects day to day.
- **Worker** is for people who work on site.
- **Inspector** is a free, read-only account, for example for a client or a consultant.

## Change or remove someone
Press the pencil beside a name to change their name, email or role, or to remove them. The Owner's role cannot be changed.

## Next
Assign each person to the projects they work on, from the project's **Team** tab. You will do that once the project exists.`,
  },
  {
    id: "onboard-import",
    title: "Bring your data across",
    category: "Onboarding",
    icon: "download",
    summary: "Moving from other software? Drop your exports in and WHSCOMPLY sorts them into projects, workers, subcontractors and plant.",
    open: { href: "/dashboard/settings", label: "Open Settings" },
    body: `## Where it is
**Settings, Import data**. Only Owners and Admins see it.

## Spreadsheets
Drop in one or several CSV or Excel files. WHSCOMPLY works out whether each one holds projects, subcontractors, workers and tickets, or plant, matches your column names to its fields, and shows a preview before anything is saved. Each row is marked **new**, **update** or **skip**. You can fix a column mapping if it guessed wrong.

## Starting from nothing
Download a template for the kind of record you want to add and fill it in.

## Certificates and files
Drop a batch of PDFs and photos, for example "Apex Scaffolding public liability 30-06-2027.pdf". WHSCOMPLY guesses who each file belongs to, what it is and when it expires from the file name. You confirm each one. A worker's certificate is added to the matching ticket and keeps the number you already have.

## Good to know
- Projects come first, then subcontractors, then workers, then plant, so rows can refer to each other.
- If an import would take you over your plan's limit of active workers or subcontractors, the extra rows are skipped and you are told which.
- It has only been tested on made-up files so far. Check the preview carefully with your first real export.`,
  },
  {
    id: "onboard-requirements",
    title: "Ask for more at onboarding",
    category: "Onboarding",
    icon: "check",
    summary: "Add your own requirements for subcontractors, workers and plant, such as an accreditation on the projects that need one.",
    open: { href: "/dashboard/settings?tab=requirements", label: "Open requirements" },
    body: `## Where it is
**Settings, Requirements**. Only Owners and Admins see it.

## What it does
The standard rules always apply: the white card, each plant type's registrations, the contractor's insurance. Here you add what your business asks for on top. Each requirement is a ticket, licence, document or accreditation, and it is **mandatory with its file**.

## Setting one up
Press **Add requirement**. Choose who it is asked of (subcontractors, workers or plant), name it, say whether it has an expiry date, and choose the projects it applies to. Leave every project unticked to ask for it everywhere. Before you save, WHSCOMPLY tells you how many people or items already on file do not meet it.

## What changes
- **Subcontractors** cannot be approved, or approved for a site, until the document is on file and current. Anyone already approved stays approved.
- **Workers** cannot be approved or signed on to an affected project until they hold it.
- **Plant** is asked for the document when it is onboarded, and it is checked when you approve it. Plant that is already approved keeps working.

## Good to know
- A requirement is matched by name against what is on file, ignoring capital letters and spacing. Use the name the person will use when they upload it.
- Removing a requirement does not delete anything already supplied.`,
  },
  {
    id: "onboard-project",
    title: "Start your first project",
    category: "Onboarding",
    icon: "building",
    summary: "Create a project in seven short steps. Only a few fields are required.",
    open: { href: "/dashboard/projects/new", label: "Start a new project" },
    body: `## Start
Only **Owners and Admins** can create projects. Go to **Projects** and press **New project**.

## 1. Project
Name the job and start typing the street address. Pick yours from the list and the suburb, state and postcode fill in. Choose the **project type**. Name, address, suburb, postcode and type are required.

## 2. Client and team
Enter the **client**. The **site manager** starts as you, so change it if someone else runs the job. You can add the client's contact, the supervisor and other contacts.

## 3 to 6. The rest
**Programme** has the dates, **Approvals and insurance** the permits and cover, **Site and emergency** the site details and emergency plan, and **Safety and environment** the main hazards. None of these is required. Fill in what you know and skip the rest. You can come back from the project page.

## 7. Review
Check the summary, use **Edit** beside anything to change it, and press **Create project**.

## Next
Assign your staff and invite your subcontractors to the project.`,
  },
  {
    id: "onboard-project-team",
    title: "Assign staff to the project",
    category: "Onboarding",
    icon: "users",
    summary: "Put your own people on a project, or invite a new person to your team and the project together.",
    open: { href: "/dashboard/projects", label: "Open Projects" },
    body: `## Open the Team tab
Open the project, then choose its **Team** tab.

## Assign someone from your team
In the **Staff** panel, use **Assign someone from your team** to pick a person. They then see the project in their own list. Only Owners and Admins can change who is assigned.

## Invite someone who is not on your team yet
Press **Invite new staff**, enter their name, email and role, and press **Invite and assign**. This adds them to your team and to this project in one go.

## Remove someone
Remove a person from the Staff panel to take them off the project. They stay on your team.`,
  },
  {
    id: "onboard-invite-sub",
    title: "Invite subcontractors to the project",
    category: "Onboarding",
    icon: "store",
    summary: "Invite a business to a project. It shows up in their own portal, and they sign in or sign up from your link.",
    open: { href: "/dashboard/projects", label: "Open Projects" },
    body: `## Open the Team tab
Open the project, choose **Team**, and find the **Subcontractors** panel.

## Invite a business
Press **Invite subcontractor**. Pick one from **your list**, or choose **A new subcontractor** and enter the business name and email, with a contact person and trade if you have them. Press **Invite to project**.

## Send the link
The invite appears as pending with a **Copy invite link** button. Send the link by email or text. This demo does not send email for you.

## What the subcontractor sees
- **Already has an account:** they sign in with the link and the project is added to their portal.
- **No account yet:** they create a free one first, and the project is added when they finish.

They then see the project, sign on, upload their own insurances and licences, and sign the SWMS they are asked to. You see their documents on the **Subcontractors** page.

## Limits
Your plan caps the number of **active subcontractors**: those on a live project, or with a pending invite to one. If you are at the cap, the invite tells you.`,
  },
  /* ---------- getting started ---------- */
  {
    id: "dark-mode",
    title: "Dark mode",
    category: "Business and settings",
    icon: "settings",
    summary: "Switch the dashboard, the subcontractor portal and worker pages between light and dark.",
    open: { href: "/dashboard/settings", label: "Open Settings" },
    body: `## Switching
Go to **Settings, App and display, Appearance** and choose **Light**, **Dark** or **System**. System follows your device's own light or dark setting. Subcontractors find the same choice in their portal **Settings**, and on a worker profile there is a sun or moon button at the top right.

## What it covers
The dashboard, the subcontractor portal and the worker pages. The public website, the sign-in and sign-up pages stay light.

## Good to know
- The choice is saved on the device you are using, not on your account, so set it on each device.
- Printing and saving as PDF are always light, so reports and documents print as black on white.
- The ISO Vault writing screen keeps its own dark look in both themes.`,
  },
  {
    id: "environment-waste",
    title: "Environment and waste",
    category: "Plant and materials",
    icon: "leaf",
    summary: "Record every load of construction waste, check it went somewhere lawful, and report levy, diversion and emissions.",
    open: { href: "/dashboard/environment", label: "Open Environment and waste" },
    body: `## Switch it on
Go to **Settings, Company, Modules** and turn on Environment and waste. An Owner or Admin can do this. It stays hidden until then. On the module's own page you can also load two demo projects to look around.

## Capture a load
1. Open **Capture a load**, photograph the skip or tip docket and choose the project.
2. If the AI is connected, press **Read the docket with AI**. It fills the fields as suggestions. Check every one before you save: it never verifies anything for you.
3. Pick the material, the amount and unit, the carrier, the facility and the ticket number. A volume or bin count is turned into tonnes with an indicative density and shows as **estimated** until you enter a weighbridge weight.
4. Save. The load is checked straight away.

## The lawful-disposal check
Every load is checked for the paperwork, the waste class, the carrier (ABN, insurance and EPA licence where the class needs one), the receiving facility (licence on file, accepts this class, licence verified) and EPA tracking. Each result shows why and what to do next. A person verifies the load: the check never does it for you, and a load cannot be verified while a check fails.

## Class and tracking are confirmed by a person
The rules suggest a waste class and say whether tracking applies. You confirm the class and, where tracking applies, type in the reference from the EPA system. WHSCOMPLY does not submit anything to the EPA. Material that needs a chemical assessment, such as contaminated soil, needs the lab report attached.

## Levy, diversion and emissions
- **Levy** is tonnes times the rate in force on the load's date for the site's levy area. It is an estimate: the facility invoices the actual levy. If no rate is loaded for a date, the load says so and you can add the rate under **Rules and rates**.
- **Diversion** is the share of waste by weight sent for recycling or reuse, against the project's target.
- **Emissions** are an estimate for Scope 3, category 5. The factor set shipped is a placeholder until it is replaced from the published tables.

## Edits and deletes
Editing a load saves a new revision and keeps the old one. A verified load goes back to unverified. Deleted loads stay on record, marked deleted, and are left out of totals.

## Reports and ISO 14001
**Reports** has the project waste report, levy and cost summary, due-diligence report, diversion and emissions summary and an audit bundle. Print to PDF or download a CSV. ISO 14001 documents in the ISO Vault pick up a waste summary from these records.

## Things to know
- Rates, thresholds, levy areas and emission factors are data with a source, and each shows whether it has been verified. Check them against the sources before relying on them.
- This records and supports your decisions. It is not legal advice, and you remain responsible for compliance.`,
  },
  {
    id: "getting-around",
    title: "Getting around WHSCOMPLY",
    category: "Getting started",
    icon: "grid",
    summary: "The sidebar, the top bar and where everything lives.",
    open: { href: "/dashboard", label: "Open the dashboard" },
    body: `## The sidebar
The menu on the left holds every module, in groups:
- **Dashboard** at the top.
- **Project management**: projects, the programme, site diary, drawings, RFIs, defects, photos and site notices. Open a project for its own dashboard, with **Site access** (induction approvals, worker sign in and out, and visitors) and **Details** beside it.
- **Personnel**: your workers and your subcontractors' workers, the training matrix, timesheets and subcontractors.
- **Site safety**: SWMS, permits to work, the risk register, inspections, incidents, actions and emergency management.
- **Meetings**: pre-starts, toolbox talks and WHS meetings.
- **Plant and equipment**: the plant register.
- **Hazardous chemicals**: the chemical register.
- **Compliance and records**: reports, the ISO Vault, documents and the audit log.

At the foot of the menu, **Assistance** opens the assistant, and the button beside it hides the menu. Click that button to hide it and the orange tab on the left edge to bring it back.

The list scrolls if your screen is short. On a phone the sidebar is replaced by the bar along the bottom: **Home**, **Projects**, the orange camera button, **Photos** and **More**. **More** holds every other module, settings and help. See "Using WHSCOMPLY on your phone".

## The top bar
- **The project picker** switches everything to one project. See "Switching between projects".
- **Search** finds records and pages. See "Searching WHSCOMPLY".
- **The bell** lists what needs action.
- **The question mark** opens this help centre (on a phone, find Help under **More**).
- **The gear** opens Settings.
- **Your initials**, in the circle at the far right, open your account menu.

## Your account menu
Click your initials for your name, role and business, then **Settings**, **Help** and **Sign out**. In this demo workspace the menu also has **Reset demo**, which returns everything to the starting data, and **View the subcontractor portal**. The demo workspace uses sample data, and changes are saved in your browser only.`,
  },
  {
    id: "phone-app",
    title: "Using WHSCOMPLY on your phone",
    category: "Getting started",
    icon: "camera",
    summary: "The phone layout: tabs along the bottom, a camera button, and one-tap site photos.",
    open: { href: "/dashboard/photos", label: "Open Photos" },
    body: `## The layout
On a phone WHSCOMPLY works like an app. Along the bottom are **Home**, **Projects**, the orange **camera button**, **Photos** and **More**. **More** holds everything else: search, every module, Settings, Help and the light or dark choice. Pages inside a project or a record have a **Back** arrow at the top left.

## Taking a photo
1. Tap the orange camera button, then **Take a photo**. Your phone's camera opens.
2. Take the photo. It is shrunk automatically so it saves quickly.
3. Choose what it is (Progress, Hazard, Defect, Incident, Delivery, Waste docket or Other), the project and the level, and add a note if you like.
4. Tap **Save photo**, or **Save and take another** to keep shooting.

Choose **Choose from your photos** to add pictures you already took. Everything you save appears under **Photos**, with photos attached to diary entries, defects, incidents and inspections. Tap a photo to see it full size with when and where it was taken.

## Quick actions
The camera button also opens **Report an incident**, **Log a defect**, **Site diary entry** and **Start an inspection**, so the common jobs on site are two taps away. The same shortcuts are at the top of Home.

## Tips
- Add WHSCOMPLY to your home screen so it opens full screen: see **Install WHSCOMPLY on your phone**.
- Photos are kept in the browser on this device. Photos taken on one phone are not on another.`,
  },
  {
    id: "install-app",
    title: "Install WHSCOMPLY on your phone",
    category: "Getting started",
    icon: "building",
    summary: "Put it on your home screen so it opens full screen, like an app.",
    open: { href: "/dashboard/settings", label: "Open Settings" },
    body: `## What you get
WHSCOMPLY can be installed from your browser: no app store. It gets its own icon on your home screen, opens full screen without the browser bars, and keeps the pages you opened recently so it still opens on patchy site signal. Anything that needs the server, such as the Assistant, needs a connection.

## On an Android phone
Open WHSCOMPLY in Chrome. A banner offers **Install**. Tap it and confirm. If you do not see the banner, open **Settings, App and display, Install the app**, or use the browser menu and choose **Install app** or **Add to Home screen**.

## On an iPhone or iPad
Installing is done from Safari:
1. Open WHSCOMPLY in Safari.
2. Tap the **Share** button.
3. Choose **Add to Home Screen**, then **Add**.

The banner and **Settings, App and display, Install the app** show these steps too.

## Good to know
- Long-press the app icon for shortcuts: **Report an incident**, **Capture a waste load** and **Assistant**.
- Subcontractors and workers can install it the same way from their own pages.
- Light and dark mode follow your choice in Settings, including the top bar of the installed app.
- Updates arrive automatically: close and reopen the app to get the newest version.`,
  },
  {
    id: "projects-switcher",
    title: "Switching between projects",
    category: "Getting started",
    icon: "building",
    summary: "Run several projects from one account and see one at a time.",
    open: { href: "/dashboard/projects", label: "Open projects" },
    body: `## The project picker
The button at the top left of every page shows **All projects** or the project you have chosen. Open it and pick one: every page, the bell, the reports and the Assistant then show only that project.

## A project's own dashboard
Open **Projects** and choose a project. Its dashboard shows who is on site, what needs attention on that project, and how each part stands: SWMS, permits, inspections, incidents, risks, plant, chemicals, subcontractors, defects, RFIs and the programme. Choose a tile to open that module on the project. **Work in this project** sets the top bar to it. The **Details** tab holds its address, client, manager, emergency arrangements and locations, and they can be edited there. **Close project** is on the project's own page.

## Why it matters
- Lists, counts and the needs-attention list narrow to the project.
- New records start on the project you picked, so you are not asked again.
- The audit log and the audit pack cover that project only.
- Choose **All projects** to see the whole business.

## Adding a project
Only an **Owner** or **Admin** can create projects. Go to **Projects** and choose **New project**. It opens its own page and takes you through six steps and a review:
1. **Project**: name, job number, full address, council, project type, contract type and scope of work.
2. **Client and team**: the client and their contact, site manager, supervisor, safety officer, and the certifier and design team.
3. **Programme**: status, stage, start and planned completion dates, and approved working hours.
4. **Approvals and insurance**: development consent and construction certificate numbers, builder licence, the WHS management plan, and public liability, contract works and workers compensation cover with expiry dates.
5. **Site and emergency**: assembly point, nearest hospital, wardens and first aiders, Dial Before You Dig, known hazards, neighbours, and the levels and areas of the site.
6. **Safety and environment**: high-risk work, PPE, site rules, induction topics and environmental controls.

Only the basics are required to move on. On the review you see how complete the project file is and what is still missing, and you can create the project and finish the rest later.

## The project page
Open any project to see its overview: who is on site, signatures owed, open actions, the days to planned completion, a **Project file** checklist showing what is still missing, and every section of its details. Choose **Edit** on a section to change it. Each change is recorded in the audit log. Insurance that has expired or is about to is flagged.

## Closing a project
When a project is finished, choose **Close project** on its card. You see anything still open (incidents, actions, defects, permits) before you confirm. Closing signs everyone off, marks the subcontractors as finished on it, cancels invitations nobody answered and moves the project to **Archived**. Nothing is deleted: SWMS, inspections, incidents, signatures and the audit log stay. Choose **Reopen** if you need it back.`,
  },
  {
    id: "search",
    title: "Searching WHSCOMPLY",
    category: "Getting started",
    icon: "search",
    summary: "Find anything from the search bar, with the mouse or keyboard.",
    body: `## Search as you type
Click the search bar at the top of any page, or press **/** on your keyboard, and start typing. A list drops down straight away, grouped by kind: pages, projects, SWMS, risks, permits, incidents, actions, defects, inspections, plant, chemicals, RFIs, meetings, the diary, documents, drawings, notices and people.

Every word you type must match, so "scaffold alteration" narrows to the scaffold SWMS. Search covers every project, not just the one you have picked.

## Choosing a result
- Click a result to open it.
- Or use the **up** and **down** arrow keys and press **Enter**.
- Press **Escape** to clear the box, and again to close it.

When the box is empty, the list shows the main pages so you can jump straight to one. On a phone, search is at the top of the menu.`,
  },
  {
    id: "notifications",
    title: "The bell and what needs attention",
    category: "Getting started",
    icon: "bell",
    summary: "How WHSCOMPLY tells you what is overdue or about to be.",
    open: { href: "/dashboard/settings", label: "Notification settings" },
    body: `## The bell
The bell shows a count of items that need action. Open it to see each one and go straight to the record. The same list, ranked by urgency, is on the dashboard under **Needs attention**.

## What appears
- Tickets, licences and insurances that have expired or are expiring.
- Active SWMS that someone still has to sign.
- Corrective actions, defects and RFIs that are due or overdue.
- Incidents that are not closed, and those where notifiability is not assessed.
- Permits that are still open after they expired, plant out of service, service or test and tag due.
- Chemicals with no safety data sheet, emergency drills and document reviews that are due.

## Choosing what you see
Go to **Settings**, then **Notifications**. You can switch groups on or off, choose which also go by email, and set how many days of warning you want before something expires.`,
  },

  /* ---------- site safety ---------- */
  {
    id: "swms",
    title: "Writing and signing a SWMS",
    category: "Site safety",
    icon: "file",
    summary: "Draft a safe work method statement and collect signatures.",
    open: { href: "/dashboard/swms", label: "Open SWMS" },
    body: `## Create one
1. Go to **SWMS** and choose **New SWMS**.
2. Give it a title, pick the project and say whether it is high risk construction work.
3. Describe the work and choose **Draft SWMS** to have the AI write the steps, or fill in the first step yourself.
4. Create it. It starts as a **Draft**.

## Each step
A step has the task, the hazard, the controls and a risk rating before controls. Add or remove steps on the SWMS page.

## Activating and signing
- Choose **Activate** when it is ready. Only active SWMS can be signed.
- Everyone assigned to the project must sign. Open the SWMS and use **Sign** beside each name.
- Changing the steps **clears the signatures**, so the crew signs the new method.

## New versions
Choose **New version** to start a revised draft. The old version is kept as superseded, so you can show which was in force on a given day.

## AI review
On any SWMS, **AI safety review** checks for missing hazards, weak controls and gaps, with the wording to fix each one.`,
  },
  {
    id: "permits",
    title: "Permits to work",
    category: "Site safety",
    icon: "lock",
    summary: "Request, check, approve and close permits for high-risk tasks.",
    open: { href: "/dashboard/permits", label: "Open permits" },
    body: `## Request a permit
1. Go to **Permits to work** and choose **Request permit**.
2. Pick the type: hot work, confined space, excavation, work at height, electrical isolation, crane lift or demolition.
3. Say what the work is, where, who it is issued to and the dates it is valid.

Each type comes with its own safety checks.

## Checks and approval
Open the permit and tick each check as it is confirmed on site. **Approve** is only available once every check is ticked.

## Closing out
When the work is done, choose **Close out permit**. A permit that is still approved after its end date shows as **Expired, close out** and appears in your needs-attention list.`,
  },
  {
    id: "risk-register",
    title: "The risk register",
    category: "Site safety",
    icon: "alert",
    summary: "Record hazards, rate them, and keep controls under review.",
    open: { href: "/dashboard/risks", label: "Open the risk register" },
    body: `## Add a risk
Choose **Add risk**, name the hazard and rate it on the 5 by 5 matrix: likelihood times consequence, before and after controls. Use **Suggest** to have the AI propose the category, ratings and controls.

## The heat map
The grid on the left shows open and controlled risks by their rating after controls. Click a cell to filter the list to that rating, and click it again to clear.

## Keeping it current
Each risk has an owner and a **next review** date. Reviews that pass their date show as overdue. Change the status between **Open**, **Controlled** and **Closed** from the list.

## From a photo
Choose **Spot hazards in a photo**, add a picture of the work area, and the AI lists the hazards it can see. Add any of them to the register in one click.`,
  },
  {
    id: "toolbox-talks",
    title: "Toolbox talks and meetings",
    category: "Site safety",
    icon: "users",
    summary: "Start or schedule a briefing, then everyone signs.",
    open: { href: "/dashboard/toolbox", label: "Open toolbox talks" },
    body: `## Start now or schedule it
Choose **Start toolbox talk now** when a briefing happens on the spot, or **Schedule for later** to set a day and time. Each opens its own page rather than a pop-up. Pick the project, the template and who presents. Choose **Draft** to have the AI write the key points from what has happened on the project recently.

Scheduled ones appear in your needs-action list when their day and time arrive. Open it and choose **Start now**.

## Complete the form
Fill in your template: tick boxes, yes/no answers, written answers and numbers. Items marked * are required.

## Attendance and signatures
Everyone assigned to the project is on the list, and you can add anyone else from the project. Each attendee is linked to their own profile and signs by drawing their signature. Choose **Sign on this device** to hand over the screen, or **Send to their profile** so they sign from their own WHSCOMPLY profile. When you choose **Complete**, any listed person who has not signed is recorded as not attending.

## Your templates
Choose **Customise template** to decide what is recorded. Add sections and items, mark items required, add several templates and pick a default. A record keeps the template as it was when it started, so changing a template never rewrites past records.

## Other meetings
**Pre-start** holds the daily briefing before work starts. **WHS Meetings** holds WHS committee and coordination meetings. Both work the same way as toolbox talks.

## Minutes and actions
Once a meeting is completed, **Actions arising** lists what was agreed. Write the action, who owns it and when it is due, and press **Add**. It also appears under Corrective actions, and ticking it done in either place closes it in both.`,
  },
  {
    id: "inspections",
    title: "Inspections and checklists",
    category: "Site safety",
    icon: "clipboard",
    summary:
      "Run checklists, raise actions from failures and schedule routine checks.",
    open: { href: "/dashboard/inspections", label: "Open inspections" },
    body: `## Start an inspection
Choose **Start inspection** and pick a checklist: daily site walk, scaffold, plant and equipment, electrical and leads, excavation, or one you have built.

## Answering
Mark each item **Pass**, **Fail** or **N/A**. A **fail** raises a corrective action automatically and lets you add a photo and a note. When every item is answered, choose **Complete inspection**. Completed results are locked.

## Your own checklists
**Build a checklist with AI** turns a pasted checklist, or a photo or PDF of a paper form, into a checklist you can use. Edit it before saving.

## Schedules
The **Inspection schedule** card on the page sets how often each check is due, such as the daily walk or a weekly scaffold check. Overdue checks appear in your needs-attention list, and **Start now** opens one.`,
  },
  {
    id: "incidents",
    title: "Reporting and closing out an incident",
    category: "Site safety",
    icon: "shield",
    summary: "Report quickly, then follow the steps. How far it goes depends on what happened and what could have happened.",
    open: { href: "/dashboard/incidents", label: "Open incidents" },
    body: `## Report it
Choose **Report incident** for an injury, illness, damage, plant incident or dangerous incident. Choose **Report hazard or near miss** for a warning, where nothing was hurt or damaged. You can speak it, photograph handwritten notes or type it, then choose **Fill the report** and the AI fills in what it can. Pick the type of incident first, because the report asks for different things depending on what happened. Check everything before you save.

Every report needs what was done straight away, the worst it could credibly have been, who saw it, and at least one photo or file. Take the photos before the scene is cleaned up.

## Types of incident
- **Injury**: someone was hurt. You classify it as a **first aid injury** (first aid given by personnel on site), a **medical treatment injury** (the worker was treated at a medical centre and returned to work that day or the next), a **lost time injury** (the worker was off work, which may lead to a workers compensation claim), **admitted as an inpatient** (admitted to hospital for immediate treatment) or a **fatality**. The last two are notifiable, so choosing either flags the incident as notifiable straight away and the notification steps open at once.
- **Illness**: someone became unwell because of their work or an exposure, such as dermatitis, dust, noise or heat.
- **Property damage**: materials, temporary works or a structure on the project were damaged. You say what and how badly.
- **External damage**: something that is not part of the project was damaged, such as a neighbour's fence, a public road or a buried service. You say whose it was and what happened.
- **Environmental incident**: a spill, leak, dust or runoff. You say what was released and where it went.
- **Plant or equipment incident**: plant or equipment failed, malfunctioned, tipped, rolled or hit something. You pick the plant from the plant register, so the incident shows on that plant's record, and say what happened. From the incident you can take the plant out of service. If someone was hurt, report the injury as well.
- **Dangerous incident**: an event that could have killed or seriously hurt someone, such as a collapse, explosion, electric shock or something falling from height. You say which kind of event it was.

## Hazards and near misses
These have their own, shorter report: choose **Report hazard or near miss**. Nobody was hurt and nothing was damaged, so it asks what you saw, where, what was done and how bad it could have been, with at least one photo. A **near miss** is something that happened and could have hurt someone or damaged something, but did not. A **hazard** is an unsafe condition or practice noticed before anything happened. They are kept in their own register, **Hazards and near misses**, with their own graphs, and each opens on the same page as an incident and follows the same short steps. They are the reports a site wants more of.

If an incident turns out to be something else, change its type on the incident page. A first aid injury that needs a medical centre becomes a medical treatment injury.

## The steps
Every incident moves through **Reported**, **Investigating**, **Corrective actions** and **Closed**. Each step shows what has to be done before you can move on, with a link to where you do it.
- **Reported**: photos, what was done straight away, who was hurt, and the **notification** below.
- **Investigating**: the worst credible outcome, who is investigating, witness statements, the cause and the cause factors. **Help me investigate** suggests causes and actions.
- **Corrective actions**: raise at least one action, say how strong each fix is, and do them all.
- **Closed**: write a close-out note, tell the workers what happened and what changed, and check the risk register and SWMS against it. A closed incident is read-only and kept for audit.

## How far the investigation goes
It depends on what happened and what could have happened, not only on the injury.
- **Brief**: near misses, hazards and first aid injuries with a low potential. The cause and a close-out note.
- **Standard**: adds witness statements, a corrective action and a risk review.
- **Full**: a dangerous incident, a notifiable incident, a lost time injury or anything that could have been **High** or **Extreme**. Adds a named investigator.

A dropped tie that hurt no one can still be a full investigation.

## Notification
On the incident page, work through the **notifiable tests**: a death, a serious injury or illness, or a dangerous incident. WHSCOMPLY cannot decide this for you, so you choose **Notifiable** or **Not notifiable**.
- If it is notifiable, notify the regulator straight away, by the quickest means, and record the date, time, how and the **reference number**. Leave the site undisturbed until the regulator releases it, except to help someone or make it safe. Keep the record for at least five years.
- For an illness, or an injury that went beyond first aid, record that the injured person's employer has told its **workers compensation insurer**. Insurers set short time limits, so check yours.

The tests follow the model WHS Act. Victoria's list is worded differently, so check WorkSafe Victoria.

## Corrective actions
Say how strong each fix is: **Eliminate**, **Substitute**, **Isolate**, **Engineering**, **Administrative** or **PPE**, strongest first. If every fix so far is a rule or protective equipment, WHSCOMPLY asks whether the hazard can be removed or kept away from people.

## What the register shows
The **Incidents** page opens with how many are open, days since the last lost time injury, near misses reported against injuries, and the average days to close. The graphs show reports by month (warnings against harm and damage), by type, where each one is in the steps, the most common cause factors, and what each could have been at worst.

## Lost time injuries
Classifying an injury as a **lost time injury**, an **inpatient** admission or a **fatality** counts it in the injury frequency rates on Reports. Medical treatment injuries and illnesses count as recordable. First aid injuries do not. An inpatient admission or a fatality is flagged as notifiable when it is reported. Other serious injuries, such as an amputation, are still assessed against the notifiable tests whatever the classification.`,
  },
  {
    id: "actions",
    title: "Corrective actions",
    category: "Site safety",
    icon: "check",
    summary: "Track everything that has to be fixed, with an owner and a date.",
    open: { href: "/dashboard/actions", label: "Open actions" },
    body: `## Where actions come from
- A failed inspection item.
- An incident or its investigation.
- A risk, or something you raise by hand with **New action**.

## Working through them
Each action has an owner and a due date. Tick the box when it is done, or reopen it. Use the chips to see **Open**, **Overdue**, **Done** or **All**. Overdue actions appear in the bell and the dashboard.

## Make a photo compulsory
When you raise an action, tick **A photo is needed to close it**. The action then stays open, and says so, until someone attaches a photo or file. Ticking it done without one is refused wherever you do it from.

## Where on site
Choose the level, unit or room from the project's list (see "Locations"). The place shows under the action and in the export.

## Export
**CSV** downloads the list you are looking at, and **PDF** opens a clean A4 copy to print or save.`,
  },

  /* ---------- site management ---------- */
  {
    id: "site-diary",
    title: "The site diary",
    category: "Site management",
    icon: "book",
    summary: "Record the day: weather, work, delays, safety and who was there.",
    open: { href: "/dashboard/diary", label: "Open the site diary" },
    body: `## Reading the list
Every diary is one row: the date and who wrote it, the **statistics** (how many workers and how many companies were on site, and the weather), the **work completed**, the first photos and whether there was a delay. Press a row to open it in full, with the safety notes and everyone who was there. Today's diary is shaded.

Use the search box to find a word in any of the notes, the weather or an author. **Date (newest)** sorts by date or by the busiest days. Choose **Calendar** to see a month at a glance, with how many were on site each day and wet days shaded, and press a day to read it.

Tick the box beside any diaries, or the box at the top for all of them, to **export just those** as a PDF or spreadsheet.

## New entry
Choose **New entry**, pick the project and date, and fill in the weather, a summary, the work completed, any delays and safety notes. Add photos if you have them.

## Attendance is automatic
The entry captures who is signed on at the gate when you write it. Sign people on and off from **Projects**.

## Weekly summary
Choose **Weekly summary** to have the AI write a client-ready summary from your records, which you can edit and copy.

## Export a stretch of diaries
Choose **Export**, pick a start and end date, and press **PDF** or **CSV**. You get one document with every diary between those dates, oldest first, with the weather, who was on site, the work done, delays and safety notes. Tick **List who was on site each day** to name the people. It is the quickest way to put together a delay claim or a client report.`,
  },
  {
    id: "defects",
    title: "Logging and closing defects",
    category: "Site management",
    icon: "pencil",
    summary: "Log defects with a priority and a person responsible.",
    open: { href: "/dashboard/defects", label: "Open defects" },
    body: `## Log one
Choose **Log defect**. Say it out loud or type it in the box at the top and choose **Fill the record**: the AI fills in the title, location, priority and due date, and only assigns people on your project. Add photos.

## Moving it along
Defects move **Open**, **In progress**, **Ready to inspect**, **Closed**. Critical defects, such as missing edge protection, appear at the top and in your needs-attention list.`,
  },
  {
    id: "drawings-rfis-programme",
    title: "Drawings, RFIs and the programme",
    category: "Site management",
    icon: "file",
    summary: "Keep the current set, chase answers and plan the work.",
    open: { href: "/dashboard/drawings", label: "Open drawings" },
    body: `## Assigning to people
Wherever you choose who owns something (a programme task, defect, action or meeting action), start typing and pick from the list of your staff, subcontractor companies and the people who work for them. Picking from the list is what lets a subcontractor see it in their portal under My jobs. A name typed that is not in the list is kept as typed, but no one sees it in a portal.

## My work
Open **My work** in the menu to see everything given to you by name across every project: tasks, defects, actions, RFIs to answer and submittals to review or send. Workers see theirs on their profile. A subcontractor sees theirs on the portal overview, and under **My jobs** on each project they can answer RFIs, send or decide submittals, start and mark defects fixed, and report how far along a task is.

## Changing a record
RFIs, submittals, defects, notices and diary entries each have an **Edit** link beside Delete. Edits are kept on the audit log.

## Drawings
Add a drawing and upload the sheet: the AI reads the number, title and revision. If the number already exists it is filed as a **new revision** and the old one is marked superseded, so nobody builds from an out-of-date sheet.

Open a drawing and press **Open sheet** to view it full screen. Drag the sheet to move around it, and use **Ctrl and scroll**, a trackpad pinch or the plus and minus buttons to zoom. Choose **Pin**, **Box**, **Arrow**, **Pen** or **Text** to mark the sheet, and pick a colour for each. **Measure** reads a distance in metres: drawings with no stored picture are drawn to scale, and for an uploaded picture use **Scale** once, dragging along a length you know. Each pin or box can be a plain note, or it can raise an **RFI, a defect or an action** for the project, with the drawing and revision named in it. Marks are numbered and listed beside the sheet, and you tick them off as they are resolved. Marks that are not resolved carry over when you issue the next revision. Marking needs a PNG or JPG of the sheet. A PDF can be read but not marked, and a drawing with no picture shows a drawn sheet you can still mark.

**Compare** puts two revisions together: the notes of everything that changed between them, and, when both have a picture, the sheets side by side or laid over each other with a slider that fades from one to the other.

## RFIs
**Raise RFI** numbers the request, records who it is to and when you need an answer. Open the RFI to record the reply, then close it. Unanswered RFIs that are due soon appear in your needs-attention list.

Each RFI shows **whose turn it is**: an open RFI is *with* the person it was sent to, and an answered one is *back with* whoever raised it, to review and close. It also shows how many days it has been open and, in red, how late it is. The three boxes at the top count what is waiting on others, what is waiting on you and what is overdue. **CSV** and **PDF** export the register as filtered.

## Programme
The programme opens as a **Timeline**: tasks are grouped under their **phase**, each with who is doing it, drawn as bars along a calendar. A darker bar over each phase shows how long it runs, and the orange line is today. Arrows join a task to the one it follows. A red outline marks the critical path, and a red warning sign means the task is about to start without a signed SWMS. Switch between **Week**, **Month** and **Year** to zoom, press **Today** to jump back, and press a phase to fold it away. **Drag a bar** to move the task, or drag either end to change its start or finish. Whatever follows it moves too, and a task that would break a link is left where it was, with the reason. Press a bar without dragging, or press Enter, to edit it fully. With a bar selected, the left and right arrow keys move it a day. Bars are coloured by who is doing the work, so one company keeps one colour. **Filters** narrows the programme to one company or phase, to the critical path, or hides finished tasks. **Table** shows the same tasks as a list with a progress slider on each.

Give a task a **phase** and an **assignee** when you add or edit it. Without a phase it sits under its trade.

Add tasks with start and finish dates and drag the **progress** slider as work is done. For high risk tasks, WHSCOMPLY shows whether a matching SWMS is signed before the start date.

Press the pencil on a task to change its dates and to **link** it to the tasks it follows: finish to start, start to start, finish to finish or start to finish, with days of lag for curing or drying. A task cannot be moved earlier than its links allow, and when a task slips, everything that follows it moves later by itself. **Critical** marks the chain that decides the finish date. **CSV** and **PDF** at the top give a **two week lookahead** of what is running in the next fourteen days.`,
  },
  {
    id: "notices-photos",
    title: "Site notices and photos",
    category: "Site management",
    icon: "bell",
    summary:
      "Tell the crew what they need to know, and see every photo in one place.",
    open: { href: "/dashboard/notices", label: "Open site notices" },
    body: `## Site notices
Post a safety alert or update for one project or the whole business. Notices show who has read them, and you can mark people as read from the notice. Safety alerts are pinned.

## Photos
Photos added to diary entries, defects, incidents, inspection items and safety data sheets appear together on the **Photos** page, filtered by where they came from. In the demo, photos stay in this browser. When you are signed in they are saved to your company, and one added without signal is sent when the connection returns.

Use the search box to find one. Type any words and it keeps the photos that match all of them, looking at the caption, tag, level or area, project and who took it. For example, **slab level 2**.`,
  },
  {
    id: "locations",
    title: "Locations: levels, units and rooms",
    category: "Site management",
    icon: "pin",
    summary: "Name the places on site once, then point defects, actions and permits at them.",
    open: { href: "/dashboard/locations", label: "Open locations" },
    body: `## Build the list
Open **Locations** (with one project picked in the top bar, or choose the project on the page). Press **Add a level or area**, or the **+** beside a place to add something inside it, such as **Level 2**, then **Unit 205**, then **Kitchen**. The pencil renames a place and the bin removes it with everything inside.

## Paste a list
Have the list already? Paste it into **Paste a list**, one place per line. Indent a line, or use **>**, to put it inside the one above.

## Start the next job
**Copy from another job** adds that project's places to this one. Nothing you already have is removed.

## Where it is used
Defects, actions and permits ask for the place from this list, so every record points at the exact spot. Next to each place you can see how many defects, actions and permits are still open there and inside it. If you rename a place, its defects and actions follow. Permits keep the name they were issued under.`,
  },

  {
    id: "forms",
    title: "Building your own forms",
    category: "Site management",
    icon: "check",
    summary: "Make checklists with pass or fail checks, required photos and signatures.",
    open: { href: "/dashboard/forms", label: "Open forms" },
    body: `## Fill in a form
Open **Forms** and press **Fill in** on one of the forms. Choose the project and where on site, then answer. A pass or fail question can need a photo when it fails. A required question must be answered before you can **Complete** the form. **Save and finish later** keeps it part done under **Completed**, where you can press **Continue**.

## Failed items become actions
When you complete a form with failed items, you can raise an action for each one, with the photo you took and the place on site. Tick **Raise an action for each failed item** and say who owns them.

## Build your own
Press **Build a form**. Give it a name, then add sections and questions. Each question can be a pass, fail or N/A check, yes or no, a tick box, written answer, number, date, a pick from a list, a photo or a signature. Mark questions as required, and choose **Photo needed if it fails** on a check. Use the arrows to reorder and **Copy** on a form to start from it. Changing a form never changes forms already filled in.

## The record
**Completed** lists every form that was filled in. Press one to read the answers, or use **PDF** and **CSV** to print or keep it.`,
  },
  {
    id: "submittals",
    title: "Submittals",
    category: "Site management",
    icon: "clipboard",
    summary: "Send products, samples and shop drawings for approval and see whose turn it is.",
    open: { href: "/dashboard/submittals", label: "Open submittals" },
    body: `## Raise one
Press **New submittal**. Say what it is, the specification section, who prepared it, who has to approve it and when they should respond by. Attach the drawings or product data and send it for review, or keep it as a draft.

## Whose turn it is
Each submittal shows who has it. While it is **Submitted** or **In review** it is with the reviewer. As a **Draft**, or when the reviewer says **Revise and resubmit**, it is back with whoever prepared it. The boxes at the top count what is with reviewers, what you need to send or fix, and what is overdue.

## Decisions
Open a submittal and choose the reviewer's decision: **Approved**, **Approved as noted**, **Revise and resubmit** or **Rejected**, with a note and a file if there is one. Sending it again after a revise request counts as a new revision. Every step is kept in its history. **CSV** and **PDF** export the register.`,
  },
  {
    id: "timesheets",
    title: "Timesheets",
    category: "People",
    icon: "clock",
    summary: "Hours added up from the site gate, ready to approve and send to payroll.",
    open: { href: "/dashboard/timesheets", label: "Open timesheets" },
    body: `## Where the hours come from
Timesheets add up from who signed on and off the site gate. Each shift is the time between signing on and signing off. A shift over five hours loses a 30 minute unpaid break. The week runs Monday to Sunday, and anything over 38 hours is overtime.

## Check and approve
Use the arrows to move between weeks. Press a person to see their shifts. If someone forgot to sign off the gate, they show as **Still signed on** and the week cannot be approved until they are signed off. To correct hours, add or take off time with a reason, then **Approve week**. **Approve all** approves every complete week at once, and **Reopen this week** undoes an approval.

## Payroll
**CSV for payroll** gives the week with each day's hours, adjustments, overtime and who approved it. Pick one project in the top bar to see just its hours.`,
  },

  /* ---------- plant and materials ---------- */
  {
    id: "plant",
    title: "Plant and equipment",
    category: "Plant and materials",
    icon: "settings",
    summary: "Onboard plant from Plant onboarding, then track pre-starts, services, test and tag, and defects.",
    open: { href: "/dashboard/plant", label: "Open plant" },
    body: `## Onboarding comes first
Plant is not added straight to the register. Open **Plant onboarding**, choose **Onboard plant** and put it forward for a site, whether it is yours or a subcontractor's. You then verify each document, inspect the plant when it arrives, and choose **Approve for site**. You can decline it with a reason. Plant that is not approved cannot be used and does not appear in the register.

Subcontractors put their own plant forward from their portal under **My plant**. They can only choose a site they have been allocated to, and they see why anything is declined, so they can correct it and send it again.

## What each type of plant has to supply
Pick the type of plant first and the form asks for what that type needs. Every field, document and file is required, and so is a photo of the whole machine.
- **Every type:** the manufacturer's instructions, evidence of the logbook (recent entries), the plant risk assessment, service and maintenance dates, and the meter reading for plant with an hours or kilometre meter.
- **Registration:** design registration and item registration are separate documents. Tower cranes, concrete booms and mobile cranes over 10 tonnes need both. Boom-type EWPs and hoists that lift people need design registration only. Road registration is asked for when the plant is road registered, and is always needed for mobile cranes and portable concrete booms. When it applies you also enter the registration plate and its expiry date, and the plate shows beside the plant everywhere. On the plant's profile, choose **Edit** next to the plate to correct it or add one to older plant; renew the registration document itself with **Renew**.
- **Cranes:** a CraneSafe inspection report, the 10 yearly major inspection report, the lifting equipment register and the load chart. Tower plant also needs the engineer's specifications and design for its base. A tower crane's commissioning paperwork is not needed at onboarding because it is installed later: upload it afterwards from the plant's page (or the contractor's portal), verify it, and until then the crane cannot be pre-started.
- **Concrete booms:** a line thickness test report.
- **Insurance:** public liability insurance is not uploaded with the plant. It is checked against the contractor's own compliance documents, and plant cannot be approved if that is missing or expired.

Service is the scheduled check-up, fluid and part changes, or a call-out to fix a fault. Maintenance is routine care. Each has its own due date and, for plant with a meter, its own due reading in hours or kilometres.

## The register
Approved plant is grouped by site, with company plant and contractor plant shown separately, the project on every row and the plant's photo. Contractor plant is labelled. Choose **Take off site** when it leaves; it stays on record and is not on any site's register. To bring it back, or to send it to another site, choose **Assign to a site**. Nothing is uploaded again, but the site staff inspect it on arrival and approve it, because it may have been damaged while it was working elsewhere. Subcontractors can do the same from **My plant** in their portal.

## Operators and the daily pre-start
Open a piece of plant to choose its operators. They are picked from people inducted to that site, including labour hire, and each needs the right licence or competency for the plant type. Plant cannot be pre-started until it has an operator.

Choose **Log pre-start** once a day. It opens its own page: pick who is operating it, enter the meter reading (it cannot be lower than the last one), and answer the daily checks. A failed check takes the plant out of service. Items without a pre-start show that none is done today.

## Service and maintenance
Choose **Record service** or **Record maintenance** to open its page. Enter the reading it was done at and when it is next due, by date and by meter. Plant that is close to or past a due reading appears in your needs-action list.

## Defects
**Report defect** takes an item **out of service** and puts it in your needs-attention list. Choose **Return to service** once it is fixed.

## Service and tagging
**Record service** and **Record test and tag** log the work and set the next due date.`,
  },
  {
    id: "chemicals",
    title: "Hazardous chemicals and SDS",
    category: "Plant and materials",
    icon: "flag",
    summary:
      "Keep a register with a current safety data sheet, GHS and dangerous goods classification for each product, and onboard chemicals before they join it.",
    open: { href: "/dashboard/chemicals", label: "Open chemicals" },
    body: `## Subcontractor onboarding
When a subcontractor accepts an invitation to a project, an onboarding starts for that project. It supplies its SWMS and a safety data sheet for every hazardous chemical it will bring, or says it will bring none. Plant can be skipped at first and put forward later.

Open **Chemical onboarding** to review it. Verify each SWMS and SDS, then choose **Approve for site**. You can decline with a reason, and the subcontractor corrects it and sends it again. This is a hold point: until you approve it, that subcontractor's workers cannot be approved for the site or signed on. Approved chemicals go onto the register, labelled with the subcontractor.

## Your own chemicals
Choose **Add chemical**, on the register or on Chemical onboarding. The safety data sheet file is a hold point: it cannot be put forward without it. Choose **Read an SDS** to have the AI fill in the product, supplier, hazard class, dates and classification from the sheet, then check them. Give the quantity with a unit, like 4 x 20 L or 200 kg.

Your chemical then waits on Chemical onboarding, the same as plant: open it, tick the SDS verified, then **Approve onto the register**. If you decline it, you can correct it and put it forward again. Only approved chemicals appear on the register.

## The register
Each row opens the chemical's own page. Filter by hazard class, who brought it, status or **Dangerous goods**.

## GHS and dangerous goods
Each chemical records the GHS signal word and hazard statements (SDS section 2) and whether the SDS lists it as a dangerous good under the ADG (section 14): the class, UN number, packing group and shipping name. The system compares the two and warns if they do not agree, for example H225 with "not a dangerous good". It never overrides the SDS.

## Crystalline silica
Each chemical also says whether it contains crystalline silica (SDS section 3). Concrete, mortar, brick, tiles and stone do, and cutting, grinding or drilling them makes respirable dust. If it does, record the silica content and the work that makes the dust. The chemical's page then shows the controls to expect (wet cutting or on-tool extraction first, a respirator last), the health monitoring duty under Schedule 14, and a warning if it is engineered stone, which cannot be newly used or installed in Australia. Use the **Silica** filter on the register to list them.

## Placards and manifests
The register adds up everything in use on each site against the placard and manifest quantities in Schedule 11 of the WHS Regulations. A duty starts when a total is exceeded: placards above the placard quantity, a manifest and notice to the regulator above the manifest quantity. Chemicals not yet classified, or without a readable quantity, are not counted, and the panel says so. Gases are counted by water capacity in litres.

## Keeping SDSs current
- Products with **no SDS** are flagged.
- Each SDS expires five years after its issue date, or on the earlier expiry date printed on the sheet if you enter one. The expiry has its own column on the register: green while it has time, amber within 30 days, red once expired.
- An SDS expiring within 30 days, or already expired, is flagged for renewal. Choose **Record a new SDS** when you receive one.
- Choose **Removed from site** when a product leaves.`,
  },
  {
    id: "emergency",
    title: "Emergency management",
    category: "Plant and materials",
    icon: "bell",
    summary:
      "Assembly points, wardens and the drills that keep the plan working.",
    open: { href: "/dashboard/emergency", label: "Open emergency" },
    body: `## Emergency details
Each project has an assembly point, nearest hospital, emergency contact and wardens. Choose **Edit** on a project to change them. First aiders are listed from workers who hold a first aid ticket.

## Drills and checks
Choose **Record drill or check** for evacuation drills, warden checks, first aid kit checks and plan reviews. Set the next due date: when it passes, it appears in your needs-attention list.`,
  },

  /* ---------- people ---------- */
  {
    id: "workers-tickets",
    title: "Workers, tickets and licences",
    category: "People",
    icon: "id",
    summary: "Keep every white card and licence on file, with expiry alerts.",
    open: { href: "/dashboard/people", label: "Open Personnel" },
    body: `## Whose workers
**Personnel** lists everyone who works on your sites. Choose **Everyone**, **Our workers** or **Subcontractors**, and under Subcontractors pick one company if you like. Search by name, trade or company, or show only those who need attention or are on site. A subcontractor's own page lists all of their workers too, on every project, under **Their workers**.

## Invite a worker
Choose **Invite a worker**. Enter their mobile, their email or both, choose their employer (your own staff or a subcontractor) and the projects they work on, then **Create invite**. The worker opens the link on their phone, puts in their own name and role, then their white card and licences: see **Worker onboarding**. WHSCOMPLY does not send the text itself yet: **Text it to them** opens your phone's messages with the invite ready, **Email it to them** opens your mail app with the invite written. Or use **Copy link**. Invites waiting for a worker show under **Invited** on the Personnel page, where you can send the link again or cancel it.

## Add a worker by hand
If you would rather enter someone's details yourself, choose **Add a worker by hand instead** on the invite page. Enter their name, mobile and role, and their onboarding starts straight away for you to fill in from their cards.

## A worker's profile
Select a worker to open their profile. It shows their licences and cards, tickets and competencies, which sites they can sign on to and what stops them, every site induction they have completed, the SWMS, toolbox talks and documents they have signed, their recent time on site and anything assigned to them.

## Tickets
Open a worker's profile and choose **Add ticket**. You can photograph a white card or licence and the AI reads the type, number and expiry, and warns you if the name does not match. White cards do not expire: leave the date blank.

## Expiry
Tickets that expire within your warning window show as expiring, and expired ones block sign-on at the gate. The **Training matrix** shows who holds which competency.`,
  },
  {
    id: "worker-onboarding",
    title: "Worker onboarding",
    category: "People",
    icon: "id",
    summary: "Every worker puts their white card and the licences their role needs on file, with a photo of each.",
    open: { href: "/dashboard/people", label: "Open Personnel" },
    body: `## Who adds workers
You add your own staff and any subcontractor's workers from **Personnel**, or from the subcontractor's own page. A subcontractor adds its own crew from **My crew** in its portal. Either way you only enter a name, a mobile and a role.

## What the worker is asked for
The role decides it. Everyone needs a **white card**. A rigger also needs a rigging licence at basic rigging (RB) or higher, a scaffolder a scaffolding licence at basic scaffolding (SB) or higher, and a crane operator a crane licence with the crane class they hold. Dogging, EWP, forklift, electrical and plumbing roles each need their licence. Every card needs its number, an expiry date (not the white card) and a photo, and licences with classes need the class ticked.

## Who fills it in
The worker does, from the link you send them. Or you enter it for them from their cards: open the worker and choose **Open onboarding**. Until it is finished the worker cannot be approved for a site or signed on, and shows as **Onboarding needed**.

## Good to know
- In the demo the link opens in the browser that made it. Signed in to a real account, you get one link to copy and send yourself.
- Your own requirements (Settings, Requirements) are asked on top of these.
- A role you type in yourself still asks for the licence if it uses the same words, for example "Scaffold supervisor".`,
  },
  {
    id: "inductions",
    title: "Site access, inductions and the gate",
    category: "People",
    icon: "user",
    summary: "Approve contractor workers, induct them and sign them on and off.",
    open: { href: "/dashboard/projects", label: "Open projects" },
    body: `Open a project from **Projects** and choose its **Site access** tab (the project opens on its dashboard).

## Contractor access requests
A subcontractor asks for each worker through its portal. The request appears here. **Approve** is available once the subcontractor is approved, the worker has a white card on file and no ticket has expired. **Decline** needs a reason, which the subcontractor sees.

## Induction content
Each project has its own induction, built by an Owner or Admin. Choose **Build or edit** to add slides and questions, or import a PowerPoint or a PDF and check it slide by slide. A PowerPoint stays in your browser. A PDF is sent to the AI to be read, so it needs the AI switched on, brings in text only (no pictures), and can make mistakes, so check every slide. Preview it, then publish it. When you publish a change you choose whether only new workers do it or everyone does it again.

On the **Questions** tab, **Suggest 5 questions** asks the AI to write questions from your slide text. Nothing is added until you choose **Add to the induction**, and you can edit it after. Check each one against your slides. It needs the AI to be switched on for your account.

On the **Details** tab you can ask the worker for things like an emergency contact or medical conditions. They answer after the questions and before the declaration, and the answers are kept with their induction record and shown in the register.

The declaration a worker signs reads: I agree to follow the site rules outlined by your company name, and declare that I have completed this induction. You can change the wording on the **Settings** tab. Write (Builder) where your company name should go.

## Inducting a worker
A worker can do the induction on their own phone from the site's link or QR code, or from **Do the induction** on their profile. They read each slide, answer any questions and type their full name to sign. Or choose **Review and induct** next to a worker who is waiting and take them through it together. The record shows the version, the score, who inducted them and how.

## Induction records for an audit
On the **Inductions** page each site has **CSV** and **PDF** buttons. The register lists every signed induction with the date, version, how it was done, the score, who inducted the worker, when it runs out and whether it still counts, then lists the workers who are not inducted now and why.

## When an induction has to be done again
A worker has to redo the induction when a new version asks everyone to, or when it runs out (if the site sets a number of months). They show on the dashboard and cannot sign on until they have done it.

## Signing on and off
**Sign on** is available once a worker is inducted, has a white card and has no expired ticket. **Sign off** when they leave. Each sign on and off is logged with the time, and the dashboard and the diary show who is on site.`,
  },
  {
    id: "subcontractors",
    title: "Subcontractors and prequalification",
    category: "People",
    icon: "store",
    summary: "Check their paperwork before they start, and keep it current.",
    open: { href: "/dashboard/subcontractors", label: "Open subcontractors" },
    body: `## The subcontractors list
Each subcontractor shows how they stand (**Approved**, **Pending** or **Paperwork lapsed**), what needs attention, how many workers they have and the projects they are on. Open one to see their documents, prequalification, projects and approval, and under **Their workers** everyone they have, with tickets. **All subcontractor workers** on the list opens every company's workers together in Personnel.

## Sending an invitation
Each project invitation shows on the subcontractor's page. **Email it** opens your mail app with the invitation written to their representative, at the email you entered. Or choose **Copy invite link** and send it yourself.

## Add a subcontractor
Choose **Add subcontractor**, enter their email and choose the projects to invite them to. They join when they sign up with that email and accept. They start as **Pending**.

## When their work is done
A subcontractor can press **Mark my work complete** on a project. You get an alert, and you confirm it with the tick on their chip on this page. Their crew come off the project, and the job is kept as finished. You can also finish or remove a subcontractor yourself at any time.

## Prequalification
Open the **Prequalification** list and tick each check as you confirm it. **Approve for site** is only available when every check is ticked and no document has lapsed.

## Documents
Add insurances, workers' compensation and licences with their expiry dates, and attach the certificate. You can photograph a certificate and the AI reads the expiry. Documents that are expiring or lapsed appear in your needs-attention list.`,
  },
  {
    id: "visitors",
    title: "Visitors",
    category: "People",
    icon: "user",
    summary: "Sign visitors in and out and know who is on site.",
    open: { href: "/dashboard/projects", label: "Open projects" },
    body: `Open a project and choose its **Site access** tab. Choose **Sign in visitor**, enter who they are, their company, why they are here and who is hosting them. Say whether they have had a visitor induction: if not, they must be escorted at all times.

Choose **Sign out** when they leave. A visitor who is still signed in from an earlier day is flagged.`,
  },

  /* ---------- assistance and AI ---------- */
  {
    id: "assistance",
    title: "Using Assistance",
    category: "Assistance and AI",
    icon: "sparkle",
    summary: "Ask questions, or tell it what to get done.",
    open: { href: "/dashboard/assistant", label: "Open Assistance" },
    body: `## Assistant mode
Choose **Assistance** at the foot of the sidebar (on a phone, under **More**) and the sidebar turns into your chat history, like Claude. **New chat** starts a conversation, **Search chats** finds an old one, and each chat has a menu to **Rename** or **Delete** it. Choose **Exit assistant mode** at the top to go back to the dashboard and its normal navigation. Chats are saved in this browser.

## What it does
Assistance answers questions about Australian WHS, and about your own sites. It looks across your projects, SWMS, tickets, permits, plant, incidents and more. And it works on its own: tell it the goal and it plans the job, looks up what it needs and carries it out across the platform. It can create and update projects, add subcontractors and invite them to projects, add workers, raise actions, report incidents and move them along, add risks and chemicals, schedule talks, log defects, raise RFIs, write diary entries, post notices, sign workers on and off, add programme tasks, sign visitors in, request permits, start inspections and record waste loads.

## Autonomous mode
It is autonomous by default: changes happen straight away. Each one shows as a step in the chat with a link to what it made, and is recorded in the audit log as made by **the Assistant, for you**. A single request is limited to 60 changes.

Switch off **Autonomous mode** under the message box if you would rather approve changes. Each then appears as a card with **Approve** and **Skip**, and you can **Approve all** or **Skip all**.

## What it will not do, even in autonomous mode
Safety decisions stay with people. It cannot sign a SWMS or induction for anyone, approve a permit or tick its checks, approve a subcontractor, record inspection results, decide if an incident is notifiable or close it, confirm a waste class or verify a waste load, record tickets or licences, switch modules on, buy anything, or change the team, settings or billing. It cannot close or delete records. It will say so and link you to the right page instead.

## Demo mode
If the AI is not connected, a scripted run shows how it works using your real data.`,
  },
  {
    id: "ai-toolkit",
    title: "The AI toolkit",
    category: "Assistance and AI",
    icon: "list",
    summary: "Voice, photo and drafting tools built into each module.",
    body: `This guide lists every AI tool and where it lives:
- **Incident capture** and **scan notes** in Report incident.
- **SWMS drafter** and **safety review**.
- **Risk assessor** and **hazard spotting from a photo**.
- **Toolbox talk writer**, **checklist builder** and **investigation helper**.
- **Ticket and insurance scanners**, **voice defects** and the **drawing title-block reader**.
- **Weekly safety summary** and **text tools** (tidy, shorten, bullets, translate).

Each tool gives you a draft you can edit, and nothing is saved until you press the normal save button. Assistance is different: in Autonomous mode it makes changes straight away. AI can make mistakes, so check anything safety-critical.`,
  },

  /* ---------- business and settings ---------- */
  {
    id: "reports",
    title: "Reports and safety numbers",
    category: "Business and settings",
    icon: "scale",
    summary: "Build a weekly, monthly, quarterly or yearly report, or pick two dates, and choose what goes in it.",
    open: { href: "/dashboard/reports", label: "Open reports" },
    body: `## Build a report
Open **Reports**. On **Build a report**, work down the three boxes:

1. **Choose the period.** Pick **Weekly**, **Monthly**, **Quarterly**, **Yearly** or **Financial year** (1 July to 30 June), then use the arrows to move to earlier or later periods. Or pick **Between two dates** and enter a start and end date. Weeks run Monday to Sunday.
2. **Choose what goes in.** Tick the sections you want: summary, incidents, inspections, corrective actions, SWMS, toolbox talks and meetings, permits, inductions, visitors, site diary, defects, and tickets and licences. **All**, **None** and **Usual** tick them quickly.
3. **Add your details.** A title, who prepared it, and a note for the top, such as a line for the board or the client. All optional.

The report appears beside the boxes and updates as you go. The top bar's project picker decides whether it covers one project or all of them. With all projects, each table gets a **Project** column.

## Save or send it
**Print or save as PDF** gives a clean black-on-white copy. **CSV** downloads the same tables as a spreadsheet.

## Good to know
- The **Summary** sets the period beside the period just before it, of the same length, so you can see what changed.
- A period that has not finished shows what has happened so far.
- **Corrective actions** lists what was due in the period, plus older actions that are still open and now overdue.
- **Tickets and licences** lists tickets expired by the end of the period, or expiring within 30 days after it.

## Safety performance
The second tab shows **LTIFR**, **TRIFR**, days since the last lost time injury, near miss and hazard reports, and compliance for SWMS signatures, tickets, inspections, actions, documents and attendance. Injury frequency rates need hours worked, which you enter for each project in the table near the bottom. Definitions vary by industry body, so confirm which your clients use.`,
  },
  {
    id: "iso-vault",
    title: "ISO Vault: ISO 9001, 45001 and 14001 documents",
    category: "Business and settings",
    icon: "shield",
    summary: "Coming soon. Documents for quality, safety and environmental certification.",
    body: `## Coming soon
ISO Vault is not open yet. It shows in the menu with a lock until it is. Everything below describes how it will work.

## What it is
ISO Vault writes the documentation for three standards: **ISO 9001** (quality), **ISO 45001** (health and safety) and **ISO 14001** (environmental). Each set has the policy, scope, procedures, registers, forms, an internal audit checklist and a management review template that an auditor expects.

## Cost
Each standard is a one-off **A$1,500**, with no subscription. You can browse the whole set for free, then choose **Unlock** on a standard to pay and start generating. Each standard is bought separately, and receipts are under **Settings, Billing**.

## Set it up
1. Open **ISO Vault** and fill in your business details. Everything is written from these, so the more specific you are, the better the documents.
2. Open a standard and choose **Generate** on one document, or **Generate all** for the whole set.
3. Open each document and read it. Choose **Edit** to change anything that is not how you work.
4. Choose **Approve** when you are happy. Required documents are marked, and the progress bar counts only approved ones.
5. **Download manual** gives you the whole set as one Word file. Each document also downloads as Word or Markdown, or print it to PDF.

## Your own records
Registers such as the hazard register, plant, chemicals and subcontractor lists are filled from what you already keep in WHSCOMPLY.

## Clause coverage
The **Clause coverage** tab lists every clause of the standard, the question an auditor asks and the documents that answer it.

## What it does not do
Documents do not certify you. A certification body accredited by JAS-ANZ audits a system you have put into practice and issues the certificate. Treat everything generated as a draft, and check anything with legal consequences with your regulator or adviser.`,
  },
  {
    id: "billing-plans",
    title: "Changing your plan and billing",
    category: "Business and settings",
    icon: "scale",
    summary: "Upgrade, downgrade, update your card and download tax invoices.",
    open: { href: "/dashboard/settings", label: "Open settings" },
    body: `## Your plan
Open **Settings**, then **Billing**. Sole Trader is A$99 a month plus GST for up to 3 active workers and 10 active subcontractors. Small is A$249 for up to 10 active workers and 15 active subcontractors. Medium is A$549 for 11 to 30 workers and up to 50 subcontractors. Enterprise is for 31 or more workers. Projects are unlimited, and active means on a live project. Subcontractor accounts are free. Billing runs by calendar month and renews on the 1st.

## Upgrading
Choose a bigger plan. It starts straight away. You see the exact figures first: the rest of the month on the new plan, less the unused part of the old one, plus GST. That difference is charged to your card now, with a tax invoice. From the next billing date you pay the new monthly price.

## Downgrading
Choose a smaller plan. You keep your current plan until the next billing date and then move down. There is no refund for the rest of the month. You can cancel the change before then. You cannot move to a plan that holds fewer active workers or subcontractors than you have. Close finished projects first.

## During the free trial
Switching plan is free and takes effect immediately. The first charge is when the trial ends.

## Card and invoices
**Update card** replaces the card on file. Only the brand, last four digits and expiry are kept. Every charge has a tax invoice you can download, with GST shown separately.`,
  },
  {
    id: "documents-audit",
    title: "Documents and the audit pack",
    category: "Business and settings",
    icon: "book",
    summary: "Policies that people sign, and records you can prove.",
    open: { href: "/dashboard/documents", label: "Open documents" },
    body: `## Documents
Add policies, procedures and plans and attach the file. Open one to see who has read and signed it, and choose **Mark read** beside each person. **Issue new version** clears the signatures so everyone signs the new one. Each document has a review date.

## The audit log
Every change in WHSCOMPLY writes an entry: who, what, when and what it was before. Entries cannot be edited or deleted. Filter by area, or search.

## The audit pack
On **Audit log**, choose **Log (CSV)** for the log, or **Audit pack** to download every record for the project you have picked.`,
  },
  {
    id: "settings",
    title: "Settings, team and notifications",
    category: "Business and settings",
    icon: "settings",
    summary:
      "Business details, who has access, and what you are reminded about.",
    open: { href: "/dashboard/settings", label: "Open settings" },
    body: `Settings has eight sections along the top. Choose one to open it.

## Users
Everyone who can sign in, in a table you can search. **Add user** invites someone, and the pencil edits or removes them. Roles: Owner, Admin, Site manager, Worker or Inspector. Inspectors get free, read-only access. Only Owners and Admins can add or change users and create new projects.

## Usage
How many active workers and active subcontractors you have against what your plan includes.

## Billing
Your plan, invoices and card. See "Changing your plan and billing".

## Company
Your business name, ABN, phone and safety contact email, which appear on audit packs, and the optional modules. **Reset demo** here returns the workspace to its starting data.

## Notifications
Switch reminders on or off and set how many days of warning you want before tickets and documents expire. Under **Email**, choose which reminders also go by email, and whether to tell each worker and each subcontractor about their own. Every document with an expiry is covered: tickets and licences, subcontractor documents, plant documents, your own insurances and reviews, and safety data sheets. White cards do not expire, so they are never flagged. You are told 90, 30 and 7 days before, on the day, and every week while it stays expired; change those days under **When to remind**. Email is on to begin with for documents, sign-offs, inductions and plant. Workers and subcontractors can choose their own from their profile or settings. WHSCOMPLY does not send reminders yet: **What would go out today** shows the message each person would get.

## Import data
Bring records across from other software. Only Owners and Admins see it. See "Bring your data across".

## App and display
Light or dark, and putting WHSCOMPLY on your phone or computer.

## Account
Your profile, a download of all your data, and signing out.`,
  },
];

export const helpById = (id: string) => HELP.find((a) => a.id === id);

/* ---------- finding and reading guides ---------- */

/** The guides to read first, in order. */
export const START_HERE = ["getting-around", "phone-app", "projects-switcher", "assistance"];

/** The jobs people look up most. */
export const COMMON_JOBS = ["swms", "incidents", "permits", "inductions", "toolbox-talks", "workers-tickets", "reports", "notices-photos"];

/** Words people use that a guide does not, so searching for them still finds it. */
const ALIASES: Record<string, string> = {
  incidents: "injury hurt accident near miss notifiable safework report",
  "workers-tickets": "licence license ticket white card cpd expiry expire certificate qualification",
  "notices-photos": "photo picture camera image notice board",
  "phone-app": "mobile camera photo offline app iphone android",
  "install-app": "pwa home screen download app store",
  reports: "export pdf download audit pack print",
  "documents-audit": "audit log history who changed record file upload",
  "billing-plans": "price pricing invoice payment subscription trial cost",
  swms: "safe work method statement sign high risk",
  permits: "permit hot work confined space excavation",
  inductions: "induct induction site access sign in qr",
  assistance: "ai assistant chat autonomous agent",
  settings: "team role invite user company logo",
  "dark-mode": "theme night appearance black",
  emergency: "evacuation fire first aid warden plan",
  chemicals: "sds hazardous dangerous goods",
  plant: "equipment machine crane excavator prestart",
};

const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9\s]+/g, " ");
/** Light stemming so "permits" finds "permit" and "inductions" finds "induction". */
const stem = (w: string) => (w.length > 3 && w.endsWith("s") && !w.endsWith("ss") ? w.slice(0, -1) : w);
export const searchTokens = (q: string) => norm(q).split(/\s+/).filter(Boolean).map(stem);

export type HelpHit = { article: HelpArticle; score: number; snippet: string };

/** The part of the guide that mentions the search, around the first match. */
function snippetFor(body: string, tokens: string[]): string {
  const plain = body
    .replace(/^#{1,4}\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/`/g, "")
    .replace(/^\s*(?:[-*]|\d+[.)])\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();
  const low = plain.toLowerCase();
  let at = -1;
  for (const t of tokens) {
    const i = low.indexOf(t);
    if (i !== -1 && (at === -1 || i < at)) at = i;
  }
  if (at === -1) return plain.slice(0, 140).trimEnd() + (plain.length > 140 ? "…" : "");
  const from = Math.max(0, at - 50);
  const to = Math.min(plain.length, at + 120);
  return (from > 0 ? "…" : "") + plain.slice(from, to).trim() + (to < plain.length ? "…" : "");
}

/** Every word must appear somewhere. Titles count most, then the summary, the topic, and last the full text. */
export function searchHelp(query: string, list: HelpArticle[] = HELP): HelpHit[] {
  const tokens = searchTokens(query);
  if (!tokens.length) return [];
  const hits: HelpHit[] = [];
  for (const a of list) {
    const title = norm(a.title);
    const summary = norm(a.summary);
    const cat = norm(a.category);
    const body = norm(a.body);
    const alias = norm(ALIASES[a.id] ?? "");
    let score = 0;
    let all = true;
    for (const t of tokens) {
      let s = 0;
      if (title.includes(t)) s += title.startsWith(t) || title.includes(` ${t}`) ? 12 : 8;
      if (alias.includes(t)) s += 6;
      if (summary.includes(t)) s += 4;
      if (cat.includes(t)) s += 2;
      if (body.includes(t)) s += 1;
      if (!s) {
        all = false;
        break;
      }
      score += s;
    }
    if (!all) continue;
    if (title.includes(tokens.join(" "))) score += 10;
    hits.push({ article: a, score, snippet: snippetFor(a.body, tokens) });
  }
  return hits.sort((x, y) => y.score - x.score || x.article.title.localeCompare(y.article.title));
}

/** Splits text so the searched words can be marked. */
export function highlight(text: string, tokens: string[]): { text: string; hit: boolean }[] {
  if (!tokens.length) return [{ text, hit: false }];
  const esc = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  // splitting on a capture group puts every match at an odd position
  return text
    .split(new RegExp(`(${esc.join("|")})`, "gi"))
    .map((part, i) => ({ text: part, hit: i % 2 === 1 }))
    .filter((p) => p.text);
}

export const slugify = (t: string) =>
  t
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** The "## headings" of a guide, for its contents list. */
export function outline(body: string): { id: string; title: string }[] {
  return body
    .split("\n")
    .filter((l) => /^##\s+/.test(l))
    .map((l) => l.replace(/^##\s+/, "").trim())
    .map((title) => ({ id: slugify(title), title }));
}

/** About 200 words a minute, never less than one. */
export const readMinutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).filter(Boolean).length / 200));

/** The guides either side of this one in the same topic. */
export function neighbours(id: string): { prev?: HelpArticle; next?: HelpArticle } {
  const a = helpById(id);
  if (!a) return {};
  const list = HELP.filter((x) => x.category === a.category);
  const i = list.findIndex((x) => x.id === id);
  return { prev: list[i - 1], next: list[i + 1] };
}


/**
 * Where to go after finishing a guide. The first entry is the natural next step, shown as the main button at the end
 * of the walkthrough. For the onboarding guides it is the next one in the setup order.
 */
export const FOLLOW_ON: Record<string, string[]> = {
  onboarding: ["onboard-signup"],
  "onboard-signup": ["onboard-company"],
  "onboard-company": ["onboard-team"],
  "onboard-team": ["onboard-import", "workers-tickets"],
  "onboard-import": ["workers-tickets", "subcontractors"],
  "workers-tickets": ["subcontractors", "inductions"],
  subcontractors: ["onboard-project", "onboard-invite-sub"],
  "onboard-project": ["onboard-project-team"],
  "onboard-project-team": ["onboard-invite-sub"],
  "onboard-invite-sub": ["inductions", "assistance"],
  inductions: ["visitors", "workers-tickets"],
  visitors: ["inductions", "notices-photos"],
  "getting-around": ["projects-switcher", "search", "assistance"],
  "phone-app": ["install-app", "notices-photos"],
  "install-app": ["notifications", "phone-app"],
  "projects-switcher": ["search", "notifications"],
  search: ["notifications", "projects-switcher"],
  notifications: ["actions", "search"],
  assistance: ["ai-toolkit", "swms"],
  "ai-toolkit": ["assistance", "swms"],
  swms: ["toolbox-talks", "inductions", "permits"],
  permits: ["swms", "inspections"],
  "risk-register": ["swms", "actions"],
  "toolbox-talks": ["actions", "swms"],
  inspections: ["actions", "defects"],
  incidents: ["actions", "reports"],
  actions: ["reports", "inspections"],
  "site-diary": ["notices-photos", "defects"],
  defects: ["actions", "site-diary"],
  "drawings-rfis-programme": ["site-diary", "defects"],
  "notices-photos": ["site-diary", "phone-app"],
  plant: ["chemicals", "permits"],
  chemicals: ["swms", "emergency"],
  "environment-waste": ["reports", "chemicals"],
  emergency: ["toolbox-talks", "incidents"],
  reports: ["documents-audit", "incidents"],
  "documents-audit": ["reports", "settings"],
  "iso-vault": ["documents-audit", "reports"],
  settings: ["onboard-team", "billing-plans"],
  "billing-plans": ["settings", "onboard-company"],
  "dark-mode": ["settings", "phone-app"],
};
