# Site induction: a hold point, built by the builder, specific to each site (C18)

Status: **design decided; I1 (data and rules) built and merged (#28). I2 (builder screens) built and merged (#29). I3 (worker side) built, awaiting review.**

**Decided by Levi (22 Dec 2026):**
1. Completed **both ways**: the worker on their own phone, or with a supervisor, one record.
2. Questions are **optional per site**, with a pass mark the builder sets (default 80%, retries allowed).
3. When a changed induction is published, **the builder chooses** each time: only new workers, or everyone must redo it (default only new).
4. PowerPoint import as **text and pictures per slide, reviewed by the builder**. The PDF option is not built unless asked.
The proposals in sections 1 and 6 (validity set by the builder, Owners and Admins build, supervisors run it) stand unless Levi says otherwise.

## What Levi asked for

The site induction is a **hold point**: a worker cannot sign on to a site until they have done that site's induction. It is **site specific**, **built by the builder**, and typically starts from **a PowerPoint presentation** the builder already has.

## What exists today

| Piece | Where | What it does |
|---|---|---|
| Hold point | `signOnBlockers` in `src/lib/data.ts` | "Needs a site induction first" unless `Worker.inducted` contains the project id. Already stops the gate, the QR check-in and the Assistant. |
| Content | `Project.inductionTopics` | A plain list of eight topic lines per project, editable on `/dashboard/inductions`. No slides, no pictures, no questions. |
| Doing it | `InductModal` | A supervisor sits with the worker, who ticks each topic and types their name. Saved as an `InductionRecord` (who, when, how many topics, name typed). Sets `inducted`. |
| Gaps | | No versions (editing a topic changes the past), no expiry, no re-induction, no way for a worker to do it on their own phone, no proof they saw or understood the content, no PowerPoint. |

The hold point itself is already in place and tested. What is missing is the induction content and how a worker completes it.

## Proposed design

### 1. The induction (per site, built by the builder)
- Each project has **one site induction**: an ordered list of **slides**, an optional **question set**, a **declaration** the worker signs, and a **validity** (never, or a number of months).
- A slide is a title, text, and zero or more pictures. Pictures live in the browser's file store, like other attachments, resized on the way in.
- **Templates:** a builder-wide library. A site induction starts from a template or from a PowerPoint, then is changed for the site (site rules, emergency assembly point, exclusion zones, the site map). Later changes to the template do not alter sites already started from it.
- **Versions:** publishing makes a new version, the same draft, review and publish pattern as the form builder. A draft is never shown to workers. Each completion records the version the worker did.
- Written in plain Australian English. The declaration wording was supplied by Levi (see I4); other legal wording is still a **[wording]** placeholder.

### 2. Importing a PowerPoint
- A `.pptx` file is a zip of XML. The reader pulls each slide's **title, text and pictures**, in order, plus the speaker notes if wanted. It works in the browser with no AI and no server.
- **What is lost:** layout and design, charts, SmartArt, animations, embedded video. The builder reviews the result slide by slide on a review screen and edits before publishing. The original file can be kept attached for reference.
- Old `.ppt` files and Google Slides need saving as `.pptx` first.
- **Dependency:** `jszip` to open the file. It is already installed (Word import brings it in), so this adds no new download, only a direct entry in `package.json`.
- If exact appearance matters, the alternative is to upload the presentation as a **PDF** and show its pages as pictures. That needs a PDF renderer (a new, larger dependency), so it is left until you ask.

### 3. How a worker completes it
Two ways, **one record**:
- **On their own phone**, from a link or QR code at the gate or sent ahead: read each slide (cannot skip), answer the questions if there are any, sign the declaration.
- **With a supervisor**, at the gate or in the site office: the same slides, run on the supervisor's tablet, the supervisor named on the record.
- The record says who did it, which site, which version, when, the score, and whether it was self-service or supervised.

### 4. The hold point
- `inducted` stays as it is, so the gate, check-in and Assistant need no change. It becomes **derived**: true when there is a record for the site that is still valid (current version, or an older version the builder allowed, and not expired).
- Existing inducted workers and existing records are **kept and still count** (treated as version 0, "before the new induction"). Nothing is revoked on the day this ships.
- The existing eight topics become the site's first induction (one slide each), so no site starts empty. The topics list is kept in the data, so this is reversible.

### 5. When the content changes
When the builder publishes a new version they choose: **only new workers do it**, or **everyone must redo it** (for example after the emergency plan changes). Workers who must redo it show as "needs re-induction" and are blocked at the gate until they do. Lists the people affected before publishing.

### 6. Who can do what
- Build and publish: **Owners and Admins**, the same as forms (proposed).
- Run a supervised induction: anyone who can approve workers (Owner, Admin, Site manager).
- Workers do their own.
- Subcontractors' workers do it the same way. The subcontractor's admin cannot sign it for them.

## Slices (each its own branch and pull request, in this order)

1. **I1, data and rules:** types, versions, the derived hold point, migration of the eight topics, the PowerPoint reader. Tests first. No visible change.
2. **I2, builder screens:** a full page to build, import (with review), preview and publish. Template library.
3. **I3, worker side:** the worker's own induction (phone), the supervised mode at the gate, records, "needs re-induction", reminders on the dashboard.
4. **I4, extras if wanted:** suggested questions from the slides (needs the AI key), a PDF option, an audit export.

## Left for you

- Consent and declaration wording **[wording]**.
- Whether **visitors** get an induction too (they have a separate simple flag today). Proposed: not in this build.
- Languages other than English, and reading the slides aloud. Not in this build.

## I1 as built (branch `overhaul/induction-data`)

No visible change. It adds the data and the rules, with tests, and leaves the hold point reading `Worker.inducted` as before.

- `src/lib/induction.ts` (24 tests): the types (`Slide`, `Question`, `InductionContent`, `PublishedVersion`, `SiteInduction`); `inductionState` (valid, none, redo, expired, from a worker's newest record and the published versions); `scoreAttempt` (exactly the correct options, against the pass mark); `contentProblems` and `publishVersion` (a draft is published as the next version, with what stops it in plain words, and later edits never change a published version); `addMonths`; `inductionFromTopics` and `topicsOfInduction` (up and down for the old topic list); `ensureInductions`.
- `src/lib/pptx.ts` (10 tests): reads a `.pptx` in the browser. Kept: title, text, tables (one line per row), pictures (png, jpeg, gif), speaker notes. Named in warnings and not imported: charts, SmartArt, audio and video, other picture formats; hidden slides are skipped and named. Old `.ppt` and non-PowerPoint files are refused with a plain message. Tested on small `.pptx` files built in the tests, **not yet on a real deck from PowerPoint**.
- `DemoStore.tsx`: saved data gains `siteInductions`. Every site gets one: its topic list becomes version 1, one slide per topic, published by "Moved from the topic list". The topic list itself is unchanged, so this is reversible. Existing inductions and worker records are unchanged and still count (records have no version).
- `InductionRecord` gains optional `version`, `score` and `mode`.
- `jszip` is now a direct dependency (it was already installed through the Word reader, so nothing new is downloaded).

**Known until I2:** the old `/dashboard/inductions` page still edits the topic list, not the new induction, so topics added there do not reach the induction's version 1. I2 replaces that editor.

## I2 as built (branch `overhaul/induction-builder`)

- **Builder page** `/dashboard/inductions/[projectId]`: a full page with tabs Slides, Questions, Settings, Preview, Publish. The draft saves as you type; nothing reaches workers until it is published. Slides have a title, one point per line, and pictures; questions have several answers with one or more correct; settings are the name, pass mark, months valid (blank = life of the site) and the declaration.
- **PowerPoint import**: choose a .pptx, check every slide (untick, fix wording), then add to or replace the slides. Charts, SmartArt, video and unusable picture formats are named so the builder checks those slides. Tried on a deck made with python-pptx (title, bullets, notes, picture, table), which came in as expected.
- **Starting points** for an empty induction: the standard topics, or copy another site's induction. (No separate template library yet.)
- **Preview**: runs the induction as a worker sees it (slides, questions with retry below the pass mark, declaration) and records nothing.
- **Publish**: lists what stops publishing; the builder chooses each time between "only new workers" and "everyone, including the N inducted now" (they cannot sign on until they redo it; records are kept), with a note on what changed. Audit event written.
- **Permissions**: Owner or Admin of the builder's company (`canBuildInductions`); everyone else sees it read only.
- The old topic list on the Inductions page is now a read-only summary with a "Build or edit" link. Publishing keeps each site's old topic list in step with the slides, so the supervisor's tick-list (`InductModal`) still works and now records the version and "supervised". The worker's own phone induction is I3.

Not tested: a real deck from PowerPoint itself; the Assistant; a worker account.

## I3 as built (branch `overhaul/induction-worker`)

- **On the worker's phone**: `/induct/<site>` (link or QR code, no menus). A worker signed in as themselves does only their own; on the builder's shared device (the gate) they choose their name from the people allocated to the site; a link can carry one worker's id (`?w=`) to send ahead. They read every slide in order (no skipping), answer any questions (below the pass mark they go back to the first slide), and sign by typing their name. A worker's profile (`/me`) has a **Do the induction** button.
- **Supervised**: `/dashboard/inductions/<site>/run/<worker>` runs the same slides and questions with a supervisor (Owner, Admin or Site manager). The old tick-list pop-up (`InductModal`) is gone, replaced by this full page; the old topic editors on the Inductions page and the project's Site access tab are now a read-only summary with a link to the builder.
- **One record** either way: version, score (if there were questions), mode (own phone or supervised), who. A subcontractor account cannot sign for a worker (`canInductSelf`).
- **The hold point**: `Worker.inducted` stays what the gate, check-in, Assistant and plant pre-start read, and is now kept true to the records (`settleInducted`, applied on load and on every save): a worker with a record is inducted only while it counts (not superseded by a "redo" version, not expired). Workers with no record are left as they are. The sign-on blocker says why: "Needs to redo the site induction, it has changed", "Site induction has expired", or "Needs a site induction first".
- **Reminders**: the dashboard lists, per site, workers who have to redo it (blocks sign-on) and inductions that run out within the warning window. The site link and QR code are on the Inductions page and the Site access tab, with a "Copy link" for each waiting worker.
- **New dependency**: `qrcode-generator` (MIT, no dependencies of its own, 600 KB installed) to draw the QR code. No QR code was in the app before.

Known limits: the link only works in the browser that holds the demo data until there is a backend. A worker who was inducted before records existed and has no record is not counted in the "have to redo" reminder after a "redo" publish (they still show as waiting for induction). A worker already signed on when their induction lapses stays on site until signed off; the reminder shows them. Not tested: a real phone; scanning the QR code; the Assistant.

## I4, extras (as built)

- **Declaration wording** (supplied by Levi): "I agree to follow the site rules outlined by (Builder), and declare that I have completed this induction." "(Builder)" (or `{builder}`) becomes the company name wherever the worker or builder sees it (`declarationText`). Sites that still had the old placeholder sentence are moved to the new wording on load (`withSuppliedDeclaration`, in the draft and in published versions, since no one had signed legal wording yet). A builder who has written their own declaration keeps it.
- **Audit export**: `inductionRegister` builds a report from a site's records: date, worker, version, how (own phone or with a supervisor), score, name signed, inducted by, valid until, status now (current, earlier record, has to redo, expired); then who is allocated but not inducted now and why; and a note for anyone marked inducted from before signed records were kept. CSV and PDF buttons on each site on the Inductions page (the existing `ExportButtons`, so the PDF is the browser's print to PDF and adds nothing new). The Reports page "Inductions" section also gains version, how and score columns.
- **Suggested questions**: a panel on the builder's Questions tab. Sends the slide text only (not pictures) to the existing AI route (new task `inductionQuestions`, same guard, rate limit and key check as every other AI tool). Replies pass through `questionsFromAi`, which drops anything half-made (no wording, under two answers, blank answer, no correct answer). Each suggestion is shown with Add to the induction or Leave out, and can be edited after it is added. With no `ANTHROPIC_API_KEY` the panel says the AI is not switched on and everything else works.
- **PowerPoint reader tidy-up** (found by running a real 32-slide deck through it): in a deck of six or more slides, text on at least 40% of the slides (and four or more), such as a footer typed into a plain text box, and a picture on at least 40% of them, such as a logo, are left out and the builder is told on the review screen. A bare slide number typed as text is dropped, and the same picture twice on one slide is kept once. On that deck it removed the footer line (it was on 31 slides), the typed slide numbers and the logo, and left 81 pictures (icons and photos).
- **PDF source**: built in I5 (below). Known limit of the reader: where a deck puts a small category label in the title box and the real headline in the body, the category becomes the slide title and the headline is the first line of the body. The builder can fix it on the review screen.

## I5, PDF source (as built)

- **How**: "Import a PDF" beside "Import a PowerPoint" in the builder. The PDF goes to the existing AI route (new task `inductionFromPdf`, same guard, rate limit and key check; the route already accepted PDFs for form import), and the AI returns a title and slides of short points. `slidesFromAi` cleans the reply (new ids, at most 40 slides and 12 points, empty slides dropped, an untitled slide borrows its first point).
- **Decision (Levi)**: use the AI to read PDFs, so **no new dependency**. The alternative was `pdfjs-dist` in the browser, which would have kept the file on the device; it was declined.
- **Differences from PowerPoint**: the PDF is sent to the AI service (the screen says so); pictures, tables and diagrams are not brought in (the review screen says so, and anything the AI could not read is listed under "Check these"); it needs the AI key, and without one the screen says the AI is not switched on. Up to about 4 MB. A scanned PDF with no text may give nothing.
- **Same review**: both imports now share one `SlideReview` screen: untick slides, fix wording, add or replace. The original PDF is kept with the induction like the original deck.
- **Not tested with a live model** (no API key here); tested with the AI call mocked in the browser, plus unit tests for `slidesFromAi`.

## I6, details the worker fills in (as built)

- **What**: an optional **Details** tab in the builder. The builder adds questions (emergency contact, medical conditions, licence number) and the worker answers them after the slides and questions, before the declaration. Decisions (Levi): the fields are built inside the induction (not picked from the company forms); the answers are kept on the induction record; a change follows the publish and redo rules like the slides.
- **Same engine as forms**: the questions are the form builder's own (`Question` is now exported from `FormBuilder.tsx`, with a `types` filter), and the worker's answers are checked by the form engine's `runProblems`, so required, number range, pick-from-list and "show only if" behave as they do everywhere else. Kinds offered: written answer, number, date, time, yes or no, tick, pick one, pick several, photo, and heading or instruction. Not offered: signature (the declaration is the signature), pass or fail and table.
- **Stored**: `InductionContent.details` (part of the published version) and `InductionRecord.detailAnswers`. The store refuses a record whose required details are missing. Old content and records have neither and are unchanged; no details and an empty list count as the same when checking for unpublished changes.
- **Register**: a Details column in the CSV and PDF, worded as "Question: answer; Question: answer", read from the version the worker did.
- **Not built**: copying answers to the worker's profile (decided against for now); a per-question column in the CSV; editing answers after signing.
