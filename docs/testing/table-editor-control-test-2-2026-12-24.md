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

## Not tested
Vertical alignment effect (rows too short on screen; check in PDF), row/column grip menus, hover "+" handles, dragging column edges,
Repeat rows with a real child relationship, chart fields, picture button (native file picker), right-click menu items below the fold
(viewport only about 540 px tall; items found by reference: insert, delete, merge, split, clear cell), PDF output of this table.
