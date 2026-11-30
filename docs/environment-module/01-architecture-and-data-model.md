# Environment and waste: architecture and data model

## Where it lives

| Area | Path |
|---|---|
| Types and empty state | `src/lib/env/types.ts` |
| NSW reference data (sourced, dated) | `src/lib/env/rules-nsw.ts` |
| State adapter and registry | `src/lib/env/jurisdictions.ts` |
| Services (levy, units, classification, tracking, diversion, emissions) | `src/lib/env/services.ts` |
| Lawful-disposal check | `src/lib/env/check.ts` |
| State changes (pure functions) | `src/lib/env/ops.ts` |
| Demo data | `src/lib/env/demo.ts` |
| Reports and CSV | `src/lib/env/reports.ts` |
| Permissions | `src/lib/env/permissions.ts` |
| Alerts | `src/lib/env/attention.ts` |
| Docket reading (AI) | `src/app/api/ai/docket/route.ts`, `src/lib/env/docket.ts` |
| ISO 14001 summary | `src/lib/env/summary.ts`, `src/lib/iso/generate.ts` |
| Pages | `src/app/dashboard/environment/*` |
| UI helpers | `src/components/env/*` |
| Tests | `src/lib/env/__tests__/*` (`npm test`) |

## How data is stored

This version of WHSComply has no database. The module's records live in the existing demo store (`DemoStore.tsx`) as one optional field, `Saved.env`. When the field is missing, an empty state is used, so existing browsers keep all their data and the module stays off. `settings.modules.environment` switches it on. Files (dockets, photos, lab reports) use the existing `saveAttachment` helper (IndexedDB).

All changes go through `envDo(label, projectId, fn)`, which applies a pure function from `ops.ts`, writes an audit entry (area "Environment") and raises corrective actions for failing checks and carrier licences running out, all in one write.

When a real backend is added, `ops.ts` is the part to move: each function takes the state and returns the new state, and has tests.

## Entities (`types.ts`)

Reference data, platform level: `WasteClass`, `MaterialType`, `LevyRate`, `LevyAreaLocation`, `TrackingRule`, `EmissionFactorSet`. Each carries a `Source` (document, section, url, date retrieved, `verified`). Rates and rules are effective-dated.

Workspace data: `Facility`, `CarrierProfile` (keyed by subcontractor id, so the contractor record is not duplicated), `WasteMovement`, `ClassificationRecord`, `TrackingRecord`, `ProjectWasteTarget`, `EmissionResult`, `EnvConfig`, and workspace-added `LevyRate` rows.

Not built from the original brief: `WasteStream` (planned against actual by stream), `AsbestosLink` (this workspace has no asbestos register to link to; asbestos loads carry a tracking record instead) and a standalone `EnvironmentalIncident` (environmental incidents extend the existing incident model instead: type "Environmental", `envKind`, `envNotification`).

## Records you can rely on

- **Revisions.** `reviseMovement` stores the full previous version in `revisions` and bumps `rev`. A verified load returns to "To verify".
- **Soft delete.** `deletedAt` is set. Deleted loads stay in the data and are excluded from totals.
- **Named confirmations.** Class, tracking decision and verification each store who and when. The module never confirms or verifies by itself.
- **Rule versions.** Each check records the levy rate id, tracking rule ids and factor set it ran against.
- **Retention.** `config.retentionYears` (default 4). It is a setting and a helper (`pastRetention`), not an automatic deletion: nothing is ever purged.

## Changing behaviour for a state

Services never name a state. Add `rules-<state>.ts` with the same exports as `rules-nsw.ts`, build a `JurisdictionAdapter` in `jurisdictions.ts` and register it in `ADAPTERS`. Material `defaultClass` is keyed by jurisdiction.

## Permissions

`permissions.ts` maps the existing roles to view, capture, verify, manageReference, export and admin. This is a screen-level gate only: there is no server to enforce it.

## Known limits

No backend means no tenant isolation to test, no tamper-evident records and no offline queue. See `00-integration-report.md`.
