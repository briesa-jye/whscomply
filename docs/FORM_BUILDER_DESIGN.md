# Form builder: design (C16)

Status: **F1 (engine), F2 (builder) and F3a (meeting templates), F3b (inspections), F4 (import) and F5 (assistant) built.** Decisions from Levi: one engine for all four modules, Word (.docx) import, AI output is a draft that a person reviews before it can be used.

## What exists today

| Module | Template type | Field types | Where |
|---|---|---|---|
| Forms | `FormTemplate` (sections, fields) | passfail, yesno, tick, text, number, date, choice, photo, signature | `forms/Builder.tsx`, `Fill.tsx`, `lib/forms.ts` |
| Pre-starts, toolbox talks, meetings | `MeetingTemplate` (sections, items) | tick, yesno, text, number | `TemplateEditor.tsx` |
| Inspections | `INSPECTION_TEMPLATES`, a hard-coded `Record<string, string[]>` | pass, fail or N/A only | `inspections/page.tsx` |
| AI | `template` task turns pasted text, a photo or a PDF into a flat list of items | none | `api/ai/route.ts`, `TemplateModal` |

Three editors, three schemas, three sets of rules. A form built in one cannot use the features of another (a pre-start cannot take a photo; an inspection cannot have a signature). Runs already keep a snapshot of the template, so editing a template never rewrites old records. That is kept.

## One engine

A single `FormDefinition` is a superset of the three schemas. A `purpose` says how it behaves when filled in, and everything else is the same.

- `purpose`: `form` | `inspection` | `prestart` | `toolbox` | `meeting`.
  - `inspection` and `form`: a failed pass/fail item can raise an action (as Forms does today). The engine does not treat the purposes differently here.
  - `prestart`, `toolbox`, `meeting`: workers sign on (existing attendance and signature flow, unchanged).
- Field types: everything today plus **section heading / instruction text** (read-only), **time**, **pick several**, **repeating table** (rows of columns; WHSMS forms are full of hazard-and-control tables), (attendee sign-on is not a field: the meeting purposes mean workers sign on, as they do today).
- Field options: required, note allowed, photo on fail, **show only if** another answer is X (one level, no scripting), number range with unit.
- Versioning: each save of a published form is a new version number. A run records the version and keeps its snapshot.
- States: Draft (cannot be used), Published, Archived (kept for old runs, not offered).
- Source: `built` | `template` (from the starter library) | `ai-import` (with the source file name), shown on the form so people know it was machine-read and reviewed.

Pure functions in `src/lib/form-engine.ts` (validation, problems, summary, report, snapshot, version bump, show-if evaluation) so a server can run them unchanged later, like the requirements engine.

## Migration (reversible, data-preserving)

Nothing is deleted. The new `formDefs` list is built from the old data by pure adapters (`fromFormTemplate`, `fromMeetingTemplate`, `fromInspectionList`), with a round-trip test for each. Old arrays stay in storage and the old screens keep working until the cutover slice. The cutover moves the screens over; the old arrays remain for one release so it can be switched back. Storage key bump (v15) with a migrate-forward function, as for earlier changes. Old runs keep their snapshots and open as they do now.

## AI import

1. The user uploads a .docx, PDF or photo, or pastes text, from the builder (full page, not a modal).
2. Server task `formImport` returns a draft in the engine schema: sections, questions, the answer type for each, which are required, and a per-item `confidence` plus a `source` snippet so the reviewer can check it against the original.
3. **Review screen**: the original on one side (text of the .docx, the PDF page or photo), the proposed form on the other, with low-confidence items flagged. The builder fixes anything. Nothing is saved as usable until a person publishes it; AI-made forms are marked as such.
4. The type decisions are explicit and shown: a column of boxes becomes a tick, "Yes / No / N/A" becomes yes-no, "Signature" becomes a signature, a table becomes a repeating table, a heading becomes a section, a printed instruction becomes instruction text.
5. **No-AI fallback**: pasted text or a .docx is also parsed by a plain rule-based reader (numbered lines, lines with box characters, tables) so the feature works with no API key and can be tested without a model.

