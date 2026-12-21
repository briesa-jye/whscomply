# High risk work licences and role requirements (C17)

Status: **H1 to H4 built and merged** (PRs #18 to #21).

## What this is

A worker's role decides what they must hold before they do the work. For high risk work (HRW) that is a national licence class; for other machines it is a card or a verification of competency (VOC). This replaces the older word-matching in `src/lib/worker-roles.ts`, which treated each kind of licence as a separate ticket and ordered the crane classes as a flat list.

The facts the rules rest on came from Levi's licence breakdown. Levi confirms the wording; nothing here is legal advice.

- An HRW licence is one national photo card listing one or more class codes. A current licence from any state or territory is accepted in every other one, so what a role needs is national. The state only decides who issued the card, where to check it, and one Victoria-only class (TV).
- There are 30 classes: 29 national and TV (non-slewing telehandler over 3 t), which only WorkSafe Victoria issues, from 1 July 2024, and which every state accepts.
- A role is only **compliant** when the licence has been checked by someone at the builder, has not expired, and covers the role. Training under supervision, or having passed the assessment and lodged the application within 60 days, is shown as **interim** and is not a pass.

## Files (H1)

| File | What it holds |
|---|---|
| `src/lib/hrw-data.ts` | The data: `LICENCE_CLASSES` (30, with what each covers), `JURISDICTIONS` (8 regulators), `ROLES` (22 HRW roles and 8 card or VOC roles), `CARD_KINDS`. Typed seed data, in the same style as `plant-types.ts`. |
| `src/lib/hrw.ts` | The rules, pure: `effectiveClasses`, `hrwNeed`, `isRoleSatisfied`, `licenceState`, `roleStatus`, `licenceProblems`, `expiryAlert`, `classesIssuedBy`. Reads the data and hard-codes nothing about a class or role. |
| `src/lib/__tests__/hrw.test.ts` | 48 tests, including every case in the brief, and checks that the data hangs together. |

There is no database in this app, so the "tables" are typed lists and a migration is a normaliser in the store (H2). Supabase comes last.

## How the matching works

`effectiveClasses(["RA"])` is RA plus everything it covers, however many steps down: RA, RI, RB, DG. A role lists the classes that satisfy it ("any one"); a card satisfies the role when its effective classes include any of them. `matchedClass` is the class on the card that does the job (RA, for a dogger).

Roles can depend on the machine:

- **Slewing mobile crane:** the largest crane the person will run, in tonnes, picks the class: up to 20 t C2 or higher, up to 60 t C6 or higher, up to 100 t C1 or higher, over 100 t C0.
- **Telehandler:** everyone needs the gold card. Over 3 t they also need CN, a slewing crane class, or TV. At 3 t or less no HRW class. When the rated capacity is not known, the class is asked for.
- **Boiler:** one with an economiser, superheater, reheater or several fuel sources needs BA.

A role with no HRW licence (scissor lift, boom under 11 m, earthmoving plant, piling rig) lists the card or VOC it needs in `cards` and is "not required" for the licence rules.

## How to add or change a role mapping

Edit `ROLES` in `src/lib/hrw-data.ts` and nothing else.

- **A role that needs an HRW licence:** give it `hrw: { minimum, accepted }`. `minimum` is the class shown as the prompt. `accepted` is every class that satisfies it. The tests check `accepted` includes every class that covers the minimum, and that the telehandler's TV is the only accepted class outside that set.
- **A card or VOC:** put the ticket kind in `cards` (kinds are named in `CARD_KINDS`).
- **A new class:** add it to `LICENCE_CLASSES` with `covers`. Then add it to the `accepted` list of any role that should take it.
- **A different class hierarchy:** change `covers`. The rules follow it with no other change.

An admin screen for editing these is not planned until there is a backend.

## The worker record (H2)

`src/lib/hrw-worker.ts` is the bridge between a worker's tickets and the rules in `hrw.ts`. Everything in it is pure.

- **New fields on `Ticket`**, all optional: `state` (who issued the licence), `status`, `assessmentDate`, `supervisor`, `verification` (who, when, how). On `Worker`: `roleOptions` (`tonnes`, `advancedBoiler`), for the roles that ask.
- **New ticket kinds:** `High risk work licence` (the national card: one ticket, every class on it), `Yellow card (EWP under 11 m)` and `Gold card (telehandler)`. The national card is not in the hand-typed pick list (`TICKET_KINDS_TO_PICK`); only onboarding records it, because it needs the state and the classes.
- **Roles on the list in `hrw-data.ts`** are judged by the new rules: the class must cover the role, in date, and checked. Any other role (Electrician, Plumber, Crane operator, a role typed in) keeps the older rule in `worker-roles.ts`, so nothing there changes.
- **Cards** (yellow, gold, VOCs) count when held, in date and, if recorded now, checked.
- **Old tickets are read, never rewritten.** The six per-kind tickets ("High risk work licence, rigging" and so on) are read as licences with `carriedOver`. They stay accepted exactly as before, and show "Not verified yet" until someone checks them. Where no class was recorded they are read as the top class of the family (for example RA for rigging), which is what they were accepted as. Cards and tickets recorded before checks existed (no `status`) are treated the same way.
- **New entries are not accepted until checked.** `addTicket` stamps a national card or card with `pending_verification`. Onboarding done by an administrator has a tick box, "I have seen the original card", which records them as the checker (method: sighted original). A worker's own entry is checked afterwards. `verifyTicket` (Owner, Admin, Site manager) records a check. The screen for it is `/dashboard/people/checks` (H4).
- **Warn or block:** see "Checks, reminders and the gate (H4)" below.
- **Onboarding:** a worker who already holds a licence recorded the old way that covers the role is not asked to put it in again. The form is the existing one with the national card section and a capacity box for the roles that need it. H3 replaces it with the planned screens.

## Onboarding screens (H3)

`WorkerOnboardingForm` is used by the admin page, the worker's own page (`/me/onboarding`) and the builder's crew page, so all three change together. It is one page with three parts, and nothing is a modal.

1. **Role.** Name, mobile, role, and the capacity or boiler question for the roles that ask. A worker who already has a role starts on part 2 and can change it.
2. **Requirement cards.** One row for each thing the role needs (white card, high risk work licence, yellow or gold card, VOC), each saying what it needs and whether it is Added, Incomplete or Needed. Other tickets are added from the list below it. Finish is on this part and lists what is still missing.
3. **One upload form** for the row opened: issuing state, class chips, number, expiry, photo. The classes that satisfy the role are shown first as "Needed for this role"; every other class is under "Other classes on the card". Classes the chosen state cannot issue (TV outside Victoria) are disabled. Saving checks the card before going back to the list.

The help text says licences from any Australian state or territory are accepted. The age rule is a note on the form ("You must be 18 or older to hold a high risk work licence"); there is no date of birth and no check.

The interim statuses (training, application lodged) are recorded on the same form in H4.

## Checks, reminders and the gate (H4)

- **Licence checks page** (`/dashboard/people/checks`, linked from the People page with a count). It lists every high risk work licence and card nobody has checked: "Waiting to be checked" (added since checks began) and "On file from before" (shown as not verified yet). Each row shows the worker, class, state, number, expiry, the photo, and a link to the issuing regulator's register. Where a state has no address it names the regulator, or gives the note Levi supplied. **Check** records who, when and how (saw the original, checked the register, saw a digital licence) and optional notes. **It is not valid** records a rejection and needs a reason. Owner, Admin and Site manager only. The Assistant cannot record a check: it is a person's act.
- **Approving versus signing on.** A licence or card that is held and in date but not yet checked only warns when a worker is approved for a site (a grey note beside the Approve button). It stops a sign-on, in the gate, the check-in card and the Assistant's `sign_on_worker`, until someone has checked it. Anything else wrong (wrong class, expired, none on file, rejected, interim past 60 days) blocks both, as before.
- **Reminders.** High risk work licences and cards (including the older per-kind licences) are raised on the attention list at 90, 30 and 7 days before expiry, whatever the general warning period is set to. Each stage is its own item, so it is raised again at 30 and at 7. Other tickets keep the general warning period. A single item, "N licences and cards to check", links to the checks page while new ones are waiting.
- **Interim licences.** The upload form asks "Where is the licence at?": card issued, assessment passed and application lodged (assessment date and photo of the Statement of Attainment or Notice of Assessment; counts for 60 days from the assessment, then lapses), or in training (supervisor's name and licence number; supervised work only). Neither interim status covers a worker for sign-on; onboarding can still be finished with one.
- **Assistant.** `list_workers` now returns `licenceGaps` (what the role still needs) and `notCheckedYet` for each worker.

## Reminders still to do before this goes live

- **Register addresses.** QLD from Levi's file (`https://fswqap.worksafe.qld.gov.au/hrwor/search`); NSW, VIC, WA, SA, NT and ACT supplied by Levi on 21 Dec 2026 (copied from an earlier chat, so check them before relying on them). SA's is the site home page with a note on the path (Licence & Registration, then High Risk Work Licence Check). TAS has no online check as supplied: it shows a phone note, not a link. An automated request to the NT address got a 403 (probably a bot block, not tried further); the other five addresses answered. Addresses are never guessed.
- **Wording** of the regulators, legislation, scope text and units of competency is as supplied and is for display. The unit codes are superseded over time and nothing validates against them.
- **Age.** A licence holder must be 18 or older. The worker record has no date of birth, so this will be a note on the upload screen, not a check.

## Slices

1. **H1 (built):** data and rules, with tests. Nothing visible changes.
2. **H2 (built, see "The worker record (H2)" below):** the worker record (`Ticket` gets optional fields for issuing state, status, interim details and verification), the old per-kind HRW tickets read through a compatibility map, and `roleBlockers` and `onboardingBlockers` using these rules. Licences already on file stay accepted and are flagged "not verified yet". The two new ticket kinds (yellow card, gold card) join the list.
3. **H3 (built, see "Onboarding screens (H3)" below):** onboarding screens: role, requirement cards, one licence upload form.
4. **H4 (built, see below):** verification list for admins, expiry reminders at 90, 30 and 7 days, sign-on blocking, interim licences and the Assistant.

## Things to know about the existing data

- The existing ticket kind "Verification of competency, concrete placing boom" is a VOC, but the new rules treat a concrete placing boom as the HRW class PB. H2 keeps old cards of that kind readable on the worker's record, but a concrete placing boom operator is now asked for the national PB class and the old VOC does not count for it.
- A worker whose role is the old free-typed "Crane operator" has no single class to match. H2 keeps today's rule for them (any crane class) until their role is changed to one of the specific crane roles.
