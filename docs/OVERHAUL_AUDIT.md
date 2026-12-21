# WHSComply overhaul: Phase 1 audit

Date: 17 December 2026. Branch audited: `claude/changes` at `ddfdacf` (main merged in, PR #5 open). Nothing in the code was changed for this audit; this file is the only addition.

## 0. How to read this

**One finding shapes everything else.** WHSComply today is a front-end demo. There is no database, no server-side data, no login and no per-user permissions. Every record lives in one browser's `localStorage` (plus `IndexedDB` for files). The screens, workflows and WHS logic are in good shape, but the product cannot yet act as a system of record for a PCBU. Most "critical fixes" are therefore not patches. They need a backend, which is a decision for you (section 9).

**Ratings used**

- **Working**: does what it says, for a single user in one browser. This is not a claim that it is production-ready.
- **Partial**: the core exists, important parts are missing.
- **Broken**: fails when used. I found none in the smoke test (section 2.3).
- **Missing**: not built.

**Severity used**: Critical (blocks real use or risks data loss or a compliance failure), High, Medium, Low.

**What I did and did not verify** (so you can weigh the findings):

| Did | Did not |
|---|---|
| Read the code for every area below | Click through every form in every module (I exercised the incident report, hazards, projects, the environmental incident card and the merge-affected pages by hand earlier) |
| `tsc --noEmit`, `eslint src`, `vitest run` (99 tests), `next build`, `npm audit`: all clean | Test AI output end to end: there is no `ANTHROPIC_API_KEY` in this environment |
| Requested all 74 static routes: all return 200 | Test on real phones, other browsers, screen readers, or measure performance with Lighthouse |
| Loaded about 15 dashboard, portal and `/me` pages in the browser: no console errors | Load or concurrency testing (not meaningful without a backend) |
| Checked 8 dashboard pages at 375px wide: no horizontal overflow | Verify any legal wording against current legislation (see 8.3) |

## 1. System map

### 1.1 Stack

- Next.js 16.5.0 (App Router, Turbopack, `cacheComponents` and `partialPrefetching` on), React 19.3, TypeScript 5.9 (strict), Tailwind 4, GSAP and Lenis for the marketing site.
- `@anthropic-ai/sdk` 1.6 for the AI toolkit and the Assistant, called only from `src/app/api/ai/*`.
- Vitest 3 for tests, ESLint 9 with `eslint-config-next`.
- The Next.js docs shipped in `node_modules/next/dist/docs/` differ from older versions; `AGENTS.md` says to read them before writing framework code.

### 1.2 Folder structure

```
src/app/            routes: marketing pages, /login, /signup, /dashboard/* (about 60 pages), /portal/* (subcontractor),
                    /me/* (worker), /demo, /api/ai/* (5 routes)
src/components/app/ dashboard components (DemoStore, forms, incident/plant/chemical/project components, ui primitives)
src/components/portal, env, iso, me   per-area components
src/lib/            domain logic and seed data (data.ts, incidents.ts, attention.ts, projects.ts, plant-types.ts,
                    agent-tools.ts, ai-*.ts, env/*, iso/*)
public/             PWA icons, offline page, sw.js
docs/environment-module/   design docs for the waste module
```

62,500 lines of TypeScript across 258 files. The largest: `lib/data.ts` 4,235 (types plus seed data), `components/app/DemoStore.tsx` 3,958 (the whole state layer), `assistant/agent.ts` 1,686, `forms.tsx` 1,377, `IncidentCards.tsx` 1,246.

### 1.3 Data model and state

- **Schema**: TypeScript types in `src/lib/data.ts` (Project, Worker, Subcontractor, Swms, Risk, Talk/meetings, Inspection, Incident, Action, Permit, Plant, Chemical, Doc, Drill, Visitor, Defect, Rfi, Notice, Drawing, AuditEvent, Settings, plus the Environment module's own types in `lib/env/types.ts`). There is no database schema, no migrations and no constraints; relationships are string ids.
- **State**: one external store over `localStorage` (`DemoStore.tsx`, key `whscomply-demo-v14`). The whole workspace is one JSON blob, rewritten in full on every change. Read-time `migrate()` back-fills a few lists; anything else that fails `valid()` is silently replaced by the seed.
- **Files**: attachments go to `IndexedDB` (`lib/files.ts`), 10 MB limit, extension-based accept list.
- **Derived data**: `lib/attention.ts` (701 lines) turns the state into the alert list (expiries, overdue actions, reviews, holds). `useScope()` filters the state by selected project on each render.

### 1.4 Routes and roles

- Marketing: `/`, `/pricing`, `/solutions/*`, `/states/*`, `/resources`, `/about`.
- `/login` and `/signup` do not authenticate (see S-1). `signInAs()` only sets `settings.account` in local storage.
- Dashboard (`/dashboard/*`), subcontractor portal (`/portal/*`) and worker profile (`/me/*`) share the same unauthenticated store. Which one you see depends on `settings.account`, which anyone can flip from the demo banner.
- Roles exist as a type (Owner, Admin, Site manager, Worker, Inspector) and can be assigned in Settings, but only the Environment module reads them (`lib/env/permissions.ts`, a screen-level gate with a demo role picker). Nothing else checks a role.

### 1.5 Third-party services, build and deploy

- Anthropic API (server side). No other service. Billing, card entry and the ISO Vault purchase are simulated in the browser; no payment processor.
- Build: `next build` passes. No CI (`.github/` absent), no Dockerfile, no `vercel.json`, no deploy notes. README describes the marketing site and the AI keys only.
- `next.config.ts` sets no security headers (no CSP, frame, referrer or permissions policy).
- PWA: `public/sw.js` caches `/_next/static` and images cache-first and up to 40 visited pages network-first. It never touches `/api/`. Because all data is local the app mostly works offline by accident; a real backend will need a deliberate offline and sync design.

### 1.6 Environment variables

`ANTHROPIC_API_KEY` (or `ANTHROPIC_AUTH_TOKEN`), optional `AI_MODEL`, optional `NEXT_PUBLIC_SITE_URL`. Documented in `.env.example`. No secrets found in the repository.

### 1.7 Tests

8 test files, 99 tests: Assistant agent and chat store, Environment module (rules, ops), projects helpers, photos, PWA, theme. **No tests** for `DemoStore`, `incidents.ts` (including the notifiable-incident rules), `attention.ts`, `data.ts` expiry and risk maths, billing proration, the forms, or any page. Node environment only, no component or end-to-end tests.

## 2. Module inventory and ratings

"Standard" compares each module with what Projects, Chemicals and Plant onboarding do: a full-page creation flow with a review step, every field and file mandatory, a hold-point or approval lifecycle, audit entries, alerts in `attention.ts`, Assistant tools, and a Help article. **Full / Part / None**.

### 2.1 Core WHS modules

| Module | Route | Rating | Why | Standard |
|---|---|---|---|---|
| Projects | `/dashboard/projects`, `/new`, `/[id]` | Working | Register, 7-step creation with review, dashboard, site access, fuller record, close and reopen | Reference |
| Hazardous chemicals | `/dashboard/chemicals*` | Working | Onboarding hold point, SDS currency (5 years), dangerous goods, silica guidance, per-project SWMS and SDS | Reference |
| Plant and equipment | `/dashboard/plant*` | Working | Type-specific onboarding, mandatory files, meters, pre-start, service, moves, operators | Reference |
| Incidents | `/dashboard/incidents*` | Working | Nine types, gated process, injury classification flags notifiable, notification and insurer records, investigation, actions, plant link | Full |
| Hazards and near misses | `/dashboard/hazards`, `/portal/hazard` | Working | Own short report and register, feeds the incident graphs | Full |
| Corrective actions | `/dashboard/actions` | Partial | Owner, due, status, control level; no close-out evidence, owner is a name string, hard delete | Part |
| Risk register | `/dashboard/risks` | Partial | 5x5 matrix, residual rating, owner, review date, alerts; controls are one text box (see W-1) | Part |
| SWMS | `/dashboard/swms*` | Partial | Steps, versioning with supersede, per-worker sign-off, AI draft; no timestamped signature, no high-risk category list | Part |
| Inspections | `/dashboard/inspections*` | Partial | Built-in and custom templates, schedules, pass/fail/na with notes and files, fail raises an action; no scoring, no audit programme | Part |
| Workers and tickets | `/dashboard/people` | Partial | Tickets with expiry and alerts; no evidence file on a ticket, no verification, hard delete orphans references | Part |
| Training matrix | `/dashboard/training` | Partial | Six fixed competencies read from tickets; no role requirements, no courses or training records | Part |
| Inductions | `/dashboard/inductions` | Working | Per-project, topics, sign-off; topics are not editable (known) | Part |
| Subcontractors | `/dashboard/subcontractors`, `/portal/*` | Working | Prequalification checks, insurance documents with expiry, invitations, onboarding, finish and close | Full |
| Permits to work | `/dashboard/permits` | Partial | Kinds with check lists, request and approve; the data model has a single approver and no isolation, multi-party sign-off or handback record | Part |
| Site access and visitors | `/dashboard/visitors`, project Site access tab | Working | Gate log, visitor sign-in and out, contractor requests, white card rule | Part |
| Meetings and consultation | `/dashboard/toolbox`, `/prestart`, `/consultation` | Working | Templates, attendees, signatures (pad), AI-assisted set-up, worker sign via `/me` | Part |
| Emergency | `/dashboard/emergency` | Partial | Drill records with next-due and alerts; no emergency plan, warden or first aider register, evacuation record | None |
| Documents | `/dashboard/documents` | Partial | Version label, owner, review date, sign-off, files; no version history or approval flow | Part |
| ISO Vault | `/dashboard/iso-vault*` | Working | Generated 45001, 14001 and 9001 document sets with print and Word export; purchase is simulated | n/a |
| Reports | `/dashboard/reports` | Partial | LTIFR, TRIFR, compliance, incidents, hours; CSV; no real PDF, no management review pack | n/a |
| Audit log | `/dashboard/audit` | Partial | Filterable, CSV and JSON "audit pack"; see D-1: no real dates, fixed actor | n/a |
| Environment and waste | `/dashboard/environment*` | Working | Loads, dockets (AI read), facilities, reports, rules, role gate (demo), 31+12 tests | Full |
| AI toolkit and Assistant | `/dashboard/ai`, `/assistant` | Working (untested with a real key) | One-shot tools, streaming chat, 50 tools, autonomous mode with a change cap | n/a |
| Settings and billing | `/dashboard/settings` | Working (simulated) | Company, members and roles (not enforced), notifications toggles, plan changes, card, invoices | n/a |
| Subcontractor portal, worker profile | `/portal/*`, `/me/*` | Working | Separate shells; identity is a flag in local storage | n/a |

### 2.2 Project-management extras

Programme, Site diary, Drawings, RFIs, Defects, Photos, Site notices, Mobile "More" menu: **Working**. Reasonable CRUD with attachments and audit entries; they are not part of WHS compliance and are not audited further. Defects and drawings still hard-delete.

### 2.3 Smoke-test result

All 74 static routes return 200. Fifteen pages loaded in the browser with no console errors. The dashboard is usable at 375px; the phone tab bar, quick-add sheet and full-page forms work. Dynamic routes with an unknown id show an empty state rather than crashing (checked for incidents).

## 3. Match to the Projects, Chemicals and Plant standard

| Standard element | Modules that have it | Modules that do not |
|---|---|---|
| Full-page creation flow with review | Projects, Chemicals, Plant, Incidents, Hazards, Meetings | Risks, SWMS, Inspections start, Permits, Documents, Drills, Visitors, Workers, Tickets, Subcontractors, Actions (all still use the older single `Modal` form, now rendered as a page) |
| Everything mandatory, including a file | Chemicals, Plant, Incidents, Hazards | Risks, SWMS, Permits, Inspections, Documents (file optional), Tickets (no file field), Drills |
| Problems list instead of browser tooltips | Chemicals, Plant, Incidents, Hazards, Projects | Most `forms.tsx` and `forms2.tsx` forms rely on `required` attributes |
| Hold point / approval lifecycle | Chemicals, Plant, Subcontractor onboarding, Permits (basic) | Documents, SWMS (no approval before Active), Inspections |
| Alerts in `attention.ts` | Nearly all | Documents have review alerts; SWMS and Inspections partial; Actions only when overdue |
| Assistant tool coverage | 50 tools incl. chemicals, incidents | No tools for plant onboarding, SWMS edit, inspections results, documents sign-off |
| Help article | Present for most areas | Check at Phase 2 |

## 4. Findings by area

IDs are stable so the plan can refer to them. Evidence is a file and line where one exists.

### 4.1 Security and privacy

| ID | Sev | Finding | Evidence | Impact |
|---|---|---|---|---|
| S-1 | Critical | No authentication. Sign in accepts any email and password and any route is reachable without signing in. | `src/app/login/SignInForm.tsx:36`, `DemoStore.tsx:3817` (`signInAs`) | Anyone can open any dashboard, portal or worker page; nothing is protected |
| S-2 | Critical | No server-side authorisation and no tenant isolation. There is one workspace per browser. Roles exist but only the Environment module reads them, and that gate is client-side. | `lib/env/permissions.ts` (comment says so), `Role`/`ROLES` in `data.ts` | A worker role can do everything an owner can; multi-company hosting is impossible |
| S-3 | High | The AI routes accept unauthenticated requests. The "same-origin" check is skipped when there is no `Origin` header (curl, scripts), the rate limit is keyed on `x-forwarded-for` (spoofable) and held in memory (reset on every serverless cold start or per instance). | `lib/ai-server.ts:33-37`, `:9-11` | Anyone who finds the URL can spend the Anthropic key's budget |
| S-4 | High | No request body size limit before `req.json()`; limits are applied after parsing (`MAX_FILE_B64` and `MAX_TEXT` checks run after the body is read). | `api/ai/route.ts:417-437`, `api/ai/chat/route.ts:123-139` | Memory and cost abuse |
| S-5 | High | Workspace data, including worker names, tickets and injured persons' details, is sent to the Anthropic API as context. There is no privacy notice, consent, data-handling statement or retention setting. Injury details are health information. | `lib/ai-context.ts`, `api/ai/chat/route.ts:139-160` | Privacy Act and customer-trust exposure; needs a policy decision and a redaction option |
| S-6 | High | Assistant "autonomous" mode lets model output change records. Uploaded documents and waste dockets are model input, so text inside them can try to steer the tools (prompt injection). There is a change cap and an audit entry, but no confirmation for destructive or notifiable-relevant actions beyond the mode switch. | `assistant/agent.ts`, `lib/agent-tools.ts` | Records changed by injected text |
| S-7 | Medium | Signup collects a full card number, expiry and CVC-style fields in client code. Only brand, last four and expiry are stored, which is correct for a demo, but a real launch must use the processor's hosted fields so card data never touches this app. | `signup/SignUpForm.tsx`, `lib/card.ts` | PCI scope if shipped as is |
| S-8 | Medium | No security headers (CSP, `X-Frame-Options` or `frame-ancestors`, `Referrer-Policy`, `Permissions-Policy`). | `next.config.ts` | Clickjacking and weaker XSS containment |
| S-9 | Medium | Uploads are checked by extension and size only (10 MB), stored in IndexedDB, opened via `blob:` URL. There is no content sniffing or malware scanning. Acceptable while files never leave the browser; not acceptable once uploaded to a server. | `lib/files.ts` | Needs a proper pipeline with the backend |
| S-10 | Medium | The service worker keeps up to 40 visited dashboard pages in the cache, and signing out does not clear them. On a shared site-office device the next person could see cached pages. | `public/sw.js` | Data exposure on shared devices |
| S-11 | Low | Dependencies: `npm audit` shows 0 vulnerabilities. Patches available: Next 16.5.2, React 19.3.1, SDK 1.22, Tailwind 4.3.5. | `npm outdated` | Housekeeping |
| S-12 | Info | Output escaping is sound: the Markdown renderer escapes before formatting, and the `dangerouslySetInnerHTML` uses are limited to that renderer, JSON-LD and the theme bootstrap script. | `lib/iso/markdown.ts:1-12` | None |

### 4.2 Data integrity and audit trail

| ID | Sev | Finding | Evidence | Impact |
|---|---|---|---|---|
| D-1 | Critical | The audit log has no real date. Each event stores `day: "Today"` and a time like `10:31`. The actor is the hard-coded person `me` ("Sam Kowalski") unless the portal or a worker profile is active. The page says entries cannot be edited, but they sit in editable browser storage. | `DemoStore.tsx:385-430` (`ev`), `data.ts` (`me`), `audit/page.tsx` | A log that cannot say when or who is not an audit trail |
| D-2 | Critical | All data lives in one browser. Clearing site data, a new device, or another person opening the same login loses or splits the records. There is no backup, export-and-restore, or sharing between a consultant and their client. | `DemoStore.tsx:245-330` | Cannot be a system of record |
| D-3 | High | Persistence failures are silent. `writeSaved` catches a full or blocked `localStorage` and carries on with the in-memory copy, so the screen shows a saved change that is gone on reload. The whole workspace is one string (roughly 5 MB browser limit), so the limit will be hit as records and audit entries grow. | `DemoStore.tsx:320-331` | Silent data loss |
| D-4 | High | Schema changes discard data. `valid()` rejects a save that lacks a newly required list and the app falls back to the seed; the storage key is also bumped for each release (v10 to v14 so far). | `DemoStore.tsx:250-300`, `KEY` | Every release resets a real user's records unless it is migrated by hand |
| D-5 | High | Hard deletes and orphans. `removeWorker`, `removeRisk`, `removeTalk`, `removeTicket`, `removeAction`, `removeDoc`, generic `remove()` (audit note optional), plus delete buttons on defects, diary, drawings. Deleting a worker leaves the id in SWMS `required` and `signed`, meeting `expected` and `signatures`, incident `injured.workerId`, plant operators and gate records. | `DemoStore.tsx:1157`, `:1465`, `:1527`, `:3153` | Broken references; WHS records lost (retention) |
| D-6 | High | People and owners are free-text names, not ids: `Risk.owner`, `Swms.owner`, `Action.owner`, `Doc.owner`, `Permit.approver`. Renaming a person breaks every link. | `data.ts:173,187,447,617,1259` | Cannot answer "what is Sam responsible for" reliably |
| D-7 | Medium | SWMS and document sign-offs are arrays of worker ids (`signed: string[]`) with no timestamp, version signed, device or signature image. Meetings do capture signatures. | `data.ts:172,1262` | Weak evidence that a worker read a given version |
| D-8 | Medium | Statuses are string unions per module with no shared lifecycle or transition guard, except incidents. For example an Action is just Open or Done, with no closed-by, closed date or effectiveness check. | `data.ts:441-452` | Inconsistent close-out; no verification |
| D-9 | Medium | Ids come from `Math.random()` plus time, and the generator is copied in four places. Collision risk is low at this scale but not acceptable server side. | `DemoStore.tsx:346`, `TemplateEditor.tsx:32`, `SiteOnboardingForm.tsx:30`, inline in `IncidentCards.tsx:962`, `ProjectFields.tsx:222` | Duplication; replace with server ids |
| D-10 | Low | Time zone: all dates use the browser's local time. Fine for one site; an organisation spanning zones needs a stated rule. | `lib/format.ts:30` | Edge cases at midnight |

### 4.3 Bugs and broken flows

No crash or broken flow found in the smoke test. Issues found by reading and probing:

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| B-1 | Medium | Assistant `report_incident` and `add_chemical` create records that skip the mandatory fields the forms now enforce (no injury classification, files, plant link, SDS file). The incident process gate and the tool's reply flag what is missing, but an assistant-reported fatality is not flagged notifiable until a person classifies it. | `assistant/agent.ts:898-950`, `:1577` |
| B-2 | Medium | Roles can be assigned in Settings but have no effect outside the Environment module, so the Settings screen implies protection that does not exist. | `settings/page.tsx:223-275` |
| B-3 | Low | The "Notifications" toggles (tickets, insurances, actions, incidents) only hide items from the in-app list. Nothing is sent. | `lib/attention.ts:122-219` |
| B-4 | Low | `ProjectForm` in `forms.tsx` is now unused after the new-project page. | `forms.tsx` |
| B-5 | Low | Sign-in "Forgot password" prints a success-style message for any address without sending anything. | `SignInForm.tsx:44-50` |

### 4.4 Performance

| ID | Sev | Finding | Evidence |
|---|---|---|---|
| P-1 | Medium | Every change rewrites and re-parses the whole workspace JSON on the main thread, and every `useStore()` / `useScope()` consumer (107 call sites) recomputes on any change. Fine with seed data, slow with a year of records. | `DemoStore.tsx:320`, `scopeOf` |
| P-2 | Medium | The 4,000-line store and 4,200-line seed (`data.ts`) are in the client bundle of every dashboard route. Total JS chunks are 2.8 MB uncompressed; the largest is 224 KB. | `.next/static/chunks` |
| P-3 | Low | Only 71 `useMemo`/`useCallback`/`memo` uses; lists are unvirtualised. Not a problem now. | grep |
| P-4 | Info | No N+1 queries or missing indexes, because there is no database. These become the main risks once one is added. | n/a |

### 4.5 UX and accessibility

| ID | Sev | Finding |
|---|---|---|
| U-1 | Medium | Two form generations. Chemicals, Plant, Incidents, Hazards and Projects use the full-page flow with a "problems" list. About a dozen older forms (`forms.tsx`, `forms2.tsx`) use browser `required` tooltips and optional files. |
| U-2 | Medium | 25 uses of `window.confirm` and `alert` for deletes; they are unstyled, not accessible in the PWA, and some delete records (D-5). |
| U-3 | Medium | Loading, empty and error states exist on most pages (`EmptyState`, "Loading project") but there is no error boundary and no handling for storage failure (D-3) or AI failure beyond a message. |
| U-4 | Low | Accessibility basics are present (labels, 149 `aria-label`s, `role="status"`/`alert` in 24 files, listbox keyboard handling in `Select`). Not verified: focus order on full-page forms, contrast in dark mode, screen reader pass, touch target audit on every page. |
| U-5 | Low | Mobile is a strength: tab bar, quick-add, camera capture, 16 px inputs, no overflow on the pages checked. Offline use is partial (see 1.5). |
| U-6 | Low | Spelling and terms are generally Australian English. Not audited line by line; Phase 3 should run a pass for "organisation", "licence", "PCBU" and similar, including the AI prompts. |

### 4.6 Code health

| ID | Sev | Finding |
|---|---|---|
| C-1 | Medium | `DemoStore.tsx` (3,958 lines) and `data.ts` (4,235) hold types, seed data, all mutations and all selectors. Hard to change safely, and nearly untested. |
| C-2 | Medium | Test coverage is thin where the risk is highest: incident notifiable rules, attention engine, expiry and risk maths, store migrations, billing. See 1.7. |
| C-3 | Low | Duplicated helpers: id generators (4), the `field` class string (4), date and CSV download helpers, per-module copies of "problems" logic. |
| C-4 | Low | Lint and types are clean (0 errors, 0 warnings, strict TS). 22 `eslint-disable`/`any`/`ts-ignore` occurrences. |
| C-5 | Low | No CI, no pre-commit hook, no deploy configuration, README is out of date (still calls it a marketing site). |
| C-6 | Low | Next, React and SDK are a few patch versions behind (S-11). |

## 5. WHS gap analysis

Status uses the same four ratings. "Priority" is my view of importance to a working WHS system, not effort.

| Requirement | Status | What exists | Gap | Priority |
|---|---|---|---|---|
| **W-1 Hazard and risk register**: hierarchy of controls, risk matrix, residual risk, review dates | Partial | 5x5 matrix, inherent and residual rating, owner, review date, status, review alerts. Hierarchy of control is used only for incident actions. | Controls are one free-text field with no level, owner or verification. No link between a risk, its SWMS, an incident or an action. No risk assessment record (who, when, consulted). No history. | High |
| **W-2 Incidents and near misses**, notifiable flagging (WHS Act ss 35 to 38) | Working | Nine types, injury classification where Inpatient and Fatality flag notifiable instantly, the regulator's tests as a tick-list, notification record (method, reference, who, time, written follow-up), insurer record, "leave the site undisturbed" prompt, near miss and hazard register, state regulator by profile. | Tests are not labelled with the Act's section numbers (deliberately, none invented); a plain "this is ss 35 to 38" reference needs your confirmation. No worker's compensation claim or return-to-work link. No privacy limit on who sees injured-person details (no roles). | Medium |
| **W-3 Investigations and corrective and preventive actions**: owners, due dates, close-out | Partial | Investigation card scaled by potential, cause factors, witnesses, review, actions with owner, due, status and control level. | Close-out has no evidence, closer, date or effectiveness check. Owners are names (D-6). No escalation or reminder when overdue except the in-app list. | High |
| **W-4 SWMS for high risk construction work** | Partial | Steps with task, hazard, controls, risk; versions with supersede; assigned workers must sign; AI draft; "high risk work" flag. | No selection from the high risk construction work categories in the WHS Regulation; no residual risk; no responsible person per control; no link to plant, chemicals, permits or licences; no review-after-incident trigger; sign-off lacks timestamp and version evidence (D-7); no consultation record. | High |
| **W-5 Inspections and audits** | Partial | Built-in templates, recurring schedules, pass, fail and n/a with notes and photos, failures raise actions. | No scoring, no audit programme, no inspector sign-off, no corrective-action verification loop, no management review. | Medium |
| **W-6 Training, licences and competency** with expiry alerts | Partial | Tickets with expiry and warn days, training matrix across six fixed competencies, per-project inductions, expiry alerts. | No evidence file or verification on a ticket, no role or task competency requirements, no training courses or records, no refresher scheduling, no licence-class to task mapping. | High |
| **W-7 Contractor management and prequalification** | Working | Prequal checklist, insurance and licence documents with expiry, approval gate, invitations, site onboarding hold point, finish and close. | No scoring, no contractor safety performance (their incidents and rates), no minimum insurance values or periodic review. | Medium |
| **W-8 Chemical register and SDS currency** | Working | Reference module: SDS 5-year currency, dangerous goods thresholds and manifest, silica guidance. | Not linked to SWMS steps or risks; no health monitoring or exposure record. | Low |
| **W-9 Plant register, registration and maintenance** | Working | Reference module: onboarding, registration and design docs, pre-start, service by date or meter, moves, operators, incidents link. | Not linked to SWMS or risks; no automatic "out of service" hold after a plant incident. | Low |
| **W-10 Psychosocial hazard management** (NSW Code of Practice, 2021) | Missing | Only generic wording in the generated ISO 45001 documents. | No psychosocial hazard identification and risk assessment, no consultation record, no reporting channel, no controls or review. Needs a module designed around the hazards named in the Code. | High |
| **W-11 Consultation** (HSRs, committees, toolbox talks) | Partial | Toolbox talks, pre-starts, WHS meetings with templates, attendance and signatures. | No register of elected HSRs, work groups, training and terms; no health and safety committee records; no consultation on specific changes or risk assessments; no issue-resolution tracking. | High |
| **W-12 Document control and version history** | Partial | Document register with version label, owner, review date, sign-off and files. SWMS keep superseded versions. | No version history for documents, no approval workflow, no controlled-copy or obsolete archive, no change log. | Medium |
| **W-13 Dashboards, reporting and export** (PDF and CSV) | Partial | LTIFR and TRIFR, compliance and incident reports, project dashboards with graphs, audit log CSV, JSON audit pack, print to PDF for documents. | No true PDF generation, no management review pack, no scheduled reports, hours depend on diary entries, no officer due diligence report. | Medium |
| **W-14 Notifications and reminders** for due and expiry dates | Partial | An in-app attention engine and bell covering most due, expiry and hold items, with toggles. | Nothing leaves the app: no email, SMS or push, no daily digest, no escalation, no per-person preferences. The alerts only work when someone opens the app. | High |
| Emergency management | Partial | Drills with next-due, project emergency details. | No emergency plan, warden and first aider register, evacuation records. | Medium |
| Health monitoring, fatigue, drugs and alcohol, return to work | Missing | Mentioned in generated documents only. | Not built. | Medium |
| Officer due diligence reporting | Missing | n/a | Not built. | Low |

## 6. Top 10 problems

1. **No backend, database or real login.** Everything is in one browser (S-1, S-2, D-2). It cannot yet be relied on as a record.
2. **No tenant isolation or enforced roles.** Settings imply protection that does not exist (S-2, B-2).
3. **The audit log is not an audit trail.** "Today" instead of a date, a fixed actor, editable storage (D-1).
4. **Unauthenticated AI endpoints** with spoofable limits and no body-size guard (S-3, S-4).
5. **Worker and injury data goes to a third-party AI** with no privacy notice or redaction (S-5).
6. **Silent data loss**: save failures swallowed, and releases reset data (D-3, D-4).
7. **Hard deletes and name-string references** leave orphans and lose WHS records (D-5, D-6).
8. **Alerts only exist inside the app**; no email, SMS or push (W-14).
9. **Risk and SWMS are unstructured**: free-text controls, no hierarchy per control, sign-off without timestamp, no links between risks, SWMS, incidents and actions (W-1, W-4, D-7).
10. **Missing or thin WHS modules**: psychosocial, HSR and committee records, competency, emergency plan, health monitoring (W-10, W-11, W-6).

Close behind: thin tests on the highest-risk logic (C-2), no CI or deploy setup (C-5), and two generations of forms (U-1).

## 7. Recommended order of work

This follows your phase order, with one honest change: the Critical items cannot be patched in the front end, so Phase (a) becomes "decide and stand up the backend".

1. **Decisions first** (section 9). Without them, nothing in (a) or (b) can start.
2. **(a) Critical**: backend with a real database, authentication, per-organisation isolation and enforced roles; move the store behind an API with server-side validation; real timestamps and actors in an append-only audit log; lock down the AI routes (auth, body limits, durable rate limit); security headers; clear caches on sign-out; data export and restore.
3. **(b) Foundations**: id and validation layer shared by client and server, soft delete and referential integrity (ids not names), a shared form and "problems" pattern, error boundary and save-failure handling, notification service (email first), tests around incident rules, attention engine, expiry and risk maths, store or API contracts, plus CI.
4. **(c) Bring modules up to standard**, in this order: Risks and SWMS (with the structured controls and the links), Actions close-out, Workers and tickets with evidence, Inspections, Permits, Documents with history, Emergency, Subcontractors polish.
5. **(d) New modules**: psychosocial hazards, HSR and committee register, competency and training records, emergency plan and wardens, health monitoring, return to work.
6. **(e) Performance, polish, mobile, accessibility.**
7. **(f) Reporting, dashboards, notifications** (management review pack, true PDF, scheduled digests).

## 8. Other notes

### 8.1 Branches and the open PR

I am still on `claude/changes`, which is PR #5 (projects, incidents, hazards, merge with main). I have not created an `overhaul/<area>` branch: Phase 1 only adds this file (left uncommitted), and earlier in this project you told me never to create or switch branches. For Phase 3 I will create `overhaul/<area>` branches as your new brief says, **once you confirm that replaces the earlier rule and decide whether PR #5 merges first** (the overhaul builds on it).

### 8.2 Behaviour a coworker or users may rely on

Not an issue yet, but the backend move will change: the storage key and demo reset, the Assistant (it acts on the in-browser store), the ID formats, the portal and worker identity model, and the simulated billing. Each will be flagged in the plan with a migration note.

### 8.3 Things for you to confirm

- **"WHS Regulation 2025"**: your brief names it. I could not confirm that from this codebase, which refers only to "the WHS Regulation". Please confirm the instrument you want cited so the UI and AI prompts do not name the wrong one.
- **Notifiable incident references (ss 35 to 38)**: I will not add section numbers or timeframes to the UI until you confirm the wording you want, per the project rule never to invent legislation text.
- **Psychosocial**: the module will follow the hazards named in the NSW Code of Practice (2021); I will list them from the Code itself and ask you to review before building.

## 9. Decisions I need from you before Phase 2

1. **Backend**. Options: (a) Postgres with an auth library on the existing Next.js app, hosted in an Australian region; (b) a managed backend such as Supabase (Postgres, auth and storage, with an AU region). I lean towards (b) for speed and row-level isolation, but this is your business decision: cost, data residency, who runs it, and whether your coworker has a preference.
2. **Tenancy**: one organisation per login, or consultants managing several client organisations (changes the model significantly)?
3. **Hosting and deploy**: where, and who owns the pipeline?
4. **Email provider** for notifications (and whether SMS is wanted).
5. **AI and privacy**: keep sending workspace data to the AI, redact personal fields by default, or make it opt-in per organisation?
6. **Existing demo data**: is anyone relying on data in a browser today? That sets how much migration support is needed.
7. **Branch rule**: see 8.1.