What it will not do, and the screen says so: copy the look of the original page, read handwriting reliably, or know a company's rules. It rebuilds the questions as a digital form.

Dependency: a .docx reader (one package, to be named to Levi before it is added; `mammoth` is the likely one). Needed because most WHSMS forms are Word and a PDF export loses the table structure. Limits: the current upload cap is 4 MB and one file; larger or multi-form files are split by the reviewer.

## Starter templates

A small library of basic forms per purpose (site safety walk, scaffold, excavation, pre-pour, daily pre-start, toolbox talk, hot work, and similar) as data, copied into the builder's own list when chosen. Wording is generic and plain. **Levi confirms the text before it ships**; I will not state what any regulation or scheme requires.

## Slices (one branch and PR each, stop for review after each)

- **F1. Engine and adapters.** `FormDefinition`, pure engine, adapters from the three old shapes, round-trip tests. No screen changes. *Done when the old data converts both ways in tests.*
- **F2. Builder.** Full-page builder on the engine: all field types, show-if, repeating tables, preview, draft and publish, versions, starter library. Replaces `forms/Builder.tsx`.
- **F3. Fill and cutover.** One fill screen for all four purposes; pre-starts, toolbox talks and inspections move onto the engine; `TemplateEditor` and `INSPECTION_TEMPLATES` retire (data kept for a release).
- **F4. Import.** .docx, PDF, photo and text import, the review screen, the rule-based fallback, the `formImport` AI task. Tested with fixture documents and fixture model output; **not tested against a live model because there is no API key here** (it will be run once a key is set).
- **F5. Assistant.** Agent tools to draft a form from a description, import a file, and put a form to a project.

## Open items for Levi

1. Which roles may build and publish forms (Owner and Admin only, or also safety managers)?
2. Starter template list and wording (above).
3. Whether a published form can be edited in place (new version, same form) or must be copied. Recommendation: new version in place; old runs keep their snapshot.
4. Do builders' forms sit per workspace only, or can a form be shared across projects with different defaults? Recommendation: per workspace, chosen per project when started.
5. Package for .docx.

## F1 as built

`src/lib/form-engine.ts` (pure, no screens use it yet) and `src/lib/__tests__/form-engine.test.ts`.

- Parity: for every seeded form, the engine's problems, failed items, summary, answer wording and report equal the old `forms.ts` results.
- Round trips: every seeded form, every seeded meeting template and every built-in inspection list goes into the engine and back unchanged. Going back from a new-style form reports what the old shape would lose (`lost`) instead of silently dropping it.
- Old records: an inspection's results and a meeting's answers convert to engine answers and back (a ticked item is `done` in meetings and `yes` here). A blank meeting answer is treated as not answered.
- New: show-only-if (one level, a hidden field hides what depends on it, loops cannot hang), pick several, tables with required and numeric cells, time, instruction text, number range and unit, plain-words problems, versioning (draft, publish, next version only when something changed, archive and restore), snapshots that are copies.
- Not in F1: storing definitions (`formDefs`) and the v15 storage bump. They arrive with F2, when something first reads them.

## F2 as built

Branch `overhaul/form-builder-ui`, stacked on F1. Forms only: the builder makes purpose `form`. Inspections, pre-starts and toolbox talks keep their own editors until F3.

- **Store:** a new `formDefs` list in the saved workspace. A saved workspace with none gets its forms carried over unchanged as published version 1 (same ids, so filled-in forms still link). No storage key bump: the existing fill-in-what's-missing step does it, so nobody's data resets. The older `forms` list is kept in step on every save (published forms only, anything it cannot hold left out), so the change can be rolled back by reverting the code.
- **Builder** (`forms/Builder.tsx`, full page): all 13 answer types, heading and instruction text, hint, note box, photo on fail, number unit and range, answers to pick from, table columns, show-only-if, move and remove for questions, sections and columns, Preview (fill it in and check the answers, nothing saved), and the list of what is wrong before publishing.
- **Drafts and versions:** a new form is a draft (saved, not usable) until published. Editing a published form works on a copy in the screen; the published version stays in use until Publish changes, which makes the next version, and does nothing if nothing changed. A draft of an already-published form is not saved between visits (discard or publish). Runs record the version and keep their snapshot.
- **Starters:** the six built-in inspection checklists (existing wording) and two generic layouts (hazard and control table, sign-on sheet) with no checklist wording. Nothing in them states what a law or scheme requires. Levi still to confirm the starter list.
- **Forms page:** state labels (Draft, version, Archived), Continue editing, Copy (makes a draft), Archive and Restore, Delete, and the completed list shows the version and the new answer types (tables listed under their question).
- **Fill:** one shared body for filling in and previewing, with show-only-if, tables, pick several, time, number units and ranges, and headings.
- **Not in F2:** who may build and publish (anyone who can open Forms, as today), forms across purposes, import.

