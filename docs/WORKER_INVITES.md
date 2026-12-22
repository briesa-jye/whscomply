# Worker invites and the contractor overview (C19)

Decided by Levi (22 Dec 2026): a supervisor does not enter a worker's details. They invite the worker by mobile, and the worker fills in their own information. Adding by hand stays, as the second way. The same for a subcontractor's own crew. The subcontractors page is an overview list, not documents side by side.

## What was built

- **Invite first.** "Invite a worker" (builder: `/dashboard/people/new`; subcontractor: `/portal/crew/new`) takes a mobile number, the employer (builder side) and the projects (builder: assigned; subcontractor: sites to ask access for). "Add a worker by hand instead" opens the old form (`?manual=1`), unchanged.
- **The worker's side.** The link (`/invite/worker/wi-...`) asks for the worker's full name and role, makes the worker, signs them in and goes straight to the existing white card and licence onboarding. No worker record exists until then, so no half-empty people in the lists.
- **Invited list** on the workers page and on the portal crew page: mobile, employer, who invited and when, whether it was opened, Text it, Copy link and Cancel.
- **Subcontractors page** is now a list: name, trade and contact, how they stand (Approved, Pending, Paperwork lapsed), what needs attention (lapsed or running-out documents, prequalification progress), passport, crew count and a few project chips with the ones they are invited to. Each opens `/dashboard/subcontractors/[id]`, which holds everything the old cards held (documents, certificates, prequalification, invite to a project, finish or remove from a project, add document, add worker, approval). Nothing was removed. **Add subcontractor** is a full page too (`/dashboard/subcontractors/new`), no longer a pop-up, and takes you to the new contractor's page when saved.
- **Rules** are pure and tested: `src/lib/worker-invites.ts` (mobile normalising, problems, message, sms link) and `src/lib/sub-overview.ts`.

## Not done, and said so on screen

- **No text is sent by WHSCOMPLY.** There is no SMS service in the demo. "Text it to them" opens the phone's messaging app with the message ready (an `sms:` link), and "Copy link" is there for anything else. A real SMS needs the backend (below).
- **Links work only in the browser that made them** (demo storage), as the induction and onboarding links do.
- The invite records the supervisor as the demo's usual signed-in name; real names come with real logins.

## Ready for Supabase

An invite belongs to its employer, the way a worker does: `WorkerInvite.company` is `"own"` or the subcontractor's id, so it becomes a row with a `subcontractor_id` (null for the builder's own staff) and is covered by the same row-level security as the subcontractor's workers.

| Today (browser) | Supabase |
| --- | --- |
| `workerInvites[]` in the saved workspace | `worker_invites` table: `id`, `org_id`, `subcontractor_id` (nullable), `mobile`, `projects uuid[]`, `via`, `invited_by`, `invited_at`, `status`, `opened_at`, `worker_id`, `done_at` |
| `inviteWorker`, `cancelWorkerInvite`, `openWorkerInvite`, `acceptWorkerInvite` in the store | server actions with the same pure checks (`inviteProblems`); `acceptWorkerInvite` creates the worker and the invite update in one transaction |
| the invite id as the link | an unguessable single-use token, expiring (say 14 days), checked on the server; the worker signs in with a code sent to the same mobile |
| `sms:` link | an `Sms` interface behind the server action (provider chosen with decision 4: email and SMS), sending the same message from `inviteMessage` |
| a worker accepting in the browser that sent the invite | a worker on their own phone, with a real login |

When the backend is added the mobile also becomes the worker's login identifier, which is why `normaliseMobile` keeps one canonical form.
