# Table section redesign: "as seamless as a table in Word" (decided 2026-12-03)

Owner request: opening a Table section shows a settings strip (Font-Family, Font-Size, H. Font, H. BG, B. Font, B. BG, Table, Borders, B. CLR, Clear, S. No, Headers, Col Resize, Col Swap) and then a **rich text editor in every cell**, each with its own toolbar. It is very hard to understand. Adding a table in a Word document is seamless; build that.

## What is wrong today (`templateTableDetails`, 2500 lines of JS, 655 lines of HTML)
- Every cell is a full rich text editor with its own toolbar, so a table of 5 x 6 cells shows 30 toolbars; the user cannot tell what applies to what.
- Table-wide options are cryptic labels with colour swatches; nothing shows the result before choosing.
- Structure changes (add or delete a row or column, merge) live in per-cell toolbar icons and a "Table" menu; merging cannot be undone and has no selection.
- Creating a table asks for rows and columns in a form, far from how people think ("a 4 by 3 table").

## The approach (my decision)
A new canvas-only editor **`dxcTableEditor`** replaces the section editor for Type = Table inside the in-page editor view (U3). The old `templateTableDetails` stays untouched for the old designer, and a small link "Use the classic table editor" in the new editor's bar keeps a fallback during the roll-out.

1. **One surface, like a document.** The table is drawn as it will print. Click a cell and type. No toolbar per cell; **one shared formatting bar** above the table acts on the selected cell(s) or on the text selection: font, size, bold, italic, underline, strike, text colour, cell fill, alignment (left, centre, right and top, middle, bottom), a merge-field button, an image button, a link-to-section helper (`##Section name##`).
2. **Insert like Word.** "Add section > Table" and an "Insert table" button open a **grid picker** (hover to choose, for example 4 x 3; shows "4 x 3 table"; max 10 x 10, plus "Paste from Excel or Word" which turns copied cells into a table). A new table appears at once with a header row, ready to type.
3. **Structure where the hands are.**
   - Hover the border between columns: a **+** appears to insert a column there; same between rows. Drag a column border to resize.
   - Click the **grip** above a column or left of a row to select it; a small menu offers Insert before, Insert after, Delete, Move left/right (up/down), Fill colour, Align.
   - **Select a range** (drag or Shift+click) and use **Merge cells**; select a merged cell and use **Split**; right click gives the same menu.
   - Keyboard: Tab and Shift+Tab move between cells; Tab in the last cell adds a row; arrow keys move; Enter is a line break in the cell.
   - **Undo and Redo** (buttons and Ctrl+Z / Ctrl+Y) for every change.
4. **Design with a gallery, not swatches.** A **Table design** group with about 8 presets (plain, grid, header band, banded rows, minimal lines, dark header...), one click each, plus checkboxes **Header row**, **First column**, **Banded rows**, **Serial numbers**, and a popover for custom colours, borders (none, all, outside, thick, colour) and table font. Each preset is only solid colours and plain borders (the PDF engine is CSS 2.1: no gradients, no transparency).
5. **Same data, nothing breaks.** The new editor reads and writes **exactly the stored format** the old editor writes (`Section_Content__c` table HTML and `Section_Details__c` JSON), so the PDF, merge fields, section embedding, import/export, the old designer and the canvas preview keep working, and a table made in the new editor opens in the old one. Anything new (preset id, banding, first column) is expressed in the HTML itself (inline styles, classes) or in extra JSON keys the old editor ignores.
6. **Feature parity** with the inventory (F1 to F6): rows and columns, merge, fonts, header and body colours, cell fill, borders, header row, serial numbers, resizing, column swap (as Move left/right), rich text, images, merge fields in cells, clear cell and table, `##section##` embedding.

## Phases (each shippable, each built by Gemini, deployed and checked by me in the browser and in the real PDF)
| Task | Content |
|---|---|
| T1 | **Foundation without UI**: read the old editor, document the stored format with golden fixtures taken from the org's real tables, and write `tableModel.js` (parse stored HTML and details into a model; serialize back to the same format; operations: insert and delete row and column, merge and split, set cell style, resize); Jest round-trip tests on the fixtures |
| T2 | **Editing surface**: `dxcTableEditor` renders the model as a table with editable cells, cell and range selection, the shared formatting bar, keyboard navigation, undo and redo, save through the same Apex as the old editor, wired into the in-page editor view for Table sections |
| T3 | **Structure**: hover plus handles, row and column grips with menus, merge and split on a selected range, drag to resize columns, equal widths, Tab adds rows, paste from Excel or Word |
| T4 | **Design**: presets gallery, Header row, First column, Banded rows, Serial numbers, custom colours, borders and font popovers |
| T5 | **Insert flow and extras**: grid picker in "Add section > Table", merge-field and image buttons inside cells, `##section##` helper, "Use the classic table editor" fallback, last polish and the browser pass |

## Risks I will watch
- Editable cells (`contenteditable`) and `document.execCommand` inside Lightning Web Security: I test it in the browser after T2 before anything else is built on it; if a command does not work, the formatting bar applies the format by wrapping the selected range with spans (own implementation).
- Saving the same HTML as the old editor: golden fixtures and a comparison of the PDF text and styles generated from an old-editor table and the same table re-saved by the new editor.
- The in-page editor area height: the editor uses Full screen automatically (U3).