## F3a as built

F3 is split. F3a (this) is pre-starts, toolbox talks and meetings. F3b is inspections, which has the most places reading the old record shape (reports, attention list, dashboards, the assistant), so it gets its own review.

- **Templates:** the stored list now also holds meeting templates (purposes prestart, toolbox, meeting). A saved workspace gets its existing templates added unchanged as published version 1, by id; a template deleted afterwards does not come back (the older `meetingTemplates` list is rebuilt from the stored one on every save, published templates only, for rollback).
- **Template pages** (`/dashboard/{prestart,toolbox,consultation}/template`): `TemplateEditor` is now a list of templates (default, draft, version, archived) that opens the F2 builder. The old behaviour is kept: one default per type, at least one published template per type (delete is blocked on the last one), duplicate, make default. New: archive and restore, versions, drafts, and every answer type.
- **Meetings:** a meeting still copies its template when it starts. It now keeps the form as it was (`formSnapshot`) and the answers (`formAnswers`) with every kind of answer, and keeps the older `snapshot` and string `answers` in step for the questions they can hold, so the change can be rolled back. Meetings made before this have only the older fields and are read through the converters, so they open as they did; the first change to one writes both copies.
- **Fill screen:** the meeting record uses the same form body as Forms: tables, photos, pick several, show-only-if and headings now work in a pre-start or toolbox talk, and completing checks every required question (not only the old four types). The completed view shows tables and notes.
- **Known limits:** a pass or fail question can be added to a meeting template but a failed item does not raise an action there (it does in Forms). The completed view now says "Ticked" and "No answer" where it said "Done" and "Not ticked".

## F3b as built

- **Checklists:** the stored list now holds inspection checklists (purpose inspection). Once, when a saved workspace has none, the six built-in checklists and any saved ones (including those made with the AI checklist builder) are added unchanged. After that the stored list is the truth, so a deleted built-in stays deleted. The older `customTemplates` list is rebuilt from it on every save (published checklists that are not built in) for rollback. `INSPECTION_TEMPLATES` stays in code as the source for those seeds, the Forms starters and a fallback.
- **Checklist page** (`/dashboard/inspections/template`, linked from Inspections as Customise checklists): the same builder as Forms. List with drafts, versions, archive and restore, duplicate, delete. At least one published checklist is kept. A checklist must have at least one pass or fail question to be published, so a failed item can raise an action. A name cannot be shared with another published checklist, because schedules and the assistant find a checklist by name; renaming one moves its schedules with it.
- **Inspections:** a new inspection copies its checklist when it starts (`formSnapshot`, `formAnswers`). `items` is kept in step for the pass, fail or N/A questions, because reports, search, photos, the dashboard and the assistant read it and did not change. Inspections made before this are read through the converters and open as they did; the first change to one writes both copies.
- **Fill screen:** uses the shared form body, so a checklist can also ask for readings, photos, a table or a sign-off. A newly failed pass or fail question raises one corrective action (not twice), as before. Completing checks every required question. The completed view is read-only and shows photos and notes.
- **Known limits:** answers other than pass, fail or N/A are kept on the inspection but are not in reports or the dashboard yet. A checklist renamed in the builder keeps older inspections' titles. A copy of a checklist is a draft until published.

## F4 as built

