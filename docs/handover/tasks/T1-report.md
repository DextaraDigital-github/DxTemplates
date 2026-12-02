# T1 Report: Table Foundation (Stored Format, Model, Round Trip)

## 1. Stored Format Findings

Read `force-app/main/default/lwc/templateTableDetails/templateTableDetails.js` (2508 lines) and `.html` (656 lines), plus `DisplayPDFController.cls`, `MergeFieldsClass.cls`, `PdfEngine.cls`, `renderAsPdfLWC.page`, and `rte_tbl1.css`:

- **`DxCPQ__Section_Content__c`**:
  - Wrapped in `<div style="[page-break-before: always;][sectioncssval]">...</div>`.
  - Contains `<table class="mytable" data-id="mytab" style="font-family: ...; font-size: large; table-layout: fixed|auto; [width: 100%;] [border: ...;]">`.
  - On save, `getCleanedHTMLString()` strips `<lightning-input-rich-text>` and helper rows (`.colswap`, `.colwidthupdaterow`), removes `hidden=""` from `div.hiddencells`, appends `vertical-align: top;` to every `<td>`, and sets `table-layout: auto; width: 100%;` for new unresized tables.
  - Merged-away cells remain in the DOM with `style="... display: none;"`.
- **`DxCPQ__Section_Details__c`**:
  - JSON with `rownumber`, `colnumber`, `serialNumberColumn`, `headersIncluded`, `colWidthChanged`, `headerFont`, `bodyFont`, `headbackground`, `bodybackground`, `fontsize`, `fontfamily`, `borderstyle`, `bordercolor`, `newPage`, `columnOrder`, and `sectionInfo` (`[{ 'data-id', Content, backgroundColor, cellColspan?, cellRowspan? }]`).
- **PDF runtime**:
  - Visualforce PDF and `Blob.toPdf` (`PdfEngine`) are CSS 2.1 only (no `rgba`, no gradients, no flex/grid, XHTML-compatible tags).
  - `rte_tbl1.css` applies `.dxqt` defaults (`#efefef` th, `#f8f8f8` td, `#dddddd` borders, `9px` font), so inline styles on `<table>`, `<th>`, and `<td>` are required.

Full specification, worked example, and line references are in `docs/design/table-stored-format.md`.

## 2. Surprises in the Old Format

1. **`newpage` vs `newPage` typo in `templateTableDetails.js`**: Line 1032 checks `this.newpage` (lowercase) for the `<div style="page-break-before: always;">` wrapper while line 1047 sets `DxCPQ__New_Page__c = this.newPage` (camelCase). `tableModel.js` uses `model.newPage` consistently for both.
2. **Double-space replacement**: Line 1030 replaces double spaces with `&nbsp;&nbsp;` across the HTML string.
3. **Header vs body cell IDs in `sectionInfo`**: Header cells use `'Header N'` directly as `data-id`, whereas body cells use `'rowRcolCdiv'` (with `div` suffix), while `<td>` uses `data-bodycell="rowRcolC"`.
4. **S.No column width**: Computed dynamically as `Math.ceil((parseFloat(fontsize) || 12) * 0.62 * 4) + 12 + 'px'` to fit 4 characters in Courier without overflowing.

## 3. Model Shape Decisions (`canvas/main/default/lwc/dxcTableEditor/tableModel.js`)

- Pure JS with zero DOM or LWC dependencies (`parseTable`, `serializeTable`, and `fromClipboard` use a self-contained tag/attribute scanner).
- Model shape:
  - `rows`: array of `{ id, header, cells: [{ id, divId, html, colspan, rowspan, hidden, header, style: { fill, fontFamily, fontSize, color, bold, italic, underline, strike, align, valign, borders } }] }`.
  - `cols`: array of `{ id, width }` preserving `columnOrder`.
  - `table`: table-wide settings (`fontFamily`, `fontSize`, `headerRow`, `firstColumn`, `banded`, `serialNumbers`, `borders`, `borderColor`, `headerFont`, `bodyFont`, `headBackground`, `bodyBackground`, `colWidthChanged`, `tableLayout`, `tableWidth`, `presetId`).
  - `newPage`, `wrapperStyle`.
- New optional keys (`firstColumn`, `banded`, `presetId`) are only written to `detailsJson` when truthy so classic-editor round-trips stay clean.

## 4. Feature Coverage

- **Covered**: rows/columns (add, delete, move, limits 1–20 rows / 1–10 cols), merge & split (colspan/rowspan, hidden cells, content joined with `<br/>`), table & cell fonts/colours/fill, alignment & vertical alignment, all 5 classic border styles + border colour, 8 CSS 2.1 presets, header row toggle, serial numbers (`S.No`), column resize & equal widths, column swap (`moveColumn` + `columnOrder`), clear cell / clear table, rich HTML / images / merge fields / `##section##` preserved verbatim inside cells, `newPage` page break, clipboard import (TSV and Excel/Word HTML), and `History` (100-step undo/redo).
- **Not yet covered (UI tasks T2–T5)**: interactive drag/selection, hover `+` handles, inline toolbar, merge-field/image modals, and `dxcTableEditor` LWC wiring.

