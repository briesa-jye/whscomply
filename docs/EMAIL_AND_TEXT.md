# Email and text (C20)

Asked for by Levi (22 Dec 2026): invites by email as well as mobile, for workers and subcontractors, and reminders and alerts that can go by email and by text. Decided with Levi: build the settings and a preview of what would be sent now, real sending with the backend; reminders reach the builder's own team, each worker and each subcontractor's representative; a worker invite takes a mobile, an email or both.

## What was built

**Invites by email**
- **Worker invite**: a mobile, an email or both (at least one). The list and the "Invite ready" panel offer **Text it to them** (if there is a mobile), **Email it to them** (if there is an email) and **Copy link**. The worker's page shows where it was sent and asks for the other contact, optional, so reminders can reach them either way. Already-on-file and already-invited checks work on both. Workers can also have an email entered by hand (add by hand, and the onboarding form).
- **Subcontractor invite**: **Email it** beside Copy invite link on every project invitation (the contractor's page and the project Team panel). It opens the mail app addressed to the representative's email (the one they sign up with), with the invitation written and the link in it. Add subcontractor already requires that email.
- The wording lives in `src/lib/invite-email.ts`, so a server sends the same messages later.

**Reminders by email and text**
- Settings, Notifications, **Email and text**: per reminder (tickets and licences, subcontractor documents, corrective actions, incidents) choose email, text or both; your email (defaults to the account email) and your mobile; and whether to also tell each worker (their own tickets) and each subcontractor (its documents and its crew's tickets).
- The bell switches still decide whether a reminder exists at all. Nothing goes by email or text unless switched on.
- **What would go out today** shows each message: to whom, the address, subject and text. People with no address for a switched-on channel are listed as not reachable.
- The rules are one pure function, `planAlerts` (`src/lib/alerts.ts`), tested. It stores nothing: it is worked out from what is due now.

## Not done, and said on screen

- **Nothing is sent.** No email or text service exists in the demo. Mail and messages open in the person's own app, and the alerts are previewed.
- **"Site alerts"** are the open incidents and corrective actions reminders. There is no separate site-alert type yet. Other things in the bell (SWMS, permits, plant, inductions) are not on the email and text choices yet; say which are wanted.
- Reminders are previewed for the signed-in user only; there are no per-user settings for other team members until there are real logins.
- Workers' and subcontractors' emails can be entered where described above, but there is no stand-alone place to edit a worker's email on their profile yet.

## Ready for Supabase

| Today (browser) | Supabase |
| --- | --- |
| `settings.alerts` (channels, your email and mobile, toWorkers, toSubs) | `notification_preferences` per user (channels per reminder, address), plus organisation switches for workers and subcontractors; workers and subcontractor contacts keep their own `email` and `mobile` |
| `Worker.email`, `WorkerInvite.email` | `workers.email`, `worker_invites.email`, with the mobile (null allowed when invited by email) |
| `planAlerts` previewed in Settings | the same function run by a scheduled job (B4), one run a day, writing each message to an `outbox` table with a key such as `kind:entity:threshold:date` so a reminder is sent once per stage |
| Email it / Text it open the person's own app | `Mailer` and `Sms` interfaces behind a server action (decision 4); delivery status written back to the outbox, and bounces or unsubscribes honoured |
| link in the invite = the id | an unguessable, expiring, single-use token |

Texts to workers and subcontractor staff have a cost and rules (consent, opt-out). Decide at decision 4 who pays and how a person opts out before sending real texts.
