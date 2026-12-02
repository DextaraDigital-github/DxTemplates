# G6 Report: RL-10 "Unique First Page Header" with "All pages"

## 1. Code Reading & Cause Analysis (with line numbers)

### Checked items in `renderAsPdfLWC.page` and `DisplayPDFController.cls`
1. **Running element names**:
   - `renderAsPdfLWC.page` lines 84-95 (`@page` defaultCSS), 195-206 (`All Pages` watermark), 298-309 (`All Pages Except First Page` watermark), 400-411 (`Only First Page` watermark) use `element(header_left)`, `element(header_center)`, `element(header_right)`.
   - `renderAsPdfLWC.page` lines 128-142, 244-258, 347-361, 449-463 (`@page :first`) use `element(first_header_left)`, `element(first_header_center)`, `element(first_header_right)`, and set `content: none;` on unused `@top-center` / `@top-right` boxes.
   - `DisplayPDFController.cls` lines 393-404 map distinct keys (`header_*` vs `first_header_*`).
   - Result: Running element names are already distinct.

2. **Order of running element `<div>`s in the body**:
   - `renderAsPdfLWC.page` lines 484-533 render `<div class="first_header_*">` for `headerfirstsectionsCount == 1/2/3`.
   - `renderAsPdfLWC.page` lines 535-584 render `<div class="header_*">` for `headersectionsCount == 1/2/3`.
   - Both blocks sit at the top of the body before `<div class="content">` (line 646).

3. **`@page` vs `@page :first` rule order & syntax**:
   - In all four blocks (`defaultCSS == true` and the three `defaultCSS == false` watermark branches), `@page` is declared before `@page :first`.
   - **Defect found at `renderAsPdfLWC.page` line 223**: In the `defaultCSS == false && showAllPages == 'All Pages'` branch, line 223 was `@page:first{` (missing space before `:first`), whereas lines 112, 326, and 428 use `@page :first {`. If a template has a primary watermark (`defaultCSS == false`), `@page:first` can fail to match in CSS parsers.

4. **Landscape/portrait duplicates**:
   - `renderAsPdfLWC.page` lines 20-29 (`isLandscape == false`) and lines 30-39 (`isLandscape == true`) are mutually exclusive.
   - **Defect found at `DisplayPDFController.cls` lines 399 and 401**: `header_right_landscape` was populated from `headerMapJSON.get('header_left_landscape')` and `header_left_landscape` from `headerMapJSON.get('header_right_landscape')` (swapped).

5. **`ensureMinimumSidePadding` / `getSanitizedHeaderJSON`**:
   - `DisplayPDFController.cls` lines 1136-1184: `sanitizeCss` collapses whitespace/newlines and `ensureMinimumSidePadding` only inserts or raises `padding-left`/`padding-right` in px. It does not alter class selectors or `running(...)` names.

6. **Constructor cell assignment (`DisplayPDFController.cls` lines 463-487)**:
   - `leftheadertext` (`indexvar == 0`) uses `normalBandHeight`; `leftfirstheadertext` (`indexvar == 3`) uses `firstBandHeight` when `headerfirstsectionsCount > 0`.
   - Line 482 only copies `leftheadertext` to `leftfirstheadertext` when `headerfirstsectionsCount == null && headerDisplayMode != 'notFirst'`. In `'all'` + unique first, `leftfirstheadertext` is preserved.

7. **Why Portrait `all` + unique first with images (M6) printed the normal `190 x 45 pt` image on page 1 with white background**:
   - Because `defaultCSS == true` Portrait already outputs distinct `first_header_left` / `header_left` running elements, `@page :first` after `@page`, and `leftfirstheadertext` (verified by M4 `first` mode and H6 text-only passing), the remaining difference in M6 is how Flying Saucer (`Blob.toPdf`) lays out `<img>` elements inside `position:absolute` (`headerAbsolute` / `headerFirstAbsolute` at `DisplayPDFController.cls` lines 516, 523, 534, 540) inside `position:running(...)` margin boxes.

## 2. Fix Applied in Working Tree (Candidate 1)
1. **`force-app/main/default/pages/renderAsPdfLWC.page` (line 223)**: Changed `@page:first{` to `@page :first {`.
2. **`force-app/main/default/classes/DisplayPDFController.cls` (lines 399, 401)**: Fixed swapped `header_right_landscape` / `header_left_landscape` keys.
3. **`force-app/main/default/classes/DisplayPDFController.cls` (lines 516, 523, 534, 540, 1227, 1235, 1247)**: Changed `position:absolute;` to `display:block;` in `headerFirstAbsolute` and `headerAbsolute` while preserving `width:100%;overflow:hidden;height:...;`.
4. **`force-app/main/default/classes/DisplayPDFController_Test.cls` (lines 1454-1540)**: Added `testAllModeWithAndWithoutUniqueFirstHeaderAndPageMarkup` covering `all` + unique first (portrait and landscape), `all` without unique first, and `ApexPage` markup checks for `@page :first` and `element(first_header_left)` / `element(header_left)`. Existing `first` and `notFirst` tests remain intact.

## 3. Ranked Candidates
1. **Candidate 1 (applied in working tree)**: [G6-candidate-1.patch.md](G6-candidate-1.patch.md) — Replace `position:absolute` with `display:block` inside running header containers + `@page :first` space fix + landscape key unswap.
2. **Candidate 2**: [G6-candidate-2.patch.md](G6-candidate-2.patch.md) — Swap DOM order in `renderAsPdfLWC.page` so `<div class="header_*">` precedes `<div class="first_header_*">`.
3. **Candidate 3**: [G6-candidate-3.patch.md](G6-candidate-3.patch.md) — Add `+ 30px` headroom to `marginFirstHeightValue` in `DisplayPDFController.cls` line 548 to match `marginHeightValue`.

## 4. Open Questions / Next Steps for Verification
- Deploy and run `DisplayPDFController_Test` (cannot run commands from this environment).
- Generate the real `Blob.toPdf` output for `ZZ Canvas Edit Test` in mode `all` + unique first (1-col and 3-col normal) and inspect page 1's content stream:
  - If Candidate 1 resolves M6 (page 1 shows `95 x 22.5 pt` on white, pages 2+ show `190 x 45 pt` on lavender), we have the root cause.
  - If M6 still shows `190 x 45 pt` on page 1, try Candidate 2 and Candidate 3 in order and compare the PDF output.
