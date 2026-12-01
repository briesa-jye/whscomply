# Environment & Waste: Phase 0 integration report

Repo: `WHSCOMPLY` (Next.js 16.4.3 App Router). Branch: `feature/environment-waste-module`.
Findings below are from reading the code, not from the platform description.

## 1. The stack is not what the brief described

| Brief said | Found in this repo | Consequence |
|---|---|---|
| Prisma, multi-tenant scoping | No database. All data is TypeScript types plus seeds in `src/lib/data.ts`, held in one client-side store (`src/components/app/DemoStore.tsx`) over `localStorage` (`whscomply-demo-v10`). | New entities become types plus store slices, not Prisma models. "Migrations" are additive, optional store fields with defaults applied on read, so existing browsers keep their data. |
| Auth.js, RBAC, role-gating middleware | No auth. Sign-in is a demo toggle (`settings.account` builder or subcontractor). `Member.role` exists (Owner, Admin, Site manager, Worker, Inspector) but gates nothing. The logged-in person is the constant `me` (Site manager). | A permission map is added and used for the new module only. It is a UI-level gate, not a security control. |
| Supabase storage | Files live in the browser's IndexedDB (`src/lib/files.ts`, 10 MB limit, `Attachment` records on items). No virus scan. | Dockets and photos reuse `saveAttachment` / `Attachments.tsx`. |
| BullMQ jobs | None. | Nothing asynchronous is needed in the first version. Recalculation runs in the browser. |
| Claude Haiku/Sonnet | `@anthropic-ai/sdk`; `src/lib/ai-server.ts` (guard, rate limit, same-origin check, `parseJson`, coercion helpers), routes under `src/app/api/ai/*`. Model from `AI_MODEL`, default `claude-sonnet-5-5`. | Docket extraction is a new route using the same guard and helpers. |
| React Native/Expo mobile | None. There is a web manifest (`src/app/manifest.ts`) only. | No offline layer exists. The capture flow is built mobile-first on the web. Offline queueing is not built (see section 8). |
| Vercel hosting | Yes (project `whscomply`). | Unchanged. |
| Vitest/Jest/Playwright | None. `package.json` has only `lint` and `build`. | Vitest is added as a dev dependency for service tests. No E2E runner exists. |
| Shared Briesa monorepo | Not a monorepo. Standalone repo, remote `briesa-jye/whscomply`. | Nothing shared. |

Conflicting-architecture check: this is the architecture every previous WHSComply module was built on (ISO Vault, billing, portal), and the brief says to follow existing patterns. I have not stopped, but the following brief requirements cannot be met literally and are changed:

- "Prove tenant A cannot read tenant B's waste records." There is no server and no tenants. Each browser is its own workspace. Nothing can be tested for isolation. When a backend exists, every query needs scoping and the test belongs there.
- "Append-only in effect, soft deletes, retention default 4 years." Implemented in the data model and UI (revisions, `deletedAt`, retention setting). Enforced only in this browser. Not tamper-evident.
- "Original docket unchanged." The file is stored once in IndexedDB and never rewritten. A user can still clear site data.

## 2. Existing features checked for overlap

Nothing for waste, levy, tracking or emissions exists. Mentions are limited to:

- ISO 14001 document specs (`src/lib/iso/docs14001.ts`): a waste management procedure and CEMP template that mention waste in prose. The generator takes facts from `buildFacts` in `src/lib/iso/client.ts`.
- Training matrix: an "Asbestos awareness" ticket kind. No asbestos register, licensed-removal record or SWMS link exists, so `AsbestosLink` has nothing to link to. Asbestos movements keep their own tracking record.
- `Chemical` register (hazardous chemicals on site). Hazardous-chemical waste can reference it by name only.
- Risk register: `RISK_CATEGORIES` has "Hazardous substances" and "Noise and dust" but no environmental aspect category.
- Incidents: `IncidentType` has no environmental types.
- `INSPECTION_TEMPLATES` has no environmental template.

No blocker. Proceeding.

## 3. Structure as found

- `src/app/dashboard/<module>/page.tsx` per module, rendered inside `AppShell` (`src/components/app/AppShell.tsx`, `GROUPS` array = sidebar). Pages are client components using `useStore()`.
- Shared UI: `src/components/app/ui.tsx` (`Pill`, `Card`, `EmptyState`, `Progress`, `btnDark`, `btnLight`, `Field`, `field`), `Modal.tsx`, `forms.tsx`/`forms2.tsx`, `Attachments.tsx`, `Icons.tsx`. Tokens in `src/app/globals.css`; accent orange.
- Store: `Saved` type, `SEED`, `valid()` check, `act(fn, auditEvent)` applies a change and appends an audit event in one write, `ev(area, projectId, ...)` builds the event (actor changes for subcontractor accounts). Actions are listed in `actions` and in the `Store` type.
- Audit: `AuditArea` union plus `seedAudit`; audit page at `/dashboard/audit`.
- Attention/alerts: `src/lib/attention.ts` builds alerts used by the bell (`useAttention.ts`).
- Search: `GlobalSearch.tsx` indexes pages and records. Help: `src/lib/help.ts`.
- Plans: `src/lib/plans.ts` (Small/Medium/Large, project limits). No per-feature entitlements exist. Module gating is therefore a new `settings.modules` flag.
- AI context for the Assistant: `src/lib/ai-context.ts`, `agent-tools.ts`.
- ISO Vault: `src/lib/iso/*`, state in `Saved.iso`.

