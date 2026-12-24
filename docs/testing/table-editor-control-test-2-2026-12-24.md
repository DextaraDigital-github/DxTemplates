# Table editor control test, round 2 (2026-12-24)

Org: raw-code scratch org dxt-raw-30d (namespace DxCPQ), branch dev-working at 1d9f2f8, Edge.
Template "ZZ Popover Test" (Account), table section "ZZ Table".

## Popover fix (3854124) - verified on screen
- Table design: stays open; Banded rows applies; font size 12px -> 14px applies; font, colour and border controls reachable.
- Column widths: stays open; stepper and typed width both apply live.
- Table menu > Insert table: stays open, shows size grid; picking a size replaces the table (no confirm, table was empty).
- Help: opens; clicking inside keeps it open.
- Currency picker (separate component, not changed by the fix): opens, search box click and typing work, selecting INR inserts the symbol and closes.

## Controls that pass
Bold, italic, underline, strikethrough, align centre, insert row below, insert column right, delete row, delete column,
merge cells (shift-select), split cell, Header row toggle, Serial numbers toggle (adds 1,2,3 column),
Add Merge Field dialog (inserts {!Account.Name}), Filter dialog open and Cancel, Insert section table (correctly says none available),
cell fill colour and text colour (set through the colour inputs), Repeat rows panel opens (relationship, template row, sort, direction, max rows 100, chart option),
Save (toast "Section was Saved", canvas shows the formatting).

## Findings
1. Column widths "+" stepper on an Auto column sets 1 px, so the column collapses. Should start from current width or a sensible default.
2. "Clear cell" removes content but not the text style; old bold/italic/underline/centre come back on the next insert into that cell.
3. B, I, U, S toolbar buttons show no active state when the formatting is on.
4. Text colour swatch stayed black after the text colour was set to red (text itself is red).
5. Add Merge Field dialog shows an empty body for several seconds with no spinner.
6. Toolbar labels: the button at the "clear" position is named "Clear cell" (not clear formatting).

## Round 2b: grips, drag, repeat rows, chart, image, PDF
Pass: column grip menu (insert left/right, delete; Insert right + Undo), row grip menu (insert above/below; Undo),
dragging a column border (Qty became 14%, unit switched to % by itself), Repeat rows with a child relationship (Contact (Contacts): child field,
numeric total field, summary row appear), "Add a chart" opens Chart settings (7 types Bar/Column/Stacked/Donut/Pie/Line/Gauge, category, values, sort,
max groups, labels, legend; live sample preview updates), Add Image opens Select Image (empty org: "No files found", Insert disabled).
Save and reopen keeps content, colours and formats.

PDF (preview, ZZ Raw Account, 1 page, 6 KB, 4.5 s; inspected from the file, the browser viewer shows grey in screenshots):
- Header cells, merge field ("ZZ Raw Account"), yellow cell fill, borders, bold+italic (Helvetica-BoldOblique) and centring all print.
- 7. Text colour does NOT print: the editor stores <font color="#ff0000">12</font>; the PDF shows "12" black. Use span style color instead (or convert on save).
- 8. Underline and strikethrough do NOT print: stored as td style "text-decoration: underline line-through" (combined value); no lines drawn.
- 9. Rupee sign: embedded NotoSans glyph present, not visually confirmed.
- Vertical align bottom is stored (vertical-align: bottom) but rows are too short to see the effect.

## Open bug (sent to the fix agent)
10. After fix 3854124, a click outside an open popover (Table design, Column widths) does not close it; synthetic body clicks do not either. Escape still closes Table design.
Composed path at window had no popover node. Unknown whether new or pre-existing. Also: Escape does not close Column widths (not in its handler).

## Not tested
Vertical alignment effect (rows too short on screen; check in PDF), row/column grip menus, hover "+" handles, dragging column edges,
Repeat rows with a real child relationship, chart fields, picture button (native file picker), right-click menu items below the fold
(viewport only about 540 px tall; items found by reference: insert, delete, merge, split, clear cell), PDF output of this table.
