# Database

Supabase project `rsgkpqpqsttyffbcmzok` (Sydney). Apply `migrations/` in order; `down/` removes them.

- **Foundation (applied 23 Dec 2026):** companies, profiles, team roles, invitations, one `records` table for the app's items, and an audit trail written by the database. Row level security keeps each company to itself.
- **Test:** run `tests/isolation.sql` in the SQL Editor. It always ends with an error so nothing is kept; `ALL TESTS PASSED` is the pass.
- **Not done yet:** sign-in screens, saving the app's data here, file storage, worker and subcontractor access (they can reach no records), and a tamper-evident chain on the audit trail.
- This project is for building. Use a separate project for real customers, and never commit its secret key or database password.

## How the app saves (added with A4)

A signed-in Owner, Admin, Site manager or Inspector gets their company's workspace; everyone else sees the demo.
Each item of a list is one row in `records` (`data` is `{ v: item, n: place in the list }`), and settings and other single
objects are one row each with id `_`. A write only succeeds if the row is still at the version that was loaded.
Code: `src/lib/sync.ts`, `src/lib/cloud.ts`, `src/components/app/CloudGate.tsx`.

Uploaded files and photos go to the private `files` bucket, one folder per company (`migrations/20261228000000_files.sql`, check with `tests/files.sql`). Each is kept on the device first and sent from a waiting list, so adding a photo without signal works. Removing one from a record does not delete the company's copy.

Not built yet: worker or subcontractor sign-ins, and a way to permanently delete a company's files.
The team list comes from `memberships` and is managed at `/account`.
