# Table Section Stored Format

This document describes the exact stored format produced by the classic table editor (`force-app/main/default/lwc/templateTableDetails/templateTableDetails.js` and `.html`) and consumed by the PDF runtime (`DisplayPDFController.cls`, `MergeFieldsClass.cls`, `renderAsPdfLWC.page`, `PdfEngine.cls`, and `rte_tbl/rte_tbl1.css`).

The new `dxcTableEditor` data model (`tableModel.js`) must read and write this exact format so existing templates, PDF generation, merge fields, `##Section name##` embedding, and the classic editor remain 100% compatible.

---

## 1. `Document_Template_Section__c.DxCPQ__Section_Content__c`

Saved in `handlesectionsave()` (`templateTableDetails.js` L1029–1032) via `getCleanedHTMLString()` (L1100–1126).

### Wrapper `<div>`
```html
<div style="[page-break-before: always;][sectioncssval]">...</div>
```
- When `newPage` is true, `page-break-before: always;` is prepended to the wrapper `style`.
- Double spaces in the cleaned HTML are replaced with `&nbsp;&nbsp;` (L1030).

### `<table>` element
```html
<table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: fixed;">
```
- `class="mytable"` and `data-id="mytab"` are always present (`templateTableDetails.html` L249).
- `style`:
  - `font-family`: from `fontfamily` (e.g. `Verdana, sans-serif`, `sans-serif`, `serif`, `courier, monospace`).
  - `font-size: large` (from template HTML, L250; actual cell text size is set per `<th>` / `<td>`).
  - `table-layout` & `width`:
    - For a **new** table where the user has **not** resized any data column (`applyAutomaticColumnWidths`, L1132–1143): `table-layout: auto; width: 100%;`.
    - For an **existing** table or one with user-resized data columns: `table-layout: fixed;` (no forced `width: 100%`).
  - `border`: set by `handleBorderStyling()` (L1639–1728):
    - `NoBorders` / `AllBorders`: `border: none;`
    - `OutsideBorders`: `border: 1px solid <bordercolor>;`
    - `ThickOutsideBorders` / `ThickOutsideAllBorders`: `border: 2.5px solid <bordercolor>;`

### `<thead>` (when `headersIncluded === true`)
Contains `<tr class="myclass1" style="font-size:14px;">` (HTML L301):
1. **Optional Serial Number header** (when `serialNumberColumn === true`, HTML L303–307):
   ```html
   <th scope="col" class="serialNumber" style="width:42px; ..."><div class="slds-align_absolute-center">S.No</div></th>
   ```
   - Width formula (`serialNumberStyle`, L2289–2292): `Math.ceil((parseFloat(fontsize) || 12) * 0.62 * 4) + 12 + 'px'`.
2. **Data headers** (HTML L311, L382):
   ```html
   <th scope="col" data-headercell="Header 1" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000;" colspan="2">
     <div data-id="Header 1" class="hiddencells">...</div>
   </th>
   ```
   - `lightning-input-rich-text` is stripped during save (L1109–1113), leaving only `<div data-id="Header N" class="hiddencells">...</div>` (with `hidden=""` removed, L1103).
   - Merged-away headers stay in the DOM with `display: none` in their `style` (L1454, L1920).
   - Resized column widths are written on `th.style.width` (e.g. `width: 120px;`, L1091–1098).

### `<tbody>`
Contains one `<tr data-rowvalue="1">` (1-based `rowindex`, HTML L391) per body row:
1. **Optional Serial Number cell** (when `serialNumberColumn === true`, HTML L393–397):
   ```html
   <td scope="col" class="serialNumber" style="width:42px; ... vertical-align: top;"><div class="slds-align_absolute-center">1</div></td>
   ```
2. **Data cells** (HTML L400, L484):
   ```html
   <td scope="col" data-bodycell="row1col1" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;" colspan="1" rowspan="1">
     <div data-id="row1col1div" class="hiddencells">...</div>
   </td>
   ```
   - Every `<td>` has `vertical-align: top;` appended if missing (L1115–1121).
   - Merged-away body cells stay in the DOM with `display: none` in their `style` (L1475, L1981, L2057).
   - Cell borders (`handleBorderStyling`, L1639–1728):
     - `NoBorders`, `OutsideBorders`, `ThickOutsideBorders`: `border: none;`
     - `AllBorders`, `ThickOutsideAllBorders`: `border: 1px solid <bordercolor>;`