## 5. Files Created

- `docs/design/table-stored-format.md`
- `docs/design/table-fixtures-howto.md`
- `canvas/main/default/lwc/dxcTableEditor/__tests__/fixtures/merged-header-body.json`
- `canvas/main/default/lwc/dxcTableEditor/__tests__/fixtures/serial-resized-swapped.json`
- `canvas/main/default/lwc/dxcTableEditor/__tests__/fixtures/no-headers-auto.json`
- `canvas/main/default/lwc/dxcTableEditor/__tests__/tableModel.test.js`
- `canvas/main/default/lwc/dxcTableEditor/__tests__/tableModel.realdata.test.js`
- `canvas/main/default/lwc/dxcTableEditor/tableModel.js`
- `docs/handover/tasks/T1-report.md`

## 6. Real data

Inspected all 25 org records in `all-org-tables.json` (8 templates, 14 with `colspan`, 24 with `thead`, 1 without `thead`, 0 with `rowspan`) and the 3 records in `zz-canvas-edit-test.json`.

### Bugs Found and Fixed in `tableModel.js`

1. **False outer `wrapperStyle` on tables without a wrapper `<div>`**: Real org records start directly with `<table xmlns="http://www.w3.org/1999/xhtml" ...>` (no outer `<div>`). `parseTable()` previously called `extractElements(html, 'div')[0]`, which matched the first inner `<div class="hiddencells" style="overflow-wrap: break-word;">` and promoted `overflow-wrap: break-word;` to `wrapperStyle`. Fixed to only extract `wrapperStyle` when a `<div>` precedes `<table`.
2. **`rgb(...)` vs `#hex` colour comparison in `sameColor()`**: Records such as `Employee Contract Agreement Table` and `Particulars of Employment Table` store `#0F0A0A` / `#FFFFFF` in `detailsJson` while inline cell styles use `rgb(15, 10, 10)` / `rgb(255, 255, 255)`. Added `normalizeColor()` so `sameColor()` treats `rgb(...)`, `#rgb`, and `#rrggbb` identically instead of recording false per-cell overrides.
3. **Safer `.hiddencells` unwrapping in `parseCellEl()`**: Restricted `contentDiv` matching to `div.hiddencells` or `div[data-id]` instead of falling back to an arbitrary first `<div>` inside cell content.

### Where the Old Format Cannot Round-Trip Identically (Documented Known Differences)

Listed as named constants in `tableModel.realdata.test.js`:
1. **Missing outer `<div>` wrapper**: Org records omit `<div style="">` when `newPage` is false; `serializeTable()` always emits it.
2. **`xmlns="http://www.w3.org/1999/xhtml"` & `<colgroup><col /></colgroup>`**: Present in legacy HTML, omitted by `serializeTable()`.
3. **`overflow-wrap: break-word;` on `.hiddencells` divs**: Legacy per-div style not stored on the cell model.
4. **Empty colour/background defaults (`""` -> `#000000` / `#ffffff`)**: Legacy `detailsJson` stores `""` for `headerFont`, `bodyFont`, `headbackground`, `bodybackground`, `bordercolor` and omits inline `color`/`background-color` and `border: 1px solid;` colour; `parseTable()` materializes `#000000` / `#ffffff` for CSS 2.1 PDF consistency.
5. **Default `vertical-align: top;` on `<td>`**: Legacy org records sometimes omit it; `serializeTable()` always emits it.
6. **`rgb(r, g, b)` vs `#rrggbb` notation**: Legacy HTML uses `rgb(...)`; normalized defaults emit `#rrggbb`.
7. **Explicit `colspan="1"`**: Legacy HTML sometimes emits `colspan="1"` on unmerged cells; `serializeTable()` omits it.
8. **Legacy `fontfamily` normalization**: `"Verdana"` maps to `"Verdana, sans-serif"`; `EMPLOYMENT CONTRACT` also has inconsistent `details.fontfamily: "sans-serif"` vs `<table style="font-family: Verdana;">`.
9. **Synthesized `columnOrder`**: Omitted in all 25 legacy `detailsJson` payloads; always emitted by `serializeTable()`.
10. **String vs number counts**: Legacy `rownumber`/`colnumber` are sometimes strings (e.g. `"6"`); `serializeTable()` emits numbers.
11. **Legacy `sectionInfo` quirks**: Contains stale `Content` (e.g. `Submitted By` missing `{!Account.Name}` merge fields that exist in HTML), `cellColspan: 1`, `&nbsp;` vs `\u00A0`, `<br>` vs `<br />`, and inconsistent inclusion/omission of empty `<br /><br /><br />` cells.

*(Note: Jest and ESLint were not run in this session per the no-commands constraint.)*
