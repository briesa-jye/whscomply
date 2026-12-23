# Database

Supabase project `rsgkpqpqsttyffbcmzok` (Sydney). Apply `migrations/` in order; `down/` removes them.

- **Foundation (applied 23 Dec 2026):** companies, profiles, team roles, invitations, one `records` table for the app's items, and an audit trail written by the database. Row level security keeps each company to itself.
- **Test:** run `tests/isolation.sql` in the SQL Editor. It always ends with an error so nothing is kept; `ALL TESTS PASSED` is the pass.
- **Not done yet:** sign-in screens, saving the app's data here, file storage, worker and subcontractor access (they can reach no records), and a tamper-evident chain on the audit trail.
- This project is for building. Use a separate project for real customers, and never commit its secret key or database password.
