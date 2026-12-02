# G6: RL-10, "Unique First Page Header" with "All pages" prints the normal cell on page 1

See `docs/roadmap/review-later.md` RL-10 and `docs/testing/canvas-ui-test-log.md` round 6 (M4 to M6).

## Facts measured in the real PDF (Blob.toPdf through `renderAsPdfLWC`)
Header JSON: `{"sectionsCount":"1","sectionsFirstCount":"1","displayOn":"all","sectionsContent":[{indexvar 0: normal cell, an image with the editor default style}, {indexvar 3: first page cell, an image with style "height:30px; width:auto;" (prints 95 x 22.5 pt)}]}`.
- Mode `first` (the normal rules and texts are emptied by `applyHeaderMode`): page 1 prints the first-page cell (95 x 22.5 pt). Correct.
- Mode `all`: page 1 prints the **normal** cell (190 x 45 pt) and the first-page styles (white background, not the normal lavender), pages 2+ print the normal cell. Wrong: page 1 must print the first-page cell.
- Same with a 3-column normal header and a 1-column first-page header (normal 3 cells, first 1 cell).
- Same output with the class before the header modes work (so not a regression).
- An older text-only test (`docs/testing/header-ui-test-log.md` H6: 3 normal columns, 1 first-page column, text) passed: page 1 had only the first-page text. So the cause may depend on the content or on how the margin boxes are declared.
- `notFirst` + unique first and `first` + unique first both behave correctly, so the first-page cell text (`leftfirstheadertext`) is filled correctly by the constructor (it printed in `first` mode).

## What to do
1. **Find the cause by reading the code** (you cannot run anything): `force-app/main/default/pages/renderAsPdfLWC.page` (the `@page` and `@page :first` blocks, how `first_header_*` and `header_*` running elements and the `<div class="first_header_left">` / `<div class="header_left">` blocks are declared and ordered, which of them are rendered for `headerfirstsectionsCount` and `headersectionsCount`) and `DisplayPDFController.cls` (constructor, `sanitizedHeaderJSON`, `styleList`, `getSanitizedHeaderJSON`). Look in particular for: a running element name used for both pages; the order of the running element `<div>`s in the body (a running element is taken from where it appears in the flow, and the first element with a name wins on page 1); `@page :first` margin boxes that are overridden by the later `@page` rules; landscape/portrait duplicates; the `ensureMinimumSidePadding` / sanitizing step changing names. Write your reasoning in the report with line numbers.
2. **Propose the smallest fix** and apply it (page or controller), with Apex tests first that assert the generated values for: `all` + unique first (portrait and landscape), `all` without unique first, and that `first`/`notFirst` are unchanged. If the cause is in the order or naming of the running elements, the test can assert the order of the outputs by testing the controller values; also add a Jest-free text check by reading the page source in a test (`PageReference` is not needed: you may assert on controller values only).
3. If you cannot be sure from reading, give me **2 or 3 candidate fixes ranked**, each as a small patch ready to try, and tell me what I should look at in the PDF for each (I will run the real PDF for each candidate and tell you the result). Put each candidate in a separate file `docs/handover/tasks/G6-candidate-N.patch.md` (a unified diff in a code block) and apply the best one in the working tree.

## Constraints
Do not change behaviour for the cases that work today (`first`, `notFirst`, no unique first). Existing templates must print the same. No new dependencies.

## How we work
You cannot run commands: write code and tests (tests first), do not deploy. I (Claude) deploy, run Apex and Jest, check the real PDF for the combinations (images per page and band, read from the PDF content), and send you the results. Do not commit; leave the changes in the working tree and write `docs/handover/tasks/G6-report.md` (cause with line numbers, fix, candidates, open questions), then stop.