---

## 2. `Document_Template_Section__c.DxCPQ__Section_Details__c`

JSON string written in `handlesectionsave()` (L1001–1023) and parsed in `loadsectionsectionvaluesforedit()` (L1346–1399).

| Key | Type | Meaning |
|---|---|---|
| `rownumber` | `number` | Number of body rows (1–20). |
| `colnumber` | `number` | Number of data columns (1–10, excluding S.No). |
| `serialNumberColumn` | `boolean` | Whether the `S.No` column is shown. |
| `headersIncluded` | `boolean` | Whether `<thead>` is included. |
| `colWidthChanged` | `boolean` | Legacy flag for column width change mode. |
| `headerFont` | `string` | Header text colour (e.g. `'#000000'`). |
| `bodyFont` | `string` | Body text colour (e.g. `'#000000'`). |
| `headbackground` | `string` | Header background colour (default `'#FFFFFF'`). |
| `bodybackground` | `string` | Body background colour (default `'#FFFFFF'`). |
| `fontsize` | `string` | Cell font size with `px` (default `'12px'`). |
| `fontfamily` | `string` | Table font-family CSS value (default `'Verdana, sans-serif'`). Legacy `'Verdana'` and `'courier'` map to `'Verdana, sans-serif'` and `'courier, monospace'` (L108). |
| `borderstyle` | `string` | One of `'NoBorders'`, `'AllBorders'`, `'OutsideBorders'`, `'ThickOutsideBorders'`, `'ThickOutsideAllBorders'`, or `''`. |
| `bordercolor` | `string` | Border colour (default `'#000000'`). |
| `newPage` | `boolean` | Whether the section starts on a new page. |
| `columnOrder` | `string[]` | Ordered list of header IDs (e.g. `['Header 2', 'Header 1']`) after Col Swap (L1017, L2267). |
| `sectionInfo` | `object[]` | Array of `{ 'data-id', Content, backgroundColor, cellColspan?, cellRowspan? }` for cells with content, custom fill, or merges. Header `data-id` is `'Header N'`; body `data-id` is `'rowRcolCdiv'`. |

---

## 3. PDF Runtime Constraints

- **CSS 2.1 only** (`renderAsPdfLWC.page` / `PdfEngine.cls` / `Blob.toPdf`):
  - No `rgba(...)`, no gradients, no CSS custom properties (`var(--...)`), no flexbox/grid.
  - Use solid hex or `rgb(r, g, b)` colours and standard CSS 2.1 properties.
- **Default `.dxqt` stylesheet** (`rte_tbl/rte_tbl1.css` L15–18):
  - Sets `border: 1px solid #dddddd; padding: 5px 3px; font-size: 9px;` on `table, td, th`, `width: 100%; border-collapse: collapse;` on `table`, `background: #efefef;` on `th`, and `background: #f8f8f8;` on `td`.
  - Inline styles on `<table>`, `<th>`, `<td>` are therefore required so the PDF matches the editor.
- **`##Section name##` embedding** (`MergeFieldsClass.embedTables`, L624–651):
  - Replaces `##Section name##` with the Table section's `Section_Content__c`.
- **XHTML compatibility**:
  - `DisplayPDFController` / `Blob.toPdf` expects valid XML/XHTML (self-closing `<br/>`, `<img .../>`, closed tags). `DisplayPDFController` also runs `String.escapeSingleQuotes(...)` and `.replace('\\', '')` on `Document_Body__c` (L528).

---

## 4. Worked Example (3 body rows × 2 columns, merged header)