- **Where:** an Import button on Forms, Inspection checklists and each template page (pre-start, toolbox talk, meetings). One page component (`FormImport`): choose a Word file, PDF or photo, or paste text, then Read it. The result sits beside the original; each question shows its answer type, why that type was chosen, the original wording, and a Check this flag when it was inferred. Open in the builder makes a draft (source `ai-import`, with the file name); it cannot be used until published. Forms show that they were imported.
- **Two readers, one draft:** the AI task `formImport` (server, `src/app/api/ai/route.ts`) and a plain rule-based reader (`src/lib/form-import.ts`) for text and Word that needs no AI. The AI's output is cleaned by `normaliseImport` (unknown answer types become flagged written answers, lists need two answers, tables need columns, lengths capped). If the AI is not connected or fails, text and Word fall back to the plain reader and the screen says so. A PDF or photo needs the AI and says so plainly when it is not available.
- **Word:** `mammoth` turns a .docx into plain HTML in the browser (headings, lists, tables), which is read into blocks. The AI is sent that text with tables as bars between cells. Dependency justification: most WHSMS forms are Word, and a PDF export loses the table structure.
- **Rules the plain reader uses** (all shown to the reviewer as the reason): Yes / No / N/A and Pass / Fail wording; a box or tick character is a tick; a table with Yes, No or Pass columns makes each row a question; an empty table becomes a table to fill in; a line ending in a blank run or a colon is a place to write; wording for date, time, signature, photo, a unit in brackets, a count; a list of three or more slash-separated answers is a pick-one. Anything else is a tick with low confidence. For an inspection, ticks and yes-no become pass or fail on opening in the builder.
- **Limits:** it rebuilds questions, not the page's look. Handwriting and scanned images without the AI are not read. The AI is sent at most 12,000 characters of text (the screen says when it was cut), one file up to about 4 MB. A filled-in table is kept as written text and flagged. Multi-form files should be split by the reviewer. **The AI path is tested only with fixture output; it has not been run against a live model.**

## F5 as built

- **Tools** (`src/lib/agent-tools.ts`, run in the browser by `src/app/dashboard/assistant/agent.ts`; pure logic in `src/lib/form-assistant.ts`):
  - `list_forms` (read): every form, checklist and meeting template, with type, status, version, question count and whether it was machine-made.
  - `draft_form` (write): the model writes the questions from a description or pasted text and the tool saves them as a **draft** (source `ai-import`), through the same cleaning as import. It returns a link to the page where a person opens, checks and publishes it, and lists anything that would stop it being published. There is no tool to publish, approve or archive a form.
  - `start_form` (write): starts a blank, in-progress copy of a **published** form on a project for a person to fill in. A draft, archived form, checklist or unknown id is refused.
  - `schedule_talk` takes an optional `template` (name or id of a published template of that type). `start_inspection` lists checklists from the stored list.
- **Boundaries** (also in the assistant's instructions): drafts only; never says a draft is ready to use or meets a regulation, scheme or client requirement; no recorded answers; it cannot open uploaded files in the chat (the chat takes text only), so for a file it opens the Forms page and tells the person to use Import a form.
- **Not tested with a live model.** The tool handlers are tested with a fake store; whether the model uses the tools well is untested until an API key is set.

## Decisions on who builds and who sees (Levi, 21 Dec 2026)

- **Who may build, import and publish:** the company's Owners and Admins (the same rule as creating projects, `canManageForms` in `src/lib/roles.ts`). That covers building, importing, editing, publishing, archiving, restoring, duplicating, deleting and making a template the default, on the Forms page, Inspection checklists and every pre-start, toolbox talk and meeting template page.
- **Everyone else** (Site managers, workers, inspectors) can still fill in, complete and read forms. On the management pages they see the list with a note and no buttons.
- **Enforced in three places:** the screens hide the buttons, the store actions `saveFormDef`, `removeFormDef` and `setDefaultFormDef` refuse anyone else, and the Assistant's `draft_form` says it cannot. `start_form` stays open to anyone, as filling in is. Like creating projects, this is a rule in the browser and not security; it has to be repeated on the server once accounts exist.
- **Shared across the company:** forms, checklists and templates are one list for the whole workspace, not copied per project. Any project can start any published form. Per-project defaults are not planned.
