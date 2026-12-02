# Work for the Gemini agent (backend, no browser)

Claude stays the decision maker and reviewer: it writes the task, reads the result, runs the tests, and merges. Gemini cannot test in the browser, so every task below can
be finished and proven with Apex tests, Jest tests and `sf` commands only.

## Rules for Gemini
1. Work on a new branch off `feature/document-engine-foundation` (name it `gemini/<task>`); never push to `main`, `dev-revision` or the feature branch itself.
2. Do **not change existing classes or components** (`force-app/`) unless the task says so; new code goes in `canvas/` (not packaged) or in a new file.
3. Test first: write the failing test, show it fails, then the code. Run `sf apex run test` in the dev org alias `dxtemplates-canvas-30d` and `npx sfdx-lwc-jest`.
4. Comments explain the why; no secrets, no org data deletion, no security setting changes; use `WITH USER_MODE`/`with sharing` as the existing code does.
5. Finish with a short report: files changed, tests run with results, anything not done or uncertain. Claude reviews the diff before anything is merged.

## Tasks, in the order Claude suggests
| # | Task | Done when | Notes |
|---|---|---|---|
| G1 | **Apex tests for `canvas/.../DxcCanvasController`**: page setup with and without saved properties, related list with New Page, document too large (`MAX_BODY`), a user without access, `getTemplates` ordering | Coverage of the class 90% or more, all tests pass | Safe first task; shows how Gemini works |
| G2 | **Canvas layout on the EXISTING data model** (owner, 2026-12-02: no new object). Proposal to confirm: a new text block is a normal Context section (nothing new); a pinned item is a Context section whose content is the positioned HTML the preview already builds (so generation prints it unchanged), plus ONE new text field on `Document_Template_Section__c` (for example `Layout_Details__c`, JSON: kind, attach, x, y, width, target section) so the canvas can edit it again. Apex: `saveCanvasItem` / delete / reorder wrappers with tests, and tests that clone, export/import, version and the active lock keep the items | Claude approves the design (including how a pin attached to a block is stored) before code; then tests pass, one added field only, no behaviour of existing classes changed | Keeps clone, versions, export/import, translation and the active lock working for free. To check first: sections of unknown type or without the new field in export/import and in all three generation paths. |
| G3 | **Runtime generation of the saved layout** (M7): a new class that takes the template's sections plus the saved layout and builds the document body the same way `createPreview` does (pinned items, text blocks, page breaks), with tests that compare the HTML with the canvas preview | Same HTML as `DxcCanvasController.createPreview` for the same input, tests pass | Only after G2; wiring into `DisplayPDFController` / Flow / API is a separate step Claude does or approves |
| G4 | **Seed and test scripts**: Apex scripts that create a test template with each section type, contacts and a watermark, plus a script that makes the runtime PDF and prints checks (the manual steps in `docs/experiments/canvas-poc/`) | One command per script, documented in a README | Helps every later test round |
| G5 | **Apex for template-level actions the canvas still lacks** (translations list/save wrappers, template list with search, export/import wrappers) only as thin, tested wrappers around the existing classes | Each wrapper has tests; existing classes untouched | After the owner decides the order of M4b/M5 |

## Not for Gemini
Anything that needs the browser (UI checks in Edge), decisions about design or product scope, changes to existing packaged components, packaging and releases, and anything touching customer-facing behaviour without Claude's review.

## How to hand a task over
Claude writes a short task file (goal, files it may touch, the failing test or example, acceptance) in `docs/handover/tasks/`, the owner gives it to Gemini, and Gemini's branch comes back for review.