### `Section_Content__c`
```html
<div style=""><table class="mytable" data-id="mytab" style="font-family: Verdana, sans-serif; font-size: large; table-layout: auto; width: 100%; border: none;"><thead><tr class="myclass1" style="font-size:14px;"><th scope="col" data-headercell="Header 1" colspan="2" style="font-size: 12px; color: #000000; background-color: #efefef; border: 1px solid #000000;"><div data-id="Header 1" class="hiddencells"><p>Summary</p></div></th><th scope="col" data-headercell="Header 2" style="font-size: 12px; color: #000000; background-color: #efefef; border: 1px solid #000000; display: none;"><div data-id="Header 2" class="hiddencells"></div></th></tr></thead><tbody><tr data-rowvalue="1"><td scope="col" data-bodycell="row1col1" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row1col1div" class="hiddencells"><p>Item A</p></div></td><td scope="col" data-bodycell="row1col2" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row1col2div" class="hiddencells"><p>{!Account.Name}</p></div></td></tr><tr data-rowvalue="2"><td scope="col" data-bodycell="row2col1" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row2col1div" class="hiddencells"><p>Item B</p></div></td><td scope="col" data-bodycell="row2col2" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row2col2div" class="hiddencells"><p>100</p></div></td></tr><tr data-rowvalue="3"><td scope="col" data-bodycell="row3col1" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row3col1div" class="hiddencells"><p>Total</p></div></td><td scope="col" data-bodycell="row3col2" style="font-size: 12px; color: #000000; background-color: #ffffff; border: 1px solid #000000; vertical-align: top;"><div data-id="row3col2div" class="hiddencells"><p>100</p></div></td></tr></tbody></table></div>
```

### `Section_Details__c`
```json
{
  "rownumber": 3,
  "colnumber": 2,
  "serialNumberColumn": false,
  "headersIncluded": true,
  "colWidthChanged": false,
  "headerFont": "#000000",
  "bodyFont": "#000000",
  "headbackground": "#efefef",
  "bodybackground": "#ffffff",
  "fontsize": "12px",
  "fontfamily": "Verdana, sans-serif",
  "borderstyle": "AllBorders",
  "bordercolor": "#000000",
  "newPage": false,
  "columnOrder": ["Header 1", "Header 2"],
  "sectionInfo": [
    { "data-id": "Header 1", "Content": "<p>Summary</p>", "backgroundColor": "#efefef", "cellColspan": 2 },
    { "data-id": "row1col1div", "Content": "<p>Item A</p>", "backgroundColor": "" },
    { "data-id": "row1col2div", "Content": "<p>{!Account.Name}</p>", "backgroundColor": "" },
    { "data-id": "row2col1div", "Content": "<p>Item B</p>", "backgroundColor": "" },
    { "data-id": "row2col2div", "Content": "<p>100</p>", "backgroundColor": "" },
    { "data-id": "row3col1div", "Content": "<p>Total</p>", "backgroundColor": "" },
    { "data-id": "row3col2div", "Content": "<p>100</p>", "backgroundColor": "" }
  ]
}
```

---

## 5. Features Stored by the Classic Editor

- **Fonts**: `fontfamily` (table-level), `fontsize` (cell-level), `headerFont` / `bodyFont` (text colour).
- **Colours**: `headbackground`, `bodybackground`, per-cell `backgroundColor` in `sectionInfo` and inline `td`/`th` style.
- **Borders**: 5 presets (`NoBorders`, `AllBorders`, `OutsideBorders`, `ThickOutsideBorders`, `ThickOutsideAllBorders`) + `bordercolor`.
- **Header row**: `headersIncluded` toggle + `<thead>` presence.
- **Serial numbers**: `serialNumberColumn` toggle + `.serialNumber` `<th>`/`<td>` cells with `S.No` and 1-based row numbers.
- **Column widths**: `table-layout: auto; width: 100%` for new unresized tables; `table-layout: fixed` and `th.style.width` when resized or existing.
- **Column swap**: `columnOrder` array of header IDs and reordered DOM columns.
- **Merges**: `colspan` / `rowspan` on the anchor cell, `display: none` on covered cells, `cellColspan` / `cellRowspan` in `sectionInfo`.
- **Rich text, merge fields, images**: preserved inside `<div class="hiddencells">...</div>` and `sectionInfo[].Content`.
- **Page break**: `newPage` flag + `page-break-before: always;` on the outer wrapper `<div>`.
