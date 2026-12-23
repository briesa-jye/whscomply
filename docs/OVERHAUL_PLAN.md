# WHSComply overhaul: Phase 2 plan

Status: **draft for your approval. No code has been changed.** Companion to `docs/OVERHAUL_AUDIT.md` (finding ids S-, D-, B-, P-, U-, C-, W- refer to it).

## Progress

| Item | Status | Notes |
|---|---|---|
| Plan approved | Done | Approved with the stated assumptions (section 0). |
| Branch | Done | `overhaul/foundation`, cut from `main` at `791cefe`. PR #5 had already merged. |
| A0. Characterisation tests and CI | **Done and merged** | 3 new test files (`incidents`, `attention`, `billing`; 55 tests) and `.github/workflows/ci.yml`. Full suite: 22 files, 211 tests. Not yet covered: the store's `valid` and `migrate`, and its reducers, because they are not exported. Exporting them is a pure move that belongs with B5, so I left it. |
| Plant fleet (demo) | **Done and merged** | Branch `overhaul/plant-fleet`: Onboard plant only from Plant onboarding; off-site plant can be assigned to any allowed site (including the one it left) and is always inspected and approved on arrival; subcontractor portal gets filters, off-site, assign and a register view. Cross-builder sharing is C11. |
| C13 requirements (first slice) | **Done and merged** | Branch `overhaul/requirements` (stacked on `overhaul/plant-fleet`): builders add requirements per subject (subcontractor, worker, plant), per project, with an affected-count preview. Enforced on worker approval and sign-on, subcontractor approval and site onboarding approval, and plant submission and approval. Not yet: enforced on plant moves, an "add document" action for already-approved plant, Assistant tools, passport split (C12). |
| C14 worker onboarding | **Done and merged** | Branch `overhaul/worker-onboarding` (stacked on `overhaul/requirements`): builders and subcontractors add workers (name, mobile, role) and the worker, or an administrator for them, completes a full-page onboarding: white card for everyone, plus the licences the role needs with the class (RB or higher for riggers, SB or higher for scaffolders, crane class for crane operators). Number, expiry and a photo are mandatory. Unfinished onboarding blocks approval and sign-on. Workers on file before this are untouched. Not yet: verifying a crane class against the crane on site, plant operator competencies, link by SMS and a real worker login (backend), worker passport (C12). **[wording]** class list and minimums need Levi's confirmation. |
| C15 plant documents after approval | **Done and merged** | Branch `overhaul/plant-documents` (from `overhaul/worker-onboarding`): closes the gap in C13. Plant approved before a builder added a requirement can now be given the document from its profile (builder) or the subcontractor portal, and from the move page for the site it is going to. The move is blocked until the destination's requirements are on file and checked, and the check is repeated when the move is approved. A document is added unverified; the site staff verify it on the profile. A document of the same name is replaced, so a lapsed one is renewed the same way. Plant already working is not stopped. Not browser-tested: the portal copy of the card (same component) and approving a move end to end. |
| C16 form builder | **Done and merged (PRs #11-#17).** | `docs/FORM_BUILDER_DESIGN.md`. Decided by Levi: only Owners and Admins build, import and publish forms; forms are shared across the company. Enforced on the screens, in the store and in the Assistant. Not run with a live model (no API key). Open: starter template wording.
| C17 HRW licences and role requirements | **Done and merged (PRs #18-#21)** | `docs/HRW_LICENCES.md`. Branch `overhaul/hrw-data`, from main. 30 classes, 8 regulators, 22 HRW roles plus yellow card, gold card and VOC roles; matching, interim and expiry rules; 48 tests. H2 (branch `overhaul/hrw-worker`, stacked on H1): ticket fields, yellow and gold card kinds, old tickets read as "Not verified yet", blockers and onboarding use the new rules for the listed roles, `verifyTicket`; 34 more tests. H3 (branch `overhaul/hrw-onboarding`, stacked on H2): the onboarding form is now role, requirement cards, then one upload form with class chips. H4 (branch `overhaul/hrw-checks`, stacked on H3): licence checks page, 90/30/7 reminders, unchecked licences warn at approval and block sign-on, interim licences recorded, Assistant fields. Open: the register addresses for seven regulators (only Queensland's is known). |
| C12 passports, step 1 | **Step 1 done and merged (PRs #23 and #24); step 2 needs the backend** | `docs/PASSPORTS_DESIGN.md`. P1 (PR #23): licence and card checks are stored apart from the tickets, one set per builder (Levi chose that a second builder sees nothing of another's checks). Reversible, data-preserving (store key v14 to v15). P2 (PR #24): a read-only "Shared with" panel on the worker's own page and the subcontractor passport; "Stop sharing" is disabled until accounts exist. Consent wording is still to be supplied by Levi. Register addresses for the HRW checks were filled in by PR #25. |
| C18 site induction (hold point) | **Merged (22 Dec): I1 to I6** (data and rules, builder and PowerPoint import, worker induction and hold point, extras: declaration wording, audit export, suggested questions, PDF source read by the AI, and details the worker fills in before signing). The AI parts (suggested questions, PDF import) have only been tested with a mocked model; the live check is the last item in section 3 | `docs/SITE_INDUCTION_DESIGN.md`. A per-site induction built from slides (PowerPoint import), optional questions and a signed declaration, completed on the worker's phone or with a supervisor, with versions and re-induction. The hold point in `signOnBlockers` already exists. |
| C19 worker invites and contractor overview | **Merged (22 Dec)** | `docs/WORKER_INVITES.md`. Invite a worker by mobile (builder and subcontractor); the worker fills in their own name, role and licences; adding by hand is the second way. The subcontractors page is an overview list with a page per contractor, and Add subcontractor is a full page. No text is sent until the backend (an `sms:` link and Copy link now). |
| C20 email and text | **Merged** (#38, #39); expiry notices #40 | `docs/EMAIL_AND_TEXT.md`. Worker and subcontractor invites by email as well as mobile (mail app opens with the message written, or copy the link). Reminders can go by email and text to the user, each worker and each subcontractor's representative, with a preview of what would go out. SWMS, permit, induction and plant reminders with each person's own choice (#39). Every document with an expiry is flagged at 90, 30 and 7 days, on the day, and weekly while expired, to the builder, workers and subcontractors. Nothing is sent until the backend. |
| C21 Personnel | **Merged** (#41) | "Workers and tickets" is now **Personnel**: everyone, our workers or subcontractors' workers, one subcontractor at a time if wanted, with search and status. Each subcontractor's page lists all their workers. Same list component in both places (`WorkerDirectory`). Walkthrough screenshots for this guide retaken; other guides' pictures still show the old menu name. |
| C22 worker profile | **Built, awaiting review** | Selecting a worker opens a full page (`/dashboard/people/[id]`) instead of opening in the list: tickets and licences with check details and photos, each site and what stops them signing on, completed site inductions, SWMS, toolbox talks and documents signed, plant they operate, recent time on site, incidents where they were hurt and work assigned to them. Search results and subcontractor pages lead to the same page. |
| A1, A2 database | **Foundation applied** | See `supabase/README.md`. Uses one `records` table for now rather than a table per entity; client code and CI tests still to do. |
| A4 (first part) | **Built** | Signed-in companies load and save their records in Supabase; demo unchanged. See `supabase/README.md`. |
| A3, A5 onwards | Not started | |

## 0. Decisions made, and assumptions I am planning on

| # | Topic | Status | What the plan assumes |
|---|---|---|---|
| 1 | Backend | **Decided: Supabase** | Postgres, Auth, Storage, row-level security, in the Sydney region (ap-southeast-2). |
| 2 | Tenancy | Not yet answered | One organisation per sign-up, but the schema uses a many-to-many `memberships` table from day one so a consultant can later belong to several client organisations. The switcher UI is deferred. |
| 3 | Hosting and deploy | Not yet answered | A Node host with an Australian region (Vercel Sydney assumed). Nothing in the plan is host-specific except the cron trigger in B4. |
| 4 | Email and SMS | Not yet answered | Behind small `Mailer` and `Sms` interfaces; providers chosen at B4. SMS is now needed for worker invites (C19), which today only open the phone's messaging app. |
| 5 | AI privacy | Not yet answered | Default is to redact personal fields (worker names, injured-person details) before sending context to the AI; an organisation owner can opt in to full context. |
| 6 | Existing demo data | Not yet answered | The current in-browser workspace stays as a **demo mode** (so marketing, tests and anything your coworker relies on keep working) and can be imported into a real organisation. |
| 7 | Branches | Needs your OK | One `overhaul/<area>` branch per phase item group, cut from `main` after PR #5 merges. Nothing is merged without your review. |
| 8 | Legislation wording | Needs your input | No section numbers, penalties or timeframes in the UI until you confirm the instrument and wording (audit 8.3). Items that need it are marked **[wording]**. |

If any assumption is wrong, tell me and I will re-cut the affected items. Items 2, 5 and 6 change the most.

## 1. Architecture target

**Principle: keep the UI contract, replace what is underneath it.** `useStore()` and `useScope()` have 107 call sites and the store has about 250 mutation actions, all written as pure reducers (`Saved => Saved` plus an audit entry). Rewriting every screen and action at once would be slow and risky. Instead:

1. **Adapters.** Introduce a storage interface behind the existing store. `LocalAdapter` is today's behaviour (demo mode). `SupabaseAdapter` persists to Postgres. Screens do not change.
2. **Interim write path (diff-sync).** The adapter runs the existing reducer on the in-memory state, diffs the collections by id, and sends the changed rows to the server in one transaction with an expected `version` per row (optimistic concurrency). The server validates, applies, stamps the audit event and returns the new versions. This gets every module onto a real database quickly.
3. **Rule-heavy flows move to the server module by module.** Incident gating and notifiable flagging, SWMS signing, action close-out, onboarding hold points and Assistant writes become server actions that reuse the same pure TypeScript rules (`lib/incidents.ts`, `lib/attention.ts`, etc.) and are validated with shared schemas. Each one replaces its reducer when its module is brought up to standard in Phase C.
4. **Reads** use Supabase from the browser under row-level security, so isolation is enforced by the database, not by the UI.

**Honest limits of the interim design:** the browser loads the whole organisation's data (fine for tens of projects, not for years of gate logs, so Phase E adds pagination); two people editing the same row get a conflict prompt rather than a merge; the diff-sync layer is deliberately temporary.

**Data model (hybrid).** Each entity table has real columns for what must be constrained, indexed or secured, plus a `data jsonb` column for the rest, so 40 types do not need redesigning on day one:

```
id uuid pk, org_id uuid not null, project_id uuid null,
status text, due/expires/review date columns where the module has them,
data jsonb not null,
version int not null default 1,
created_at, created_by, updated_at, updated_by, deleted_at, deleted_by
```

High-value modules (incidents, risks and controls, actions, SWMS and signatures, people, tickets, documents) are normalised in Phase C. Everything else can stay hybrid until it earns it.

**Core tables**

- `organisations`, `profiles` (one per auth user), `memberships (user_id, org_id, role)`, `org_links` (builder to subcontractor visibility), `people` (see B2), `files`, `audit_events`, `notification_prefs`, `outbox` (emails to send), `ai_usage`.
- RLS: a user reads a row only if they have a membership in its `org_id`; writes also check role. Subcontractors and workers see only rows shared with them through `org_links` or their own person record. Helper SQL functions `is_member(org)` and `has_role(org, role)` keep policies short.
- **Audit**: `audit_events` is insert-only (no update or delete privileges), `occurred_at timestamptz default now()`, actor from `auth.uid()`, before and after values, and a hash chain (`prev_hash`) to make tampering detectable. Written by database triggers, so no code path can skip it.
- **Files**: private Storage bucket, path `{org_id}/{entity}/{id}/{uuid}`, signed URLs, size and type allow-list, SHA-256 and uploader in `files`.
- **Auth**: Supabase Auth with email verification and password reset, optional TOTP for Owner and Admin. Route protection in `src/proxy.ts` (this Next version renamed `middleware` to `proxy`; its docs are in `node_modules/next/dist/docs/app/api-reference/file-conventions/proxy.md`) plus server-side checks on every action and route handler, because the proxy alone is not a security boundary. With `cacheComponents` on, authenticated pages must be dynamic; I will read the caching docs again before wiring this.
- **Migrations**: Supabase CLI SQL migrations in `supabase/migrations/`, each paired with a tested down script. Existing data is preserved by expand, backfill, then contract in separate releases. There is no production data yet, so v1 is a clean create; the real data-preserving migrations start at B2 and C1.

**New dependencies (one-line reason each)**

| Package | Why |
|---|---|
| `@supabase/supabase-js` | Database, auth and storage client |
| `@supabase/ssr` | Cookie-based sessions in Next.js server code |
| `zod` | One schema per entity shared by forms and server actions, so client and server validate the same rules |
| `supabase` (dev, CLI) | Migrations, local database, RLS tests |
| `@playwright/test` (dev) | End-to-end tests of critical flows and an accessibility smoke test |
| An email provider SDK (B4) | Sending notifications; chosen after decision 4 |
| A PDF library (F1) | Real PDF output; chosen then, with a justification |

## 2. How each item is written

**Size**: S about a day, M two to four days, L a week or more, for one developer working with me; rough.
**Flags**: **MIG** needs a schema migration; **BEH** changes behaviour your coworker or existing users may rely on; **DEC** waits on a decision; **[wording]** needs legislation wording from you.
Every item ends with the same gate: build, lint, type check and the full test suite pass, then a summary with manual checks, then I stop.

---

## Phase A. Critical fixes (security, data loss, broken core)

Goal: a real, secured, multi-user system of record with a trustworthy audit trail. Fixes S-1 to S-10, D-1 to D-5, B-2, B-3.

**A0. Pin current behaviour and add CI** (S, no flags)
- Files: new `src/lib/__tests__/*` and `src/components/app/__tests__/*`, `.github/workflows/ci.yml`.
- Approach: characterisation tests for what the later changes will touch: incident rules (`incidentSteps`, `nextToDo`, notifiable and classification flags), `attention.ts` per kind, expiry and risk maths, store `valid` and `migrate`, billing proration, Assistant tool validation. CI runs `tsc`, `eslint`, `vitest` and `next build` on every pull request.
- Risk: low. Test: it is the tests. Done when they pass on today's code unchanged.

**A1. Supabase project, local dev and secrets** (S, **DEC** 1, 3)
- Files: `supabase/config.toml`, `.env.example`, `src/lib/supabase/{client,server}.ts`, README.
- Approach: Sydney project, local stack via CLI, separate dev, staging, production keys, service-role key server-only, documented secret rotation.
- Risk: low. Test: connection check in CI against the local stack.

**A2. Schema v1, row-level security and cross-tenant tests** (L, **MIG**)
- Files: `supabase/migrations/0001_*` onward with `down` scripts, `supabase/tests/*.sql` (pgTAP).
- Approach: tables from section 1, helper functions, policies for every table, audit triggers, indexes on `(org_id, project_id)` and on every due or expiry column.
- Risk: high (policy mistakes leak data). Mitigation: deny by default, a policy test for every table and role, and a "user in org A cannot read, write or count org B" test that runs in CI. Test: pgTAP plus migration up, down, up.

**A3. Authentication, roles and route protection** (L, **BEH**)
- Files: `login/SignInForm.tsx`, `signup/SignUpForm.tsx`, `src/proxy.ts`, `src/lib/auth/*`, `settings/page.tsx` members section, `lib/env/permissions.ts` generalised into a shared `can(role, action)`.
- Approach: real sign-up, sign-in, verification and reset; membership invitation by email; roles enforced in the database and in every server action; Settings shows only what is enforced (fixes B-2); sign-out clears the service worker caches and session (S-10); the subcontractor portal and worker profile become account types with their own access paths.
- Behaviour change: `/dashboard`, `/portal` and `/me` require a login; the "view the subcontractor portal" demo switch only exists in demo mode.
- Risk: high. Test: Playwright tests for each role and each protected route, plus the RLS tests from A2.

**A4. Persistence adapters and visible save state** (L, **BEH**)
- Files: `src/components/app/DemoStore.tsx` (split out the adapter seam only), new `src/lib/store/{adapter,local,supabase,sync}.ts`, a `SaveStatus` indicator in `AppShell`.
- Approach: section 1 steps 1 and 2. A failed or offline save is shown and queued, never silent (fixes D-3); storage-key bumps stop resetting data in real mode (D-4); demo mode keeps today's behaviour.
- Risk: high (central to everything). Mitigation: contract tests run the same suite against both adapters. Test: contract tests, a forced-failure test, a two-tab conflict test.

**A5. Trustworthy audit trail** (M, **MIG**, **BEH**)
- Files: audit triggers (A2), `audit/page.tsx`, `DemoStore.tsx` `ev()`, `lib/ai-context.ts`.
- Approach: real timestamps, real actor, before and after values, append-only, hash-chain verification action on the audit page. Assistant writes recorded as "Assistant, acting for <person>". Demo-mode events keep working but show their real date.
- Behaviour change: audit page columns and CSV (adds a full timestamp and an event id). Legacy events imported with "date not recorded".
- Test: trigger tests (every table writes an event, nothing can update or delete one), UI test of the page.

**A6. Lock down the AI routes and the privacy default** (M, **BEH**, **DEC** 5)
- Files: `lib/ai-server.ts`, all five `api/ai/**/route.ts`, `lib/ai-context.ts`, `agent-tools.ts`, Settings (AI and privacy card).
- Approach: require a session and organisation membership; strict origin check; durable per-organisation and per-user rate limit and monthly budget in `ai_usage`; read the body with a hard byte cap before parsing; redact personal fields by default with an owner opt-in; privacy notice before first use; Assistant writes executed through the same server rules (see C10).
- Test: unit tests for guard, cap and redaction; manual with a real key (I need one in the dev environment).

**A7. Security headers and cache hygiene** (S, **BEH**)
- Files: `next.config.ts` (or `proxy.ts`), `public/sw.js`.
- Approach: CSP (report-only for one release, then enforcing), frame-ancestors, referrer, permissions and nosniff headers; the service worker stops caching authenticated pages (it caches static assets and the offline page only) and drops caches on sign-out.
- Risk: medium (a strict CSP can break scripts); report-only first. Test: header test, Playwright check that no CSP violations are reported on the main flows.

**A8. Soft delete everywhere and "archive, don't delete"** (M, **MIG**, **BEH**, needs your OK)
- Files: store `remove*` actions, `window.confirm` call sites, list pages that show delete buttons.
- Approach: `deleted_at` instead of removal; workers and risks referenced elsewhere cannot be deleted, only archived; archived items are hidden by default with a "show archived" filter and are restorable by Admin and Owner. This changes a visible feature (delete), so **I will not do it without your approval**.
- Test: archive and restore per entity, referential tests, audit entries.

**A9. Import and export** (M)
- Files: `src/lib/importExport/*`, Settings.
- Approach: export a whole organisation as a documented JSON and per-register CSV; import a demo workspace JSON into a real organisation (ids remapped, files re-uploaded, audit events marked as imported). Provides backup and restore (D-2).
- Test: round trip: export, wipe, import, compare.

**Phase A exit:** a person can sign up, invite a colleague, record data that survives a browser reset, and no other organisation can see it. Manual checks: sign up with two organisations in two browsers, role matrix by hand, AI with a real key, offline and reconnect.

---

## Phase B. Foundations

Goal: shared building blocks so Phase C is repetition, not invention. Fixes D-6 to D-9, U-1 to U-3, C-1 to C-3.

**B1. Shared schemas and validation** (L)
- Files: `src/lib/schema/*.ts` (one zod schema per entity), form `...Problems` functions, server actions.
- Approach: start with entities that already have a "problems" function (incident, observation, chemical, plant, project) so no behaviour changes, then add the rest as modules are upgraded. The server action and the form call the same schema.
- Test: schema tests copied from today's problem lists; property-style tests for dates and ids.

**B2. People model** (L, **MIG**, **BEH**)
- Files: new `people` table and migrations, `data.ts` types (`owner`, `approver`, `presenter`, `reporter` become ids), all forms with an owner or approver field, `DemoStore.tsx`, Assistant tools.
- Approach: one `people` table for staff, workers and subcontractor contacts, linked to `auth.users` when they have a login. A migration maps existing owner names to people (exact match, otherwise a review queue). References use ids, so renames and archiving are safe (fixes D-6).
- Risk: high (touches many records). Mitigation: expand, backfill, verify, contract in separate releases; down script restores the name columns. Test: migration tests on the seed data and on deliberately messy data.

**B3. Shared form kit and confirmation dialogs** (M, **BEH**)
- Files: `components/app/{FormPage,Problems,MandatoryFile,ConfirmDialog,ErrorBoundary}.tsx`, route `error.tsx` and `not-found.tsx`.
- Approach: extract what Incident, Chemical, Plant and Project forms already do (full page, review, problems list, mandatory file) into reusable parts; replace the 25 `window.confirm` and `alert` calls; add error boundaries.
- Test: component tests (vitest with jsdom, one new dev dependency if needed, justified at the time), Playwright for one form per kind.

**B4. Notifications service** (L, **DEC** 4)
- Files: `supabase/functions/*` or a cron route, `lib/attention.ts` (reused as is), `notification_prefs`, `outbox`, Settings.
- Approach: a scheduled job runs the same `attentionFor` rules server-side per organisation, writes de-duplicated rows to `outbox`, sends via the `Mailer`; per-person preferences, a daily digest, and an escalation rule (overdue by N days goes to the manager). In-app bell keeps working. Push (PWA) is a later add-on.
- Behaviour change: the four existing toggles start to mean something; default on for Owners and Admins only.
- Test: rule-to-email unit tests with a fake mailer, de-duplication tests, a dry-run mode to preview what would be sent.

**B5. Split the store and remove duplication** (L, no flags)
- Files: `DemoStore.tsx` into `store/collections/*` and `store/selectors/*`, `data.ts` into types, seed and rules, shared `uid`, `field`, `download` and CSV helpers.
- Approach: mechanical, one collection at a time, with A0's characterisation tests green after every move. No behaviour change.
- Test: A0 suite plus the existing 99.

**B6. File pipeline** (M, **MIG**)
- Files: `lib/files.ts`, `Attachments.tsx`, `files` table.
- Approach: uploads go to private Storage with a size and type allow-list, magic-number content check, hash and uploader recorded; signed URLs for viewing; IndexedDB files imported at A9. Virus scanning is a **DEC**: I recommend a scan step before files are shared with other organisations, but it needs a service you choose.
- Test: upload rejects, signed URL expiry, cross-tenant access denied.

**Phase B exit:** one way to validate, one way to confirm, one way to attach a file, one way to notify; the store is in small files with tests.

---

## Phase C. Bring every existing module up to the Projects, Chemicals and Plant standard

Standard checklist for every item below: full-page creation with a review step, everything mandatory including a file where it is evidence, a problems list, a hold point or approval where the module needs one, audit entries, attention alerts, Assistant tool parity (executed server-side), a Help article, tests. Fixes U-1, D-7, D-8, B-1 and the W- gaps shown.

Order is by WHS value:

**C1. Risk register with structured controls** (L, **MIG**, **BEH**; W-1)
- Files: `risks/page.tsx`, `forms.tsx` `RiskForm`, `data.ts` `Risk`, new `risk_controls` table, `attention.ts`, `ai-context.ts`.
- Approach: each control is a row with hierarchy level, owner, due date and verified date; residual risk calculated from the controls; links from a risk to SWMS steps, incidents and actions; assessment record (who, when, who was consulted); history of reviews. The old free-text controls are kept as a legacy note and offered as "convert to controls".
- Behaviour change: the risk form and card change. Down script restores the text column.
- Test: migration of the seed, rating rules, link integrity.

**C2. SWMS** (L, **MIG**, **BEH**, **[wording]**; W-4, D-7)
- Files: `swms/page.tsx`, `swms/[id]/page.tsx`, `SwmsForm`, new `swms_signatures`, `portal/swms`, `me/*`.
- Approach: choose the high risk construction work categories from a list (sourced from the Regulation and confirmed by you), residual risk per step, a responsible person per control, links to plant, chemicals, permits and required licences, an approval step before Active, review triggers (after an incident or change), and signatures with timestamp, version signed and method (tap or drawn). Existing sign-offs imported as "signed, time not recorded".
- Test: sign and supersede flows, required-licence check, migration.

**C3. Actions and close-out** (M, **MIG**; W-3, D-8)
- Files: `actions/page.tsx`, `ActionForm`, `IncidentCards.tsx` actions card, `attention.ts`.
- Approach: owner by person id, closed by and date, close-out note with evidence file, effectiveness check date and result, escalation after N days overdue (feeds B4), one action model across incidents, inspections, risks and audits.
- Test: lifecycle and escalation tests.

**C4. Workers, tickets and inductions** (M, **MIG**; W-6)
- Files: `people/page.tsx`, `TicketForm`, `training/page.tsx`, `InductModal.tsx`.
- Approach: evidence file on every ticket, verified by and date, a licence verification record (manual first; an automated check is out of scope until you say), archive not delete, induction topics editable.
- Test: expiry, evidence and archive tests.

**C5. Inspections and audits** (M; W-5)
- Files: `inspections/*`, `InspectionStartForm`, `TemplateEditor.tsx`.
- Approach: inspector sign-off, optional scoring, corrective action verification loop, an audit programme view (what is due and what has been done), template versions.
- Test: scoring and programme tests.

**C6. Permits to work** (M; audit 2.1)
- Files: `permits/page.tsx`, `PermitForm`, `data.ts` `Permit`.
- Approach: isolation record, multi-party sign-off, handback and close-out, automatic expiry with an alert.
- Test: lifecycle tests.

**C7. Documents and version history** (M, **MIG**; W-12)
- Files: `documents/page.tsx`, `DocForm`, `DocumentForm`, `document_versions`.
- Approach: every upload is a new version; approval workflow with approver and date; superseded versions archived and viewable; read-and-acknowledge by workers; change summary.
- Test: version and approval tests.

**C8. First-generation forms to the standard** (L; U-1)
- Files: Drills, Visitors, Subcontractor, Worker, Ticket forms in `forms.tsx` and `forms2.tsx`.
- Approach: move each to the form kit (B3) with a problems list and mandatory evidence where applicable.

**C9. Subcontractor polish** (S to M; W-7)
- Approach: prequalification scoring, minimum insurance values, annual review reminder, contractor safety performance panel.

**C10. Assistant parity** (M, **BEH**; B-1, S-6)
- Files: `assistant/agent.ts`, `lib/agent-tools.ts`, new server action wrappers.
- Approach: Assistant writes run through the same server actions and rules as the forms, so nothing it creates can skip a mandatory step or a notifiable flag; destructive or notifiable-relevant tools always require confirmation, even in autonomous mode; add missing tools (plant onboarding, SWMS read, inspection results).
- Test: extend the 13 agent tests; prompt-injection test cases.

**C11. Plant fleet owned by the subcontractor, shared across builders** (L, **MIG**, **BEH**, **DEC** 2; needs the backend, A2 and A3)
- Why: today a subcontractor is a record inside one builder's workspace, so its plant cannot be reused with a second builder. Plant is onboarded once per builder and moves between that builder's sites (built on `overhaul/plant-fleet`).
- Approach: `plant_assets` belong to the subcontractor organisation (type, serial, photo, registration documents, service and maintenance history, off-site flag). `plant_placements` belong to a builder organisation and a site (`asset_id`, `org_id`, `project_id`, status, builder's verification of the documents, arrival inspection, operators, conditions). Row-level security: the owner sees all its placements; a builder sees its own placements and only the asset fields shared with it. Assigning an asset to another builder's site creates a new placement. Documents are uploaded once and travel with the asset. Verification is per builder and per site: each builder checks the documents against its own requirements (C13) and never relies on another builder's check. The arrival inspection is always done at every site, including when plant comes back from off site, because it may have been damaged elsewhere.
- Migration: each existing `Plant` row with an `ownerId` becomes one asset plus one placement, preserving ids in `legacy_id`. Down script collapses them back.
- Test: placement lifecycle, cross-builder isolation (builder A cannot read builder B's placements or inspection notes), asset edits visible to both builders.

**C12. Passports: subcontractor and worker identity owned by themselves** (L, **MIG**, **BEH**, **DEC** 2; the account part needs the backend)
- Why: a worker or subcontractor onboarded by one builder has to be onboarded again by the next. The record should belong to the worker or company (their passport: tickets, licences, inductions they hold, insurances, SWMS they have signed) and each builder keeps only its own approval of it.
- Approach, in two steps:
  1. **Now, in the demo:** separate what the person or company holds (the passport: documents, tickets, insurance, with their files) from what a builder decides (the approval for a site: approved or not, who verified, when, the site induction, conditions). Today both sit on the same `Worker` and `Subcontractor` records. Ids are stable and carry no builder name, so the records can move.
  2. **With the backend:** workers and subcontractors become real accounts. A builder invites them by email or by passport code; they accept and share the passport with that builder. Documents are uploaded once. Each builder verifies for itself, per site, against its own requirements (C13). A person's documents are theirs: they can see who they are shared with and withdraw sharing.
- Privacy and law: worker personal information (licence numbers, photos, medical and training records) needs a stated purpose, consent to share and retention rules under the Privacy Act. **[wording]** for the consent text.
- Test: share, withdraw, a builder cannot see another builder's decisions, one document upload serves two builders, expiry shows on both.

**C13. Onboarding requirements set by each builder** (L, **MIG**, **BEH**; **DEC** which accreditations to offer)
- Why: builders ask for different things. One may need federal accreditation (for example the Office of the Federal Safety Commissioner scheme, OFSC) on federally funded projects, and others will not. Requirements may differ by site as well as by builder.
- Approach: a requirements set per builder, with optional overrides per project, for each of subcontractor, worker and plant. Each requirement has a name, whether it is mandatory, whether it needs a file and an expiry, and optionally a condition (for example "on projects flagged federally funded"). Defaults reproduce today's requirements exactly, so nothing changes for existing users. The same engine feeds `approvalBlockers`, `plantBlockers` and the Assistant, and replaces the fixed lists in `plant-types.ts`, `TICKET_KINDS` and the subcontractor document kinds. I will add accreditation requirements by name only after you confirm the scheme and what evidence it needs (**[wording]**); I will not describe what any scheme requires from memory.
- Behaviour change: none by default. A builder that adds a requirement sees existing approvals flagged as "needs the new document", not revoked.
- Test: the default set matches today's blockers (pinned by tests that already exist), a project override adds to the builder set, a conditional requirement applies only where its condition is true.

**Phase C exit:** one standard across modules, with the checklist ticked per module in this file.

---

## Phase D. Missing WHS modules (most important first)

Each module is designed, shown to you as a short spec, and then built to the Phase C standard.

**D1. Psychosocial hazard management** (L, **MIG**, **[wording]**; W-10)
- Approach: hazard identification and risk assessment per workplace or role using the hazards named in the NSW Code of Practice (I will quote them from the Code and ask you to confirm), consultation record, reporting channel with confidentiality controls, controls using the hierarchy, review dates, and links to incidents and the risk register. Access restricted by role.
- Test: access-control tests are the priority.

**D2. Consultation register: HSRs and committees** (M, **MIG**; W-11)
- Approach: register of elected HSRs, work groups, training and terms; committee meetings and minutes with actions; consultation on a specific change or risk assessment recorded and linked; issue-resolution tracker.

**D3. Competency and training records** (L, **MIG**; W-6)
- Approach: competency requirements by role and by task (linked to SWMS and permits), courses and training records, refresher scheduling, a gap report per worker and per project.

**D4. Emergency management** (M; audit 2.1)
- Approach: emergency plan per project, wardens and first aider register, evacuation records, first aid kit checks, links to drills.

**D5. Health monitoring and exposure** (M)
- Approach: monitoring requirements from the chemical register (silica, asbestos, noise), records with confidentiality controls, due dates and alerts.

**D6. Injury management and return to work** (M)
- Approach: linked from an incident, return-to-work plan, certificates of capacity as files, review dates. **[wording]** for any insurer or regulator terms.

**D7. Officer due diligence report** (S to M)
- Approach: a periodic report mapping the platform's data to officers' due diligence duties; relies on Phases C and F data.

---

## Phase E. Performance, polish, mobile, accessibility

Fixes P-1 to P-3, U-4 to U-6.

**E1. Pagination and server queries** (M): audit log, gate log, diary, photos, incidents list paged server-side; the browser stops loading everything.
**E2. Bundle and render work** (M): lazy-load the seed and demo only in demo mode; code-split heavy pages (assistant, ISO, charts); memoise selectors; measure before and after.
**E3. Offline for site use** (M): queue captures (photos, hazard reports, sign-ins) offline with background sync; clear conflict messages. Builds on A4's queue.
**E4. Accessibility** (M): axe checks in Playwright on every page type, keyboard and focus review on full-page forms, contrast in dark mode, touch targets.
**E5. Language pass** (S): Australian English and WHS terms across the UI, Help and AI prompts.
**E6. Database review** (S): query plans and indexes on real data volumes.
- Test: Lighthouse budgets and axe in CI; manual on two real phones.

## Phase F. Reporting, dashboards and notifications

**F1. True PDF output** (M): incident report, SWMS, risk register, audit pack and management review as server-generated PDFs with the organisation's branding (new dependency, justified then).
**F2. Management review pack** (M): a scheduled pack covering incidents and rates, actions, inspections, training and licence status, psychosocial and consultation summary.
**F3. Scheduled reports and digests** (S to M): weekly report emails using B4.
**F4. Dashboard consistency** (M): one set of metric definitions shared by the project dashboard, reports page and the Assistant (today LTIFR and TRIFR are computed in more than one place).
**F5. CSV and JSON export parity** (S): every register exports the same way, with filters honoured.

---

## 3. Dependencies and order

**Decision (Levi): Supabase is connected at the end.** Features are built and reviewed first in the browser demo, designed so that connecting the backend later is a change of where data lives, not a rewrite. The items that need a real server (A2, A3, A5, A6, A7, B4, B6) move to a final "Connect the backend" phase, and nothing is sold or run for real customers before then. Until then the demo stays a demo: no real logins, no database, no email.

What I will do from the start so the backend step stays small:
- keep every screen on `useStore` and `useScope`; put persistence behind the adapter seam (A4) early, with the local adapter only;
- stable ids with no builder or company names in them; people referenced by id (B2); soft delete (A8) so history survives;
- one shared validation schema per entity (B1), so the same rules run in the browser now and on a server later;
- separate "what a person or company holds" from "what a builder decides" in the data (C12), and make requirements data, not code (C13);
- split the store into small files with the A0 tests green (B5).

Risk of this order, in plain terms: the more is built on browser-only storage, the bigger the final migration, and the longer the product has no real access control or audit trail. I will keep a running list of what is demo-only in this file.

```
Now (backend-free):   A0 done → A4 (adapter seam, local only), A8 (with your OK), A9, B1, B3, B5, B2
                      → C1 to C10 (modules to the standard), C12 step 1, C13
                      → D (new modules) ; E and F (whatever does not need a server)
Last (backend):       A1 → A2 → A3 → A5, A6, A7 ; B4, B6 ; C11, C12 step 2
Very last:            AI API integration (below)
```

**Very last: AI API integration (Levi, 22 Dec).** After the backend is connected, switch the AI on for real and test it against a live model, because none of it has been run with a key. Set `ANTHROPIC_API_KEY` on the host, then check each task by hand with real files and records: form import (`formImport`, Word, PDF and photo), induction from a PDF (`inductionFromPdf`), induction questions (`inductionQuestions`), the Assistant and its tools, the SWMS, incident, risk, talk, summary, diary and client report tasks, and the file reader that fills in tickets. Decide AI privacy (decision 5) first, since the backend then holds real data. Until then every AI screen says the AI is not switched on and the rest of the app works.

Rough effort at the sizes above: Phase A about 5 to 7 weeks, B about 4 to 5, C about 6 to 8, D about 5 to 7, E and F about 3 to 4 each. With the backend last, I would re-plan the backend phase before starting it, because its size depends on how much has been built on browser storage by then.

## 4. What can change behaviour for others (BEH register)

| Item | What changes | Who is affected |
|---|---|---|
| A3 | Login required; demo-only portal switch | Anyone using the deployed app; marketing demo links |
| A4 | Saving goes to the database; failures shown | Everyone |
| A5 | Audit page and CSV columns; real dates | Anyone using the audit pack |
| A6 | AI needs a login; redaction default | Anyone using the AI toolkit or Assistant |
| A7 | CSP and header changes; service worker no longer caches dashboard pages | Offline use of dashboard pages until E3 |
| A8 | Delete becomes archive | Anyone who deletes records |
| B2 | Owner names become people references | Forms with an owner or approver |
| B3 | New confirm dialogs, error pages | Everyone |
| C1, C2, C3, C7 | Forms and cards for risks, SWMS, actions, documents change | Everyone using those modules |
| C10 | Assistant stricter and slower on some actions | Assistant users |

## 5. Migrations register

All reversible with a tested down script and an up, down, up check in CI.

| Item | Migration | Existing data |
|---|---|---|
| A2 | Create base schema, RLS, audit, files | None to preserve (new database) |
| A5 | Audit triggers; import legacy events | Legacy demo events imported as "date not recorded" |
| A8 | Add `deleted_at` columns | Nothing removed |
| B2 | `people` table, id columns beside name columns, backfill, then drop names in a later release | Names kept until verified |
| B6 | `files` metadata; import from IndexedDB at A9 | Files re-uploaded, originals untouched |
| C1 | `risk_controls`; old text kept | Kept as legacy note |
| C2 | `swms_signatures`; old sign-offs imported | Marked "time not recorded" |
| C3, C4, C7 | Close-out fields, evidence, `document_versions` | Existing rows get empty new fields |
| D1 to D6 | New tables | None |

## 6. Test strategy

- **Characterisation first** (A0): pin today's behaviour before it changes.
- **Pure rules** in `lib/` get unit tests (incident rules, attention, expiry, risk maths, billing, schemas).
- **Database**: pgTAP tests for every table's policies, cross-tenant leakage, audit append-only, and migration up, down and up.
- **Adapters**: one contract suite run against both `LocalAdapter` and `SupabaseAdapter`.
- **End to end**: Playwright for sign up and in, each role, report an incident, notifiable flagging, sign a SWMS, close an action, upload a file, offline then reconnect; plus an axe accessibility smoke on each page type.
- **CI** on every pull request: `tsc`, `eslint`, `vitest`, `next build`, pgTAP, Playwright smoke.
- **By hand** after each phase: a list I give you with what I could not verify (real devices, real AI key, email deliverability, legal wording).

## 7. Risks

| Risk | Mitigation |
|---|---|
| RLS mistakes leak data across organisations | Deny by default, a test per table and role, a standing cross-tenant test in CI, review of every policy by you before merge |
| The interim diff-sync hides conflicts or loses writes | Row versions, visible conflict prompt, contract tests, and moving rule-heavy flows to server actions early (Phase C) |
| Scope: the plan is large | You approve one phase at a time; A and B are the only hard prerequisites |
| Behaviour your coworker relies on changes | Demo mode preserves today's behaviour; BEH register above; I will flag each such item before building it |
| Legal wording errors | Nothing legal-sounding ships without your confirmation (**[wording]**) |
| Data residency of AI calls (Anthropic is outside Australia) | Redaction by default (A6) and a plain privacy notice; your call whether that is acceptable for your customers |

## 8. What I need to start Phase A

1. Approval of this plan, or the changes you want.
2. Answers to decisions 2 to 8 in section 0 (or "go with your assumptions").
3. Access: a Supabase project (or permission to create one, which I would do only on your instruction and billing details), and an Anthropic API key in the development environment for the AI checks.
4. Whether PR #5 merges first, and permission to create `overhaul/<area>` branches (this replaces the earlier "never create branches" rule).