## 4. Existing models to link to

Project (`address` free text, `status`, `closedAt`), Subcontractor (`docs: SubDoc[]` with `expires`, `prequal`, `approved`, `email`), Incident (`type`, `severity`, `notifiable`, `status`, `files`), Risk (`category`, `controls`, residual scores), Action (`source`: Incident, Inspection, Risk, Audit, Manual), Inspection + `INSPECTION_TEMPLATES`, Worker tickets/training, Doc, Chemical, Settings, ISO facts. There is no Organisation/Tenant entity: `settings.company` is the single business.

## 5. Design system

Orange accent (`--accent`, WHSComply `#FF804A` family), ink/tint/line tokens, `font-display` headings, rounded-2xl cards, `Pill` verdicts, `btnDark/btnLight`. Sidebar group "Plant and materials" is the natural home for the module.

## 6. Test and CI setup

None (no tests, no CI config). `npm run lint` and `npm run build` (including `tsc`) are the only checks. Added: Vitest for pure-TypeScript services (`npm test`).

## 7. Integration plan

| Integration point | Files touched | How |
|---|---|---|
| Module data + store | `src/lib/env/*` (new), `DemoStore.tsx` (`Saved.env?`, defaults on read, ~14 actions), `AuditArea` in `data.ts` (+`"Environment"`) | Optional field with defaults applied in `readSaved`, so no key bump and no data loss. |
| Plan gating | `Settings.modules?: { environment?: boolean }` in `data.ts`; toggle in `app/dashboard/settings`; nav + routes hidden when off | Missing = off. Existing workspaces unchanged until enabled. |
| Navigation | `AppShell.tsx`, `GlobalSearch.tsx`, `help.ts` | One sidebar item shown only when enabled. |
| Projects | `app/dashboard/environment/*`, project dashboard card on `app/dashboard/page.tsx` | Levy area derived from `Project.address`, with a manual override. |
| Carriers | `Subcontractor.docs` kinds (+ EPA waste licence, vehicle/insurance) reused; `Subcontractor.abn?` added | Reuses `SubDoc.expires` and the existing expiry pills. No duplicate carrier table. A thin `CarrierProfile` adds ABN check date and EPA licence number keyed by subcontractor id. |
| Incidents | `IncidentType` + environmental types; notification prompt in the incidents form/detail; `Incident.envNotification?` | Reuses the existing flow and actions. |
| Corrective actions | `Action.source` + `"Environment"`; actions created by failed checks | Existing assignee/due behaviour. |
| Inspections | `INSPECTION_TEMPLATES["Environmental site inspection"]` | Existing checklist engine. |
| Risk register | `RISK_CATEGORIES` + "Environmental aspect" | ISO 14001 aspects come from the same data. |
| SWMS / asbestos | Not built: no asbestos register or SWMS waste fields to link. Free-text reference field on asbestos movements. | Noted as a gap, not guessed. |
| Training | Environmental induction topic added to `INDUCTION_TOPICS` only | Training matrix unchanged. |
| Documents/evidence | `Attachments.tsx`, `saveAttachment` | Docket, receipt, ticket, lab report, photos. |
| ISO 14001 pack | `src/lib/iso/types.ts` (`IsoFacts.waste?`), `client.ts` `buildFacts`, `generate.ts` | Waste summary table filled from movements, marked as generated from data. |
| Reports/exports | `src/lib/env/reports.ts` + `app/dashboard/environment/reports` | Print-to-PDF and CSV, same approach as ISO Vault exports. |
| Notifications | `attention.ts` + `useAttention.ts` | Credential expiry, failed checks, unverified loads, levy rate change. |
| Dashboard widgets | `app/dashboard/page.tsx` | One card when enabled. |
| API | None exists in this repo (no compliance API). Not built. | Noted. |
| Mobile/PWA | Mobile-first capture page. No Expo app, no offline queue. | Noted. |
| RBAC | `src/lib/env/permissions.ts` | view / capture / verify / manage-reference / export / admin mapped to `Role`. UI gate only. |
| AI | `src/app/api/ai/docket/route.ts`, `src/lib/env/docket.ts` | Vision extraction with the existing guard and helpers. Never auto-verifies. |
| Tests | `vitest.config.ts`, `src/lib/env/__tests__/*` | Pure services. |

## 8. Gaps that need a decision or real infrastructure

1. No backend: tenant isolation, tamper-evident records, server-side retention and a public API cannot be built or tested here.
2. No offline layer: capture works on a phone browser but does not queue when offline.
3. No asbestos register: movements carry a free-text reference instead of a link.
4. No licence/ABN lookup is called (EPA register and ABN Lookup terms not checked). Users enter the result and the date they checked.
5. All seeded rates, thresholds, LGA mappings and emission factors are marked as unverified and must be checked against the cited sources before customers rely on them. Emission factors are placeholders until loaded from the published tables.
