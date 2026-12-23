# Product backlog: making DxTemplates something people love (owner brief 2026-12-03)

Owner: "I want this product to be a hit and lovable by everyone. Think as if you own it." Rules unchanged: Gemini (agy) builds, I deploy, verify in the browser and in the real PDF, record in the test logs, commit and push; one item at a time; no existing feature is lost; no org security changes; no external renderer.

## How I rank (what a customer feels)
1. **Trust**: the PDF always prints what the canvas shows, for every way of generating it, and values look professional (money, dates). A wrong number or a cut-off logo ends the love affair.
2. **Daily workflow**: creating, finding, copying, importing and translating templates is quick and obvious; tables are as easy as in Word.
3. **Delight**: see real data on the canvas, start from good templates, undo, no surprises, fast.

## The queue (in this order; I start the next as soon as the previous is verified)
| # | Item | Why it matters | Status |
|---|---|---|---|
| 1 | **U4** page size and orientation on the template (A3, A4, A5, Letter, landscape, ...) | a Salesforce customer in the US needs Letter, a legal team needs Legal; the canvas must match | done (B5 fixed in U4b) |
| 1b | **U5** no duplicate controls inside the section editors (filter icon, Update, Delete) and one always visible Save in the editor bar | owner rule: a function lives in one place | built and verified in the browser; related-objects and header editors still to check |
| 1c | **U6** icons that reveal their name on hover (shared `dxcIconButton`), see canvas-ui-followups.md | owner idea: catchier, more discoverable UI | built and verified in the browser |
| 2 | **F1** size and position popover: Width and Height on one line, plus and minus steppers on every number box | owner request, everyday pin handling | built, popover checked in the browser (image pin row still to see) |
| 3 | **Merge field formatting**: currency, number, percent, date and date-time shown the way the user's locale expects; empty values blank; case-insensitive object names; unknown fields flagged | today `125000000` and `2026-12-01T18:25:09.000+0000` print raw: unacceptable in a contract | built and verified with real data (percent, boolean, picklist, multi-currency only in Apex tests) |
| 4 | **Live data preview on the canvas**: choose a record once and see real values in the page instead of `{!Account.Name}` | the single most "wow" feature for template designers; no more guessing | built and checked in the browser (rules chip, editing and PDF comparison still to see) |
| 5 | **Table editor, Word-like** (T1 to T5, `table-editor-redesign.md`) | the owner's second biggest pain; tables are in nearly every document | T1 done, T2 built and checked in the browser; T3 to T5 follow, parity list in table-editor-parity.md |
| 6 | **Template home**: list with search, status and filters, New template (blank or from a starter), duplicate, import and export, delete with confirm; the DX Templates tab opens the canvas | the first screen a customer sees | queued |
| 7 | **Translations on the canvas** (3 dialogs, CSV import, merge-field picker) and the RL-3/RL-4 language rules | global customers | queued |
| 8 | **Generation regression suite (M7)**: the same canvas-built template generated through every real path (Flow action, Apex/API, chained, bulk) and checked automatically in the PDF (size, pins, bands, watermark, page size, merge values) | guarantees nothing regresses as the canvas grows | queued |
| 9 | Footer "Border Weight" defect (handler lower-cases the field name) and the other small open defects | a setting that does nothing makes people distrust the others | queued |
| 10 | **Polish pass**: undo and redo on the canvas, keyboard shortcuts, empty states and friendly errors, accessibility (keyboard and screen reader labels), speed with heavy templates | the difference between "works" and "lovely" | queued |
| 11 | **Starter templates gallery** (Invoice, Proposal, Quote, NDA, Letter) | new users succeed in minutes | **paused by the owner (2026-12-03)**, resume after items 1 to 10 are done |
| 12 | **Package and upgrade**: new package version with the canvas as the designer, upgrade path from the old designer, installed-package checks (Flow pick, RL-2, RL-5), user and admin guides | what customers actually install | **paused by the owner (2026-12-03)**, resume after items 1 to 10 are done |

## Process per item
Task file in `docs/handover/tasks/` with measured facts, tests first, Gemini builds, I deploy (reading the deploy result), run Jest and Apex, test in the browser and in the real PDF, write the round in `docs/testing/canvas-ui-test-log.md`, commit and push, then the next.

## Definition of done (every item; owner rules 2026-12-03)
1. Jest, Apex and lint green; the **deploy result is read** (a failed deploy looks like "completed").
2. Checked in the browser (what the user sees), including hover texts on every icon.
3. **PDF parity**: whatever the user sees or sets on the canvas is compared with the real PDF (position, size, colour, text, page size); a difference is a defect, or a documented product limit.
4. **One place per function**: a function is not duplicated in two screens (the canvas toolbar has the filter, so the editor does not); anything the canvas already does is removed from the editors when they are hosted by the canvas.
5. Test log round written, backlog status updated, committed and pushed.

