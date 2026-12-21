# High risk work licences and role requirements (C17)

Status: **H1 built** (data and rules, no screens). H2 to H4 follow, one at a time, each stopping for review.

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

## Reminders still to do before this goes live

- **Register addresses.** Only Queensland's is filled in (`https://fswqap.worksafe.qld.gov.au/hrwor/search`, from Levi's file). NSW, VIC, WA, SA, TAS, NT and ACT have `verifyUrl: null`. Levi supplies the exact pages; they are not guessed.
- **Wording** of the regulators, legislation, scope text and units of competency is as supplied and is for display. The unit codes are superseded over time and nothing validates against them.
- **Age.** A licence holder must be 18 or older. The worker record has no date of birth, so this will be a note on the upload screen, not a check.

## Slices

1. **H1 (this one):** data and rules, with tests. Nothing visible changes.
2. **H2:** the worker record (`Ticket` gets optional fields for issuing state, status, interim details and verification), the old per-kind HRW tickets read through a compatibility map, and `roleBlockers` and `onboardingBlockers` using these rules. Licences already on file stay accepted and are flagged "not verified yet". The two new ticket kinds (yellow card, gold card) join the list.
3. **H3:** onboarding screens: role, requirement cards, one licence upload form.
4. **H4:** verification list for admins, expiry reminders at 90, 30 and 7 days, sign-on blocking and the Assistant.

## Things to know about the existing data

- The existing ticket kind "Verification of competency, concrete placing boom" is a VOC, but the new rules treat a concrete placing boom as the HRW class PB. H2 keeps old cards of that kind readable.
- A worker whose role is the old free-typed "Crane operator" has no single class to match. H2 keeps today's rule for them (any crane class) until their role is changed to one of the specific crane roles.
