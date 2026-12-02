# G5: header modes (all pages, first page only, all pages except the first)

Owner request (2026-12-02): some clients want the header on every page, some only on the first page. Measured today in the real PDF (browser test, template "ZZ Canvas Edit Test"):
- Header on all pages: works. "Unique First Page Header" (own cells for page 1): works.
- **First page only** can be had by leaving the normal cell empty, but pages 2+ still print an **empty band** (background colour and border of the normal header) and still reserve its height (`@page` top margin = normal header height + 30px).
- **All pages except the first** cannot be done: the first page always prints a header (the normal cells when no unique first page header).

## Design (agreed in principle; keep it small)
A new setting in the header section's JSON content: `"displayOn": "all" | "first" | "notFirst"`. Absent or any other value means `"all"` (today's behaviour; existing templates do not change).
- `"first"`: page 1 prints as today (its own cells if unique first header, else the normal cells). Pages 2+ print **no header at all**: no text, no background, no border, and the top page margin of pages 2+ is the template's own `margin-top` page margin (like a template without a header), not header height + 30.
- `"notFirst"`: page 1 prints no header and its top margin is the template's page margin (as `isNoHeader` does today); pages 2+ print the normal cells as today. If "Unique First Page Header" is also ticked its cells are ignored in this mode.
- The footer is not part of this task (same idea later; do not change footer code).

## Work (product code in `force-app`, each change tested first)
1. `DisplayPDFController` constructor (already reads the header JSON, about lines 357-465): read `displayOn`; compute per mode, **without changing `renderAsPdfLWC.page`** if possible, by using the values the page already outputs:
   - `"first"`: set the normal texts (`leftheadertext`, `centerheadertext`, `rightheadertext`) to empty; set `headerRelative` / `headerAbsolute` height to `0px`; set `marginHeightValue` to the template's page margin top (`pageMargins['margin-top']`); in `styleList` replace the six normal `header_*` and `header_*_landscape` rules by a minimal rule that keeps `position:running(<name>)` and nothing else (no background, border, padding), so nothing is painted; keep the first page values untouched.
   - `"notFirst"`: set the first page texts to empty, `marginFirstHeightValue` to the page margin top, `headerFirstRelative` / `headerFirstAbsolute` height to `0px`, and the `first_header_*` rules to the same minimal rule. Make sure the first page does not fall back to the normal cells (the `headerfirstsectionsCount == null` copy at about line 384 must not run for this mode; then the page `@page :first` rules use `first_header_*` which are empty).
   - If the page file really cannot express this, you may make the smallest edit in `renderAsPdfLWC.page`; say why in the report.
   - A new small public static method `DisplayPDFController.headerMode(String headerSectionJson)` that returns `all`, `first` or `notFirst` (default `all`), so it can be tested alone and reused by the canvas controller.
2. `templateHeader` LWC (`force-app/main/default/lwc/templateHeader`, shared by the old designer and the canvas popup): a combobox "Show header on" (All pages / First page only / All pages except the first) next to "Unique First Page Header"; it is saved in the header JSON as `displayOn` together with the cells (find where `sectionsFirstCount` is written, about line 335), loaded back when the editor opens, locked with the other fields for an active template. Jest tests first (`__tests__`): default all, load/save of each value, locked.
3. Canvas (`canvas/main/default`): `DxcCanvasController.getCanvas` must pass the header JSON unchanged (it does); `canvasModel.js` `pageSetup` must draw page 1 correctly: for `notFirst` no header band and `top` = the page margin top; for `first` and `all` as today. Also add to the model a field `laterPagesHaveHeader` (false for `first`) and show a small note under the header strip in the canvas ("Header: all pages", "Header: first page only", "Header: all pages except the first") so the choice is visible. Jest first (`canvasModel.test.js`, `dxcCanvas.test.js`).
4. Apex tests first (in the existing test class of `DisplayPDFController`, find it with grep): for each mode, with and without unique first page header, and with landscape: the texts, heights and margins listed above; default for missing/unknown value; `headerMode` on null and bad JSON.

## Not in scope
Footer; header columns; page number; anything outside the header.

## How we work
You cannot run commands: write the code and the tests (tests first), do not deploy. I (Claude) deploy, run Apex and Jest and lint, and check the real PDF for the six combinations in the browser, then send you the failures. Start from the branch that contains G3 (the header image and first page height work) once it is merged by me; if it is not there yet, wait for my message. Do not commit; leave the changes in the working tree and write `docs/handover/tasks/G5-report.md` (files, decisions, open questions), then stop.