## Parked for Gemini when its quota is back (owner 2026-12-03: Claude only writes working code and checks the UI meanwhile)
- (done by GitHub Copilot CLI, 2026-12-05) Jest tests for `dxcTemplateNew` and the New button.
- T3 browser checks still open: hover plus insert, grip menus, merge/split, right-click menu, Clear table, column drag and widths, paste from Excel, PDF comparison.
- Test log rounds for B1, New template; T4 (table design), T5 (insert, merge field, image, help); template home (list, search, duplicate, import/export, delete); F5 (outline filter icon hover text).
- T4 (table design, built by GitHub Copilot CLI 2026-12-05, Jest 625 green, lint clean, deployed, preset gallery and Header Band checked in the browser and saved clean). Still open: PDF comparison per preset and border style, the First column / Banded rows / colour / border controls in the browser, an old classic table opening with correct colours in the popover.
- H1 Templates home (built by GitHub Copilot CLI 2026-12-05; Jest 635 green, lint clean, deployed; dialog, search and object filter checked in the browser). Still open in the browser: Open, Duplicate, Delete, Export selected and Import actions.
- T5 (built by GitHub Copilot CLI 2026-12-05, 23 credits: biggest task so far; Jest 644 green, lint clean, deployed). Checked in the browser: grid picker "Choose table size" for a new section builds the table, new bar buttons (merge field, image, section link, Help) are visible, classic fallback link present. Still open: Add Merge Field and Add Image modals inserting at the caret, the section link, Help popover, Paste from Excel in the new-table step, save and PDF comparison. Note: when briefing Copilot, give the full list of icons the editor already uses (it replaced the alignment icons with utility:text; restored by hand).

## Owner requests 2026-12-05 (delegated to GitHub Copilot CLI; research first, build after the findings)
- Section within section: test every combination in the real PDF and report what works (task R1 -> docs/testing/section-in-section-matrix.md).
- Table filters (rows and columns), dynamic data in tables (rows from related records), table inside table, more charts/graphs (task R2 -> docs/roadmap/table-power-and-charts-study.md; it also tests SVG, PNG and CSS charts in the real PDF).
- **Rule: everything configured in the designer must print at runtime in the PDF**, generated by automation or manually. The PDF parity pass (docs/testing/table-design-pdf-parity.md, scripts docs/tools/table-parity) and the nesting scripts (docs/tools/nesting) are the seed of the generation regression suite (item 8): make them one repeatable command that builds throwaway templates, generates the real PDF (Flow, Apex, chained, bulk) and checks the result.
- Then (not started): translations on the canvas (item 7).

## Open item (2026-12-05): review Copilot edits to classic components
Copilot (commit 7a65c57, table filters) edited two classic components outside the canvas: `force-app/main/default/lwc/conditioncmp/conditioncmp.js` (+3 lines) and `conditionRowcmp/conditionRowcmp.js` (1 line). Review that classic condition editing still behaves as before (visibility rules, Related Objects filters) or revert the edits.

Closed 2026-12-08 by code review: both edits only skip a missing value (a change event without a row index, an empty object name). Kept.

## Open item (2026-12-05): rich charts (line/pie/donut/gauge/area) blocked
Spike result in `docs/testing/charts-rich.md`: Apex-generated PNG works only if the File is committed in an earlier transaction; same-transaction Blob.toPdf shows a placeholder. Needs a two-stage (async/staged) generation flow, ~80 KB File per chart. Alternative to evaluate later: CSS-2.1 approximations (e.g. horizontal "gauge" bar, pie as segmented bar). Bars (vertical/horizontal/stacked) are done.

## Open item (2026-12-07): UI experience for manual PDF generation with chart images (owner)
After the chart-image PoC (option C), work out a better experience for a user generating the PDF by hand, because generation becomes two-step and not instant: what the user sees while waiting, how they learn it is ready, preview parity, errors and retry. Do this once the PoC report (docs/testing/chart-image-poc.md) is in.

### Proposal (2026-12-07, to discuss): manual generation UX when a template has image charts
1. Templates without image charts stay instant and unchanged.
2. With image charts, Generate opens a progress dialog: Drawing charts, Building PDF, Ready; it checks status every few seconds and shows the PDF in the same dialog with Open and Download.
3. The user may close the dialog: a Salesforce bell notification with a link says when the PDF is ready; the file is on the record.
4. Failure shows the reason and Retry; after about a minute the dialog says it is still working.
5. A small status record per request (state, error, file) drives the dialog, retry, duplicate protection and cleanup of leftover images.
6. Designer: the canvas draws the chart instantly in the browser; Preview PDF uses the same progress dialog. Parity between the canvas drawing and the PNG must be tested.
PoC timing: about 3 to 22 seconds from request to PDF.

