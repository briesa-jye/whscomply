# Passports: what a person or company holds, and what a builder decides (C12, step 1)

Status: **P1 (data) built and merged (PR #23). P2 (screens) built** on `overhaul/passports-shared`, awaiting review. Decided by Levi: **option A, a second builder sees nothing of another builder's checks.** Step 2 (real accounts, invitations, sharing across builders) needs the backend and is out of scope here.

## The problem

A worker or subcontractor onboarded by one builder has to be onboarded again by the next. In the demo this cannot be seen, because there is one workspace. But the data is already shaped for it: what the person holds and what this builder decided about it sit on the same record.

## What is mixed today

| Record | What the person or company holds (their passport) | What one builder decides (its approval) |
|---|---|---|
| Worker | name, mobile, role, role options, tickets (kind, number, expiry, classes, issuing state, photos) | **`tickets[].status` and `tickets[].verification`** (who checked, when, how: added in C17), `inducted` (site inductions), `projects` (allocation), `onboarding.completedBy` |
| Subcontractor | name, trade, contact, `docs` (insurance, licence, policy, with files) | `approved`, `prequal` (the builder's prequalification checks), `projects`, `email`/`claimed` (how this builder invited them) |
| Site access | none | `SiteRequest` (approved or declined, by whom), `SiteOnboarding` (SWMS, SDS and plant for a site, decided by the builder) |

Plant is the same case and is handled separately in C11.

The licence check added in C17 is the clearest example: "Sam Kowalski saw the original on 21 Dec" is **one builder's decision**. The law puts the duty to sight a licence on the person conducting the business, so another builder cannot rely on it. It must not travel with the card.

## Proposed split, in the demo

1. **Holdings** stay where they are, on `Worker.tickets` and `Subcontractor.docs`, with their files. They contain only what is printed on the card or document and its expiry. Nothing about who has looked at it.
2. **Decisions** move into a new list on the workspace, `checks: Check[]`:
   `{ id, holdingId, kind: "ticket" | "doc", builderId, result: "checked" | "rejected", by, at, method, notes }`.
   In the demo there is one builder, so `builderId` is always the workspace's own id. The status "waiting to be checked" is simply "no check for this holding by this builder".
3. **Readers move over.** `hrwLicencesOf`, `cardIssue`, `checkText`, `checkQueue`, `verifyTicket`, `rejectTicket` and the HRW doc read and write `checks` for the current builder instead of fields on the ticket. The rules in `hrw.ts` do not change.
4. **Approvals** (`approved`, `prequal`, `inducted`, `SiteRequest`, `SiteOnboarding`) keep their shape for now. They are already builder-side. They gain `builderId` only when the backend arrives.

### Migration (reversible, data-preserving)

- Up: for every ticket with `verification` or a `status` of `current` or `rejected`, create one `Check` for the workspace's builder and remove those two fields from the ticket. A ticket with `status: "pending_verification"` gets no check; one with no status keeps meaning "on file from before" (a check by nobody). Interim statuses (`interim_training`, `interim_application_lodged`) describe the holding, not a decision, so they stay on the ticket.
- Down: copy each check back onto its ticket. A round trip gives the same data, which a test pins.
- Store key `whscomply-demo-v14` goes to `v15`; the old key is left untouched so a rollback loses nothing.

### What the person sees (demo only)

- A "Shared with" panel on the worker's own page and the subcontractor portal: one row for the builder that added them, with a "Stop sharing" that is disabled with a note that it needs accounts. Nothing is faked: there is no second builder in the demo and the panel says so.
- Consent wording for sharing is **[wording]** and is left as a placeholder for Levi.

## Slices

1. **P1 (data):** `Check` type, migration up and down with tests, readers moved over, docs. No visible change.
2. **P2 (screens):** the "Shared with" panel and a note on the checks page that a check applies to this builder only.
3. Step 2 with the backend: accounts, invitations by email or code, sharing and withdrawal, and row-level security so a builder reads only its own checks.

## Questions for Levi

1. **What does a second builder see of a card the first builder checked?**
   - **A (recommended):** nothing. The card and its expiry travel with the person; every check is private to the builder that made it, and each builder checks for itself. This matches the legal duty and the plan's rule that a builder cannot see another builder's decisions.
   - **B:** the second builder sees only "has been checked by another builder" with no name or date, as a hint, but must still check for itself.
   - **C:** the second builder sees who checked it and when. This is more helpful but tells builders who else the person works for.
2. **Who owns a card entered by an administrator on a worker's behalf?** I propose it belongs to the worker (it is on their passport), the administrator only records that they entered it, and the worker can correct it when they get an account. Say if you would rather the builder keep entries it typed in private.
3. **Slice P1 changes the stored data format (v14 to v15), reversibly.** Happy to go ahead on that basis, or would you rather do the screens (P2) first with no migration?

## P1 as built

- `src/lib/checks.ts`: the `Check` type, `settleChecks` (the up migration and the rule applied on every save), `withChecks` (reads this builder's checks back onto the tickets), `withoutChecks`, `liveChecks`. `withChecks` takes a builder id and never reads another builder's checks, so option A holds by construction. Tests in `src/lib/__tests__/checks.test.ts` pin the split, the round trip back to the old shape (the down migration), builder isolation and the history.
- `DemoStore.tsx`: saved data now holds clean tickets plus `checks`. In memory the decisions are read back onto the tickets, so every existing reader (`hrw-worker.ts`, `data.ts`, the checks page, the onboarding form, the Assistant) is unchanged. Any decision set on a ticket in memory (a licence ticked as seen in the form, Check or Rejected on the checks page) is turned into a check when the workspace is saved.
- Storage key `whscomply-demo-v14` becomes `v15`. If `v15` is empty, `v14` is read once and migrated. `v14` is never changed or deleted, so going back to the old build loses nothing.
- A licence rejected after being checked keeps both in the list; the latest decision counts. Checks for a ticket that is deleted are dropped.
- Nothing changes on screen. Checked in the browser: an old save with a checked licence migrates (the licence stays checked and leaves the queue), a new check and a rejection are saved as checks and no ticket carries a decision.
- Not browser-tested: onboarding a worker with "I have seen the original card" ticked (covered by `settleChecks` tests only).

## P2 as built

- `src/lib/shared-with.ts` (`holdersOf`, 5 tests): a builder is listed if it added the person, or if it invited the subcontractor and the invitation was Accepted or Finished. Pending, declined, cancelled and removed invitations are never listed. Each builder once, with its earliest date.
- `src/components/app/SharedWith.tsx`: a "Shared with" card on the worker's own page (`/me`) and the subcontractor's passport (`/portal/passport`, hidden when printing). It says each builder checks for itself and none can see another's checks. "Stop sharing" is shown disabled with the reason; the person is told to ask the builder to remove them until accounts exist.
- In the demo it shows one row (the workspace's business). Checked in the browser on both pages.
- **Consent wording for sharing is still to be supplied by Levi.** Nothing in the screens pretends to collect consent.
