# Table editor: feature parity checklist (classic `templateTableDetails` vs new `dxcTableEditor`)

Owner rule: never lose a working feature. Built from the real code (`force-app/main/default/lwc/templateTableDetails/templateTableDetails.html`) and the owner's screenshot of the classic editor (2026-12-03). Every row has a home in a task; nothing is "decided later".

## A. Top strip (table-wide)
| Classic control | Meaning | New editor | Task |
|---|---|---|---|
| Font-Family, Font-Size | font of the whole table (stored `fontfamily`, `fontsize`) | **Table design** popover: Table font and size (not the same as the selection font in the bar) | T4 |
| H. Font, H. BG | header row text and background colour (`headerFont`, `headbackground`) | Table design popover: Header text, Header fill; also in presets | T4 |
| B. Font, B. BG | body text and background colour (`bodyFont`, `bodybackground`) | Table design popover: Body text, Body fill | T4 |
| Table menu (Add Row, Add Column, Delete Row, Delete Column) | structure | Bar buttons (done in T2) + hover plus handles and grips (T3) | T2, T3 |
| Borders menu: No Borders, All Borders, Outside Borders, Thick Outside Borders, Thick Outside All Borders | `borderstyle` | Borders menu with the same five choices (plus preview icons) | T4 |
| B. CLR | border colour (`bordercolor`) | Table design popover: Border colour | T4 |
| Clear (Clear Table, asks to confirm) | empties the table | **Clear table** in a Table menu, with the same confirm | T3 |
| S. NO | serial number column | Checkbox in the bar | T2 (done) |
| HEADERS | header row on/off | Checkbox in the bar | T2 (done) |
| COL RESIZE | choose column widths (dialog with sizes) | drag the column border + **Column widths** popover (numbers, Equal widths) | T3 |
| COL SWAP | reorder columns | Move column left / right in the column grip menu (and drag) | T3 |
| Create Table (rows and columns boxes) | new table | Grid picker (hover 4 x 3) in Add section > Table and "Insert table" | T5 |
| Name, New Page | section settings | done in T2 | T2 (done) |
| Help (Need Help?) | help text | **Help** button in the editor bar with a short guide (new content, shown in a popover) | T5 |
| Apply Filter(s) | section visibility | **Removed on purpose**: lives on the canvas (owner rule: one place per function) | none |
| Update / Save / Delete section | save, delete | one Save in the editor bar; Delete on the canvas | done |

## B. Per cell toolbar (every cell has one in the classic editor)
| Classic control | New editor | Task |
|---|---|---|
| Text colour, Bold, Italic, Underline, Strike | shared bar (selection) | T2 (done) |
| Align left, centre, right | shared bar | T2 (done) |
| Cell Background Colour | shared bar "Fill" | T2 (done) |
| **Add Merge Field** (inserts `{!Object.Field}` at the caret) | bar button opening the existing merge field picker (`c-dx-lookup-fields-displaycmp`) in a modal, insert at the caret | T5 |
| **Add Image** (Resized image data kept in `Resized_Images_Data__c`) | bar button opening the existing image picker modal; keeps `_resizedImagesData` | T5 |
| **Merge Right Cell**, **Merge Bottom Cell** | **Merge cells** for any selected range, and **Split cell** (a superset of right and bottom) | T3 |
| Add New Row, Add New Column, Delete Row, Delete Column | bar buttons (T2) and hover handles / grips (T3) | T2, T3 |
| **Clear Cell** | bar button "Clear cell" (keeps structure, empties content) | T3 |
| Header cells: same as body except Add Image and Merge Bottom | same bar for every cell; images allowed in headers (superset) | T5 |

## C. Stored data the new editor must keep writing (round trip, proven in T1)
`Section_Content__c` table HTML, `Section_Details__c` JSON keys (`rownumber`, `colnumber`, `serialNumberColumn`, `headersIncluded`, `colWidthChanged`, `headerFont`, `bodyFont`, `headbackground`, `bodybackground`, `fontsize`, `fontfamily`, `borderstyle`, `bordercolor`, `newPage`, `columnOrder`, `sectionInfo`), `Resized_Images_Data__c`, visibility rule id (kept untouched), `##Section name##` embedding.

## D. Added value the classic editor does not have (plan)
Vertical alignment, undo and redo, range selection and merge, hover plus handles, drag to resize, paste from Excel or Word, presets gallery, banded rows, first column, grid picker, one formatting bar instead of 30 toolbars.

## E. Task map (each: Gemini builds, Claude deploys, tests in the browser and in the real PDF)
- **T2** (in verification): surface, bar, undo/redo, save, serial numbers, header row.
- **T3**: structure: hover plus handles, grips with menus (insert, delete, move, fill, align), range selection and merge/split, clear cell, clear table with confirm, drag column resize + Column widths popover + equal widths, Tab adds rows, paste from Excel and Word.
- **T4**: design: Table design popover (table font and size, header/body text and fill, border style (5 choices), border colour), presets gallery (8), First column and Banded rows.
- **T5**: insert and extras: grid picker, Add Merge Field, Add Image (resized image data), ##section## helper, Help popover, classic fallback kept, last polish.