## Owner decisions (2026-12-07): image charts
- Manual generation: UX suggestions accepted (progress text, browser preview, "No data", leftover cleanup), except failure: **if a chart fails, still generate the PDF** (do not stop). This replaces points 3 to 5 of the proposal above for single manual PDFs.
- Same charts for manual and automation, so they are drawn in Apex.
- Images may be saved on the same record (Notes & Attachments / Files) or created in system mode for users without Files access, then deleted after the PDF is rendered.
- Labels beside the chart are accepted for now.

### Test result (2026-12-07): two calls with the default (Visualforce) PDF engine
Real Generate PDF button, Lightning, admin user: an image saved beforehand as a File and one saved as an Attachment both printed (600x360 embedded). Test data: template `ZZ Two Call Chart Test` on `ZZ Chart PoC Demo Account 20261207113902`. Images attached to that Account, not yet to the Document record. Not tested: restricted user, community user. `savePDFtoQuote` copies the PDF bytes and does not rebuild, so deleting images afterwards is safe there.

## Open item (2026-12-07): labels on charts (owner)
Improve chart labelling a lot: values and names on slices, axes and points, not only a legend beside the image.

## Open item (2026-12-07): community (Experience Cloud) compatibility for the entire app (owner)
Every feature, including PDF generation with image charts, must work for community / portal users. Check object and file access, image URLs under a site path prefix, and Generate / Preview screens.

## Open item (2026-12-08): saving the PDF from a portal when the user can only read the record (owner, needs more discussion)
Save as Attachment fails for such a user ("insufficient access rights on cross-reference id"); a classic Attachment needs edit access. Decided and built 2026-12-21 (not yet deployed or tested on a site): with the File setting portal users already save a File; with the Attachment setting a portal user whose Attachment is refused now gets the File save instead, no change for internal users. See docs/testing/community-site-test-log.md (S8).

## Open item (2026-12-08): sharing template pictures with portal users on activation (owner, to discuss)
Activating a template shares the pictures it prints with everyone who can see the template. Built and pushed in commit 33f88e8 (`TemplatePictureSharing`, trigger `DocumentTemplateActivation`), then marked open by the owner: treat the behaviour as not final, and do not release it before the discussion. See docs/testing/community-site-test-log.md.

Points to revisit, all open (owner, 2026-12-08):
1. Sharing on activation: a template's pictures become visible to everyone who can see the template.
2. Which files are shared: only image files the activating user can already see.
3. Templates that were already active must be deactivated and activated once.
4. A picture changed in a clause or translation of an active template is shared only after the same deactivate and activate.
5. Testing: portal access to a new picture was checked; no new portal PDF was generated with it.

## Quality and polish (2026-12-08)
- Done: PDF regression run (`docs/tools/pdf-regression`), footer Border Weight, review of the Copilot classic edits, template list actions, right-click Merge.
- Open: remaining table editor browser checks (see canvas-ui-test-log), speed with heavy templates, accessibility review.
- Waiting for owner approval: undo and redo plus keyboard shortcuts on the page canvas.
- Decided by the owner (2026-12-08): leave `generateDocument(templateId, recordIds, name[, email])` as they are, existing customers may call them. They save no PDF today (their job constructors are empty).

## Enhancement (owner decision 2026-12-22): Apex and Flow placeholders in combined PDFs
A combined PDF (several records in one file) leaves values that come from an Apex class or Flow blank, because they belong to one record. Decision: keep this behaviour and warn the user (generate screen and builder note). Future enhancement: run the class or flow for every record in a combined PDF (costs database queries per record, so fewer records fit in one transaction; combine with spreading the work over background jobs).

## Decisions (owner, 2026-12-22)
- Header and footer Delete button in the classic builder must work (being built).
- Font upload limit stays at 2.5 MB (technical limit of one server request).
- Fresh installs delete temporary PDF copies after 30 days, like upgrades.

## Open items (owner, 2026-12-23)
1. Documentation: the Flow picker (template Properties) lists only autolaunched flows without a namespace prefix. Flows that come from an installed managed package are not offered, and a saved flow with a prefix shows as blank in the picker (saving does not clear it; checked in the code, not on screen). Say this in the user guide.
2. Help links: the "Need Help?" icons open eight Google Drive PDFs named "DxTemplates - ... Section 1.pdf" (Clause, Context, Footer, Header, Related Objects, Table, Watermark Settings, and the User Guide). The addresses live in the custom metadata type DxTemplates_PDFLink (field Section_PDF_URL__c). All eight open today; their content has not been compared with the 0.26.0.1 product. Check and update the documents, or move the links to new documents. There is no help link for fonts, translations, charts, copy section, import/export or the new builder pages.
