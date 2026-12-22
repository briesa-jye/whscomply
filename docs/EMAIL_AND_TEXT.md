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

**Four more reminders, and everyone's own choice (follow-up, 22 Dec)**
- SWMS sign-offs and permit sign-offs go **by text** by default; site inductions and plant go **by email** by default. These are Levi's defaults (`DEFAULT_CHANNELS` in `src/lib/alerts.ts`); the original four stay off until switched on.
- The builder's table in Settings is the default for everyone. A **worker** (on their profile) and a **subcontractor's representative** (portal Settings) can choose email, text or both for themselves, and **Use the default** goes back. Workers choose for tickets, SWMS to sign and inductions; subcontractors for their documents and their crew's tickets, SWMS and inductions. Permits and plant go to the builder's team only, because nobody outside signs those off.
- Workers can also put their own email and mobile on their profile there.
- The new defaults only reach workers and subcontractors when "Also tell each worker / each subcontractor" is switched on. As of the next section that is on by default.

**Everything with an expiry (follow-up, 22 Dec)**
- Anything with an expiry date is flagged: worker tickets and licences, subcontractor documents, a waste carrier's EPA licence, the documents of plant that is working on site, the builder's own project insurances and policy reviews, and safety data sheets of chemicals in use. White cards have no expiry, so they never appear. One list does this (`expiringItems` in `src/lib/expiries.ts`); a document added later is picked up with no further work as long as it has an `expires` date.
- Stages: **90, 30 and 7 days** before, **on the day**, then **every week while it stays expired**. The builder picks the stages in Settings, Notifications (120 down to 1 day); at least one stays on.
- By email unless the person chooses otherwise (`DEFAULT_CHANNELS`): tickets, documents, plant documents, your own insurances and reviews, and safety data sheets. Settings has one row for each, under "Documents with an expiry".
- The builder is told about all of them, including every subcontractor's documents and the documents of their plant that is approved and not off site (out of service still counts, since its papers matter). Plant that is waiting for review, declined, off site, or on a closed project is left out.
- Workers are told about their own tickets and the subcontractor's representative about the company's documents, its plant documents, and the crew's tickets. "Also tell each worker / subcontractor" is now **on by default**.
- The old single "days of warning" setting still drives the bell and the ticket and insurance colours on screen. The stages above drive email and text.
- Not in this list because they are due dates and not documents: plant service and test and tag, SWMS and risk reviews, permits. They keep their own reminders.
- `noticeKey` in `expiries.ts` gives each notice a key (`item:stage`) so a server sends each one once.

## Not done, and said on screen

- **Nothing is sent.** No email or text service exists in the demo. Mail and messages open in the person's own app, and the alerts are previewed.
- **"Site alerts"** are the open incidents and corrective actions reminders. There is no separate site-alert type. Things in the bell that are still not on the email and text choices: risks, toolbox talks, chemicals, drills, documents, visitors, defects, RFIs, inspections, tenders, timesheets.
- Reminders are previewed for the signed-in user only; there are no per-user settings for other team members until there are real logins.
- Workers' and subcontractors' emails can be entered where described above, but there is no stand-alone place to edit a worker's email on their profile yet.

## Ready for Supabase

| Today (browser) | Supabase |
| --- | --- |
| `settings.alerts` (default channels, stages, your email and mobile, toWorkers, toSubs), `Worker.alertPrefs`, `Subcontractor.alertPrefs` (a person's own choices) | `notification_preferences` per user (channels per reminder, address), plus organisation switches for workers and subcontractors; workers and subcontractor contacts keep their own `email` and `mobile` |
| `Worker.email`, `WorkerInvite.email` | `workers.email`, `worker_invites.email`, with the mobile (null allowed when invited by email) |
| `planAlerts` previewed in Settings | the same function run by a scheduled job (B4), one run a day, writing each message to an `outbox` table with a key such as `kind:entity:threshold:date` so a reminder is sent once per stage |
| Email it / Text it open the person's own app | `Mailer` and `Sms` interfaces behind a server action (decision 4); delivery status written back to the outbox, and bounces or unsubscribes honoured |
| link in the invite = the id | an unguessable, expiring, single-use token |

Texts to workers and subcontractor staff have a cost and rules (consent, opt-out). Decide at decision 4 who pays and how a person opts out before sending real texts.
